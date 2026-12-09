// Translates the fish shader pipeline (tools/fish-shader/shader.original.ts: the GLSL the fishes project
// injected into three's MeshPhysicalMaterial) to the WGSL the isle engine's Material hooks take, and
// writes src/isle/fish/FishWGSL.js. Also derives src/isle/fish/engine/shader.ts and patches the
// seahorse builder so both hand their materials to FishMaterial.js instead of onBeforeCompile.
//
//   node tools/fish-glsl2wgsl.mjs
//
// The GLSL stays the single source: nothing in FishWGSL.js is edited by hand. What the two shading
// languages disagree on is handled here: declarations, constructors, ternaries (select), assignments
// to swizzles, braces after if / for, inout parameters (pointers), mutable parameters, uniforms
// (`mat.*`), mod / atan / dFdx and the texture calls.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FISH_NAMES } from '../src/isle/fish/fishUniforms.js';
const root = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const original = readFileSync( join( root, 'tools/fish-shader/shader.original.ts' ), 'utf8' );
const glsl = ( name ) => {
	const m = new RegExp( 'const ' + name + ' = /\\* glsl \\*/ `([\\s\\S]*?)`;' ).exec( original );
	if ( ! m ) throw new Error( 'no GLSL block ' + name );
	return m[ 1 ].replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /\/\/[^\n]*/g, '' );
};
// ---------------------------------------------------------------------------------- expressions
const T = { float: 'f32', int: 'i32', bool: 'bool', vec2: 'vec2f', vec3: 'vec3f', vec4: 'vec4f', mat2: 'mat2x2f', mat3: 'mat3x3f' };
const CLOSE = { '(': ')', '[': ']', '{': '}' };
function matchClose( s, i ) {
	const open = s[ i ], close = CLOSE[ open ];
	let d = 0;
	for ( let j = i; j < s.length; j ++ ) {
		if ( s[ j ] === open ) d ++;
		else if ( s[ j ] === close && -- d === 0 ) return j;
	}
	throw new Error( 'unbalanced: ' + s.slice( i, i + 80 ) );
}
function splitTop( s, sep ) {
	const out = [];
	let d = 0, last = 0;
	for ( let i = 0; i < s.length; i ++ ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === sep && d === 0 ) { out.push( s.slice( last, i ) ); last = i + 1; }
	}
	out.push( s.slice( last ) );
	return out;
}
// c ? a : b  ->  select( b, a, c ); innermost groups first, then the segment itself (lowest precedence,
// right associative: everything before `?` is the condition, everything after `:` the other branch)
function tern( s ) {
	let out = '';
	for ( let i = 0; i < s.length; ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) {
			const j = matchClose( s, i );
			out += c + splitTop( s.slice( i + 1, j ), ',' ).map( tern ).join( ',' ) + s[ j ];
			i = j + 1;
		} else { out += c; i ++; }
	}
	let d = 0, q = - 1;
	for ( let i = 0; i < out.length; i ++ ) {
		const c = out[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === '?' && d === 0 ) { q = i; break; }
	}
	if ( q < 0 ) return out;
	let n = 0, col = - 1;
	d = 0;
	for ( let i = q + 1; i < out.length; i ++ ) {
		const c = out[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( d === 0 && c === '?' ) n ++;
		else if ( d === 0 && c === ':' ) { if ( n === 0 ) { col = i; break; } n --; }
	}
	if ( col < 0 ) throw new Error( 'ternary without a colon: ' + out );
	return `select(${ tern( out.slice( col + 1 ).trim() ) }, ${ tern( out.slice( q + 1, col ).trim() ) }, ${ out.slice( 0, q ).trim() })`;
}
function expr( e ) {
	e = tern( e );
	e = e.replace( /\bvec([234])\s*\(/g, 'vec$1f(' ).replace( /\bmat([234])\s*\(/g, 'mat$1x$1f(' )
		.replace( /\bfloat\s*\(/g, 'f32(' ).replace( /\bint\s*\(/g, 'i32(' )
		.replace( /\bmod\s*\(/g, 'fmod(' ).replace( /\bdFdx\s*\(/g, 'dpdx(' ).replace( /\bdFdy\s*\(/g, 'dpdy(' )
		.replace( /\binversesqrt\s*\(/g, 'inverseSqrt(' )
		.replace( /\btexture2D\s*\(\s*(\w+)\s*,/g, 'textureSample($1, fishSmp,' )
		.replace( /\btextureGrad\s*\(\s*(\w+)\s*,/g, 'textureSampleGrad($1, fishSmp,' );
	// atan( y, x ) is atan2 in WGSL
	e = e.replace( /\batan\s*\(/g, ( m, off, str ) => splitTop( str.slice( off + m.length, matchClose( str, off + m.length - 1 ) ), ',' ).length === 2 ? 'atan2(' : 'atan(' );
	return e.trim();
}
// ---------------------------------------------------------------------------------- statements
function findAssign( s ) {
	let d = 0;
	for ( let i = 0; i < s.length; i ++ ) {
		const c = s[ i ];
		if ( c === '(' || c === '[' ) d ++;
		else if ( c === ')' || c === ']' ) d --;
		else if ( c === '=' && d === 0 ) {
			const p = s[ i - 1 ], n = s[ i + 1 ];
			if ( n === '=' ) { i ++; continue; }
			if ( '<>!='.includes( p ) ) continue;
			if ( '+-*/'.includes( p ) ) return { i: i - 1, op: p + '=' };
			return { i, op: '=' };
		}
	}
	return null;
}
const DECL = /^(?:const\s+)?(float|int|bool|vec[234]|mat[23])\s+([\s\S]+)$/;
function simple( st ) {
	st = st.trim();
	if ( ! st ) return '';
	if ( /^(discard|continue|break|return)$/.test( st ) ) return st + ';';
	let m;
	if ( ( m = /^return\s+([\s\S]+)$/.exec( st ) ) ) return 'return ' + expr( m[ 1 ] ) + ';';
	if ( ( m = DECL.exec( st ) ) ) {
		return splitTop( m[ 2 ], ',' ).map( ( d ) => {
			const k = d.indexOf( '=' );
			const name = ( k < 0 ? d : d.slice( 0, k ) ).trim();
			return k < 0 ? `var ${ name }: ${ T[ m[ 1 ] ] };` : `var ${ name }: ${ T[ m[ 1 ] ] } = ${ expr( d.slice( k + 1 ) ) };`;
		} ).join( ' ' );
	}
	const a = findAssign( st );
	if ( a ) {
		const lhs = st.slice( 0, a.i ).trim(), rhs = expr( st.slice( a.i + a.op.length ) );
		// WGSL has no assignment to a swizzle: the value is formed first, then written a component at a time
		const sw = /^(.*)\.([xyzw]{2,4}|[rgba]{2,4})$/.exec( lhs );
		if ( sw ) {
			const val = a.op === '=' ? rhs : `(${ lhs }) ${ a.op[ 0 ] } (${ rhs })`;
			return `{ let sw_ = ${ val }; ${ sw[ 2 ].split( '' ).map( ( c, i ) => `${ sw[ 1 ] }.${ c } = sw_.${ 'xyzw'[ i ] };` ).join( ' ' ) } }`;
		}
		return `${ expr( lhs ) } ${ a.op } ${ rhs };`;
	}
	return expr( st ) + ';';
}
function statements( s ) {
	let i = 0;
	const out = [];
	const ws = () => { while ( i < s.length && /\s/.test( s[ i ] ) ) i ++; };
	const braced = ( t ) => ( t && t.startsWith( '{' ) ? t : '{ ' + ( t || '' ) + ' }' );
	function one() {
		ws();
		if ( i >= s.length ) return null;
		if ( s[ i ] === '{' ) {
			const j = matchClose( s, i ), inner = statements( s.slice( i + 1, j ) );
			i = j + 1;
			return '{\n' + inner + '\n}';
		}
		const rest = s.slice( i );
		let m;
		if ( ( m = /^if\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p ), cond = expr( s.slice( p + 1, j ) );
			i = j + 1;
			let r = `if (${ cond }) ${ braced( one() ) }`;
			ws();
			if ( /^else\b/.test( s.slice( i ) ) ) {
				i += 4;
				ws();
				const chained = /^if\s*\(/.test( s.slice( i ) ), e = one();
				r += ' else ' + ( chained ? e : braced( e ) );
			}
			return r;
		}
		if ( ( m = /^for\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p ), [ a, b, c ] = s.slice( p + 1, j ).split( ';' );
			i = j + 1;
			return `for (${ simple( a ).replace( /;$/, '' ) }; ${ expr( b ) }; ${ c.trim() }) ${ braced( one() ) }`;
		}
		let d = 0, j = i;
		for ( ; j < s.length; j ++ ) {
			const c = s[ j ];
			if ( c === '(' || c === '[' ) d ++;
			else if ( c === ')' || c === ']' ) d --;
			else if ( c === ';' && d === 0 ) break;
		}
		const st = s.slice( i, j );
		i = j + 1;
		return simple( st );
	}
	let t;
	while ( ( t = one() ) !== null ) if ( t ) out.push( t );
	return out.join( '\n' );
}
// functions and module-scope variables (uniform / varying / attribute declarations and # lines are dropped:
// isle's Material declares them)
function declarations( s ) {
	let i = 0;
	const out = [];
	for ( ;; ) {
		while ( i < s.length && /\s/.test( s[ i ] ) ) i ++;
		if ( i >= s.length ) break;
		const rest = s.slice( i );
		let m;
		if ( ( m = /^(uniform|varying|attribute)\b[^;]*;/.exec( rest ) ) || ( m = /^#[^\n]*/.exec( rest ) ) ) { i += m[ 0 ].length; continue; }
		if ( ( m = /^(float|int|bool|vec[234]|mat[23]|void)\s+(\w+)\s*\(/.exec( rest ) ) ) {
			const p = i + m[ 0 ].length - 1, j = matchClose( s, p );
			const params = s.slice( p + 1, j ).trim() ? s.slice( p + 1, j ).split( ',' ).map( ( x ) => x.trim().split( /\s+/ ) ) : [];
			let k = j + 1;
			while ( /\s/.test( s[ k ] ) ) k ++;
			const e = matchClose( s, k );
			let body = statements( s.slice( k + 1, e ) );
			i = e + 1;
			const sig = [], copies = [];
			for ( const prm of params ) {
				if ( prm.length === 3 ) {
					// inout / out: a pointer
					sig.push( `${ prm[ 2 ] }: ptr<function, ${ T[ prm[ 1 ] ] }>` );
					body = body.replace( new RegExp( '\\b' + prm[ 2 ] + '\\b', 'g' ), `(*${ prm[ 2 ] })` );
				} else {
					// GLSL parameters are variables; WGSL's are not
					sig.push( `${ prm[ 1 ] }_: ${ T[ prm[ 0 ] ] }` );
					copies.push( `var ${ prm[ 1 ] } = ${ prm[ 1 ] }_;` );
				}
			}
			out.push( `fn ${ m[ 2 ] }(${ sig.join( ', ' ) })${ m[ 1 ] === 'void' ? '' : ' -> ' + T[ m[ 1 ] ] } {\n${ copies.join( ' ' ) }\n${ body }\n}` );
			continue;
		}
		const j = s.indexOf( ';', i );
		out.push( simple( s.slice( i, j ) ).replace( /\bvar (\w+)/g, 'var<private> $1' ) );
		i = j + 1;
	}
	return out.join( '\n' );
}
// uniforms live in the material's block
const UNI = new RegExp( '(?<![\\w.])(' + FISH_NAMES.join( '|' ) + ')\\b', 'g' );
const uniforms = ( s ) => s.replace( UNI, 'mat.$1' );
const between = ( s, a, b ) => { const i = s.indexOf( a ), j = b ? s.indexOf( b, i ) : s.length; if ( i < 0 || j < 0 ) throw new Error( 'marker not found: ' + ( i < 0 ? a : b ) ); return [ s.slice( 0, i ), s.slice( i, j ), s.slice( j ) ]; };
const must = ( s, a, b ) => { if ( ! s.includes( a ) ) throw new Error( 'expected to find: ' + a ); return s.split( a ).join( b ); };
// ---------------------------------------------------------------------------------- the vertex stage
let vertFns = uniforms( declarations( glsl( 'VERT_HEAD' ) ) );
let deform = glsl( 'VERT_DEFORM' );
deform = between( deform, 'float openF', null )[ 1 ]; // the lines before it read three's attributes: written by hand below
deform = must( deform, 'all(greaterThan(uvP, vec2(0.0))) && all(lessThan(uvP, vec2(1.0)))', 'all(uvP > vec2(0.0)) && all(uvP < vec2(1.0))' );
deform = uniforms( statements( deform ) );
deform = must( deform, 'aPlastic, objectNormal, openF)', 'aPlastic, &objectNormal, openF)' );
deform = must( deform, 'aAncPl, nA, openF)', 'aAncPl, &nA, openF)' );
deform = must( deform, 'textureSample(uPairMap, fishSmp, uvP)', 'textureSampleLevel(uPairMap, fishSmp, uvP, 0.0)' ); // no derivatives in a vertex stage
const FISH_VERTEX = `
let aJaw = (*v).aJaw; let aFlap = (*v).aFlap; let aSide = (*v).aSide; let aGill = (*v).aGill;
let aPlastic = (*v).aPlastic; let aFin = (*v).aFin; let aEye = (*v).aEye;
let aAnc = (*v).aAnc; let aAncPl = (*v).aAncPl; let aAncW = (*v).aAncW;
let bindP = (*v).position;
var objectNormal = (*v).normal;
var fishP = (*v).position;
var vEyeO = vec3f(0.0, 0.0, 1.0);
var vOpenF = 0.0;
${ deform }
(*v).position = fishP;
(*v).normal = objectNormal;
(*o).vFinA = vec4f(aFin.yzw, aFin.x);
(*o).vEye = aEye;
(*o).vEyeO = vec4f(vEyeO, vOpenF);
(*o).vBind = vec4f(bindP, aJaw);
`;
// ---------------------------------------------------------------------------------- the fragment stage
let head = glsl( 'FRAG_HEAD' );
head = head.replace( /float skGirth\(float u\)[^\n]*\n/, '' ); // reads a float array: written by hand (vec4f[4])
{ const [ a, , c ] = between( head, 'float fishCaustic', 'vec3 fishBump' ); head = a + c; } // the sea lights the fish with its own caustics
head = head.replace( /\bdpdx\b/g, 'dPx' ).replace( /\bdpdy\b/g, 'dPy' ); // locals named like WGSL's derivative builtins
let fragFns = uniforms( declarations( head ) );
let main = glsl( 'FRAG_MAIN' );
let socket;
{ const [ a, b, c ] = between( main, '#ifdef FISH_SOCKET_CUT', '#endif' ); socket = b.replace( '#ifdef FISH_SOCKET_CUT', '' ); main = a + c.replace( '#endif', '' ); }
main = main.replace( /^\s*#(ifdef USE_MAP|endif)\s*$/gm, '' ); // every fish material has a colour map bound (a white texel when it has none)
main = must( main, 'fMarkCol[i]', 'fMarkCol[i].rgb' );
main = main.replace( /\bsat\b/g, 'satC' ); // isle's common module has a function of that name
main = uniforms( statements( main ) );
socket = uniforms( statements( socket ) );
const pbr = uniforms( statements( glsl( 'FRAG_PBR' ) ) );
let emit = glsl( 'FRAG_EMIT' );
emit = between( emit, 'if (uCaustic > 0.0', null )[ 0 ];
emit = emit.split( 'normalize(vViewPosition)' ).join( 'in.V' );
emit = uniforms( statements( emit ) );
let reveal = glsl( 'FRAG_REVEAL' );
reveal = must( reveal, 'vec3 rq = vFishWorld - uRevealC;', 'vec3 rq = (vFishWorld - uRevealC) / fishScale;' ); // the front runs in the fish's own units
reveal = reveal.split( 'totalEmissiveRadiance +=' ).join( 'revealGlow +=' );
reveal = uniforms( statements( reveal ) );
// shared by fishes and seahorses (their uniform blocks differ, so nothing here reads `mat`)
const FILM_FUNCS = `
// thin-film interference of the guanine platelets / mucus coat: the colour a film of this optical
// thickness (nm) returns at this angle (isle's lighting has no iridescence lobe; see FISH_SURFACE)
fn fishFilm(cosT: f32, thick: f32, ior: f32) -> vec3f {
	let s2 = (1.0 - cosT * cosT) / max(ior * ior, 1.0);
	let opd = 2.0 * ior * thick * sqrt(max(1.0 - s2, 0.0));
	return 0.5 - 0.5 * cos(6.2831853 * opd / vec3f(650.0, 532.0, 450.0));
}
// the light the surroundings send to a surface here (irradiance), as isle's own lighting sees it:
// what the fish's translucent glows (fin membranes, gill filaments, lips) are a share of
var<private> fishIrr: vec3f = vec3f(1.0);
`;
const FISH_FUNCS = `
// ---- generated by tools/fish-glsl2wgsl.mjs from the fishes project's GLSL: do not edit
fn fmod(a: f32, b: f32) -> f32 { return a - b * floor(a / b); }
fn skGirth(u: f32) -> f32 {
	let x = clamp(u, 0.0, 1.0) * 15.0;
	let i = min(floor(x), 14.0);
	let k = i32(i);
	return max(mix(mat.sGirthA[k / 4][k % 4], mat.sGirthA[(k + 1) / 4][(k + 1) % 4], x - i), 0.004);
}
${ vertFns }
${ fragFns }
`;
const FISH_SURFACE = `
let vFin = in.vs.vFinA.xyz; let vFinW = in.vs.vFinA.w;
let vEye = in.vs.vEye; let vEyeO = in.vs.vEyeO.xyz; let vOpenF = in.vs.vEyeO.w;
let vBindP = in.vs.vBind.xyz; let vJaw = in.vs.vBind.w;
let vFishUv = in.uv; let vMapUv = in.uv; let vFishWorld = in.P;
// metres per model unit: relief heights are in the model's units, positions on screen in the world's
let fishScale = max(length(draw.model[0].xyz), 1e-6);
#if PASS_DEPTH
fishIrr = vec3f(1.0);
#elif STUDIO_LIGHTING
fishIrr = studioEnvDiffuse(in.N) * PI;
#else
fishIrr = hookEnvDiffuse(in.N) * PI * hookAmbientModulation(in.P, in.N);
#endif
// three's emissive terms were set against its viewer's light rig (irradiance near 1.25)
let emK = fishIrr * 0.8;
var diffuseColor = vec4f(mat.color, mat.opacity);
if (mat.pFilm.w > 0.5) {
	var muv = vMapUv;
	if (mat.fIsSkin > 0.5) { muv = fishWarp(vMapUv); }
	let sampledDiffuseColor = textureSample(map, fishSmp, muv);
	fMapP = sampledDiffuseColor.rgb;
	diffuseColor *= sampledDiffuseColor;
}
diffuseColor *= in.color;
#if FISH_SOCKET_CUT
${ socket }
#endif
${ main }
var roughnessFactor = mat.roughness;
var metalnessFactor = mat.metalness;
${ pbr }
var normal = in.N;
var clearcoatNormal = in.N;
if (mat.fIsSkin > 0.5 || mat.fIsFin > 0.5 || mat.fIsMouth > 0.5 || mat.fIsGill > 0.5) {
	normal = fishBump(in.P, normal, (skH + finH + mouthH + gillH) * fishScale);
	if (mat.fIsSkin > 0.5) { skHeadGrad *= fishScale; normal = fishHeadNormal(in.P, normal); }
	clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.65));
}
var totalEmissiveRadiance = mat.emissive;
${ emit }
var revealGlow = vec3f(0.0);
${ reveal }
// ---- three's physical parameters, as the integument changes them (FRAG_IRID)
var irid = mat.pCoat.z;
var iridThick = mat.pFilm.y;
if (mat.pCoat.z > 0.0) {
	if (mat.fIsSkin > 0.5) { iridThick = clamp(iridThick * (0.8 + 0.45 * skMot) + skBody * (skHash.x - 0.5) * 105.0, 100.0, 900.0); }
	if (mat.fIsTag > 0.5) { irid *= 1.0 - smoothstep(0.0, 0.3, vFinW); }
	if (mat.fIsMouth > 0.5 && mat.fIsMouth < 1.5) { irid *= 1.0 - 0.92 * mouthFlesh; }
	if (mat.fIsCover > 0.5) {
		let opIri = (1.0 - smoothstep(0.2, 0.85, coverMem)) * sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926);
		irid = clamp(irid + opIri * (0.08 + 0.18 * mat.sSilver), 0.0, 0.65);
		iridThick = clamp(iridThick + opIri * 110.0 * sin(vEye.y * 4.5 + vEye.x * 2.0), 140.0, 820.0);
	}
}
var ccoat = mat.pCoat.x;
var ccRough = mat.pCoat.y;
if (mat.pCoat.x > 0.0) {
	if (mat.fIsTag > 0.5) { ccoat *= 1.0 - 0.6 * smoothstep(0.0, 0.3, vFinW); }
	if (mat.fIsSkin > 0.5) {
		ccoat *= clamp(0.5 + 0.75 * skMot - skBody * skCrease * 0.55 + skBody * (skHash.x - 0.5) * 0.5, 0.0, 1.0);
		ccRough = clamp(ccRough + 0.1 + (skMot - 0.5) * 0.22 + skBody * (skHash.y - 0.5) * 0.24, 0.06, 1.0);
	}
	if (mat.fIsMouth > 0.5 && mat.fIsMouth < 1.5) {
		ccoat = mix(ccoat, 0.46 + 0.16 * smoothstep(0.0, 0.8, vOpenF), mouthFlesh);
		ccRough = mix(ccRough, 0.22, mouthFlesh);
	}
}
var specK = mat.pFilm.z;
if (mat.fIsEye > 0.5) { specK *= 1.0 - 0.85 * eyePup; }
// ---- the surface isle lights
var albedo = diffuseColor.rgb;
var sheenC = mat.pSheen.rgb;
if (irid > 0.001) {
	let film = fishFilm(clamp(dot(normal, in.V), 0.0, 1.0), iridThick, mat.pCoat.w);
	albedo = mix(albedo, albedo * (0.45 + 1.1 * film), irid * metalnessFactor);
	sheenC += film * irid * 0.22 * (1.0 - 0.5 * metalnessFactor);
}
(*s).albedo = albedo;
(*s).alpha = diffuseColor.a;
(*s).normal = normal;
// three's geometric roughness: where the surface curves away within a pixel, the highlight is spread, not aliased
let dn = max(abs(dpdx(in.N)), abs(dpdy(in.N)));
let geoRough = max(max(dn.x, dn.y), dn.z);
(*s).roughness = min(max(roughnessFactor, 0.0525) + geoRough, 1.0);
(*s).metalness = metalnessFactor;
(*s).clearcoat = ccoat;
(*s).clearcoatRoughness = min(max(ccRough, 0.0525) + geoRough, 1.0);
(*s).clearcoatNormal = clearcoatNormal;
(*s).sheenColor = sheenC;
(*s).sheenRoughness = mat.pSheen.w;
(*s).specularIntensity = specK;
(*s).emissive = totalEmissiveRadiance * emK + revealGlow * max(emK, vec3f(dot(emK, vec3f(0.3333))));
`;
// FRAG_GLASS: the cornea is a clear coat only — it dims toward its rim and turns opaque where a glint is bright
const FISH_OUTPUT = `
if (mat.fIsGlass > 0.5) {
	let lit = (*r).color.rgb * mix(0.12, 1.0, smoothstep(0.1, 0.55, abs(dot(s.normal, in.V))));
	let level = max(dot(fishIrr, vec3f(0.2126, 0.7152, 0.0722)) * 0.7, 1e-6);
	(*r).color = vec4f(lit, clamp(max(s.alpha, dot(lit, vec3f(0.3, 0.5, 0.2)) * 1.3 / level), 0.0, 1.0));
}
`;
// ---------------------------------------------------------------------------------- seahorses (engine/seahorse.ts patch())
// Written from that function's GLSL by hand (it was assembled from string pieces per material there; here the
// per-material switches are uniforms, so every seahorse material shares one shader).
const HORSE_VERTEX = `
let aSway = (*v).aSway;
let aFq = (*v).aFq;
let hn = (*v).aHead * mat.uNod;
let hc = cos(hn); let hs = sin(hn);
// three's morph target (the second posture: curled tail, open snout)
let w = mat.uMorph;
var objectNormal = (*v).normal * (1.0 - w) + (*v).aMorphN * w;
var transformed = (*v).position * (1.0 - w) + (*v).aMorphP * w;
objectNormal = vec3f(hc * objectNormal.x - hs * objectNormal.y, hs * objectNormal.x + hc * objectNormal.y, objectNormal.z);
transformed += aSway.xyz * mat.uAct * (sin(mat.uT * aFq + aSway.w) + 0.35 * sin(mat.uT * aFq * 2.3 + aSway.w * 1.7));
let hd = transformed.xy - mat.uPivot;
transformed = vec3f(mat.uPivot + vec2f(hc * hd.x - hs * hd.y, hs * hd.x + hc * hd.y), transformed.z);
(*v).position = transformed;
(*v).normal = objectNormal;
(*o).vHorse = vec4f((*v).aGlow, (*v).aFuv, 0.0);
(*o).vTip = (*v).aTip;
`;
const HORSE_SURFACE = `
let vGlow = in.vs.vHorse.x; let vFuv = in.vs.vHorse.yz; let vTip = in.vs.vTip;
#if PASS_DEPTH
fishIrr = vec3f(1.0);
#elif STUDIO_LIGHTING
fishIrr = studioEnvDiffuse(in.N) * PI;
#else
fishIrr = hookEnvDiffuse(in.N) * PI * hookAmbientModulation(in.P, in.N);
#endif
let emK = fishIrr * 0.8;
var hRay = 0.0;
var hBacklit = 0.0;
var diffuseColor = vec4f(mat.color, mat.opacity);
if (mat.hMaps.x > 0.5) { diffuseColor *= textureSample(map, fishSmp, in.uv); }
diffuseColor *= in.color;
if (mat.hOpt.w > 0.0) {
	let fv = clamp(vFuv.y, 0.0, 1.0); let dR = abs(fract(vFuv.x + 0.5) - 0.5); let w0 = mix(0.11, 0.05, fv);
	var ray = (1.0 - smoothstep(w0 * 0.4, w0, dR)) * (1.0 - 0.55 * smoothstep(0.5, 0.78, fv));
	let br = abs(dR - 0.12 * smoothstep(0.45, 0.95, fv));
	ray = max(ray, (1.0 - smoothstep(w0 * 0.25, w0 * 0.7, br)) * smoothstep(0.42, 0.62, fv));
	let seg = 0.5 + 0.5 * cos(fv * 62.0 + floor(vFuv.x + 0.5) * 1.7);
	ray *= 1.0 - 0.3 * smoothstep(0.65, 1.0, seg) * smoothstep(0.18, 0.4, fv);
	hRay = ray;
	let lit = mix(diffuseColor.rgb, diffuseColor.rgb * 1.28 + 0.02, ray * 0.5);
	let al = mix(mat.hOpt.w, 0.95, ray) * (1.0 - 0.32 * smoothstep(0.86, 1.0, fv));
	diffuseColor = vec4f(lit, mix(al, 1.0, 1.0 - smoothstep(0.0, 0.1, fv)));
}
if (mat.hOpt.x > 0.5) {
	let ta = clamp(vTip.a, 0.0, 1.0);
	var c = mix(diffuseColor.rgb, vTip.rgb, ta);
	if (mat.hOpt.y > 0.5) {
		let edgeT = pow(clamp(vFuv.y, 0.0, 1.0), 1.65) * smoothstep(0.08, 0.45, vFuv.x);
		let vein = exp(-pow(vFuv.y / 0.14, 2.0)) * (1.0 - 0.6 * vFuv.x);
		let sideVein = pow(0.5 + 0.5 * sin(vFuv.x * 38.0 - vFuv.y * 16.0), 6.0) * smoothstep(0.12, 0.85, vFuv.y) * (1.0 - 0.4 * vFuv.x);
		c *= 1.0 - 0.09 * vein - 0.06 * sideVein + 0.10 * edgeT;
		hBacklit = edgeT * 0.55 + ta * 0.18;
	} else {
		let fiber = 0.5 + 0.5 * sin(vFuv.x * 42.0 + vFuv.y * 14.0);
		c *= 1.0 + (fiber - 0.5) * 0.06 * ta * mat.hOpt.z;
		hBacklit = pow(clamp(vFuv.y, 0.0, 1.0), 1.8) * ta * mat.hOpt.z * 0.34;
	}
	diffuseColor = vec4f(c, diffuseColor.a);
}
var roughnessFactor = mat.roughness;
if (mat.hMaps.z > 0.5) { roughnessFactor *= textureSample(roughnessMap, fishSmp, in.uv).g; }
if (mat.hOpt.x > 0.5 && mat.hOpt.z > 0.01) {
	roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor + 0.22 * mat.hOpt.z, 0.22, 0.88), clamp(vTip.a, 0.0, 1.0));
}
var normal = in.N;
if (mat.hMaps.y > 0.5) {
	// three's tangent frame from screen derivatives (no vertex tangents); GL's dFdy runs up the screen, WGSL's down
	let mapN = textureSample(normalMap, fishSmp, in.uv).xyz * 2.0 - 1.0;
	let q0 = dpdx(in.P); let q1 = -dpdy(in.P);
	let st0 = dpdx(in.uv); let st1 = -dpdy(in.uv);
	let q1perp = cross(q1, normal); let q0perp = cross(normal, q0);
	let Tn = q1perp * st0.x + q0perp * st1.x;
	let Bn = q1perp * st0.y + q0perp * st1.y;
	let det = max(dot(Tn, Tn), dot(Bn, Bn));
	let sc = select(inverseSqrt(det), 0.0, det == 0.0);
	normal = normalize(Tn * (sc * mapN.x) + Bn * (sc * mapN.y) + normal * mapN.z);
}
var totalEmissiveRadiance = mat.emissive;
if (mat.hMaps.w > 0.5) { totalEmissiveRadiance *= textureSample(emissiveMap, fishSmp, in.uv).rgb; }
{
	let hnv = clamp(dot(normal, in.V), 0.0, 1.0);
	let gTerm = vGlow * mat.uGlowK * select(1.0, 0.3 + 0.7 * hRay, mat.hOpt.w > 0.0);
	totalEmissiveRadiance += diffuseColor.rgb * (mat.hGlow.y + gTerm + (mat.hGlow.x + hBacklit * 0.38) * pow(1.0 - hnv, 2.2) + hBacklit * 0.16);
}
var albedo = diffuseColor.rgb;
var sheenC = mat.pSheen.rgb;
if (mat.pCoat.z > 0.001) {
	let film = fishFilm(clamp(dot(normal, in.V), 0.0, 1.0), mat.pFilm.y, mat.pCoat.w);
	albedo = mix(albedo, albedo * (0.45 + 1.1 * film), mat.pCoat.z * mat.metalness);
	sheenC += film * mat.pCoat.z * 0.22 * (1.0 - 0.5 * mat.metalness);
}
(*s).albedo = albedo;
(*s).alpha = diffuseColor.a;
(*s).normal = normal;
let dn = max(abs(dpdx(in.N)), abs(dpdy(in.N)));
let geoRough = max(max(dn.x, dn.y), dn.z);
(*s).roughness = min(max(roughnessFactor, 0.0525) + geoRough, 1.0);
(*s).metalness = mat.metalness;
(*s).clearcoat = mat.pCoat.x;
(*s).clearcoatRoughness = min(max(mat.pCoat.y, 0.0525) + geoRough, 1.0);
(*s).clearcoatNormal = in.N;
(*s).sheenColor = sheenC;
(*s).sheenRoughness = mat.pSheen.w;
(*s).specularIntensity = mat.pFilm.z;
(*s).emissive = totalEmissiveRadiance * emK;
`;
const js = ( name, text ) => `export const ${ name } = /* wgsl */\`${ text.replace( /\\/g, '\\\\' ).replace( /`/g, '\\`' ).replace( /\$\{/g, '\\${' ) }\`;\n`;
writeFileSync( join( root, 'src/isle/fish/FishWGSL.js' ),
	'// GENERATED by tools/fish-glsl2wgsl.mjs from tools/fish-shader/shader.original.ts (the fishes project\'s GLSL). Do not edit.\n'
	+ js( 'FILM_FUNCS', FILM_FUNCS ) + js( 'FISH_FUNCS', FISH_FUNCS ) + js( 'FISH_VERTEX', FISH_VERTEX ) + js( 'FISH_SURFACE', FISH_SURFACE ) + js( 'FISH_OUTPUT', FISH_OUTPUT )
	+ js( 'HORSE_VERTEX', HORSE_VERTEX ) + js( 'HORSE_SURFACE', HORSE_SURFACE ) );
// ---------------------------------------------------------------------------------- engine/shader.ts
// The original module minus its GLSL, with patchMaterial handing the same uniforms to isle's Material.
{
	let ts = original;
	const cut = ( from, to ) => { const [ a, , c ] = between( ts, from, to ); ts = a + c; };
	cut( 'const VERT_HEAD = /* glsl */', 'export interface FinLook' );
	cut( 'const FRAG_HEAD = /* glsl */', 'const black = new THREE.Color' );
	const [ a, , c ] = between( ts, '  mat.onBeforeCompile = (shader) => {', '  return mat;\n}' );
	ts = a + '  // isle: the same uniforms and switches go to the engine\'s own Material (WGSL: FishWGSL.js, generated from the GLSL)\n  configureFishMaterial(mat, u, fu, opt);\n' + c;
	ts = must( ts, "import * as THREE from 'three';", "import * as THREE from '../three';\n// @ts-ignore -- the isle engine is plain JavaScript modules\nimport { configureFishMaterial } from '../FishMaterial.js';" );
	writeFileSync( join( root, 'src/isle/fish/engine/shader.ts' ), ts );
}
// ---------------------------------------------------------------------------------- engine/seahorse.ts
{
	const file = join( root, 'src/isle/fish/engine/seahorse.ts' );
	let ts = readFileSync( file, 'utf8' );
	if ( ! ts.includes( 'configureHorseMaterial' ) ) {
		const [ a, , c ] = between( ts, '  const sss = (o.sss ?? 0).toFixed(3), glow', '  return m;\n}\n\nexport function buildHorse' );
		ts = a + '  // isle: sway, nod, morph, dermal tips, leaf venation and fin rays run in the engine\'s own Material (FishWGSL.js)\n  configureHorseMaterial(m, U, o);\n' + c;
		ts = must( ts, "import { rigid, type Anim } from './foliage';", "import { rigid, type Anim } from './foliage';\n// @ts-ignore -- the isle engine is plain JavaScript modules\nimport { configureHorseMaterial } from '../FishMaterial.js';" );
		writeFileSync( file, ts );
	}
}
console.log( 'fish-glsl2wgsl: wrote FishWGSL.js, engine/shader.ts; seahorse.ts patched' );
