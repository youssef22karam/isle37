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
export const FISH_OUTPUT = /* wgsl */`
if (mat.fIsGlass > 0.5) {
	let lit = (*r).color.rgb * mix(0.12, 1.0, smoothstep(0.1, 0.55, abs(dot(s.normal, in.V))));
	let level = max(dot(fishIrr, vec3f(0.2126, 0.7152, 0.0722)) * 0.7, 1e-6);
	(*r).color = vec4f(lit, clamp(max(s.alpha, dot(lit, vec3f(0.3, 0.5, 0.2)) * 1.3 / level), 0.0, 1.0));
}
`;
export const HORSE_VERTEX = /* wgsl */`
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
export const HORSE_SURFACE = /* wgsl */`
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
