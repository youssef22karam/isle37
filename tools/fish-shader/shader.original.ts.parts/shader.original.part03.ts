    float cv = v + 0.07 * (fNoise(vec2(u * 6.0 + fLivB.w, 2.0)) - 0.5); col = mix(col, fPig, smoothstep(0.6, 0.98, cv) * fLivB.x * 0.7); col *= 1.0 + (fNoise(vec2(u * 4.0 + fLivB.w, v * 3.0)) - 0.5) * 0.22 * fLivA.y;
  }
  float edgeM = smoothstep(1.0 - fEdgeW, 1.0 - fEdgeW * 0.32, v) * step(0.001, fEdgeW);
  col = mix(col, fEdge, edgeM);
  col = mix(col, skin, root); // the ray skeleton reads through a scaly fin sheath (no smooth plastic slab at the base)
  if (fRays > 0.5) col *= 1.0 - 0.17 * root * (1.0 - finRay) * smoothstep(0.03, 0.14, v);
  float ocelM = 0.0;
  if (fOcel.w > 0.5) {
    vec2 do2 = vec2((u - fOcel.x) * 1.45, v - fOcel.y);
    float od = length(do2) / max(fOcel.z, 0.01);
    float halo = (1.0 - smoothstep(0.86, 1.24, od)) * smoothstep(0.55, 0.82, od);
    float core = 1.0 - smoothstep(0.68, 0.88, od);
    col = mix(col, fOcelRing, halo * 0.92);
    col = mix(col, fOcelCol * (1.0 - 0.14 * ray), core * 0.97);
    ocelM = clamp(halo + core, 0.0, 1.0);
  }
  skH *= root; skBody *= root;
  diffuseColor.rgb = col;
  float a = fRays > 0.5 ? mix(fMembrane, min(1.0, fMembrane + 0.44), ray * 0.92) : fMembrane; // hyaline clearing: the membrane thins out toward the margin, the rays stay visible
  if (fRays > 0.5) a *= 1.0 - fLivC.w * smoothstep(0.35, 1.0, v) * (1.0 - ray * 0.8) * 0.62;
  a = mix(a, 1.0, max(max(root, ocelM * 0.85), (1.0 - smoothstep(0.0, 0.09, v)) * 0.58));
  a = mix(a, 1.0, edgeM * 0.62);
  if (fRays > 0.5) a *= 1.0 - smoothstep(0.93, 1.0, v) * 0.28 * (1.0 - ray * 0.65);
  a = clamp(a, 0.0, 1.0);
  if (a < 0.999) a = 1.0 - sqrt(1.0 - a); // two-layer gossamer membrane
  diffuseColor.a *= a;
  // Subsurface water-scattered translucency + luminous silky rim scatter on thin colorful membranes
  float silkThin = (1.0 - a * 0.78) * (0.65 + 0.55 * smoothstep(0.28, 0.96, v));
  finGlow = col * (0.115 + 0.065 * (1.0 - ray) + 0.045 * ray * smoothstep(0.4, 0.95, v)) * silkThin;
}
if (fIsGlass > 0.5 && eGeo.x > 0.02 && acos(clamp(vEyeO.z, -1.0, 1.0)) > eGeo.x * 1.015) discard;
if (fIsEye > 0.5 && abs(vEye.w) > 0.5) {
  float thF = acos(clamp(vEyeO.z, -1.0, 1.0));
  if (thF > eGeo.x * 1.095) discard;
  vec2 q = vEye.xy;
  float rho = length(q);
  vec2 dir = q / max(rho, 1e-4);
  float rim = thF / max(eGeo.x, 0.05);
  vec2 fx = vEyeO.xy / max(sin(eGeo.x), 0.05);
  float lid = smoothstep(0.7, 1.02, rim);
  float rp = eParm.y * mix(1.0, 1.32, uPupil);
  float pk = eParm.x, pd;
  if (pk < 0.5) pd = rho - rp;
  else if (pk < 1.5) pd = rho - rp * (1.0 + 0.2 * smoothstep(0.1, 1.0, dir.x));
  else if (pk < 2.5) { vec2 e2 = vec2(rp * mix(0.3, 1.0, uPupil), rp * 1.25); pd = (length(q / e2) - 1.0) * e2.x; }
  else if (pk < 3.5) { vec2 e2 = vec2(rp * 1.22, rp * mix(0.64, 0.9, uPupil)); pd = (length(q / e2) - 1.0) * e2.y; }
  else {
    vec2 e2 = vec2(rp * 1.3, rp * 0.95);
    float el = (length(q / e2) - 1.0) * e2.y;
    float lobe = (length((q - vec2(0.0, rp * 0.8)) / vec2(rp * 0.95, rp * mix(1.3, 0.9, uPupil))) - 1.0) * rp + 0.07 * rp * cos(q.x / rp * 10.0);
    pd = max(el, -lobe);
  }
  float t = clamp((rho - rp) / max(1.0 - rp, 0.1), 0.0, 1.0);
  vec2 sd = dir + eGeo.z;
  float fib = fNoise(sd * 15.0 + t * 1.7) * 0.5 + fNoise(sd * 44.0 + 5.2 + t * 3.1) * 0.3 + fNoise(sd * 97.0 + 9.7 + t * 5.0) * 0.2;
  float mott = fNoise(q * 4.6 + eGeo.z * 3.0 + 7.3) * 0.6 + fNoise(q * 10.5 + 2.1) * 0.4;
  vec2 cg = q * 27.0 + eGeo.z;
  vec2 ci = floor(cg), cf = fract(cg) - 0.5;
  float ch = fHash(ci);
  vec2 co = (vec2(fHash(ci + 2.3), fHash(ci + 8.1)) - 0.5) * 0.7;
  float clod = 1.0 - smoothstep(0.3, 0.9, max(fwidth(cg.x), fwidth(cg.y)));
  float dens = clamp(0.2 + 1.3 * eGeo.w * smoothstep(-0.3, 0.9, q.y) + 0.3 * smoothstep(0.55, 1.0, t) + (mott - 0.5) * 0.8, 0.0, 0.96);
  float mel = (1.0 - smoothstep(0.14, 0.36 + 0.12 * ch, length(cf - co))) * step(1.0 - dens, ch);
  vec2 pg = q * 85.0 + eGeo.z * 2.0;
  float plod = 1.0 - smoothstep(0.3, 0.9, max(fwidth(pg.x), fwidth(pg.y)));
  float plate = fHash(floor(pg));
  float ang = atan(q.y, q.x);
  float radStroma = 0.5 + 0.5 * sin(ang * 42.0 + fib * 4.2);
  vec3 iris = mix(eIris2, eIris, smoothstep(0.04, 0.36, t));
  iris *= 0.64 + 0.18 * fib + 0.09 * radStroma * (1.0 - 0.5 * t) + 0.38 * (mott - 0.5);
  iris *= 1.0 + plod * (plate - 0.5) * 0.34;
  iris += eIris2 * 0.26 * plod * step(0.9, plate) * (1.0 - smoothstep(0.5, 1.0, t));
  iris = mix(iris, iris * 0.16, mel * clod * 0.85);
  iris *= 1.0 - (1.0 - clod) * dens * 0.22;
  iris *= 1.0 - eGeo.w * 0.88 * smoothstep(-0.05, 0.95, q.y);
  iris = mix(iris, iris * 0.24, smoothstep(0.80, 1.0, rho));
  float irisBright = smoothstep(0.04, 0.18, dot(eIris, vec3(0.2126, 0.7152, 0.0722)));
  float ring = exp(-pow((pd - 0.035) / 0.028, 2.0));
  iris = mix(iris, eIris2 * (1.1 + 0.2 * irisBright) + 0.025 * irisBright, ring * (0.32 + 0.42 * irisBright));
  float beyond = smoothstep(0.98, 1.07, rho);
  vec3 col = mix(iris, eGlobe * (0.75 + 0.5 * mott), beyond);
  float veil = eGeo.y * smoothstep(0.3, 0.62, abs(fx.x) + 0.12 * fx.y * fx.y);
  float pe = smoothstep(-0.014, 0.016, pd);
  vec3 lens = ePupil + vec3(0.004, 0.012, 0.02) * (1.0 - smoothstep(0.0, rp, rho));
  col = mix(lens, col, pe);
  col = mix(col, vec3(0.6, 0.64, 0.62) * (0.8 + 0.3 * mott), veil * 0.5);
  col *= 1.0 - 0.8 * lid * lid;
  col *= 1.0 - 0.25 * smoothstep(0.2, 1.0, fx.y);
  diffuseColor.rgb = col;
  float isIris = pe * (1.0 - beyond);
  eyeMetal = isIris * eParm.w * (1.0 - 0.7 * mel * clod) * (1.0 - 0.6 * lid) * (1.0 - 0.6 * veil);
  eyeRough = mix(0.05, 0.22 + 0.14 * fib + 0.2 * plod * (plate - 0.5), pe) + veil * 0.3;
  eyeShine = eParm.z * (1.0 - pe) * (1.0 - veil);
  eyePup = 1.0 - pe;
}
if (fIsGill > 0.5) {
  float gb = clamp(vEye.y, 0.0, 1.0), part = vEye.z;
  // Light pours deeper into the gill chamber as the operculum swings open
  float breathLight = smoothstep(0.0, 0.85, uBreath);
  float occ = mix(0.26, 1.08, breathLight);
  vec3 gcol;
  if (part < 1.5) {
    // ── HOLOBRANCH GILL ARCHES: cartilaginous arch rod + raker comb + feathery crimson filaments + secondary lamellae ──
    float fxi0 = vEye.x;
    float archId = floor(part * 37.0);
    // Subtle organic wave along living hydrated filament strands so they read as flexible feather combs
    float idApprox = floor(fxi0);
    float h0 = fHash(vec2(idApprox, archId));
    float sway = (0.12 * sin(gb * 8.5 + h0 * 6.283 + uBreathPhase * 0.5) + 0.06 * sin(fxi0 * 0.55 + gb * 4.0)) * smoothstep(0.18, 0.96, gb);
    float fxi = fxi0 + sway;
    float id = floor(fxi), fr = fract(fxi);
    float hsh = fHash(vec2(id, archId));
    float hsh2 = fHash(vec2(id + 19.3, archId + 7.1));
    // Lancet-shaped tapered feathery tips: each filament narrows cleanly to a point instead of a blocky rectangle
    float dCent = abs(fr - 0.5) * 2.0;
    float tipCap = 0.84 + 0.16 * hsh - 0.17 * pow(max(dCent, 1e-4), 1.55) * smoothstep(0.55, 0.98, gb);
    if (gb > tipCap) discard;
    float fw = fwidth(fxi);
    float lod = 1.0 - smoothstep(0.32, 0.96, fw);
    float lamLod = 1.0 - smoothstep(0.12, 0.52, fw);
    // Cylindrical 3D filament shaft cross-section + deep capillary inter-filament grooves
    float dCyl = clamp(dCent * 1.08, 0.0, 1.0);
    float cyl = sqrt(max(0.0, 1.0 - dCyl * dCyl));
    float gap = smoothstep(0.0, 0.24, fr) * (1.0 - smoothstep(0.76, 1.0, fr));
    float tuft = 0.84 + 0.28 * fNoise(vec2(id * 0.34 + archId, gb * 3.8));
    // Microscopic secondary respiratory lamellae (transverse capillary pleats across every primary filament)
    float lamWave = 0.5 + 0.5 * sin(gb * 295.0 + id * 2.13 + hsh2 * 6.283);
    float lamPleat = mix(1.0, 0.74 + 0.26 * lamWave, lamLod);
    // Biological blood-oxygen color gradient: deep venous burgundy base -> vivid arterial crimson -> glowing ruby tip
    vec3 venous = vec3(0.42, 0.018, 0.036);
    vec3 arterial = vec3(0.86, 0.048, 0.054);
    vec3 tipRuby = vec3(0.95, 0.135, 0.115);
    vec3 filCol = mix(venous, arterial, smoothstep(0.14, 0.48, gb));
    filCol = mix(filCol, tipRuby, smoothstep(0.62, 0.96, gb) * (0.65 + 0.35 * hsh2));
    // Rich capillary saturation variation & per-filament depth shading
    filCol *= (0.76 + 0.44 * hsh) * tuft * mix(1.0, 0.18 + 0.82 * gap * (0.72 + 0.28 * cyl), lod) * lamPleat;
    // Central bright arterial filament axis catching subtle blood sheen
    filCol += vec3(0.16, 0.018, 0.020) * (cyl * cyl * cyl) * smoothstep(0.22, 0.88, gb) * lod;
    // Bony/cartilaginous gill arch bar (gb = 0..0.18) with comb-like gill rakers at the inner edge (gb < 0.09)
    float archMask = 1.0 - smoothstep(0.11, 0.19, gb);
    float rakerTooth = smoothstep(0.24, 0.58, abs(fract(fxi0 * 0.38) - 0.5) * 2.0);
    float rakerZone = 1.0 - smoothstep(0.05, 0.11, gb);
    vec3 archCol = mix(vec3(0.76, 0.46, 0.44), vec3(0.92, 0.83, 0.76), 0.58 + 0.42 * rakerTooth);
    archCol *= 0.82 + 0.18 * (1.0 - rakerZone * (1.0 - rakerTooth));
    // Subtle capillary vessels crossing the arch into each filament base
    float vessel = smoothstep(0.55, 0.95, cyl) * smoothstep(0.07, 0.17, gb) * archMask;
    archCol = mix(archCol, vec3(0.62, 0.08, 0.09), vessel * 0.45 * lod);
    gcol = mix(filCol, archCol, archMask);
    // Tiered roof-tile depth occlusion: outer arch catches bright light, inner arches nest in deep rich shadow
    float tierShade = mix(1.04, 0.46, clamp(part, 0.0, 1.0));
    float rootAO = 0.36 + 0.64 * smoothstep(0.06, 0.72, gb);
    gcol *= tierShade * rootAO;
    // Per-pixel 3D filament & lamella bump height for crisp wet specular highlights!
    float archRidge = archMask * sin(clamp(gb / 0.18, 0.0, 1.0) * 3.1415926) * 0.65;
    float filRidge = (1.0 - archMask) * (cyl * 0.85 + lamWave * 0.22 * lamLod) * lod;
    gillH = (archRidge + filRidge) * 0.00095 * uL;
    // Translucent backlit arterial hemoglobin glow on oxygenated filament tips when exposed to water light
    finGlow = filCol * (0.20 + 0.16 * smoothstep(0.55, 0.95, gb)) * occ * tierShade * (1.0 - archMask);
    eyeMetal = 0.0;
    eyeRough = mix(0.22, 0.36, archMask) - 0.06 * cyl * (1.0 - archMask);
  } else if (part < 5.5) {
    // ── INNER OPERCULAR MUCOSA & DORSAL PSEUDOBRANCH ──
    float nLin = fNoise(vec2(vEye.x * 0.55, gb * 14.0)) * 0.65 + fNoise(vec2(vEye.x * 1.4, gb * 36.0)) * 0.35;
    vec3 pearly = vec3(0.76, 0.62, 0.60);
    vec3 vascMid = vec3(0.36, 0.07, 0.09);
    vec3 deepPocket = vec3(0.045, 0.008, 0.014);
    vec3 lin = mix(pearly, vascMid, smoothstep(0.04, 0.58, gb));
    lin = mix(lin, deepPocket, smoothstep(0.48, 0.96, gb));
    // Subtle crimson-rose pseudobranch vascular blush near the upper-anterior opercular lining
    float dPs = (gb - 0.34) / 0.22;
    float pseudo = exp(-dPs * dPs) * (1.0 - smoothstep(0.15, 0.55, vEye.w));
    lin = mix(lin, vec3(0.68, 0.12, 0.14), pseudo * 0.42);
    gcol = lin * (0.84 + 0.30 * nLin);
    gillH = (nLin - 0.5) * 0.00032 * uL;
    eyeMetal = 0.08 * (1.0 - smoothstep(0.0, 0.45, gb));
    eyeRough = 0.28;
  } else {
    // ── DEEP VASCULAR CHAMBER FLOOR & CLEITHRUM SHOULDER WALL ──
    float nCh = fNoise(vec2(vEye.x * 0.48, gb * 18.0)) * 0.6 + fNoise(vec2(vEye.x * 1.35, gb * 44.0)) * 0.4;
    vec3 rimWall = vec3(0.14, 0.032, 0.042);
    vec3 cavityDark = vec3(0.022, 0.005, 0.009);
    gcol = mix(rimWall, cavityDark, smoothstep(0.18, 0.85, gb)) * (0.82 + 0.34 * nCh);
    gillH = (nCh - 0.5) * 0.00022 * uL;
    eyeMetal = 0.0;
    eyeRough = 0.52;
  }
  diffuseColor.rgb = gcol * occ;
}
`;
const FRAG_PBR = /* glsl */ `
if (eyeMetal >= 0.0) { metalnessFactor = eyeMetal; roughnessFactor = eyeRough; }
if (fIsSkin > 0.5) {
  // Guanine stratum argenteum: flanks and opercula reflect underwater sky & deep blue; ganoin plates gleam like enamel
  float flank = smoothstep(0.12, 0.48, skHN);
  float redPigment = smoothstep(0.045, 0.24, diffuseColor.r - diffuseColor.g) * (1.0 - smoothstep(0.14, 0.48, diffuseColor.b));
  float ganoid = step(2.5, sKind) * (1.0 - step(3.5, sKind));
  metalnessFactor = clamp(metalnessFactor * mix(0.52, 1.15, flank) * (1.0 - 0.58 * redPigment) * (1.0 + skBody * (skHash.x - 0.5) * 0.55), 0.0, 1.0);
  roughnessFactor = clamp(roughnessFactor - ganoid * 0.12 + skBody * ((skHash.y - 0.5) * 0.15 + skCrease * 0.12) + (skMot - 0.5) * 0.10 + 0.04 * redPigment, 0.07, 1.0);
  if (skHeadUv.x >= 0.0) {
    float bone = 1.0 - smoothstep(0.05, 0.18, abs(skHeadCls - 0.25));
    roughnessFactor = clamp(roughnessFactor - bone * 0.08, 0.08, 1.0);
    metalnessFactor = clamp(metalnessFactor + bone * 0.06 * (0.35 + sSilver), 0.0, 1.0);
  }
}
if (fIsTag > 0.5) {
  // Dermal outgrowths are soft connective tissue under thin epidermis: beyond the root they carry no guanine
  // mirror and no scales – matte, slightly velvety flesh (a metallic flap reads as a strip of foil)
  float tg = smoothstep(0.0, 0.3, vFinW);
  metalnessFactor *= 1.0 - 0.95 * tg;
  roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.6), tg);
  // a free-standing sheet of skin is lit from both faces and scatters inside: never brighter than the flank it grew from
  diffuseColor.rgb *= 1.0 - 0.14 * tg;
}
if (fIsFin > 0.5) {
  // Bony collagenous fin rays carry crisper wet highlights than the silky inter-radial membrane
  roughnessFactor = clamp(roughnessFactor - finRay * 0.15, 0.12, 1.0);
}
if (fIsMouth > 0.5) {
  float stretchP = smoothstep(0.05, 0.8, vOpenF);
  if (fIsMouth < 1.5) {
    // Fleshy hydrated lips: zero metallic foil on the lip pad, supple biological tissue roughness that gleams when stretched
    metalnessFactor *= 1.0 - 0.96 * mouthFlesh;
    roughnessFactor = mix(roughnessFactor, clamp(0.34 - 0.09 * stretchP, 0.20, 0.48), mouthFlesh);
  } else if (fIsMouth < 2.5) {
    // Stretchy labial membrane: matte-silky wet skin, never a harsh chrome sheet
    metalnessFactor = 0.0;
    roughnessFactor = clamp(0.56 - 0.14 * stretchP, 0.36, 0.68);
  } else {
    // Oral mucosa & fleshy tongue: hydrated soft-tissue sheen
    metalnessFactor = 0.0;
    roughnessFactor = vEye.z > 0.5 ? 0.48 : 0.60;
  }
}
if (fIsCover > 0.5) {
  // Bony opercle plate carries extra pearlescent guanine luster; soft trailing sealing flap turns supple & non-metallic
  float plateBoost = (1.0 - coverMem) * sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926) * sin(clamp(vEye.y, 0.0, 1.0) * 3.1415926);
  metalnessFactor = clamp(metalnessFactor + plateBoost * (0.05 + 0.10 * sSilver), 0.0, 1.0) * (1.0 - 0.85 * smoothstep(0.25, 0.95, coverMem));
  roughnessFactor = clamp(roughnessFactor - plateBoost * 0.07 + smoothstep(0.25, 0.95, coverMem) * 0.16, 0.08, 1.0);
}
`;
const FRAG_EMIT = /* glsl */ `
totalEmissiveRadiance += finGlow;
if (eyeShine > 0.0) totalEmissiveRadiance += eShineC * eyeShine * 0.55 * pow(max(dot(normal, normalize(vViewPosition)), 0.0), 5.0);
// Subtle biological dermal subsurface scattering on thin backlit rims (fins & hydrated skin)
if ((fIsSkin > 0.5 || fIsFin > 0.5) && fIsGlass < 0.5 && fIsGill < 0.5) {
  float graz = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  float sss = pow(clamp(graz, 0.0, 1.0), 3.2) * (fIsFin > 0.5 ? 0.11 : 0.045 * (1.0 - 0.65 * metalnessFactor));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.06, 0.98, 0.90) * sss;
}
if (fIsTag > 0.5) {
  // thin cirri and lappets transmit light: the shaded side glows faintly with the tissue's own colour
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.97, 0.9) * 0.06 * smoothstep(0.05, 0.6, vFinW);
}
if (uCaustic > 0.0 && fIsGlass < 0.5 && fIsGill < 0.5) {
  vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  float cUp = smoothstep(-0.25, 0.7, nW.y);
  float ca = fishCaustic(vFishWorld.xz * 0.5 + vec2(vFishWorld.y * 0.1, 0.0), uClock * 0.65);
  totalEmissiveRadiance += diffuseColor.rgb * (uCaustic * cUp * ca) * (1.0 - 0.45 * metalnessFactor);
}
`;
const FRAG_IRID = /* glsl */ `
#ifdef USE_IRIDESCENCE
if (fIsSkin > 0.5) material.iridescenceThickness = clamp(material.iridescenceThickness * (0.8 + 0.45 * skMot) + skBody * (skHash.x - 0.5) * 105.0, 100.0, 900.0);
#endif
#ifdef USE_IRIDESCENCE
if (fIsTag > 0.5) material.iridescence *= 1.0 - smoothstep(0.0, 0.3, vFinW);
#endif
#ifdef USE_IRIDESCENCE
if (fIsMouth > 0.5 && fIsMouth < 1.5) material.iridescence *= 1.0 - 0.92 * mouthFlesh;
if (fIsCover > 0.5) {
  float opIri = (1.0 - smoothstep(0.2, 0.85, coverMem)) * sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926);
  material.iridescence = clamp(material.iridescence + opIri * (0.08 + 0.18 * sSilver), 0.0, 0.65);
  material.iridescenceThickness = clamp(material.iridescenceThickness + opIri * 110.0 * sin(vEye.y * 4.5 + vEye.x * 2.0), 140.0, 820.0);
}
#endif
#ifdef USE_CLEARCOAT
if (fIsTag > 0.5) material.clearcoat *= 1.0 - 0.6 * smoothstep(0.0, 0.3, vFinW);
if (fIsSkin > 0.5) {
  // the mucus film is thin and uneven: it pools in the scale pockets and thins over every plate, so the wet
  // highlight is a scatter of small glints – not the single hot spot of a varnished balloon
  material.clearcoat *= clamp(0.5 + 0.75 * skMot - skBody * skCrease * 0.55 + skBody * (skHash.x - 0.5) * 0.5, 0.0, 1.0);
  material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.1 + (skMot - 0.5) * 0.22 + skBody * (skHash.y - 0.5) * 0.24, 0.06, 1.0);
}
if (fIsMouth > 0.5 && fIsMouth < 1.5) {
  // Hydrated wet mucus film on fleshy lip cushions
  material.clearcoat = mix(material.clearcoat, 0.46 + 0.16 * smoothstep(0.0, 0.8, vOpenF), mouthFlesh);
  material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.22, mouthFlesh);
}
#endif
if (fIsEye > 0.5) material.specularColor *= 1.0 - 0.85 * eyePup;
`;
const FRAG_GLASS = /* glsl */ `
if (fIsGlass > 0.5) outgoingLight *= mix(0.12, 1.0, smoothstep(0.1, 0.55, abs(dot(normal, normalize(vViewPosition)))));
if (fIsGlass > 0.5) diffuseColor.a = clamp(max(diffuseColor.a, dot(outgoingLight, vec3(0.3, 0.5, 0.2)) * 1.3), 0.0, 1.0);
`;
const FRAG_MAP = /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, fIsSkin > 0.5 ? fishWarp( vMapUv ) : vMapUv );
  fMapP = sampledDiffuseColor.rgb;
  diffuseColor *= sampledDiffuseColor;
#endif
`;
const FRAG_REVEAL = /* glsl */ `
if (uReveal < 0.999) {
  vec3 rq = vFishWorld - uRevealC;
  float rn = fNoise(rq.xy * 7.0 + rq.z * 2.3) * 0.62 + fNoise(rq.zy * 19.0 + 4.1) * 0.38;
  float front = uReveal * 1.45 - length(rq) / max(uRevealR, 1e-3) - rn * 0.34;
  if (front < 0.0) discard;
  float seam = 1.0 - smoothstep(0.0, 0.09, front);
  totalEmissiveRadiance += uRevealCol * seam * 3.4 + uRevealCol * 0.35 * (1.0 - smoothstep(0.0, 0.5, front)) * (1.0 - uReveal);
}
`;
const black = new THREE.Color(0, 0, 0);
/** Patch a standard/physical material with the fish deformation + integument pipeline */
export function patchMaterial(
  mat: THREE.Material, u: FishUniforms, fin?: FinLook,
  opt: { joint?: Joint; eye?: EyeLook; skin?: SkinLook; glass?: boolean; glassAp?: number; gill?: boolean; mouth?: number; cover?: boolean; turn?: EyeTurn; cutSockets?: boolean; tag?: boolean } = {},
) {
  const j = opt.joint, e = opt.eye, k = opt.skin, tr = opt.turn;
  const hand = tr ? (new THREE.Vector3().crossVectors(tr.ax, tr.ay).dot(tr.az) >= 0 ? 1 : -1) : 1;
  const fu = {
    fRays: { value: fin?.rays ?? 0 },
    fIncise: { value: fin?.incise ?? 0 },
    fMembrane: { value: fin?.membrane ?? 1 },
    fEdgeW: { value: fin?.edgeW ?? 0 },
    fSpots: { value: fin?.spots ?? 0 },
    fFray: { value: fin?.fray ?? 0 },
    fPattern: { value: fin?.pattern ?? 0 },
    fRoot: { value: fin?.root ?? 0 },
    fOcel: { value: fin?.ocel ?? new THREE.Vector4(0, 0, 0, 0) }, fLivA: { value: fin?.livA ?? new THREE.Vector4(0, 0, 0, 0) }, fLivB: { value: fin?.livB ?? new THREE.Vector4(0, 0, 0, 0) }, fLivC: { value: fin?.livC ?? new THREE.Vector4(0, 0, 0.5, 0) }, fPig: { value: fin?.pig ?? new THREE.Color('#14110f') },
    fOcelCol: { value: fin?.ocelCol ?? black },
    fOcelRing: { value: fin?.ocelRing ?? black },
    fIsFin: { value: fin ? 1 : 0 },
    fIsEye: { value: e ? 1 : 0 },
    fIsGlass: { value: opt.glass ? 1 : 0 },
    fBase: { value: fin?.base ?? black },
    fMid: { value: fin?.mid ?? black },
    fTip: { value: fin?.tip ?? black },
    fEdge: { value: fin?.edge ?? e?.globe ?? black },
    fSpotCol: { value: fin?.spotCol ?? black },
    fMark: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.range ?? new THREE.Vector4(0, 0, 0, 1)) },
    fMarkCol: { value: Array.from({ length: 3 }, (_, i) => fin?.marks[i]?.color ?? black) },
    eIris: { value: e?.iris ?? black },
    eIris2: { value: e?.iris2 ?? black },
    ePupil: { value: e?.pupil ?? black },
    eGlobe: { value: e?.globe ?? black },
    eParm: { value: e?.parm ?? new THREE.Vector4(0, 0.4, 0, 0.5) },
    eGeo: { value: e?.geo ?? new THREE.Vector4(opt.glassAp ?? 0, 0, 0, 0.4) },
    eShineC: { value: e?.shine ?? black },
    fIsGill: { value: opt.gill ? 1 : 0 },
    fIsMouth: { value: opt.mouth ?? 0 },
    fIsCover: { value: opt.cover ? 1 : 0 },
    fIsTag: { value: opt.tag ? 1 : 0 },
    eC: { value: tr?.c ?? new THREE.Vector3() },
    eAx: { value: tr?.ax ?? new THREE.Vector3(1, 0, 0) },
    eAy: { value: tr?.ay ?? new THREE.Vector3(0, 1, 0) },
    eAz: { value: tr?.az ?? new THREE.Vector3(0, 0, 1) },
    eRot: { value: new THREE.Vector3(tr ? 1 : 0, tr?.gain ?? 0, hand) },
    fIsSkin: { value: k ? 1 : 0 },
    sN: { value: k?.n ?? 40 },
    sRows: { value: k?.rows ?? 12 },
    sKind: { value: k?.kind ?? 0 },
    sBump: { value: k?.bump ?? 0 },
    sHead0: { value: k?.head0 ?? 0.2 },
    sHead1: { value: k?.head1 ?? 0.3 },
    sEdge: { value: k?.edge ?? black },
    sEdgeA: { value: k?.edgeA ?? 0 },
    sSilver: { value: k?.silver ?? 0 },
    sSpeck: { value: k?.speck ?? 0 },
    sMottle: { value: k?.mottle ?? 0 },
    sAspect: { value: k?.aspect ?? 0.3 },
    sGirthA: { value: k?.girth ?? new Array(16).fill(k?.aspect ?? 0.3) },
    sTexBump: { value: k?.texBump ?? 0 },
    sBumpTex: { value: k?.bumpTex ?? null },
    sHeadOn: { value: k?.headMap ? 1 : 0 },
    sHeadTex: { value: k?.headMap ?? null },
    sHeadU: { value: new THREE.Vector2(k?.headU0 ?? 0, k?.headU1 ?? 0) },
    sHeadK: { value: new THREE.Vector2(k?.headK.x ?? 1, k?.headK.y ?? 1) },
    sHeadScaleK: { value: k?.headScaleK ?? 1.6 },
    jKind: { value: j?.kind ?? 0 },
    jP: { value: j?.pivot ?? new THREE.Vector3() },
    jA: { value: (j?.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
    jB: { value: (j?.axis2 ?? new THREE.Vector3(1, 0, 0)).clone().normalize() },
    jAmp: { value: j?.amp ?? 0 },
    jAmp2: { value: j?.amp2 ?? 0 },
    jFreq: { value: j?.freq ?? 5 },
    jPh: { value: j?.phase ?? 0 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, fu);
    const cut = opt.cutSockets ? '#define FISH_SOCKET_CUT\n' : '';
    shader.vertexShader = cut + VERT_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_DEFORM)
      .replace('#include <begin_vertex>', 'vec3 transformed = fishP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFishWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = cut + FRAG_HEAD + shader.fragmentShader
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n' + FRAG_MAIN)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + FRAG_PBR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (fIsSkin > 0.5 || fIsFin > 0.5 || fIsMouth > 0.5 || fIsGill > 0.5) { normal = fishBump(-vViewPosition, normal, skH + finH + mouthH + gillH); if (fIsSkin > 0.5) normal = fishHeadNormal(-vViewPosition, normal); }')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nif (fIsSkin > 0.5 || fIsFin > 0.5 || fIsMouth > 0.5 || fIsGill > 0.5) clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.65));\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_EMIT + FRAG_REVEAL)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + FRAG_IRID)
      .replace('#include <opaque_fragment>', FRAG_GLASS + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => opt.cutSockets ? 'fish-v26-socket' : 'fish-v26';
  return mat;
}
/** make sure a geometry carries the custom attributes */
export function ensureAttrs(g: THREE.BufferGeometry, jaw = 0, flap = 0, side = 0) {
  const n = g.getAttribute('position').count;
  if (!g.getAttribute('aJaw')) g.setAttribute('aJaw', new THREE.BufferAttribute(new Float32Array(n).fill(jaw), 1));
  if (!g.getAttribute('aFlap')) g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(n).fill(flap), 1));
  if (!g.getAttribute('aSide')) g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(n).fill(side), 1));
  if (!g.getAttribute('aGill')) g.setAttribute('aGill', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('aPlastic')) g.setAttribute('aPlastic', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aFin')) g.setAttribute('aFin', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aEye')) g.setAttribute('aEye', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAnc')) g.setAttribute('aAnc', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncPl')) g.setAttribute('aAncPl', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  if (!g.getAttribute('aAncW')) g.setAttribute('aAncW', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
