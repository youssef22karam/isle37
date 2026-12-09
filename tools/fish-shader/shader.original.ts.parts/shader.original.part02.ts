      vec2 cuv = vec2(fScaleC.x / sN, vFishUv.y < 0.5 ? hc * 0.5 : 1.0 - hc * 0.5);
      vec3 mapC = textureGrad(map, fishWarp(cuv), dFdx(vMapUv), dFdy(vMapUv)).rgb;
      float kLock = body * 0.46 * smoothstep(6.0, 14.0, sRows) * (1.0 - fIsFin) * smoothstep(0.2, 0.7, sc.x);
      alb = mix(alb, alb / max(fMapP, vec3(0.03)) * mapC, kLock);
    }
    #endif
    float crease = 1.0 - smoothstep(0.0, 0.42, sc.x);
    float dorsW = 1.0 - smoothstep(0.12, 0.62, hN);
    alb *= 1.0 - body * crease * (0.13 + 0.10 * dorsW);
    alb = mix(alb, sEdge, body * sEdgeA * (1.0 - smoothstep(0.05, 0.38, sc.x)));
    // melanophores gather in the scale pockets of the back and upper flank: the dark net every scaled fish wears
    alb *= 1.0 - body * dorsW * (1.0 - sEdgeA) * 0.26 * (1.0 - smoothstep(0.04, 0.55, sc.x));
    // every scale is its own plate of pigment and guanine: tone and hue differ from neighbour to neighbour
    alb *= 1.0 + body * (sc.z - 0.5) * 0.17;
    alb *= 1.0 + body * (vec3(sc.w, 0.5, 1.0 - sc.w) - 0.5) * 0.085;
    alb *= 1.0 + body * 0.07 * smoothstep(0.55, 1.0, sc.x) * smoothstep(-0.3, 0.4, fScaleQ.x);
    // Guanine rim shimmer near the posterior free scale margin
    float guanRim = smoothstep(0.56, 0.78, sc.y) * (1.0 - smoothstep(0.80, 0.98, sc.y)) * smoothstep(-0.15, 0.55, fScaleQ.x);
    alb += body * sSilver * 0.065 * guanRim;
    alb *= 1.0 - sm * (1.0 - lod) * 0.08;
    // Scale micro-architecture: concentric circuli + posterior radii + ctenoid comb serrations
    float fineLod = 1.0 - smoothstep(0.07, 0.38, gfw);
    float circuli = (0.5 + 0.5 * sin(sc.y * 46.0)) * fineLod;
    float postField = smoothstep(-0.05, 0.45, fScaleQ.x) * (1.0 - crease);
    float angQ = atan(fScaleQ.y, max(fScaleQ.x + 0.25, 0.05));
    float radii = (1.0 - smoothstep(0.0, 0.18, abs(sin(angQ * 7.0)))) * postField * fineLod;
    float ctenii = (sKind > 1.5 && sKind < 2.5)
      ? (0.5 + 0.5 * sin(fScaleQ.y * 36.0 + fScaleQ.x * 12.0)) * smoothstep(0.52, 0.85, sc.y) * postField * fineLod
      : 0.0;
    float micro = 0.032 * circuli - 0.045 * radii + 0.038 * ctenii;
    skH += body * (sc.x + micro + (sc.w - 0.5) * 0.2 * sc.x) * sBump * 0.05 * uL / sN;
    // Procedural lateral-line sensory canal tubules along the trunk flank
    if (fIsFin < 0.5 && s > sHead0 && s < 0.985) {
      float tLat = clamp((s - sHead0) / max(0.985 - sHead0, 0.1), 0.0, 1.0);
      float hLat = mix(0.34, 0.50, pow(tLat, 1.18));
      float dLat = abs(hN - hLat) * sRows;
      if (dLat < 0.62) {
        float inRow = 1.0 - smoothstep(0.28, 0.58, dLat);
        float tub = exp(-pow(fScaleQ.y * 5.2, 2.0)) * smoothstep(-0.35, 0.05, fScaleQ.x) * (1.0 - smoothstep(0.32, 0.58, fScaleQ.x));
        float poreP = exp(-dot(fScaleQ - vec2(0.38, 0.0), fScaleQ - vec2(0.38, 0.0)) * 38.0);
        skH += body * inRow * (tub * 0.24 - poreP * 0.34) * sBump * 0.038 * uL / sN;
        alb *= 1.0 - body * inRow * poreP * 0.16;
        alb += body * inRow * tub * (0.025 + 0.035 * sSilver);
      }
    }
    skBody = body; skCrease = crease; skHash = sc.zw;
  } else {
    bool denticles = sKind > 3.5 && sKind < 4.5;
    vec2 dg = iso * (denticles ? 540.0 : 360.0);
    float dfw = max(fwidth(dg.x), fwidth(dg.y));
    float dlAlb = 1.0 - smoothstep(0.25, 0.75, dfw);
    float dlBump = 1.0 - smoothstep(0.10, 0.30, dfw);
    float dn = fNoise(dg);
    if (denticles) {
      vec2 dDia = vec2(dg.x + dg.y, dg.x - dg.y) * 0.7071;
      float dRij = (0.5 + 0.5 * sin(dDia.x * 3.14159)) * (0.5 + 0.5 * sin(dDia.y * 3.14159));
      dn = mix(dn, dRij, 0.48);
      skH += dlBump * (dn - 0.5) * sBump * 0.00025 * uL;
      alb *= 1.0 + dlAlb * (dn - 0.5) * 0.034;
    } else {
      skH += dlBump * (dn - 0.5) * sBump * 0.00030 * uL;
      alb *= 1.0 + dlAlb * (dn - 0.5) * 0.044;
      // Naked skin is a mosaic too: polygonal bony scutes with a central boss (boxfishes, armoured fishes), pebbled
      // papillae (frogfishes, stonefishes) or the fine polygonal epidermal ridges of smooth-skinned fishes.
      float warty = step(0.2, sMottle), bony = step(4.5, sKind) * (1.0 - warty);
      float cfq = bony > 0.5 ? 46.0 : (warty > 0.5 ? 118.0 : 230.0);
      vec2 cg = iso * cfq + (vec2(fNoise(iso * 19.0), fNoise(iso * 19.0 + 7.7)) - 0.5) * (bony > 0.5 ? 0.35 : 1.1);
      float cl = 1.0 - smoothstep(0.3, 0.9, max(fwidth(cg.x), fwidth(cg.y)));
      if (cl > 0.001) {
        vec3 ce = skCell(cg);
        float seam = 1.0 - smoothstep(0.02, bony > 0.5 ? 0.13 : 0.32, ce.y - ce.x);
        float dome = 1.0 - smoothstep(0.0, 0.6, ce.x);
        float amp = bony > 0.5 ? 0.0012 : (warty > 0.5 ? 0.00085 : 0.0003);
        float soft = 1.0 - 0.6 * head;
        skH += cl * soft * (dome * (bony > 0.5 ? 0.35 : 0.7) - seam * 0.65) * amp * clamp(sBump, 0.5, 1.6) * uL;
        alb *= 1.0 - cl * soft * seam * (bony > 0.5 ? 0.24 : (warty > 0.5 ? 0.17 : 0.085));
        alb *= 1.0 + cl * soft * (ce.z - 0.5) * (bony > 0.5 ? 0.13 : (warty > 0.5 ? 0.12 : 0.05));
        alb *= 1.0 + cl * soft * dome * (bony > 0.5 ? 0.07 : (warty > 0.5 ? 0.09 : 0.0));
        skBody = cl * soft * (bony > 0.5 ? 0.8 : (warty > 0.5 ? 0.6 : 0.25));
        skCrease = seam; skHash = vec2(ce.z, fract(ce.z * 7.31));
      }
    }
  }
  // Batoid pectoral wing radialia (subtle internal cartilaginous fin-ray striations toward the wing margins)
  if (uWing > 0.0 && fIsFin < 0.5) {
    float wingSpan = smoothstep(0.28, 0.62, hN) * (1.0 - smoothstep(0.96, 1.0, hN));
    float wingChord = smoothstep(0.03, 0.12, s) * (1.0 - smoothstep(0.52, 0.68, s));
    float wEnv = wingSpan * wingChord;
    if (wEnv > 0.001) {
      float radCoord = (s * 72.0 - hN * 14.0);
      float radLod = 1.0 - smoothstep(0.25, 0.85, fwidth(radCoord));
      float radWave = 0.5 + 0.5 * cos(radCoord * 6.2831853);
      skH += wEnv * radLod * (radWave - 0.5) * 0.00026 * uL;
      alb *= 1.0 + wEnv * radLod * (radWave - 0.5) * 0.024;
    }
  }
  float bodyBumpW = 1.0;
  if (sHeadOn > 0.5 && fIsFin < 0.5) {
    float hu = (s - sHeadU.x) / max(sHeadU.y - sHeadU.x, 1e-4);
    if (hu > 0.001 && hu < 0.999) {
      float hv = vFishUv.y < 0.5 ? vFishUv.y * 2.0 : (1.0 - vFishUv.y) * 2.0;
      vec2 huv = vec2(hu, hv);
      vec4 hm = texture2D(sHeadTex, huv);
      float envH = smoothstep(0.0, 0.05, hu) * (1.0 - smoothstep(0.93, 1.0, hu));
      if (sKind < 4.5) bodyBumpW = 1.0 - 0.94 * envH;
      skHeadUv = huv;
      // Smooth, subtle cranial bone relief under living wet skin (never mechanical panel trenches)
      skHeadGrad = (hm.rg * 2.0 - 1.0) * 0.76 * sHeadK * envH;
      skHeadCls = hm.a;
      alb *= 1.0 - (0.5 - hm.b) * 0.18 * envH;
      // Subtle opercular guanine sheen over dermal cheek & opercular plates
      float opPlate = (1.0 - smoothstep(0.04, 0.18, abs(hm.a - 0.25))) * envH;
      alb += opPlate * sSilver * 0.032 * smoothstep(0.18, 0.75, hN);
      if (sKind > 0.5 && sKind < 3.5 && hm.a < 0.16) {
        vec2 g2 = vec2(s * sN * sHeadScaleK, hN * sRows * sHeadScaleK);
        float g2fw = max(fwidth(g2.x), fwidth(g2.y));
        float lod2 = 1.0 - smoothstep(0.28, 0.82, g2fw);
        vec4 sc2 = fishScales(g2, sKind);
        float hw2 = clamp((0.16 - hm.a) / 0.16, 0.0, 1.0) * envH * lod2;
        skH += hw2 * sc2.x * sBump * 0.028 * uL / (sN * sHeadScaleK);
        alb *= 1.0 - hw2 * (1.0 - smoothstep(0.0, 0.42, sc2.x)) * 0.08;
        alb = mix(alb, sEdge, hw2 * sEdgeA * (1.0 - smoothstep(0.06, 0.38, sc2.x)));
        alb *= 1.0 + hw2 * (sc2.z - 0.5) * 0.055;
      }
    }
  }
  skH += (texture2D(sBumpTex, vFishUv).x - 0.5) * sTexBump * bodyBumpW * uL;
  // Soften scales & cranial bone bump smoothly onto fleshy lip pads and thin opercular sealing margins
  if (fIsMouth > 0.5 && fIsMouth < 1.5) {
    mouthFlesh = smoothstep(0.06, 0.54, vEye.y);
    skH *= 1.0 - 0.92 * mouthFlesh;
    skBody *= 1.0 - 0.96 * mouthFlesh;
    skHeadGrad *= 1.0 - 0.88 * mouthFlesh;
  }
  if (fIsCover > 0.5) {
    coverMem = clamp(vEye.w, 0.0, 1.0);
    // Smooth pearlescent opercular plate sheen + delicate translucent vascular blush at the flexible trailing flap
    float plateMid = sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926) * sin(clamp(vEye.y, 0.0, 1.0) * 3.1415926);
    float opLuster = plateMid * (0.045 + 0.095 * sSilver) * (1.0 - 0.7 * coverMem);
    alb += vec3(0.86, 0.95, 0.96) * opLuster;
    // Soft dark crevice occlusion along the rolled opercular rim and subtle vascular translucency in the thin sealing flap
    float skinLum = dot(alb, vec3(0.2126, 0.7152, 0.0722));
    float memEdge = smoothstep(0.22, 0.96, coverMem);
    vec3 memBlush = mix(vec3(0.32, 0.07, 0.09), vec3(0.74, 0.24, 0.24), smoothstep(0.05, 0.55, skinLum));
    alb = mix(alb, mix(alb * 0.86, memBlush, 0.30 * (0.28 + 0.72 * skinLum)), memEdge * 0.72);
    // Fine radial branchiostegal / opercular membrane striae on the trailing flap
    float flapStr = fNoise(vec2(vEye.x * 58.0, vEye.y * 16.0)) * 0.6 + fNoise(vec2(vEye.x * 135.0, vEye.y * 34.0)) * 0.4;
    skH *= 1.0 - 0.82 * memEdge;
    skH += memEdge * (flapStr - 0.5) * 0.00028 * uL;
    skBody *= 1.0 - 0.9 * memEdge;
    // Translucent water-backlit rim glow through the thin posterior opercular sealing membrane
    finGlow += mix(alb, memBlush, 0.45) * memEdge * (0.045 + 0.075 * smoothstep(0.1, 0.9, uBreath));
  }
  diffuseColor.rgb = alb;
}
// ── ULTRA-REALISTIC FLESHY, STRETCHY MOUTH TISSUE (LIPS, LABIAL WEBS, MUCOSA) ──
if (fIsMouth > 0.5) {
  float stretch = smoothstep(0.04, 0.82, vOpenF);
  float baseLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float darkFish = 1.0 - smoothstep(0.04, 0.24, baseLum);
  if (fIsMouth < 1.5) {
    // 1. FLESHY ELASTIC LIPS: plump rolled cushion, dynamic compression creases that smooth out as tissue stretches
    float uArc = vEye.x;
    float eCross = clamp(vEye.y, 0.0, 1.0);
    float fleshy = clamp(vEye.z, 0.0, 1.0);
    float pad = smoothstep(0.08, 0.52, eCross);
    float rollCrest = sin(clamp((eCross - 0.08) / 0.86, 0.0, 1.0) * 3.1415926);
    float innerRoll = smoothstep(0.56, 0.98, eCross);
    // Compression wrinkles perpendicular to the oral rim: strong when closed, smoothly pull taut as mouth opens!
    float relax = 1.0 - 0.74 * stretch;
    vec2 lCoord = vec2(uArc * (46.0 + 34.0 * fleshy), eCross * 10.5);
    float wLod = 1.0 - smoothstep(0.28, 0.92, max(fwidth(lCoord.x), fwidth(lCoord.y)));
    float n1 = fNoise(lCoord + vec2(0.0, vEye.w * 3.1));
    float n2 = fNoise(lCoord * 2.45 + vec2(7.3, 4.1));
    float creaseWave = 0.5 + 0.5 * sin(uArc * (82.0 + 48.0 * fleshy) + n1 * 4.4);
    float microGrain = fNoise(vec2(uArc * 165.0, eCross * 36.0)) * 0.6 + fNoise(vec2(uArc * 320.0, eCross * 72.0)) * 0.4;
    // Labial sulcus groove separating head skin from the fleshy lip roll
    float dSulc = (eCross - 0.13) / 0.095;
    float sulcus = exp(-dSulc * dSulc) * (1.0 - 0.45 * stretch) * (1.0 - 0.65 * smoothstep(0.7, 1.0, uArc));
    // Soft tactile micro-papillae on plump benthic/grazing lips
    float papilla = smoothstep(0.35, 0.9, fleshy) * (n2 - 0.5) * rollCrest;
    mouthH = (
      (creaseWave - 0.5) * 0.00058 * relax * rollCrest * (0.45 + 0.75 * fleshy)
      + (microGrain - 0.5) * 0.00024 * pad
      + papilla * 0.00048
      - sulcus * 0.00062 * (0.4 + 0.6 * fleshy)
    ) * wLod * uL;
    // Living mucosal color transition: subtle labial sulcus depth + warm hydrated vascularity along inner lip edge
    vec3 warmVasc = mix(vec3(0.76, 0.36, 0.35), vec3(0.24, 0.10, 0.12), darkFish);
    diffuseColor.rgb *= 1.0 - sulcus * (0.14 + 0.14 * fleshy);
    diffuseColor.rgb *= 1.0 - (1.0 - creaseWave) * 0.08 * relax * rollCrest * wLod * (0.4 + 0.6 * fleshy);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.92, warmVasc, 0.46), innerRoll * (0.35 + 0.45 * fleshy));
    // Subtle hydrated dermis warmth when lip stretches thin
    diffuseColor.rgb *= 1.0 + vec3(0.05, -0.015, -0.018) * stretch * rollCrest * (1.0 - 0.7 * darkFish);
    // Vascular subsurface scatter along the plump wet lip rim
    finGlow += mix(diffuseColor.rgb, warmVasc, 0.55) * rollCrest * (0.032 + 0.055 * stretch) * (1.0 - 0.72 * darkFish);
  } else if (fIsMouth < 2.5) {
    // 2. STRETCHY LABIAL WEBS & PREMAXILLARY PROTRUSION MEMBRANE: elastic accordion pleats -> taut translucent skin
    float uW = vEye.x, vW = vEye.y, fleshy = clamp(vEye.z, 0.0, 1.0);
    float mid = sin(clamp(vW, 0.0, 1.0) * 3.1415926);
    float pleatRelax = 1.0 - 0.68 * stretch;
    // Longitudinal tension fibers + folding accordion pleats
    float foldWave = 0.5 + 0.5 * sin(vW * 34.0 + fNoise(vec2(uW * 18.0, vW * 12.0)) * 3.2);
    float fiber = fNoise(vec2(uW * 26.0, vW * 95.0)) * 0.65 + fNoise(vec2(uW * 64.0, vW * 190.0)) * 0.35;
    float wLod = 1.0 - smoothstep(0.25, 0.9, max(fwidth(uW * 30.0), fwidth(vW * 45.0)));
    mouthH = ((foldWave - 0.5) * 0.00065 * pleatRelax * mid + (fiber - 0.5) * 0.00026) * wLod * uL;
    // Fine dermal capillary tint & darkening in the folded corner
    vec3 bloodTint = mix(vec3(0.72, 0.22, 0.24), vec3(0.18, 0.05, 0.07), darkFish);
    float edgeAO = 0.55 + 0.45 * smoothstep(0.0, 0.65, 1.0 - uW);
    diffuseColor.rgb *= edgeAO * (0.86 + 0.18 * fiber - 0.14 * (1.0 - foldWave) * pleatRelax);
    diffuseColor.rgb = mix(diffuseColor.rgb, bloodTint, (0.24 + 0.28 * stretch) * mid * (0.4 + 0.6 * fleshy));
    // Translucent elastic membrane glows warmly with hemoglobin backlighting as it stretches thin!
    float thin = mid * (0.28 + 0.72 * stretch) * (1.0 - 0.72 * darkFish);
    finGlow += mix(diffuseColor.rgb, bloodTint * 1.25, 0.65) * thin * 0.13;
  } else {
    // 3. ORAL CAVITY MUCOSA, PALATAL RUGAE, ORAL VALVES & FLESHY TONGUE
    float uO = vEye.x, vO = vEye.y, isTongue = vEye.z;
    float muc = fNoise(vec2(uO * 56.0, vO * 68.0)) * 0.58 + fNoise(vec2(uO * 145.0, vO * 165.0)) * 0.42;
    float rugae = 0.5 + 0.5 * sin((isTongue > 0.5 ? vO * 52.0 : uO * 36.0) + muc * 3.0);
    float oLod = 1.0 - smoothstep(0.3, 0.95, max(fwidth(uO * 45.0), fwidth(vO * 45.0)));
    mouthH = ((muc - 0.5) * 0.00038 + (rugae - 0.5) * (isTongue > 0.5 ? 0.00042 : 0.00028)) * oLod * uL;
    diffuseColor.rgb *= 0.88 + 0.20 * muc - 0.07 * (1.0 - rugae) * oLod;
    if (isTongue > 0.5) {
      vec3 tongueGlow = mix(vec3(0.66, 0.24, 0.26), vec3(0.14, 0.04, 0.06), darkFish);
      finGlow += tongueGlow * 0.035 * (1.0 - vO) * (0.25 + 0.75 * stretch);
    }
  }
}
if (fIsFin > 0.5) {
  float u = vFin.x;
  float v = clamp(vFin.y, 0.0, 1.0);
  float finKind = vFin.z; // 1 = median, 2 = paired/wing, 3 = caudal
  vec3 skin = diffuseColor.rgb;
  vec3 col = v < 0.5 ? mix(fBase, fMid, smoothstep(0.0, 0.5, v)) : mix(fMid, fTip, smoothstep(0.5, 1.0, v));
  float rx = u * fRays;
  float rid = floor(rx);
  float ray = 0.0;
  float root = fRoot > 0.001 ? 1.0 - smoothstep(0.0, fRoot, v) : 0.0;
  root = pow(root, 0.85);
  if (fRays > 0.5) {
    // EXACT PHASE ALIGNMENT: 3D finShell ridges and 3D spines sit at fract(rx) == 0.5 -> dRay = 0 at ray centre, 1 mid-membrane!
    float dRay = abs(fract(rx) - 0.5) * 2.0;
    float rLod = 1.0 - smoothstep(0.32, 1.15, fwidth(rx));
    bool isCaudal = finKind > 2.5;
    // Marginal leading-edge rays (anterior ray on median/paired fins; both dorsal & ventral outer principal rays on caudal)
    bool isLead = (rid < 0.5) || (isCaudal && rid > fRays - 1.5);
    bool canBranch = !isLead && (fIncise < 0.36) && (fRays > 3.5);
    // C1-smooth primary shaft + 1->2->4 dichotomous lepidotrichia branching toward the distal margin
    float stemFade = canBranch ? (1.0 - 0.72 * smoothstep(0.38, 0.68, v)) : (1.0 - 0.25 * smoothstep(0.65, 1.0, v));
    float w1 = isLead ? 0.22 : mix(0.16, 0.075, smoothstep(0.0, 0.75, v));
    float ray1 = (1.0 - smoothstep(0.0, w1, dRay * dRay)) * stemFade;
    float rayB = 0.0;
    if (canBranch) {
      float split1 = 0.28 * smoothstep(0.32, 0.76, v);
      float db1 = dRay - split1;
      float br1 = (1.0 - smoothstep(0.0, 0.036, db1 * db1)) * smoothstep(0.30, 0.50, v) * (1.0 - 0.52 * smoothstep(0.68, 0.90, v));
      float split2 = 0.135 * smoothstep(0.60, 0.96, v);
      float db2 = abs(db1) - split2;
      float br2 = (1.0 - smoothstep(0.0, 0.015, db2 * db2)) * smoothstep(0.58, 0.78, v);
      // 3rd-order gossamer silk ray bifurcation on lush show wings (rosetails, halfmoons, dumbo ears)
      float split3 = 0.068 * smoothstep(0.76, 1.0, v);
      float db3 = abs(db2) - split3;
      float br3 = fRays > 24.0 ? (1.0 - smoothstep(0.0, 0.006, db3 * db3)) * smoothstep(0.74, 0.92, v) * 0.62 : 0.0;
      rayB = max(max(br1 * 0.88, br2 * 0.74), br3);
    }
    // Delicate distal actinotrichia collagen fibrils near the soft margin
    float actino = (!isLead && fIncise < 0.3)
      ? (0.5 + 0.5 * cos(rx * 6.2831853 * 4.0)) * smoothstep(0.74, 0.96, v) * rLod * 0.30
      : 0.0;
    ray = clamp(max(ray1, rayB) + actino * (1.0 - ray1), 0.0, 1.0);
    finRay = ray * rLod;
    // Lepidotrichia bony hemi-segment joints along soft rays (spines are solid unsegmented shafts)
    float segFreq = isCaudal ? 58.0 : 50.0;
    float segWave = 0.5 + 0.5 * cos(v * segFreq + fHash(vec2(rid, 3.0)) * 6.2831);
    float segMask = (isLead || fIncise > 0.42) ? 0.15 : smoothstep(0.18, 0.36, v);
    float joints = 1.0 - 0.13 * segMask * (1.0 - smoothstep(0.08, 0.38, segWave)) * rLod;
    // Analytical world-space 3D ray & membrane pleat relief for per-pixel specular highlights
    float catenary = 0.5 + 0.5 * cos(6.2831853 * (rx - 0.5));
    float rayRelief = (ray1 * 1.0 + rayB * 0.62 + catenary * 0.24) * smoothstep(0.02, 0.14, v) * (1.0 - 0.32 * smoothstep(0.85, 1.0, v));
    finH = rLod * (1.0 - root * 0.5) * (rayRelief * joints) * (0.0012 * uL / max(sqrt(fRays * 0.08), 0.65));

    if (fPattern > 0.5) {
      float pat = 0.0;
      float sdP = fLivB.w;
      if (fPattern < 2.5) {
        vec2 g = vec2(u * fSpots * 2.2, v * fSpots);
        g += (vec2(fNoise(g * 0.8), fNoise(g * 0.8 + 13.7)) - 0.5) * 0.22;
        vec2 id = floor(g); vec2 f = fract(g) - 0.5;
        float h = fHash(id);
        vec2 o = (vec2(fHash(id + 3.1), fHash(id + 7.7)) - 0.5) * 0.55;
        float dd = length(f + o) * (0.94 + 0.12 * fNoise(g * 4.0));
        float rr = 0.12 + 0.16 * h;
        pat = (1.0 - smoothstep(rr - 0.05, rr + 0.03, dd)) * step(0.28, h);
        if (fPattern > 1.5) pat *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, rr * 0.45, dd));
      } else if (fPattern < 3.5) {
        // bands are built ray by ray: every inter-ray space carries its own dash, offset and width
        float gidB = floor(rx + 0.5); float band = pow(v, 0.9) * fSpots + 0.05 * sin(u * 9.0 + sdP) + 0.09 * (fNoise(vec2(u * 11.0, v * 8.0)) - 0.5) + (fHash(vec2(gidB, 5.0 + sdP)) - 0.5) * 0.30; float bwB = 0.13 + 0.09 * fHash(vec2(gidB, floor(band) + 2.0)); pat = (1.0 - smoothstep(bwB - 0.06, bwB + 0.06, abs(fract(band) - 0.5))) * (0.55 + 0.45 * smoothstep(0.0, 0.45, dRay)) * (0.7 + 0.3 * fNoise(vec2(rx * 2.0, v * 30.0)));
      } else if (fPattern < 4.5) {
        vec2 g = vec2(u * fSpots * 2.0, v * fSpots);
        vec2 id = floor(g); vec2 f = fract(g);
        float f1 = 9.0, f2 = 9.0;
        for (int yy = -1; yy <= 1; yy++) for (int xx = -1; xx <= 1; xx++) {
          vec2 o = vec2(float(xx), float(yy));
          float dd = length(o + vec2(fHash(id + o), fHash(id + o + 5.3)) * 0.85 - f);
          if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) { f2 = dd; }
        }
        pat = 1.0 - smoothstep(0.04, 0.12, f2 - f1);
      } else if (fPattern < 5.5) {
        // Ray-aligned chromatophore dashes sitting along the true ray shaft (dRay -> 0)
        float along = fract(v * fSpots + fHash(vec2(rid, 1.0)));
        pat = (1.0 - smoothstep(0.14, 0.28, abs(along - 0.5))) * (1.0 - smoothstep(0.12, 0.52, dRay));
      } else if (fPattern < 6.5) {
        // 6: MOSAIC (Guppy stained-glass / blue-grass leopard-laced irregular patches fanning along rays)
        vec2 gp = vec2(u * max(6.0, fSpots * 0.62) + sdP, pow(v, 0.85) * max(4.0, fSpots * 0.36));
        vec2 wp = gp + (vec2(fNoise(gp * 1.4), fNoise(gp * 1.4 + 9.2)) - 0.5) * 0.85;
        float m1 = fNoise(wp * 2.2) * 0.62 + fNoise(wp * 4.8 + 4.3) * 0.38;
        float blot = smoothstep(0.46, 0.60, m1) * smoothstep(0.12, 0.32, v);
        float rim = smoothstep(0.42, 0.49, m1) * (1.0 - smoothstep(0.55, 0.64, m1));
        col = mix(col, fTip * 1.12, blot * 0.45);
        pat = clamp(blot * 0.78 + rim * 0.95, 0.0, 1.0);
      } else if (fPattern < 7.5) {
        // 7: MARBLE (Koi / Galaxy / Watercolor swirling pigment clouds across silky membranes)
        vec2 mp = vec2(u * 4.8 + sdP, v * 3.6 - sdP * 0.7);
        vec2 qm = vec2(fNoise(mp), fNoise(mp + vec2(5.2, 1.3)));
        float swirl = fNoise(mp * 1.9 + qm * 2.6) * 0.68 + fNoise(mp * 4.2 - qm * 1.8) * 0.32;
        pat = smoothstep(0.45, 0.62, swirl) * (0.72 + 0.28 * smoothstep(0.15, 0.85, v));
      } else if (fPattern < 8.5) {
        // 8: SUNBURST (Show Betta radiant metallic rays shooting outward from the fin base into flame tips)
        float rayStreak = (ray1 * 0.95 + rayB * 0.75) * (1.0 - 0.25 * smoothstep(0.68, 1.0, v));
        float burst = smoothstep(0.04, 0.28, v) * (1.0 - 0.48 * smoothstep(0.55, 0.98, v + 0.16 * (fNoise(vec2(rx * 0.8 + sdP, 2.0)) - 0.5)));
        float gleam = 0.65 + 0.35 * fNoise(vec2(rid * 1.7 + sdP, v * 8.0));
        col = mix(col, fSpotCol * 1.15, clamp(rayStreak * (0.48 + 0.52 * burst) * gleam, 0.0, 1.0));
        pat = clamp(rayStreak * burst * 0.88, 0.0, 1.0);
      } else if (fPattern < 9.5) {
        // 9: BUTTERFLY (Show Betta / Killifish concentric feathery multi-band halo zones)
        float waveV = v + 0.055 * (fNoise(vec2(u * max(8.0, fRays * 0.55) + sdP, v * 5.0)) - 0.5) + 0.025 * sin(rx * 3.14159);
        float innerBand = smoothstep(0.32, 0.44, waveV) * (1.0 - smoothstep(0.62, 0.72, waveV));
        float outerRing = smoothstep(0.68, 0.77, waveV) * (1.0 - smoothstep(0.84, 0.91, waveV));
        col = mix(col, fMid, innerBand * 0.78);
        pat = clamp(outerRing * 0.95 + innerBand * 0.25 * (1.0 - dRay), 0.0, 1.0);
      } else {
        // 10: LACE (Cobra / Snakeskin shimmering fine filigree web across translucent silk)
        vec2 lp = vec2(u * max(14.0, fSpots * 1.15) + sdP, v * max(8.0, fSpots * 0.65));
        float nL = fNoise(lp * 1.35) * 0.6 + fNoise(lp * 2.9 + 5.1) * 0.4;
        float iso = 1.0 - smoothstep(0.025, 0.095, abs(nL - 0.5));
        float crossL = 1.0 - smoothstep(0.03, 0.11, abs(fract(v * max(6.0, fSpots * 0.45) + 0.35 * sin(rx * 1.8 + sdP)) - 0.5));
        pat = clamp(max(iso * 0.92, crossL * 0.55 * (0.4 + 0.6 * dRay)), 0.0, 1.0);
      }
      // pigment cells follow organic chromatophore density rather than solid decals
      float rayMod = (fPattern > 7.5 && fPattern < 8.5) ? 1.0 : (0.8 + 0.2 * smoothstep(0.0, 0.4, dRay));
      col = mix(col, fSpotCol, clamp(pat, 0.0, 1.0) * (0.68 + 0.22 * fNoise(vec2(rx * 1.7, v * 21.0))) * rayMod);
    }
    col *= 1.0 + (fNoise(vec2(u * 118.0, v * 155.0)) - 0.5) * 0.06; // ── living livery: pigment is laid down by chromatophores that follow the rays (engine/tailgen.ts) ──
    float lsd = fLivB.w; { // pigment drifts along the rays: streaks and soft clouds, never one flat fill
    float st1 = fNoise(vec2(u * fRays * 0.9 + lsd, v * 2.6 + lsd * 1.7)); float st2 = fNoise(vec2(u * fRays * 3.1 - lsd, v * 7.0 + lsd)); float cloud = fNoise(vec2(u * 5.0 + lsd * 2.3, v * 3.2 - lsd)); col *= 1.0 + ((st1 - 0.5) * 0.55 + (st2 - 0.5) * 0.25 + (cloud - 0.5) * 0.5) * fLivA.y * 0.85; // rows of membrane spots, staggered from one inter-ray space to the next (no ruler-drawn bands)
    if (fLivC.x > 0.5) { float gid = floor(rx + 0.5); float stag = (fHash(vec2(gid, 7.0 + lsd)) - 0.5) * 0.36 + 0.12 * sin(u * 8.0 + lsd); float bv = pow(v, 0.85) * fLivC.x + stag; float bw = 0.15 + 0.11 * fHash(vec2(gid, floor(bv) + lsd)); float arc = (1.0 - smoothstep(bw - 0.07, bw + 0.06, abs(fract(bv) - 0.5))) * smoothstep(0.10, 0.24, v) * (1.0 - 0.6 * smoothstep(0.86, 1.0, v)); arc *= (0.45 + 0.55 * smoothstep(0.05, 0.5, dRay)) * (0.6 + 0.4 * fNoise(vec2(rx * 2.0 + lsd, v * 34.0))); arc *= step(0.12, fHash(vec2(gid + 31.0, floor(bv) + lsd))); col = mix(col, fPig, clamp(arc * fLivC.y, 0.0, 1.0)); } // the mid-lateral body stripe runs on through the central caudal rays
    if (isCaudal && fLivA.w > 0.001) { float sw = 0.085 + 0.03 * fNoise(vec2(v * 6.0, lsd)); float stp = exp(-pow((u - fLivC.z) / sw, 2.0)) * (1.0 - smoothstep(0.45, 0.98, v)); col = mix(col, fPig, stp * fLivA.w); } // dusky leading edges (both caudal lobes, the anterior rays of other fins)
    if (fLivA.z > 0.001) { float lobeU = isCaudal ? abs(u - 0.5) * 2.0 : 1.0 - u; float ew = 0.10 + 0.05 * fNoise(vec2(v * 5.0 + lsd, 3.0)); float le = smoothstep(1.0 - ew * 2.2, 1.0 - ew * 0.4, lobeU) * smoothstep(0.08, 0.3, v); col = mix(col, fPig, le * fLivA.z * 0.85); } // dark submarginal band, pale distal edge
    if (fLivB.x > 0.001) { float vv = v + 0.05 * (fNoise(vec2(u * fRays * 0.6 + lsd, 1.0)) - 0.5); float sub = smoothstep(0.66, 0.80, vv) * (1.0 - smoothstep(0.90, 0.965, vv)); col = mix(col, fPig, sub * fLivB.x * 0.8); col = mix(col, col * 1.25 + 0.08, smoothstep(0.93, 0.985, vv) * fLivB.x * 0.6); } // crescent across the fin base
    if (fLivB.y > 0.001) { float bb = 1.0 - smoothstep(0.17, 0.36 + 0.06 * fNoise(vec2(u * 7.0, lsd)), v); col = mix(col, fPig, bb * fLivB.y * 0.75); } // melanophores lining the ray shafts, or pale rays in a pigmented membrane
    float rp = ray1 * (0.55 + 0.45 * fNoise(vec2(rid + lsd, v * 9.0))); col = fLivA.x >= 0.0 ? mix(col, fPig, rp * fLivA.x * 0.7) : mix(col, col * 1.28 + 0.05, rp * -fLivA.x); }
    for (int i = 0; i < 3; i++) {
      vec4 m = fMark[i];
      if (m.y > m.x) {
        float zone = smoothstep(m.x - 0.016, m.x + 0.01, v) * (1.0 - smoothstep(m.y - 0.01, m.y + 0.016, v));
        zone *= smoothstep(m.z - 0.025, m.z + 0.01, u) * (1.0 - smoothstep(m.w - 0.01, m.w + 0.025, u));
        col = mix(col, fMarkCol[i], zone * 0.94);
      }
    }
    // Translucent collagenous rays catch pearlescent light, while shallow membrane grooves carry subtle shadow
    float groove = (1.0 - ray) * (0.5 - 0.5 * cos(6.2831853 * (rx - 0.5))) * rLod;
    col *= 1.0 - groove * 0.085;
    vec3 rayTint = mix(col * 1.10 + vec3(0.024, 0.026, 0.022), col * 0.90, 1.0 - joints);
    col = mix(col, rayTint, ray * mix(0.24, 0.44, rLod));

    // Anatomically accurate catenary membrane scalloping BETWEEN rays (zero cut on ray shafts or leading struts!)
    if (!isLead) {
      float gapId = floor(rx + 0.5);
      float jag = fHash(vec2(gapId, 11.0));
      float jag2 = fHash(vec2(gapId, 23.0));
      // Subtle perciform spine-membrane asymmetry: attaches high behind spine i, dips slightly deeper before spine i+1
      float sgn = fract(rx) - 0.5;
      float asym = fIncise > 0.18 ? clamp(dRay + 0.14 * sgn * (1.0 - dRay), 0.0, 1.0) : dRay;
      float arch = pow(sin(clamp(asym, 0.0, 1.0) * 1.5707963), mix(1.55, 1.15, clamp(fIncise, 0.0, 1.0)));
      float baseScallop = isCaudal ? 0.012 : 0.022;
      // Crowntail / frayed display wings carve deep crisp crescent arches between protruding ray shafts
      float crownCut = fFray > 0.32 ? pow(clamp((fFray - 0.25) / 0.75, 0.0, 1.0), 1.15) * 0.26 * (1.0 - smoothstep(0.0, 0.22, 1.0 - dRay)) : 0.0;
      float effInc = max(fIncise * 0.84, baseScallop + fFray * 0.10 + crownCut);
      float notch = arch * (effInc * (0.80 + 0.30 * jag2) + fFray * 0.09 * jag * jag);
      if (v > 1.0 - notch) discard; // a used fin: membranes split between rays, the margin is nibbled and worn
      if (fLivB.z > 0.001) { if (fHash(vec2(gapId, 41.0 + lsd)) < fLivB.z * 0.4) { float depth = (0.08 + 0.42 * fHash(vec2(gapId, 57.0 + lsd))) * (0.4 + 0.6 * fLivB.z); float tt = (v - (1.0 - depth)) / depth; if (tt > 0.0 && (1.0 - dRay) < 0.6 * pow(tt, 0.75)) discard; } float er = fNoise(vec2(rx * 0.55 + lsd, lsd * 3.0)); float bite = smoothstep(0.6, 0.9, er) * 0.075 * fLivB.z + 0.02 * fLivB.z * fNoise(vec2(rx * 2.3, lsd)); if (v > 1.0 - bite) discard; } }
  } else {
    // Cartilaginous fins (sharks, rays, adipose): dense internal elastoidin ceratotrichia fiber grain
    float cera = fNoise(vec2(u * 85.0, v * 210.0)) * 0.6 + (0.5 + 0.5 * sin(u * 260.0)) * 0.4;
    col *= 0.96 + 0.055 * cera;
    finH = (1.0 - root) * (cera - 0.5) * 0.00018 * uL * smoothstep(0.1, 0.5, v); // dusky tips and trailing margins of shark fins
