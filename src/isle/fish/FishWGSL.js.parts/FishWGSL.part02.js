{ let sw_ = (diffuseColor.rgb) * (1.0 - sulcus * (0.14 + 0.14 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = (diffuseColor.rgb) * (1.0 - (1.0 - creaseWave) * 0.08 * relax * rollCrest * wLod * (0.4 + 0.6 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.92, warmVasc, 0.46), innerRoll * (0.35 + 0.45 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = (diffuseColor.rgb) * (1.0 + vec3f(0.05, -0.015, -0.018) * stretch * rollCrest * (1.0 - 0.7 * darkFish)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
finGlow += mix(diffuseColor.rgb, warmVasc, 0.55) * rollCrest * (0.032 + 0.055 * stretch) * (1.0 - 0.72 * darkFish);
} else if (mat.fIsMouth < 2.5) {
var uW: f32 = vEye.x; var vW: f32 = vEye.y; var fleshy: f32 = clamp(vEye.z, 0.0, 1.0);
var mid: f32 = sin(clamp(vW, 0.0, 1.0) * 3.1415926);
var pleatRelax: f32 = 1.0 - 0.68 * stretch;
var foldWave: f32 = 0.5 + 0.5 * sin(vW * 34.0 + fNoise(vec2f(uW * 18.0, vW * 12.0)) * 3.2);
var fiber: f32 = fNoise(vec2f(uW * 26.0, vW * 95.0)) * 0.65 + fNoise(vec2f(uW * 64.0, vW * 190.0)) * 0.35;
var wLod: f32 = 1.0 - smoothstep(0.25, 0.9, max(fwidth(uW * 30.0), fwidth(vW * 45.0)));
mouthH = ((foldWave - 0.5) * 0.00065 * pleatRelax * mid + (fiber - 0.5) * 0.00026) * wLod * mat.uL;
var bloodTint: vec3f = mix(vec3f(0.72, 0.22, 0.24), vec3f(0.18, 0.05, 0.07), darkFish);
var edgeAO: f32 = 0.55 + 0.45 * smoothstep(0.0, 0.65, 1.0 - uW);
{ let sw_ = (diffuseColor.rgb) * (edgeAO * (0.86 + 0.18 * fiber - 0.14 * (1.0 - foldWave) * pleatRelax)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
{ let sw_ = mix(diffuseColor.rgb, bloodTint, (0.24 + 0.28 * stretch) * mid * (0.4 + 0.6 * fleshy)); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var thin: f32 = mid * (0.28 + 0.72 * stretch) * (1.0 - 0.72 * darkFish);
finGlow += mix(diffuseColor.rgb, bloodTint * 1.25, 0.65) * thin * 0.13;
} else {
var uO: f32 = vEye.x; var vO: f32 = vEye.y; var isTongue: f32 = vEye.z;
var muc: f32 = fNoise(vec2f(uO * 56.0, vO * 68.0)) * 0.58 + fNoise(vec2f(uO * 145.0, vO * 165.0)) * 0.42;
var rugae: f32 = 0.5 + 0.5 * sin((select(uO * 36.0, vO * 52.0, isTongue > 0.5)) + muc * 3.0);
var oLod: f32 = 1.0 - smoothstep(0.3, 0.95, max(fwidth(uO * 45.0), fwidth(vO * 45.0)));
mouthH = ((muc - 0.5) * 0.00038 + (rugae - 0.5) * (select(0.00028, 0.00042, isTongue > 0.5))) * oLod * mat.uL;
{ let sw_ = (diffuseColor.rgb) * (0.88 + 0.20 * muc - 0.07 * (1.0 - rugae) * oLod); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
if (isTongue > 0.5) {
var tongueGlow: vec3f = mix(vec3f(0.66, 0.24, 0.26), vec3f(0.14, 0.04, 0.06), darkFish);
finGlow += tongueGlow * 0.035 * (1.0 - vO) * (0.25 + 0.75 * stretch);
}
}
}
if (mat.fIsFin > 0.5) {
var u: f32 = vFin.x;
var v: f32 = clamp(vFin.y, 0.0, 1.0);
var finKind: f32 = vFin.z;
var skin: vec3f = diffuseColor.rgb;
var col: vec3f = select(mix(mat.fMid, mat.fTip, smoothstep(0.5, 1.0, v)), mix(mat.fBase, mat.fMid, smoothstep(0.0, 0.5, v)), v < 0.5);
var rx: f32 = u * mat.fRays;
var rid: f32 = floor(rx);
var ray: f32 = 0.0;
var root: f32 = select(0.0, 1.0 - smoothstep(0.0, mat.fRoot, v), mat.fRoot > 0.001);
root = pow(root, 0.85);
if (mat.fRays > 0.5) {
var dRay: f32 = abs(fract(rx) - 0.5) * 2.0;
var rLod: f32 = 1.0 - smoothstep(0.32, 1.15, fwidth(rx));
var isCaudal: bool = finKind > 2.5;
var isLead: bool = (rid < 0.5) || (isCaudal && rid > mat.fRays - 1.5);
var canBranch: bool = !isLead && (mat.fIncise < 0.36) && (mat.fRays > 3.5);
var stemFade: f32 = select((1.0 - 0.25 * smoothstep(0.65, 1.0, v)), (1.0 - 0.72 * smoothstep(0.38, 0.68, v)), canBranch);
var w1: f32 = select(mix(0.16, 0.075, smoothstep(0.0, 0.75, v)), 0.22, isLead);
var ray1: f32 = (1.0 - smoothstep(0.0, w1, dRay * dRay)) * stemFade;
var rayB: f32 = 0.0;
if (canBranch) {
var split1: f32 = 0.28 * smoothstep(0.32, 0.76, v);
var db1: f32 = dRay - split1;
var br1: f32 = (1.0 - smoothstep(0.0, 0.036, db1 * db1)) * smoothstep(0.30, 0.50, v) * (1.0 - 0.52 * smoothstep(0.68, 0.90, v));
var split2: f32 = 0.135 * smoothstep(0.60, 0.96, v);
var db2: f32 = abs(db1) - split2;
var br2: f32 = (1.0 - smoothstep(0.0, 0.015, db2 * db2)) * smoothstep(0.58, 0.78, v);
var split3: f32 = 0.068 * smoothstep(0.76, 1.0, v);
var db3: f32 = abs(db2) - split3;
var br3: f32 = select(0.0, (1.0 - smoothstep(0.0, 0.006, db3 * db3)) * smoothstep(0.74, 0.92, v) * 0.62, mat.fRays > 24.0);
rayB = max(max(br1 * 0.88, br2 * 0.74), br3);
}
var actino: f32 = select(0.0, (0.5 + 0.5 * cos(rx * 6.2831853 * 4.0)) * smoothstep(0.74, 0.96, v) * rLod * 0.30, (!isLead && mat.fIncise < 0.3));
ray = clamp(max(ray1, rayB) + actino * (1.0 - ray1), 0.0, 1.0);
finRay = ray * rLod;
var segFreq: f32 = select(50.0, 58.0, isCaudal);
var segWave: f32 = 0.5 + 0.5 * cos(v * segFreq + fHash(vec2f(rid, 3.0)) * 6.2831);
var segMask: f32 = select(smoothstep(0.18, 0.36, v), 0.15, (isLead || mat.fIncise > 0.42));
var joints: f32 = 1.0 - 0.13 * segMask * (1.0 - smoothstep(0.08, 0.38, segWave)) * rLod;
var catenary: f32 = 0.5 + 0.5 * cos(6.2831853 * (rx - 0.5));
var rayRelief: f32 = (ray1 * 1.0 + rayB * 0.62 + catenary * 0.24) * smoothstep(0.02, 0.14, v) * (1.0 - 0.32 * smoothstep(0.85, 1.0, v));
finH = rLod * (1.0 - root * 0.5) * (rayRelief * joints) * (0.0012 * mat.uL / max(sqrt(mat.fRays * 0.08), 0.65));
if (mat.fPattern > 0.5) {
var pat: f32 = 0.0;
var sdP: f32 = mat.fLivB.w;
if (mat.fPattern < 2.5) {
var g: vec2f = vec2f(u * mat.fSpots * 2.2, v * mat.fSpots);
g += (vec2f(fNoise(g * 0.8), fNoise(g * 0.8 + 13.7)) - 0.5) * 0.22;
var id: vec2f = floor(g);
var f: vec2f = fract(g) - 0.5;
var h: f32 = fHash(id);
var o: vec2f = (vec2f(fHash(id + 3.1), fHash(id + 7.7)) - 0.5) * 0.55;
var dd: f32 = length(f + o) * (0.94 + 0.12 * fNoise(g * 4.0));
var rr: f32 = 0.12 + 0.16 * h;
pat = (1.0 - smoothstep(rr - 0.05, rr + 0.03, dd)) * step(0.28, h);
if (mat.fPattern > 1.5) { pat *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, rr * 0.45, dd)); }
} else if (mat.fPattern < 3.5) {
var gidB: f32 = floor(rx + 0.5);
var band: f32 = pow(v, 0.9) * mat.fSpots + 0.05 * sin(u * 9.0 + sdP) + 0.09 * (fNoise(vec2f(u * 11.0, v * 8.0)) - 0.5) + (fHash(vec2f(gidB, 5.0 + sdP)) - 0.5) * 0.30;
var bwB: f32 = 0.13 + 0.09 * fHash(vec2f(gidB, floor(band) + 2.0));
pat = (1.0 - smoothstep(bwB - 0.06, bwB + 0.06, abs(fract(band) - 0.5))) * (0.55 + 0.45 * smoothstep(0.0, 0.45, dRay)) * (0.7 + 0.3 * fNoise(vec2f(rx * 2.0, v * 30.0)));
} else if (mat.fPattern < 4.5) {
var g: vec2f = vec2f(u * mat.fSpots * 2.0, v * mat.fSpots);
var id: vec2f = floor(g);
var f: vec2f = fract(g);
var f1: f32 = 9.0; var f2: f32 = 9.0;
for (var yy: i32 = -1; yy <= 1; yy++) { for (var xx: i32 = -1; xx <= 1; xx++) {
var o: vec2f = vec2f(f32(xx), f32(yy));
var dd: f32 = length(o + vec2f(fHash(id + o), fHash(id + o + 5.3)) * 0.85 - f);
if (dd < f1) {
f2 = f1;
f1 = dd;
} else if (dd < f2) {
f2 = dd;
}
} }
pat = 1.0 - smoothstep(0.04, 0.12, f2 - f1);
} else if (mat.fPattern < 5.5) {
var along: f32 = fract(v * mat.fSpots + fHash(vec2f(rid, 1.0)));
pat = (1.0 - smoothstep(0.14, 0.28, abs(along - 0.5))) * (1.0 - smoothstep(0.12, 0.52, dRay));
} else if (mat.fPattern < 6.5) {
var gp: vec2f = vec2f(u * max(6.0, mat.fSpots * 0.62) + sdP, pow(v, 0.85) * max(4.0, mat.fSpots * 0.36));
var wp: vec2f = gp + (vec2f(fNoise(gp * 1.4), fNoise(gp * 1.4 + 9.2)) - 0.5) * 0.85;
var m1: f32 = fNoise(wp * 2.2) * 0.62 + fNoise(wp * 4.8 + 4.3) * 0.38;
var blot: f32 = smoothstep(0.46, 0.60, m1) * smoothstep(0.12, 0.32, v);
var rim: f32 = smoothstep(0.42, 0.49, m1) * (1.0 - smoothstep(0.55, 0.64, m1));
col = mix(col, mat.fTip * 1.12, blot * 0.45);
pat = clamp(blot * 0.78 + rim * 0.95, 0.0, 1.0);
} else if (mat.fPattern < 7.5) {
var mp: vec2f = vec2f(u * 4.8 + sdP, v * 3.6 - sdP * 0.7);
var qm: vec2f = vec2f(fNoise(mp), fNoise(mp + vec2f(5.2, 1.3)));
var swirl: f32 = fNoise(mp * 1.9 + qm * 2.6) * 0.68 + fNoise(mp * 4.2 - qm * 1.8) * 0.32;
pat = smoothstep(0.45, 0.62, swirl) * (0.72 + 0.28 * smoothstep(0.15, 0.85, v));
} else if (mat.fPattern < 8.5) {
var rayStreak: f32 = (ray1 * 0.95 + rayB * 0.75) * (1.0 - 0.25 * smoothstep(0.68, 1.0, v));
var burst: f32 = smoothstep(0.04, 0.28, v) * (1.0 - 0.48 * smoothstep(0.55, 0.98, v + 0.16 * (fNoise(vec2f(rx * 0.8 + sdP, 2.0)) - 0.5)));
var gleam: f32 = 0.65 + 0.35 * fNoise(vec2f(rid * 1.7 + sdP, v * 8.0));
col = mix(col, mat.fSpotCol * 1.15, clamp(rayStreak * (0.48 + 0.52 * burst) * gleam, 0.0, 1.0));
pat = clamp(rayStreak * burst * 0.88, 0.0, 1.0);
} else if (mat.fPattern < 9.5) {
var waveV: f32 = v + 0.055 * (fNoise(vec2f(u * max(8.0, mat.fRays * 0.55) + sdP, v * 5.0)) - 0.5) + 0.025 * sin(rx * 3.14159);
var innerBand: f32 = smoothstep(0.32, 0.44, waveV) * (1.0 - smoothstep(0.62, 0.72, waveV));
var outerRing: f32 = smoothstep(0.68, 0.77, waveV) * (1.0 - smoothstep(0.84, 0.91, waveV));
col = mix(col, mat.fMid, innerBand * 0.78);
pat = clamp(outerRing * 0.95 + innerBand * 0.25 * (1.0 - dRay), 0.0, 1.0);
} else {
var lp: vec2f = vec2f(u * max(14.0, mat.fSpots * 1.15) + sdP, v * max(8.0, mat.fSpots * 0.65));
var nL: f32 = fNoise(lp * 1.35) * 0.6 + fNoise(lp * 2.9 + 5.1) * 0.4;
var iso: f32 = 1.0 - smoothstep(0.025, 0.095, abs(nL - 0.5));
var crossL: f32 = 1.0 - smoothstep(0.03, 0.11, abs(fract(v * max(6.0, mat.fSpots * 0.45) + 0.35 * sin(rx * 1.8 + sdP)) - 0.5));
pat = clamp(max(iso * 0.92, crossL * 0.55 * (0.4 + 0.6 * dRay)), 0.0, 1.0);
}
var rayMod: f32 = select((0.8 + 0.2 * smoothstep(0.0, 0.4, dRay)), 1.0, (mat.fPattern > 7.5 && mat.fPattern < 8.5));
col = mix(col, mat.fSpotCol, clamp(pat, 0.0, 1.0) * (0.68 + 0.22 * fNoise(vec2f(rx * 1.7, v * 21.0))) * rayMod);
}
col *= 1.0 + (fNoise(vec2f(u * 118.0, v * 155.0)) - 0.5) * 0.06;
var lsd: f32 = mat.fLivB.w;
{
var st1: f32 = fNoise(vec2f(u * mat.fRays * 0.9 + lsd, v * 2.6 + lsd * 1.7));
var st2: f32 = fNoise(vec2f(u * mat.fRays * 3.1 - lsd, v * 7.0 + lsd));
var cloud: f32 = fNoise(vec2f(u * 5.0 + lsd * 2.3, v * 3.2 - lsd));
col *= 1.0 + ((st1 - 0.5) * 0.55 + (st2 - 0.5) * 0.25 + (cloud - 0.5) * 0.5) * mat.fLivA.y * 0.85;
if (mat.fLivC.x > 0.5) {
var gid: f32 = floor(rx + 0.5);
var stag: f32 = (fHash(vec2f(gid, 7.0 + lsd)) - 0.5) * 0.36 + 0.12 * sin(u * 8.0 + lsd);
var bv: f32 = pow(v, 0.85) * mat.fLivC.x + stag;
var bw: f32 = 0.15 + 0.11 * fHash(vec2f(gid, floor(bv) + lsd));
var arc: f32 = (1.0 - smoothstep(bw - 0.07, bw + 0.06, abs(fract(bv) - 0.5))) * smoothstep(0.10, 0.24, v) * (1.0 - 0.6 * smoothstep(0.86, 1.0, v));
arc *= (0.45 + 0.55 * smoothstep(0.05, 0.5, dRay)) * (0.6 + 0.4 * fNoise(vec2f(rx * 2.0 + lsd, v * 34.0)));
arc *= step(0.12, fHash(vec2f(gid + 31.0, floor(bv) + lsd)));
col = mix(col, mat.fPig, clamp(arc * mat.fLivC.y, 0.0, 1.0));
}
if (isCaudal && mat.fLivA.w > 0.001) {
var sw: f32 = 0.085 + 0.03 * fNoise(vec2f(v * 6.0, lsd));
var stp: f32 = exp(-pow((u - mat.fLivC.z) / sw, 2.0)) * (1.0 - smoothstep(0.45, 0.98, v));
col = mix(col, mat.fPig, stp * mat.fLivA.w);
}
if (mat.fLivA.z > 0.001) {
var lobeU: f32 = select(1.0 - u, abs(u - 0.5) * 2.0, isCaudal);
var ew: f32 = 0.10 + 0.05 * fNoise(vec2f(v * 5.0 + lsd, 3.0));
var le: f32 = smoothstep(1.0 - ew * 2.2, 1.0 - ew * 0.4, lobeU) * smoothstep(0.08, 0.3, v);
col = mix(col, mat.fPig, le * mat.fLivA.z * 0.85);
}
if (mat.fLivB.x > 0.001) {
var vv: f32 = v + 0.05 * (fNoise(vec2f(u * mat.fRays * 0.6 + lsd, 1.0)) - 0.5);
var sub: f32 = smoothstep(0.66, 0.80, vv) * (1.0 - smoothstep(0.90, 0.965, vv));
col = mix(col, mat.fPig, sub * mat.fLivB.x * 0.8);
col = mix(col, col * 1.25 + 0.08, smoothstep(0.93, 0.985, vv) * mat.fLivB.x * 0.6);
}
if (mat.fLivB.y > 0.001) {
var bb: f32 = 1.0 - smoothstep(0.17, 0.36 + 0.06 * fNoise(vec2f(u * 7.0, lsd)), v);
col = mix(col, mat.fPig, bb * mat.fLivB.y * 0.75);
}
var rp: f32 = ray1 * (0.55 + 0.45 * fNoise(vec2f(rid + lsd, v * 9.0)));
col = select(mix(col, col * 1.28 + 0.05, rp * -mat.fLivA.x), mix(col, mat.fPig, rp * mat.fLivA.x * 0.7), mat.fLivA.x >= 0.0);
}
for (var i: i32 = 0; i < 3; i++) {
var m: vec4f = mat.fMark[i];
if (m.y > m.x) {
var zone: f32 = smoothstep(m.x - 0.016, m.x + 0.01, v) * (1.0 - smoothstep(m.y - 0.01, m.y + 0.016, v));
zone *= smoothstep(m.z - 0.025, m.z + 0.01, u) * (1.0 - smoothstep(m.w - 0.01, m.w + 0.025, u));
col = mix(col, mat.fMarkCol[i].rgb, zone * 0.94);
}
}
var groove: f32 = (1.0 - ray) * (0.5 - 0.5 * cos(6.2831853 * (rx - 0.5))) * rLod;
col *= 1.0 - groove * 0.085;
var rayTint: vec3f = mix(col * 1.10 + vec3f(0.024, 0.026, 0.022), col * 0.90, 1.0 - joints);
col = mix(col, rayTint, ray * mix(0.24, 0.44, rLod));
if (!isLead) {
var gapId: f32 = floor(rx + 0.5);
var jag: f32 = fHash(vec2f(gapId, 11.0));
var jag2: f32 = fHash(vec2f(gapId, 23.0));
var sgn: f32 = fract(rx) - 0.5;
var asym: f32 = select(dRay, clamp(dRay + 0.14 * sgn * (1.0 - dRay), 0.0, 1.0), mat.fIncise > 0.18);
var arch: f32 = pow(sin(clamp(asym, 0.0, 1.0) * 1.5707963), mix(1.55, 1.15, clamp(mat.fIncise, 0.0, 1.0)));
var baseScallop: f32 = select(0.022, 0.012, isCaudal);
var crownCut: f32 = select(0.0, pow(clamp((mat.fFray - 0.25) / 0.75, 0.0, 1.0), 1.15) * 0.26 * (1.0 - smoothstep(0.0, 0.22, 1.0 - dRay)), mat.fFray > 0.32);
var effInc: f32 = max(mat.fIncise * 0.84, baseScallop + mat.fFray * 0.10 + crownCut);
var notch: f32 = arch * (effInc * (0.80 + 0.30 * jag2) + mat.fFray * 0.09 * jag * jag);
if (v > 1.0 - notch) { discard; }
if (mat.fLivB.z > 0.001) {
if (fHash(vec2f(gapId, 41.0 + lsd)) < mat.fLivB.z * 0.4) {
var depth: f32 = (0.08 + 0.42 * fHash(vec2f(gapId, 57.0 + lsd))) * (0.4 + 0.6 * mat.fLivB.z);
var tt: f32 = (v - (1.0 - depth)) / depth;
if (tt > 0.0 && (1.0 - dRay) < 0.6 * pow(tt, 0.75)) { discard; }
}
var er: f32 = fNoise(vec2f(rx * 0.55 + lsd, lsd * 3.0));
var bite: f32 = smoothstep(0.6, 0.9, er) * 0.075 * mat.fLivB.z + 0.02 * mat.fLivB.z * fNoise(vec2f(rx * 2.3, lsd));
if (v > 1.0 - bite) { discard; }
}
}
} else {
var cera: f32 = fNoise(vec2f(u * 85.0, v * 210.0)) * 0.6 + (0.5 + 0.5 * sin(u * 260.0)) * 0.4;
col *= 0.96 + 0.055 * cera;
finH = (1.0 - root) * (cera - 0.5) * 0.00018 * mat.uL * smoothstep(0.1, 0.5, v);
var cv: f32 = v + 0.07 * (fNoise(vec2f(u * 6.0 + mat.fLivB.w, 2.0)) - 0.5);
col = mix(col, mat.fPig, smoothstep(0.6, 0.98, cv) * mat.fLivB.x * 0.7);
col *= 1.0 + (fNoise(vec2f(u * 4.0 + mat.fLivB.w, v * 3.0)) - 0.5) * 0.22 * mat.fLivA.y;
}
var edgeM: f32 = smoothstep(1.0 - mat.fEdgeW, 1.0 - mat.fEdgeW * 0.32, v) * step(0.001, mat.fEdgeW);
col = mix(col, mat.fEdge, edgeM);
col = mix(col, skin, root);
if (mat.fRays > 0.5) { col *= 1.0 - 0.17 * root * (1.0 - finRay) * smoothstep(0.03, 0.14, v); }
var ocelM: f32 = 0.0;
if (mat.fOcel.w > 0.5) {
var do2: vec2f = vec2f((u - mat.fOcel.x) * 1.45, v - mat.fOcel.y);
var od: f32 = length(do2) / max(mat.fOcel.z, 0.01);
var halo: f32 = (1.0 - smoothstep(0.86, 1.24, od)) * smoothstep(0.55, 0.82, od);
var core: f32 = 1.0 - smoothstep(0.68, 0.88, od);
col = mix(col, mat.fOcelRing, halo * 0.92);
col = mix(col, mat.fOcelCol * (1.0 - 0.14 * ray), core * 0.97);
ocelM = clamp(halo + core, 0.0, 1.0);
}
skH *= root;
skBody *= root;
{ let sw_ = col; diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var a: f32 = select(mat.fMembrane, mix(mat.fMembrane, min(1.0, mat.fMembrane + 0.44), ray * 0.92), mat.fRays > 0.5);
if (mat.fRays > 0.5) { a *= 1.0 - mat.fLivC.w * smoothstep(0.35, 1.0, v) * (1.0 - ray * 0.8) * 0.62; }
a = mix(a, 1.0, max(max(root, ocelM * 0.85), (1.0 - smoothstep(0.0, 0.09, v)) * 0.58));
a = mix(a, 1.0, edgeM * 0.62);
if (mat.fRays > 0.5) { a *= 1.0 - smoothstep(0.93, 1.0, v) * 0.28 * (1.0 - ray * 0.65); }
a = clamp(a, 0.0, 1.0);
if (a < 0.999) { a = 1.0 - sqrt(1.0 - a); }
diffuseColor.a *= a;
var silkThin: f32 = (1.0 - a * 0.78) * (0.65 + 0.55 * smoothstep(0.28, 0.96, v));
finGlow = col * (0.115 + 0.065 * (1.0 - ray) + 0.045 * ray * smoothstep(0.4, 0.95, v)) * silkThin;
}
if (mat.fIsGlass > 0.5 && mat.eGeo.x > 0.02 && acos(clamp(vEyeO.z, -1.0, 1.0)) > mat.eGeo.x * 1.015) { discard; }
if (mat.fIsEye > 0.5 && abs(vEye.w) > 0.5) {
var thF: f32 = acos(clamp(vEyeO.z, -1.0, 1.0));
if (thF > mat.eGeo.x * 1.095) { discard; }
var q: vec2f = vEye.xy;
var rho: f32 = length(q);
var dir: vec2f = q / max(rho, 1e-4);
var rim: f32 = thF / max(mat.eGeo.x, 0.05);
var fx: vec2f = vEyeO.xy / max(sin(mat.eGeo.x), 0.05);
var lid: f32 = smoothstep(0.7, 1.02, rim);
var rp: f32 = mat.eParm.y * mix(1.0, 1.32, mat.uPupil);
var pk: f32 = mat.eParm.x; var pd: f32;
if (pk < 0.5) { pd = rho - rp; } else if (pk < 1.5) { pd = rho - rp * (1.0 + 0.2 * smoothstep(0.1, 1.0, dir.x)); } else if (pk < 2.5) {
var e2: vec2f = vec2f(rp * mix(0.3, 1.0, mat.uPupil), rp * 1.25);
pd = (length(q / e2) - 1.0) * e2.x;
} else if (pk < 3.5) {
var e2: vec2f = vec2f(rp * 1.22, rp * mix(0.64, 0.9, mat.uPupil));
pd = (length(q / e2) - 1.0) * e2.y;
} else {
var e2: vec2f = vec2f(rp * 1.3, rp * 0.95);
var el: f32 = (length(q / e2) - 1.0) * e2.y;
var lobe: f32 = (length((q - vec2f(0.0, rp * 0.8)) / vec2f(rp * 0.95, rp * mix(1.3, 0.9, mat.uPupil))) - 1.0) * rp + 0.07 * rp * cos(q.x / rp * 10.0);
pd = max(el, -lobe);
}
var t: f32 = clamp((rho - rp) / max(1.0 - rp, 0.1), 0.0, 1.0);
var sd: vec2f = dir + mat.eGeo.z;
var fib: f32 = fNoise(sd * 15.0 + t * 1.7) * 0.5 + fNoise(sd * 44.0 + 5.2 + t * 3.1) * 0.3 + fNoise(sd * 97.0 + 9.7 + t * 5.0) * 0.2;
var mott: f32 = fNoise(q * 4.6 + mat.eGeo.z * 3.0 + 7.3) * 0.6 + fNoise(q * 10.5 + 2.1) * 0.4;
var cg: vec2f = q * 27.0 + mat.eGeo.z;
var ci: vec2f = floor(cg); var cf: vec2f = fract(cg) - 0.5;
var ch: f32 = fHash(ci);
var co: vec2f = (vec2f(fHash(ci + 2.3), fHash(ci + 8.1)) - 0.5) * 0.7;
var clod: f32 = 1.0 - smoothstep(0.3, 0.9, max(fwidth(cg.x), fwidth(cg.y)));
var dens: f32 = clamp(0.2 + 1.3 * mat.eGeo.w * smoothstep(-0.3, 0.9, q.y) + 0.3 * smoothstep(0.55, 1.0, t) + (mott - 0.5) * 0.8, 0.0, 0.96);
var mel: f32 = (1.0 - smoothstep(0.14, 0.36 + 0.12 * ch, length(cf - co))) * step(1.0 - dens, ch);
var pg: vec2f = q * 85.0 + mat.eGeo.z * 2.0;
var plod: f32 = 1.0 - smoothstep(0.3, 0.9, max(fwidth(pg.x), fwidth(pg.y)));
var plate: f32 = fHash(floor(pg));
var ang: f32 = atan2(q.y, q.x);
var radStroma: f32 = 0.5 + 0.5 * sin(ang * 42.0 + fib * 4.2);
var iris: vec3f = mix(mat.eIris2, mat.eIris, smoothstep(0.04, 0.36, t));
iris *= 0.64 + 0.18 * fib + 0.09 * radStroma * (1.0 - 0.5 * t) + 0.38 * (mott - 0.5);
iris *= 1.0 + plod * (plate - 0.5) * 0.34;
iris += mat.eIris2 * 0.26 * plod * step(0.9, plate) * (1.0 - smoothstep(0.5, 1.0, t));
iris = mix(iris, iris * 0.16, mel * clod * 0.85);
iris *= 1.0 - (1.0 - clod) * dens * 0.22;
iris *= 1.0 - mat.eGeo.w * 0.88 * smoothstep(-0.05, 0.95, q.y);
iris = mix(iris, iris * 0.24, smoothstep(0.80, 1.0, rho));
var irisBright: f32 = smoothstep(0.04, 0.18, dot(mat.eIris, vec3f(0.2126, 0.7152, 0.0722)));
var ring: f32 = exp(-pow((pd - 0.035) / 0.028, 2.0));
iris = mix(iris, mat.eIris2 * (1.1 + 0.2 * irisBright) + 0.025 * irisBright, ring * (0.32 + 0.42 * irisBright));
var beyond: f32 = smoothstep(0.98, 1.07, rho);
var col: vec3f = mix(iris, mat.eGlobe * (0.75 + 0.5 * mott), beyond);
var veil: f32 = mat.eGeo.y * smoothstep(0.3, 0.62, abs(fx.x) + 0.12 * fx.y * fx.y);
var pe: f32 = smoothstep(-0.014, 0.016, pd);
var lens: vec3f = mat.ePupil + vec3f(0.004, 0.012, 0.02) * (1.0 - smoothstep(0.0, rp, rho));
col = mix(lens, col, pe);
col = mix(col, vec3f(0.6, 0.64, 0.62) * (0.8 + 0.3 * mott), veil * 0.5);
col *= 1.0 - 0.8 * lid * lid;
col *= 1.0 - 0.25 * smoothstep(0.2, 1.0, fx.y);
{ let sw_ = col; diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
var isIris: f32 = pe * (1.0 - beyond);
eyeMetal = isIris * mat.eParm.w * (1.0 - 0.7 * mel * clod) * (1.0 - 0.6 * lid) * (1.0 - 0.6 * veil);
eyeRough = mix(0.05, 0.22 + 0.14 * fib + 0.2 * plod * (plate - 0.5), pe) + veil * 0.3;
eyeShine = mat.eParm.z * (1.0 - pe) * (1.0 - veil);
eyePup = 1.0 - pe;
}
if (mat.fIsGill > 0.5) {
var gb: f32 = clamp(vEye.y, 0.0, 1.0); var part: f32 = vEye.z;
var breathLight: f32 = smoothstep(0.0, 0.85, mat.uBreath);
var occ: f32 = mix(0.26, 1.08, breathLight);
var gcol: vec3f;
if (part < 1.5) {
var fxi0: f32 = vEye.x;
var archId: f32 = floor(part * 37.0);
var idApprox: f32 = floor(fxi0);
var h0: f32 = fHash(vec2f(idApprox, archId));
var sway: f32 = (0.12 * sin(gb * 8.5 + h0 * 6.283 + mat.uBreathPhase * 0.5) + 0.06 * sin(fxi0 * 0.55 + gb * 4.0)) * smoothstep(0.18, 0.96, gb);
var fxi: f32 = fxi0 + sway;
var id: f32 = floor(fxi); var fr: f32 = fract(fxi);
var hsh: f32 = fHash(vec2f(id, archId));
var hsh2: f32 = fHash(vec2f(id + 19.3, archId + 7.1));
var dCent: f32 = abs(fr - 0.5) * 2.0;
var tipCap: f32 = 0.84 + 0.16 * hsh - 0.17 * pow(max(dCent, 1e-4), 1.55) * smoothstep(0.55, 0.98, gb);
if (gb > tipCap) { discard; }
var fw: f32 = fwidth(fxi);
var lod: f32 = 1.0 - smoothstep(0.32, 0.96, fw);
var lamLod: f32 = 1.0 - smoothstep(0.12, 0.52, fw);
var dCyl: f32 = clamp(dCent * 1.08, 0.0, 1.0);
var cyl: f32 = sqrt(max(0.0, 1.0 - dCyl * dCyl));
var gap: f32 = smoothstep(0.0, 0.24, fr) * (1.0 - smoothstep(0.76, 1.0, fr));
var tuft: f32 = 0.84 + 0.28 * fNoise(vec2f(id * 0.34 + archId, gb * 3.8));
var lamWave: f32 = 0.5 + 0.5 * sin(gb * 295.0 + id * 2.13 + hsh2 * 6.283);
var lamPleat: f32 = mix(1.0, 0.74 + 0.26 * lamWave, lamLod);
var venous: vec3f = vec3f(0.42, 0.018, 0.036);
var arterial: vec3f = vec3f(0.86, 0.048, 0.054);
var tipRuby: vec3f = vec3f(0.95, 0.135, 0.115);
var filCol: vec3f = mix(venous, arterial, smoothstep(0.14, 0.48, gb));
filCol = mix(filCol, tipRuby, smoothstep(0.62, 0.96, gb) * (0.65 + 0.35 * hsh2));
filCol *= (0.76 + 0.44 * hsh) * tuft * mix(1.0, 0.18 + 0.82 * gap * (0.72 + 0.28 * cyl), lod) * lamPleat;
filCol += vec3f(0.16, 0.018, 0.020) * (cyl * cyl * cyl) * smoothstep(0.22, 0.88, gb) * lod;
var archMask: f32 = 1.0 - smoothstep(0.11, 0.19, gb);
var rakerTooth: f32 = smoothstep(0.24, 0.58, abs(fract(fxi0 * 0.38) - 0.5) * 2.0);
var rakerZone: f32 = 1.0 - smoothstep(0.05, 0.11, gb);
var archCol: vec3f = mix(vec3f(0.76, 0.46, 0.44), vec3f(0.92, 0.83, 0.76), 0.58 + 0.42 * rakerTooth);
archCol *= 0.82 + 0.18 * (1.0 - rakerZone * (1.0 - rakerTooth));
var vessel: f32 = smoothstep(0.55, 0.95, cyl) * smoothstep(0.07, 0.17, gb) * archMask;
archCol = mix(archCol, vec3f(0.62, 0.08, 0.09), vessel * 0.45 * lod);
gcol = mix(filCol, archCol, archMask);
var tierShade: f32 = mix(1.04, 0.46, clamp(part, 0.0, 1.0));
var rootAO: f32 = 0.36 + 0.64 * smoothstep(0.06, 0.72, gb);
gcol *= tierShade * rootAO;
var archRidge: f32 = archMask * sin(clamp(gb / 0.18, 0.0, 1.0) * 3.1415926) * 0.65;
var filRidge: f32 = (1.0 - archMask) * (cyl * 0.85 + lamWave * 0.22 * lamLod) * lod;
gillH = (archRidge + filRidge) * 0.00095 * mat.uL;
finGlow = filCol * (0.20 + 0.16 * smoothstep(0.55, 0.95, gb)) * occ * tierShade * (1.0 - archMask);
eyeMetal = 0.0;
eyeRough = mix(0.22, 0.36, archMask) - 0.06 * cyl * (1.0 - archMask);
} else if (part < 5.5) {
var nLin: f32 = fNoise(vec2f(vEye.x * 0.55, gb * 14.0)) * 0.65 + fNoise(vec2f(vEye.x * 1.4, gb * 36.0)) * 0.35;
var pearly: vec3f = vec3f(0.76, 0.62, 0.60);
var vascMid: vec3f = vec3f(0.36, 0.07, 0.09);
var deepPocket: vec3f = vec3f(0.045, 0.008, 0.014);
var lin: vec3f = mix(pearly, vascMid, smoothstep(0.04, 0.58, gb));
lin = mix(lin, deepPocket, smoothstep(0.48, 0.96, gb));
var dPs: f32 = (gb - 0.34) / 0.22;
var pseudo: f32 = exp(-dPs * dPs) * (1.0 - smoothstep(0.15, 0.55, vEye.w));
lin = mix(lin, vec3f(0.68, 0.12, 0.14), pseudo * 0.42);
gcol = lin * (0.84 + 0.30 * nLin);
gillH = (nLin - 0.5) * 0.00032 * mat.uL;
eyeMetal = 0.08 * (1.0 - smoothstep(0.0, 0.45, gb));
eyeRough = 0.28;
} else {
var nCh: f32 = fNoise(vec2f(vEye.x * 0.48, gb * 18.0)) * 0.6 + fNoise(vec2f(vEye.x * 1.35, gb * 44.0)) * 0.4;
var rimWall: vec3f = vec3f(0.14, 0.032, 0.042);
var cavityDark: vec3f = vec3f(0.022, 0.005, 0.009);
gcol = mix(rimWall, cavityDark, smoothstep(0.18, 0.85, gb)) * (0.82 + 0.34 * nCh);
gillH = (nCh - 0.5) * 0.00022 * mat.uL;
eyeMetal = 0.0;
eyeRough = 0.52;
}
{ let sw_ = gcol * occ; diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
}
var roughnessFactor = mat.roughness;
var metalnessFactor = mat.metalness;
if (eyeMetal >= 0.0) {
metalnessFactor = eyeMetal;
roughnessFactor = eyeRough;
}
if (mat.fIsSkin > 0.5) {
var flank: f32 = smoothstep(0.12, 0.48, skHN);
var redPigment: f32 = smoothstep(0.045, 0.24, diffuseColor.r - diffuseColor.g) * (1.0 - smoothstep(0.14, 0.48, diffuseColor.b));
var ganoid: f32 = step(2.5, mat.sKind) * (1.0 - step(3.5, mat.sKind));
metalnessFactor = clamp(metalnessFactor * mix(0.52, 1.15, flank) * (1.0 - 0.58 * redPigment) * (1.0 + skBody * (skHash.x - 0.5) * 0.55), 0.0, 1.0);
roughnessFactor = clamp(roughnessFactor - ganoid * 0.12 + skBody * ((skHash.y - 0.5) * 0.15 + skCrease * 0.12) + (skMot - 0.5) * 0.10 + 0.04 * redPigment, 0.07, 1.0);
if (skHeadUv.x >= 0.0) {
var bone: f32 = 1.0 - smoothstep(0.05, 0.18, abs(skHeadCls - 0.25));
roughnessFactor = clamp(roughnessFactor - bone * 0.08, 0.08, 1.0);
metalnessFactor = clamp(metalnessFactor + bone * 0.06 * (0.35 + mat.sSilver), 0.0, 1.0);
}
}
if (mat.fIsTag > 0.5) {
var tg: f32 = smoothstep(0.0, 0.3, vFinW);
metalnessFactor *= 1.0 - 0.95 * tg;
roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.6), tg);
{ let sw_ = (diffuseColor.rgb) * (1.0 - 0.14 * tg); diffuseColor.r = sw_.x; diffuseColor.g = sw_.y; diffuseColor.b = sw_.z; }
}
if (mat.fIsFin > 0.5) {
roughnessFactor = clamp(roughnessFactor - finRay * 0.15, 0.12, 1.0);
}
if (mat.fIsMouth > 0.5) {
var stretchP: f32 = smoothstep(0.05, 0.8, vOpenF);
if (mat.fIsMouth < 1.5) {
metalnessFactor *= 1.0 - 0.96 * mouthFlesh;
roughnessFactor = mix(roughnessFactor, clamp(0.34 - 0.09 * stretchP, 0.20, 0.48), mouthFlesh);
} else if (mat.fIsMouth < 2.5) {
metalnessFactor = 0.0;
roughnessFactor = clamp(0.56 - 0.14 * stretchP, 0.36, 0.68);
} else {
metalnessFactor = 0.0;
roughnessFactor = select(0.60, 0.48, vEye.z > 0.5);
}
}
if (mat.fIsCover > 0.5) {
var plateBoost: f32 = (1.0 - coverMem) * sin(clamp(vEye.x, 0.0, 1.0) * 3.1415926) * sin(clamp(vEye.y, 0.0, 1.0) * 3.1415926);
metalnessFactor = clamp(metalnessFactor + plateBoost * (0.05 + 0.10 * mat.sSilver), 0.0, 1.0) * (1.0 - 0.85 * smoothstep(0.25, 0.95, coverMem));
roughnessFactor = clamp(roughnessFactor - plateBoost * 0.07 + smoothstep(0.25, 0.95, coverMem) * 0.16, 0.08, 1.0);
}
var normal = in.N;
var clearcoatNormal = in.N;
if (mat.fIsSkin > 0.5 || mat.fIsFin > 0.5 || mat.fIsMouth > 0.5 || mat.fIsGill > 0.5) {
	normal = fishBump(in.P, normal, (skH + finH + mouthH + gillH) * fishScale);
	if (mat.fIsSkin > 0.5) { skHeadGrad *= fishScale; normal = fishHeadNormal(in.P, normal); }
	clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.65));
}
var totalEmissiveRadiance = mat.emissive;
totalEmissiveRadiance += finGlow;
if (eyeShine > 0.0) { totalEmissiveRadiance += mat.eShineC * eyeShine * 0.55 * pow(max(dot(normal, in.V), 0.0), 5.0); }
if ((mat.fIsSkin > 0.5 || mat.fIsFin > 0.5) && mat.fIsGlass < 0.5 && mat.fIsGill < 0.5) {
var graz: f32 = 1.0 - abs(dot(normal, in.V));
var sss: f32 = pow(clamp(graz, 0.0, 1.0), 3.2) * (select(0.045 * (1.0 - 0.65 * metalnessFactor), 0.11, mat.fIsFin > 0.5));
totalEmissiveRadiance += diffuseColor.rgb * vec3f(1.06, 0.98, 0.90) * sss;
}
if (mat.fIsTag > 0.5) {
totalEmissiveRadiance += diffuseColor.rgb * vec3f(1.05, 0.97, 0.9) * 0.06 * smoothstep(0.05, 0.6, vFinW);
}
var revealGlow = vec3f(0.0);
if (mat.uReveal < 0.999) {
var rq: vec3f = (vFishWorld - mat.uRevealC) / fishScale;
var rn: f32 = fNoise(rq.xy * 7.0 + rq.z * 2.3) * 0.62 + fNoise(rq.zy * 19.0 + 4.1) * 0.38;
var front: f32 = mat.uReveal * 1.45 - length(rq) / max(mat.uRevealR, 1e-3) - rn * 0.34;
if (front < 0.0) { discard; }
var seam: f32 = 1.0 - smoothstep(0.0, 0.09, front);
revealGlow += mat.uRevealCol * seam * 3.4 + mat.uRevealCol * 0.35 * (1.0 - smoothstep(0.0, 0.5, front)) * (1.0 - mat.uReveal);
}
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
