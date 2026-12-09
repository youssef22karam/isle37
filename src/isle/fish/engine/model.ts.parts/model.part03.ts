    if (!this.jaw) return PI * 0.5 + 0.35;
    const { rictus: r, sSym, wrap } = this;
    if (this.sMin < 0 && s <= 0) return PI;
    if (wrap !== 0 && s <= sSym) return wrap > 0 ? 0 : PI;
    const s1 = Math.max(s, 1e-6);
    if (s <= r.s) return this.phiRaw(s1, this.mouthY(s1));
    const pr = this.phiRaw(r.s, this.mouthY(r.s));
    return lerp(pr, PI * 0.5 + 0.35, smooth(r.s, r.s + 0.25, s));
  }
  /** A single motion field for the loft, lips and every organ mounted on the skin. */
  lowerDepth(s: number, phi: number) {
    const seam = this.seamPhi(s);
    const fold = phi <= PI ? phi : PI2 - phi;
    return clamp((fold - seam) / Math.max(1e-6, PI - seam));
  }
  private jawSpan() {
    return Math.max(0.004, this.rictus.s - (this.wrap === 0 ? 0 : this.sSym));
  }
  private cornerJaw(s: number) {
    const r = this.rictus.s, len = this.jawSpan();
    return 0.34 * smooth(r - len * 0.52, r - len * 0.08, s)
      * (1 - smooth(r - 0.001, r + clamp(len * 0.62, 0.018, 0.077), s));
  }
  /** Rigid symphysis and dentary, with a broad blend into the cheek and throat behind it. */
  jawWeight(s: number, depth: number) {
    if (!this.jaw || (this.wrap < 0 && s < this.sSym)) return 0;
    if (this.wrap > 0 && s <= this.sSym) return 1;
    const r = this.rictus.s, len = this.jawSpan();
    const along = 1 - smooth(r - len * 0.62, r, s);
    const joint = this.cornerJaw(s);
    const dh = Math.max(0.0001, this.mouthY(s) + this.bot(s));
    const lowerH = clamp(this.sp.mouth.gape * 0.22 + Math.max(0, r - s) * 0.59, 0.005, 0.15);
    const floor = 1 - smooth(lowerH * 0.65, lowerH * 2.65, dh * depth);
    const chin = this.wrap > 0 ? 1 - smooth(this.sSym, this.sSym + len * 0.42, s) : 0;
    // Behind the cleft use a smooth angular field with derivative zero at its seam.
    const cheek = 1 - smooth(0, 0.98, depth);
    return along * lerp(floor, 1, chin) + (1 - along) * joint * cheek;
  }
  upperJawWeight(s: number, phi: number) {
    if (!this.jaw) return 0;
    if (this.wrap > 0 && s < this.sSym) return 1; // the projecting chin belongs to the mandible
    const fold = phi <= PI ? phi : PI2 - phi;
    const bill = isBillfish(this.sp) ? smooth(this.rictus.s - this.jawSpan() * 0.32, this.rictus.s, s) : 1;
    return bill * this.cornerJaw(s) * (1 - smooth(0, 0.8, Math.max(0, this.seamPhi(s) - fold)));
  }
  slenderJaw() {
    return isBillfish(this.sp) || this.sp.rostrum?.kind === 'tube' || (this.sp.body.snout?.len ?? 0) > 0.035
      || (this.top(this.rictus.s) + this.bot(this.rictus.s)) < this.jawSpan() * 0.64;
  }
  /** Chin fullness. The actual upper and lower cutting edges coincide in the bind pose. */
  jutAt(s: number, depth: number) {
    const m = this.sp.mouth;
    if (!this.jaw || m.jut <= 0 || this.wrap !== 0) return 0;
    const len = this.jawSpan();
    return Math.min(m.jut, m.gape * 0.11, 0.012) * (1 - smooth(len * 0.22, len * 0.92, s))
      * smooth(0, 0.45, depth) * smooth(0, len * 0.10, s);
  }
  /** premaxillary travel, bounded by the size of the mouth and head (small suction feeders telescope expressively) */
  protrudeAmt() {
    if (!this.jaw) return 0;
    const m = this.sp.mouth;
    if (isBillfish(this.sp)) return 0;
    if (this.sp.cephalic || this.sp.rostrum) return 0.0012;
    if (m.teeth === 'beak') return Math.max(m.gape * 0.035, 0.0012);
    const pro = clamp(m.protrude ?? 0.46, 0.08, 1);
    const k = m.teeth === 'shark' ? 0.11 : clamp(0.055 + pro * 0.25, 0.055, 0.26);
    const baseScale = Math.max(m.gape, Math.min(this.sp.HL * 0.24, 0.055));
    return Math.min(baseScale * k, this.slenderJaw() ? 0.003 : 0.019) * (this.wrap > 0 ? 0.55 : 1);
  }
  /** Hyoid expansion is secondary to the hinge and cannot pull the flank or orbit out of shape. */
  gularAmt() {
    if (!this.jaw) return this.oralFlare; // sucker disc: the same plasticity channel flares the rim of the disc
    const m = this.sp.mouth;
    const baseScale = Math.max(m.gape, Math.min(this.sp.HL * 0.22, 0.05));
    return Math.min(baseScale * (0.11 + 0.12 * clamp(m.gular ?? 0.5)), this.sp.body.D * 0.085, this.slenderJaw() ? 0.005 : 0.024);
  }
  /** Premaxilla, lateral cheek flare, throat expansion, labial-fold tension & O-ring rounding. */
  plasticAt(s: number, phi: number, isLower: boolean): [number, number, number, number] {
    if (!this.jaw) return [0, 0, 0, 0];
    const { rictus: r, sSym, wrap } = this;
    const len = this.jawSpan();
    const p = phi <= PI ? phi : PI2 - phi;
    const pm = this.seamPhi(s);
    const m = this.sp.mouth;
    let prot = 0;
    if (!isLower && !isBillfish(this.sp) && (wrap === 0 || s >= sSym)) {
      const stop = r.s - len * 0.10;
      const front = wrap === 0 ? 1 : smooth(sSym - 0.001, sSym + len * 0.04, s);
      prot = front * (1 - smooth(r.s - len * 0.88, stop, s)) * (1 - smooth(0, 1.16, Math.max(0, pm - p)));
    }
    const hl = Math.max(this.sp.HL, r.s + 0.035);
    const cheek = smooth(r.s - len * 0.44, r.s + 0.016, s) * (1 - smooth(hl * 0.80, hl * 1.08, s));
    const gular = smooth(r.s - len * 0.30, r.s + 0.014, s) * (1 - smooth(hl * 0.75, hl * 1.12, s));
    // Elastic labial tension along the oral rim and rictus corners (rounds the gape into a suction funnel)
    const sStart = wrap === 0 ? 0 : sSym;
    const rimS = smooth(sStart, sStart + len * 0.25, s) * (1 - smooth(r.s - len * 0.04, r.s + clamp(len * 0.32, 0.008, 0.026), s));
    const rimBand = 1 - smooth(0, 0.52, Math.abs(p - pm));
    const labial = rimS * rimBand * Math.abs(Math.sin(phi)) * (0.45 + 0.55 * clamp(m.lip, 0, 1)) * (m.teeth === 'beak' ? 0.35 : 1);
    return [prot, cheek * Math.pow(Math.abs(Math.sin(phi)), 1.7), gular * smooth(0.35, 1.0, -Math.cos(p)), labial];
  }
  poseAt(s: number, phi: number, lower = this.hasJaw() && (phi <= PI ? phi : PI2 - phi) > this.seamPhi(s)) {
    const depth = lower ? this.lowerDepth(s, phi) : 0;
    return {
      jaw: lower ? this.jawWeight(s, depth) : this.upperJawWeight(s, phi),
      plastic: this.plasticAt(s, phi, lower),
      gill: this.gillWeight(s, phi),
      jut: lower ? this.jutAt(s, depth) * this.L : 0,
      uv: [this.uOf(s), phi / PI2] as [number, number],
    };
  }
  jawAngle() {
    // a sucker disc has no hinge, but it opens: the "jaw" control flares the disc from relaxed to attached
    if (!this.jaw) return this.oralFlare > 0 ? 30 : 0;
    const m = this.sp.mouth;
    // A small beak or a broad cartilaginous oral slit needs far less rotation than an ambush mouth.
    const limit = this.sp.cephalic ? 21 : m.teeth === 'beak' ? 25 : wrapLimit(this.wrap, m.gape);
    // A long jaw swings its chin far: keep the drop of the lower-jaw tip within the head's own depth, otherwise a
    // great-jawed hunter's mandible hangs below the body like a plank instead of framing an open mouth.
    const sR = clamp(this.rictus.s, 0.01, 0.9);
    const dep = this.top(sR) + this.bot(sR);
    const thin = this.slenderJaw();
    const start = this.wrap === 0 ? 0 : this.sSym;
    const tip = this.local(start, this.mouthY(start), 0), hinge = this.hingeXY();
    const lever = Math.hypot(tip.x - hinge.x, tip.y - hinge.y) / this.L;
    const drop = Math.asin(clamp((dep * (thin ? 0.40 : 0.69)) / Math.max(0.004, lever))) / DEG;
    return clamp(m.open, 0, Math.min(limit, Math.max(3, drop), thin ? 19 : 58));
  }
  /** Half width (SL) where a straight-body appendage samples its local collision envelope. */
  skinWidthAt(s: number, y: number) {
    if (s < this.sMin || s > 1 || y >= this.top(s) || y <= -this.bot(s)) return 0;
    return Math.abs(this.sectionYZ(s, this.phiRaw(s, y))[1]);
  }
  /** φ on the right flank (0..π) where the section half-width equals zAbs (dorsal or ventral half) */
  phiAtZ(s: number, zAbs: number, dorsal: boolean) {
    let lo = dorsal ? 0 : PI / 2, hi = dorsal ? PI / 2 : PI;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const z = Math.abs(this.sectionYZ(s, mid)[1]);
      if ((z < zAbs) === dorsal) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  /** outward unit surface normal at (s, φ) – valid right up to the snout or rostrum tip */
  normalAt(s: number, phi: number) {
    const s1 = clamp(s, this.sMin + 2e-5, 0.9995);
    const ds = clamp(0.25 * (s1 - this.sMin), 1e-5, 0.0015), dp = 0.012;
    const a = this.surface(Math.min(0.9999, s1 + ds), phi).sub(this.surface(Math.max(this.sMin + 1e-6, s1 - ds), phi));
    const b = this.surface(s1, phi + dp).sub(this.surface(s1, phi - dp));
    const n = new THREE.Vector3().crossVectors(b, a);
    const hd = (this.top(s1) + this.bot(s1)) / 2;
    const out = this.surface(s1, phi).sub(this.local(Math.min(0.9995, s1 + clamp(hd, 0.004, 0.06)), 0, 0));
    if (n.lengthSq() < 1e-22) n.copy(out);
    n.normalize();
    if (n.dot(out) < 0) n.negate();
    if (!isFinite(n.x) || n.lengthSq() < 0.5) n.set(0, Math.cos(phi), Math.sin(phi));
    return n;
  }
  /** approximate body-surface coordinates (s, φ) of an object-space point near the skin */
  project(p: THREE.Vector3): { s: number; phi: number } {
    if (!this.bent) return this.locate(p);
    let best = 0, bd = 1e9;
    const x = p.x / this.L, y0 = p.y / this.L;
    for (let i = 0; i <= this.K; i += 4) {
      const dx = x - this.cx[i], dy = y0 - this.cy[i];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i / this.K; }
    }
    let s = best;
    for (let k = 0; k < 3; k++) {
      const step = p.clone().sub(this.local(s, 0, 0)).dot(this.frame(s).T) / this.L;
      s = clamp(s + clamp(step, -0.01, 0.01), this.sMin, 1);
    }
    const y = p.clone().sub(this.local(s, 0, 0)).dot(this.frame(s).N) / this.L;
    let phi = this.phiAtY(s, y);
    if (p.z < 0) phi = PI2 - phi;
    return { s, phi };
  }
  /** is the local point (s, y, z – SL units) inside the body? */
  private insideSL(s: number, y: number, z: number) {
    if (s <= this.sMin + 1e-6 || s >= 1) return false;
    if (y >= this.top(s) || y <= -this.bot(s)) return false;
    return Math.abs(z) < Math.abs(this.sectionYZ(s, this.phiRaw(s, y))[1]);
  }
  /** is an object-space point inside the body solid? (straight bodies; used to seat organs on blunt, forward-facing skin) */
  contains(p: THREE.Vector3) {
    return this.insideSL(0.5 - p.x / this.L, p.y / this.L, p.z / this.L);
  }
  /** exact surface coordinates of a point on or near the skin (uses both y and z so crests & cephalofoils never collapse to z = 0) */
  locate(p: THREE.Vector3): { s: number; phi: number } {
    if (this.bent) return this.project(p);
    const s = clamp(0.5 - p.x / this.L, this.sMin + 1e-6, 1);
    const ySL = p.y / this.L, zAbs = Math.abs(p.z) / this.L;
    const t = this.top(s), b = this.bot(s);
    let phi = this.phiRaw(s, ySL);
    if ((ySL >= t * 0.96 || ySL <= -b * 0.96) && zAbs > 1e-5) {
      const w = this.hw(s);
      if (w > 1e-6) {
        const ro = this.sp.rostrum;
        const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
        const foil = this.foilEnv(s);
        const kR = this.tipRound(s);
        const edR = lerp(this.ed, Math.min(this.ed, 1), kR), evR = lerp(this.ev, Math.min(this.ev, 1), kR);
        const edLoc = lerp(lerp(edR, 0.56, foil * 0.72), 1.18, blade);
        const evLoc = lerp(lerp(evR, 0.58, foil * 0.72), 1.18, blade);
        const ezLoc = lerp(ySL >= 0 ? edR : lerp(edR, evR, 0.7), 0.86, blade);
        const cy = ySL >= 0
          ? Math.pow(Math.max(0, ySL / Math.max(1e-6, t)), 1 / edLoc)
          : -Math.pow(Math.max(0, -ySL / Math.max(1e-6, b)), 1 / evLoc);
        const sz = Math.pow(Math.max(0, zAbs / w), 1 / ezLoc);
        phi = Math.atan2(sz, cy);
      }
    }
    if (p.z < 0) phi = PI2 - phi;
    return { s, phi };
  }
  /**
   * Drop a point that floats near the body onto the skin along the direction ±n (bisection on the
   * analytic solid). Unlike `project` this is exact on forward-, upward- and downward-facing skin,
   * which is what lets lips and orbit rims hug blunt snouts and ventral mouths.
   */
  drop(q: THREE.Vector3, n: THREE.Vector3, reach: number) {
    if (!this.bent) {
      const L = this.L;
      const ins = (t: number) => this.insideSL(0.5 - (q.x + n.x * t) / L, (q.y + n.y * t) / L, (q.z + n.z * t) / L);
      let lo = -reach, hi = reach;
      for (let k = 0; k < 5 && !ins(lo); k++) lo *= 2;
      for (let k = 0; k < 5 && ins(hi); k++) hi *= 2;
      if (ins(lo) && !ins(hi)) {
        for (let k = 0; k < 20; k++) {
          const mid = (lo + hi) / 2;
          if (ins(mid)) lo = mid; else hi = mid;
        }
        const p = q.clone().addScaledVector(n, (lo + hi) / 2);
        const at = this.locate(p);
        return { p, s: at.s, phi: at.phi };
      }
    }
    const pr = this.project(q);
    return { p: this.surface(pr.s, pr.phi), s: pr.s, phi: pr.phi };
  }
  /** object-space hinge position */
  hingeXY() {
    const p = this.local(this.hinge.s, this.hinge.y, 0);
    return new THREE.Vector2(p.x, p.y);
  }
}
