// The fish engine's materials and textures, on the isle engine.
//
// The fishes project built three.js MeshPhysicalMaterials and rewrote their shaders in onBeforeCompile. Here the
// same constructor calls (engine/*.ts are unchanged) make isle Materials: three's parameters become the uniforms
// of one block, and patchMaterial() / the seahorse's patch() hand over the same per-fish and per-material
// uniforms. The shader itself is FishWGSL.js — the original GLSL, translated by tools/fish-glsl2wgsl.mjs — in
// isle's vertex / surface / output hooks, so a fish is lit by the world it swims in: the sun through the water,
// the sea's caustics, the depth's colour cast and the murk, exactly as the kelp and the seabed are.
import { Material } from '../engine/render/Material.js';
import { UniformBlock } from '../engine/gpu/Uniforms.js';
import { Texture as GpuTexture } from '../engine/gpu/Texture.js';
import { generateMipmaps } from '../engine/gpu/Mipmaps.js';
import { GPU } from '../engine/gpu/GPU.js';
import { ShaderModule } from '../engine/gpu/Shader.js';
import { commonModule } from '../engine/render/wgsl/common.js';
import { surfaceModule } from '../engine/render/wgsl/lighting.js';
import { LAYERS } from '../engine/render/SceneRenderer.js';
import { Color, Vector4, SRGBColorSpace } from '../engine/math/index.js';
import { InterleavedBuffer, InterleavedBufferAttribute } from '../engine/geometry/index.js';
import { FISH_SHARED, FISH_LOCAL, PBR_EXTRA, HORSE_SHARED, HORSE_LOCAL } from './fishUniforms.js';
import { FILM_FUNCS, FISH_FUNCS, FISH_VERTEX, FISH_SURFACE, FISH_OUTPUT, HORSE_VERTEX, HORSE_SURFACE } from './FishWGSL.js';
// three.js constants the fish engine names (numeric values as in three)
export const NearestFilter = 1003, LinearFilter = 1006, LinearMipmapLinearFilter = 1008;
export const RepeatWrapping = 1000, ClampToEdgeWrapping = 1001, RGBAFormat = 1023;
export const NormalBlending = 1, AdditiveBlending = 2, CustomBlending = 5;
export const AddEquation = 100, OneFactor = 201, OneMinusSrcAlphaFactor = 205;
// ---------------------------------------------------------------------------------- textures
// THREE.DataTexture / CanvasTexture as the painters make them. The GPU texture is made on first use; its mip
// chain is drawn by flushFishTextures() between frames' passes (never while a render pass is open).
const pendingMips = new Set();
export class Texture {
	constructor( image = null ) {
		this.isFishTexture = true;
		this.image = image;
		this.colorSpace = '';
		this.wrapS = this.wrapT = ClampToEdgeWrapping;
		this.magFilter = LinearFilter;
		this.minFilter = LinearMipmapLinearFilter;
		this.generateMipmaps = true;
		this.anisotropy = 1;
		this.flipY = true;
		this.version = 0;
		this._gpu = null;
		this._gpuVersion = - 1;
	}
	set needsUpdate( v ) { if ( v ) this.version ++; }
	// the texels, top row first: RGBA8
	_pixels() {
		const img = this.image;
		let w = img.width, h = img.height, bytes;
		if ( img.data && ! img.getContext ) bytes = img.data instanceof Uint8Array ? img.data : new Uint8Array( img.data.buffer, img.data.byteOffset, img.data.byteLength );
		else {
			const d = img.getContext( '2d', { willReadFrequently: true } ).getImageData( 0, 0, w, h ).data;
			bytes = new Uint8Array( d.buffer, d.byteOffset, d.byteLength );
		}
		if ( this.flipY ) {
			// three's UNPACK_FLIP_Y: uv ( 0, 0 ) is the image's bottom-left corner
			const row = w * 4, out = new Uint8Array( bytes.length );
			for ( let y = 0; y < h; y ++ ) out.set( bytes.subarray( y * row, y * row + row ), ( h - 1 - y ) * row );
			bytes = out;
		}
		return { w, h, bytes };
	}
	gpu() {
		if ( this._gpu && this._gpuVersion === this.version ) return this._gpu;
		const { w, h, bytes } = this._pixels();
		const mips = this.generateMipmaps && this.minFilter >= 1004 && this.minFilter !== LinearFilter && ( w > 1 || h > 1 );
		if ( ! this._gpu || this._gpu.width !== w || this._gpu.height !== h ) {
			if ( this._gpu ) this._gpu.destroy();
			this._gpu = new GpuTexture( { label: 'fish.' + ( this.colorSpace === SRGBColorSpace ? 'colour' : 'data' ), width: w, height: h, format: this.colorSpace === SRGBColorSpace ? 'rgba8unorm-srgb' : 'rgba8unorm', mips, usage: [ 'sample', 'copyDst' ] } );
		}
		this._gpu.upload( bytes );
		if ( mips ) pendingMips.add( this );
		this._gpuVersion = this.version;
		return this._gpu;
	}
	dispose() {
		pendingMips.delete( this );
		if ( this._gpu ) this._gpu.destroy();
		this._gpu = null;
	}
}
export class DataTexture extends Texture {
	constructor( data, width, height ) {
		super( { data, width, height } );
		this.magFilter = this.minFilter = NearestFilter;
		this.generateMipmaps = false;
		this.flipY = false;
	}
}
export class CanvasTexture extends Texture {
	constructor( canvas ) {
		super( canvas );
		this.needsUpdate = true;
	}
}
// Between passes: the mip chains of textures uploaded since the last call.
export function flushFishTextures() {
	if ( ! pendingMips.size ) return;
	for ( const t of pendingMips ) if ( t._gpu ) generateMipmaps( t._gpu );
	pendingMips.clear();
}
let _white = null;
const white = () => _white || ( _white = new GpuTexture( { label: 'fish.white', width: 1, height: 1, format: 'rgba8unorm', data: new Uint8Array( [ 255, 255, 255, 255 ] ) } ) );
const gpuOf = ( t ) => ( t && t.isFishTexture ? t.gpu() : white() );
// the seahorse's maps wrap round the body (clamp along it): a sampler of their own
let _wrapV = null;
function samplerFor( tex ) {
	if ( ! tex || tex.wrapT !== RepeatWrapping || ! GPU.device ) return 'anisoClamp';
	return _wrapV || ( _wrapV = GPU.device.createSampler( { label: 'fish.wrapV', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'repeat', maxAnisotropy: 8 } ) );
}
// ---------------------------------------------------------------------------------- three's materials
const SIDE = [ 'front', 'back', 'double' ];
function isleOptions( p ) {
	const transparent = !! p.transparent;
	let blending = transparent ? 'normal' : 'none';
	if ( p.blending === CustomBlending && p.blendSrc === OneFactor ) blending = 'premultiplied'; // ( ONE, 1 - a ): the cornea
	else if ( p.blending === AdditiveBlending ) blending = 'additive';
	const emissive = new Color( p.emissive !== undefined ? p.emissive : 0x000000 ).multiplyScalar( p.emissiveIntensity ?? 1 );
	return {
		name: 'fish',
		color: p.color, opacity: p.opacity ?? 1, roughness: p.roughness ?? 1, metalness: p.metalness ?? 0, emissive,
		side: SIDE[ p.side ?? 0 ], transparent, blending, depthWrite: p.depthWrite ?? true, vertexColors: !! p.vertexColors,
		// three's polygonOffset pushes away for positive values; isle's reversed-Z bias pulls toward the eye
		depthBias: p.polygonOffset ? Math.round( - ( p.polygonOffsetUnits ?? 0 ) * 2 ) : 0,
		depthBiasSlopeScale: p.polygonOffset ? - ( p.polygonOffsetFactor ?? 0 ) : 0,
		// one shader for every fish material: the coat and the sheen are always compiled, and zero where a material has none
		defines: { CLEARCOAT: 1, SHEEN: 1, FISH_SOCKET_CUT: 0 },
		underwaterLighting: 'full',
	};
}
export class MeshStandardMaterial extends Material {
	constructor( p = {} ) {
		super( isleOptions( p ) );
		this.isMeshStandardMaterial = true;
		this.three = p;
		this.map = p.map || null;
		this.normalMap = p.normalMap || null;
		this.roughnessMap = p.roughnessMap || null;
		this.emissiveMap = p.emissiveMap || null;
	}
	dispose() {
		super.dispose();
		const b = this.uniformBlock;
		if ( b && b.buffer ) { b.buffer.destroy(); b.buffer = null; }
	}
}
export class MeshPhysicalMaterial extends MeshStandardMaterial {
	constructor( p = {} ) {
		super( p );
		this.isMeshPhysicalMaterial = true;
	}
}
export const MeshBasicMaterial = MeshStandardMaterial;
// A new uniform block for the material (its built-in fields keep their values): one struct name per kind, so
// every material of that kind compiles to the same WGSL text and shares one shader module.
function swapBlock( mat, structName, specs ) {
	const old = mat.uniforms;
	const fields = {
		color: [ 'vec3f', old.color.value ], opacity: [ 'f32', old.opacity.value ], emissive: [ 'vec3f', old.emissive.value ],
		roughness: [ 'f32', old.roughness.value ], metalness: [ 'f32', old.metalness.value ], alphaTest: [ 'f32', old.alphaTest.value ],
	};
	for ( const [ name, type ] of specs ) fields[ name ] = type;
	mat.uniformBlock = new UniformBlock( structName, fields, { label: structName } );
	mat.uniforms = mat.uniformBlock.fields;
	return mat.uniforms;
}
// MeshPhysicalMaterial's own parameters (three's defaults where the fish engine names none)
function physical( mat ) {
	const p = mat.three || {}, f = mat.uniforms;
	const ior = p.ior ?? 1.5, f0 = Math.pow( ( ior - 1 ) / ( ior + 1 ), 2 ) / 0.04;
	f.pCoat.value = new Vector4( p.clearcoat ?? 0, p.clearcoatRoughness ?? 0, p.iridescence ?? 0, p.iridescenceIOR ?? 1.3 );
	f.pFilm.value = new Vector4( p.iridescenceThicknessMinimum ?? 100, p.iridescenceThicknessMaximum ?? 400, ( p.specularIntensity ?? 1 ) * f0, mat.map ? 1 : 0 );
	const sheen = new Color( p.sheenColor !== undefined ? p.sheenColor : 0x000000 ).multiplyScalar( p.sheen ?? 0 );
	f.pSheen.value = new Vector4( sheen.r, sheen.g, sheen.b, p.sheenRoughness ?? 1 );
}
const filmModule = new ShaderModule( { name: 'fishFilm', deps: [ commonModule, surfaceModule ], code: FILM_FUNCS } );
const fishModule = new ShaderModule( { name: 'fishIntegument', deps: [ commonModule, surfaceModule, filmModule ], code: FISH_FUNCS } );
const FISH_ATTRIBUTES = { aJaw: 'f32', aFlap: 'f32', aSide: 'f32', aGill: 'f32', aPlastic: 'vec4f', aFin: 'vec4f', aEye: 'vec4f', aAnc: 'vec4f', aAncPl: 'vec4f', aAncW: 'f32' };
const FISH_VARYINGS = { vFinA: 'vec4f', vEye: 'vec4f', vEyeO: 'vec4f', vBind: 'vec4f' };
const HORSE_ATTRIBUTES = { aSway: 'vec4f', aFq: 'f32', aHead: 'f32', aGlow: 'f32', aFuv: 'vec2f', aTip: 'vec4f', aMorphP: 'vec3f', aMorphN: 'vec3f' };
const HORSE_VARYINGS = { vHorse: 'vec4f', vTip: 'vec4f' };
// engine/shader.ts patchMaterial(): u = the fish's shared uniforms, fu = this material's, opt.cutSockets = the
// head skin is open over the orbits and the oral disc.
export function configureFishMaterial( mat, u, fu, opt = {} ) {
	const f = swapBlock( mat, 'FishParams', [ ...FISH_SHARED, ...FISH_LOCAL, ...PBR_EXTRA ] );
	for ( const [ name ] of FISH_SHARED ) if ( u[ name ] ) f[ name ] = u[ name ]; // the fish's own handles: one write reaches every material
	for ( const [ name ] of FISH_LOCAL ) if ( fu[ name ] ) f[ name ] = fu[ name ];
	physical( mat );
	mat.fishKind = 'fish';
	mat.fishU = u;
	mat.fishFu = fu;
	mat.modules = [ fishModule ];
	mat.attributes = FISH_ATTRIBUTES;
	mat.varyings = FISH_VARYINGS;
	mat.vertex = FISH_VERTEX;
	mat.surface = FISH_SURFACE;
	mat.output = FISH_OUTPUT;
	mat.defines.FISH_SOCKET_CUT = opt.cutSockets ? 1 : 0;
	bindFish( mat, u, fu );
	mat.needsUpdate = true;
	return mat;
}
function bindFish( mat, u, fu ) {
	mat.bindings = {
		map: { texture: () => gpuOf( mat.map ) },
		sBumpTex: { texture: () => gpuOf( fu.sBumpTex.value ) },
		sHeadTex: { texture: () => gpuOf( fu.sHeadTex.value ) },
		uPairMap: { texture: () => gpuOf( u.uPairMap.value ) },
		fishSmp: { sampler: samplerFor( mat.map ) },
	};
	mat.fishTextures = () => [ mat.map, fu.sBumpTex.value, fu.sHeadTex.value, u.uPairMap.value ];
}
// engine/seahorse.ts patch(): U = the seahorse's shared uniforms, o = { sss, glow, fin, tip, dermal, leaf }
export function configureHorseMaterial( mat, U, o = {} ) {
	const f = swapBlock( mat, 'HorseParams', [ ...HORSE_SHARED, ...HORSE_LOCAL, ...PBR_EXTRA ] );
	for ( const [ name ] of HORSE_SHARED ) f[ name ] = U[ name ];
	f.hOpt.value = new Vector4( o.tip ? 1 : 0, o.leaf ? 1 : 0, o.dermal ?? 0, o.fin ?? 0 );
	f.hGlow.value = new Vector4( o.sss ?? 0, o.glow ?? 0, 0, 0 );
	f.hMaps.value = new Vector4( mat.map ? 1 : 0, mat.normalMap ? 1 : 0, mat.roughnessMap ? 1 : 0, mat.emissiveMap ? 1 : 0 );
	physical( mat );
	mat.fishKind = 'horse';
	mat.modules = [ filmModule ];
	mat.attributes = HORSE_ATTRIBUTES;
	mat.varyings = HORSE_VARYINGS;
	mat.vertex = HORSE_VERTEX;
	mat.surface = HORSE_SURFACE;
	mat.output = '';
	mat.bindings = {
		map: { texture: () => gpuOf( mat.map ) },
		normalMap: { texture: () => gpuOf( mat.normalMap ) },
		roughnessMap: { texture: () => gpuOf( mat.roughnessMap ) },
		emissiveMap: { texture: () => gpuOf( mat.emissiveMap ) },
		fishSmp: { sampler: samplerFor( mat.map || mat.normalMap ) },
	};
	mat.fishTextures = () => [ mat.map, mat.normalMap, mat.roughnessMap, mat.emissiveMap ];
	mat.needsUpdate = true;
	return mat;
}
// ---------------------------------------------------------------------------------- a second fish of the same build
const copyValue = ( v ) => ( Array.isArray( v ) ? v.map( copyValue ) : v && typeof v === 'object' && v.clone && ! v.isFishTexture ? v.clone() : v );
// the animation state of another individual: same values, its own handles
export function cloneFishUniforms( u ) {
	const out = {};
	for ( const k in u ) out[ k ] = { value: copyValue( u[ k ].value ) };
	return out;
}
// The same material for another individual: shares the textures and the per-material values, reads that
// individual's animation state.
export function cloneFishMaterial( mat, u ) {
	const m = mat.clone();
	m.uniformBlock.structName = mat.uniformBlock.structName;
	for ( const [ name ] of FISH_SHARED ) if ( u[ name ] ) m.uniforms[ name ] = u[ name ];
	m.fishU = u;
	bindFish( m, u, mat.fishFu );
	return m;
}
// ---------------------------------------------------------------------------------- into the scene
// The fish shader reads fourteen vertex attributes; WebGPU gives a pipeline eight vertex buffers. So each
// geometry's attributes go into one interleaved buffer (and three's morph target becomes two more attributes).
const packed = new WeakSet();
function interleave( g ) {
	if ( packed.has( g ) ) return;
	packed.add( g );
	const morph = g.morphAttributes || {};
	if ( morph.position && morph.position[ 0 ] ) {
		g.setAttribute( 'aMorphP', morph.position[ 0 ] );
		if ( morph.normal && morph.normal[ 0 ] ) g.setAttribute( 'aMorphN', morph.normal[ 0 ] );
	}
	const names = Object.keys( g.attributes ), n = g.attributes.position.count, offs = {};
	let stride = 0;
	for ( const k of names ) { offs[ k ] = stride; stride += g.attributes[ k ].itemSize; }
	const arr = new Float32Array( n * stride );
	for ( const k of names ) {
		const a = g.attributes[ k ], s = a.itemSize, src = a.array, off = offs[ k ];
		const div = a.normalized ? ( src instanceof Uint8Array ? 255 : src instanceof Uint16Array ? 65535 : 1 ) : 1;
		const m = Math.min( n, a.count );
		for ( let i = 0; i < m; i ++ ) for ( let c = 0; c < s; c ++ ) arr[ i * stride + off + c ] = src[ i * s + c ] / div;
	}
	const buffer = new InterleavedBuffer( arr, stride );
	for ( const k of names ) g.setAttribute( k, new InterleavedBufferAttribute( buffer, g.attributes[ k ].itemSize, offs[ k ] ) );
}
export const materialsOf = ( mesh ) => ( Array.isArray( mesh.material ) ? mesh.material : [ mesh.material ] );
// A built fish (FishBuild.group), made ready for isle's renderer: buffers packed, blended parts on the
// transparent layer (the scene's late pass), textures uploaded.
export function finalizeFish( group ) {
	group.traverse( ( o ) => {
		if ( ! o.isMesh ) return;
		o.castShadow = false; // the sea's light is the water column's: a fish casts no map shadow
		if ( materialsOf( o ).some( ( m ) => m.transparent ) ) o.layers.set( LAYERS.TRANSPARENT );
		interleave( o.geometry );
		for ( const m of materialsOf( o ) ) if ( m.fishTextures ) for ( const t of m.fishTextures() ) if ( t && t.isFishTexture && GPU.device ) t.gpu();
	} );
}
