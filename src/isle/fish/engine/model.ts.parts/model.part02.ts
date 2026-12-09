      v = smax(v, this.orbRoof * env, 0.014);
    }
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) v *= 1 - 0.34 * sf;
    if (ro) {
      const fade = 1 - smooth(0.03, Math.max(0.15, this.sp.HL * 0.75), s);
      v = smax(v, this.rostH(s) * fade, ro.r * 2.1 * smooth(-0.045, 0.09, s));
    }
    return b.snout ? this.withSnout(v, s) : this.noseCap(v, s, this.tipHT);
  }
  private botRaw(s: number) {
    if (this.ol) return this.rostralOutline(s, false);
    const b = this.sp.body;
    const ro = this.sp.rostrum && this.sp.rostrum.kind !== 'tube' ? this.sp.rostrum : undefined;
    const Dv = b.D * (1 - b.df);
    const Pb = (b.P / 2 - b.pedY) * this.hypuralFlare(s);
    const s0 = b.snout ? b.snout.len * 0.88 : 0;
    let v: number;
    if (s <= s0) {
      v = 0;
    } else if (s <= b.pV) {
      const t = clamp((this.bluntS(s, clamp(1.12 - 0.76 * b.bV, 0.36, 1.12)) - s0) / Math.max(1e-4, b.pV - s0));
      const bVeff = ro && (ro.kind === 'bill' || ro.kind === 'sword') ? Math.min(b.bV, 0.16) : b.bV;
      v = Dv * this.front(t, bVeff);
      // concave throat/chin transition beneath forceps/pipette snouts (butterflyfishes, tangs)
      const throatConc = b.snout && !b.bend ? (b.nape ?? 0.24) * 0.88 : 0;
      if (throatConc > 0) v -= Dv * throatConc * Math.sin(PI * Math.pow(t, 0.8)) * (1 - smooth(0.42, 0.92, t));
    } else {
      v = Pb + (Dv - Pb) * this.back((s - b.pV) / Math.max(1e-4, 1 - b.pV), b.tV);
    }
    v = Math.max(0, v + this.bumps(s, -1) * smooth(0, 0.04, s));
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) v *= 1 - 0.3 * sf;
    if (ro) {
      const fade = 1 - smooth(0.02, Math.max(0.14, this.sp.HL * 0.7), s);
      v = smax(v, this.rostH(s) * fade, ro.r * 1.25 * smooth(0.0, 0.08, s));
    }
    return b.snout ? this.withSnout(v, s) : this.noseCap(v, s, this.tipHB);
  }
  private rostralOutline(s: number, dorsal: boolean): number {
    const ro = this.sp.rostrum;
    if (!ro || ro.kind === 'tube') return this.olEdge(s, dorsal);
    const start = dorsal ? -Math.min(0.045, ro.len * 0.16) : 0;
    const end = clamp(Math.max(this.sp.eye.s * 1.08, this.sp.HL * 0.32), 0.07, 0.17);
    if (s <= start) return this.rostH(s);
    if (s >= end) return this.olEdge(s, dorsal);
    const eps = 0.0001;
    return anatomicalFillet(s, start, end, this.rostH(start), this.olEdge(end, dorsal),
      (this.rostH(start) - this.rostH(start - eps)) / eps,
      (this.olEdge(end + eps, dorsal) - this.olEdge(end, dorsal)) / eps);
  }
  /** half width (SL units): the trunk / skull width, closed in plan view by the same rounded nose */
  hw(s: number): number {
    const w = this.hwRaw(s);
    if (this.rakeW <= 0 || s <= 0) return w;
    const k = this.rakeW, rho = (1.25 * this.tipW) / (k * k) * 0.5;
    const lim = k * Math.sqrt(s * (s + 2 * rho));
    if (lim >= w * 1.6 + 0.02) return w;
    const kk = 0.3 * Math.min(w, lim) + 1e-5;
    const h = Math.max(kk - Math.abs(w - lim), 0) / kk;
    return Math.min(w, lim) - h * h * kk * 0.25;
  }
  private hwRaw(s: number): number {
    const b = this.sp.body;
    if (b.disc) return this.discW(s);
    const ro = this.sp.rostrum && this.sp.rostrum.kind !== 'tube' ? this.sp.rostrum : undefined;
    if (ro && this.ol) {
      const start = -Math.min(0.035, ro.len * 0.12);
      const end = clamp(Math.max(this.sp.eye.s * 1.08, this.sp.HL * 0.32), 0.07, 0.17);
      if (s <= start) return this.rostW(s);
      if (s < end) {
        const eps = 0.0001;
        return anatomicalFillet(s, start, end, this.rostW(start), this.hw(end),
          (this.rostW(start) - this.rostW(start - eps)) / eps, (this.hw(end + eps) - this.hw(end)) / eps);
      }
    }
    const hd = (this.top(Math.max(0, s)) + this.bot(Math.max(0, s))) / 2;
    let ratio = b.W * lerp(b.Wh, 1, smooth(0.02, 0.34, Math.max(0, s))) * lerp(1, b.Wt, smooth(0.35, 0.95, Math.max(0, s)));
    let w = s <= 0 && ro ? 0 : hd * ratio * (ro ? smooth(-0.01, 0.085, s) : 1);
    // ── Head fullness law. Seen from above a fish is widest across the gill covers and shoulders, not where it
    // is deepest: deep compressed species (butterflyfishes, sunfishes, cichlids, tangs) carry a head nearly as
    // thick as the trunk, and a slender snout stays round instead of collapsing into a blade.
    if (!b.bend && !ro && s > 0) {
      const hl = clamp(this.sp.HL, 0.06, 0.5) * 0.9, wMax = b.W * b.D * 0.5;
      const pM = Math.max(hl, (b.pD + b.pV) / 2);
      const r = 1 - Math.min(1, s / hl);
      const tgt = 0.84 * wMax * (1 - r * r) * (1 - smooth(pM, pM + 0.2, s));
      const lim = 0.85 * hd;
      const full = -smax(-tgt, -lim, 0.3 * Math.min(tgt, lim));
      w = smax(w, full, 0.3 * Math.min(w, Math.max(0, full)));
    }
    if (this.orbW > 0 && s > 0) {
      const e = this.sp.eye;
      const env = smooth(0, Math.max(0.02, e.s * 0.7), s) * (1 - smooth(e.s + 0.6 * e.d, e.s + 2.2 * e.d + 0.03, s));
      const wo = Math.min(this.orbW * env, 0.9 * hd);
      w = smax(w, wo, 0.3 * Math.min(w, wo));
    }
    const sf = this.snoutFlatEnv(s);
    if (sf > 0) w *= 1 + 0.46 * sf;
    if (this.sp.skin.kind === 'placoid' && s > 0.16 && s < 0.26) {
      const env = Math.sin(PI * clamp((s - 0.165) / 0.08));
      w *= 1 - 0.022 * env * (0.5 + 0.5 * Math.sin(((s - 0.17) / 0.015) * PI2));
    }
    if (!b.bend && this.sp.fins.caudal.span > 0.06) w *= 1 - 0.46 * Math.pow(smooth(0.92, 1.0, s), 1.5);
    for (const [bs, e, ww] of b.wbumps ?? []) {
      const d = (s - bs) / ww;
      w += e * Math.exp(-d * d * d * d) * smooth(0.0005, 0.009, Math.max(0, s));
    }
    if (ro) {
      const fade = 1 - smooth(0.03, Math.max(0.15, this.sp.HL * 0.72), s);
      w = smax(w, this.rostW(s) * fade, ro.r * 1.45 * smooth(-0.03, 0.1, s));
    }
    if (this.tipW > 0 && s > 0) {
      // the muzzle: at the lips the head is about as wide as it is deep (wider on depressed heads), then holds the
      // width of the mouth until the skull takes over – a rounded nose from above instead of a blade
      const cap = Math.min(this.tipK * hd, this.tipW) * (1 - smooth(this.tipS * 0.55, this.tipS * 1.5, s));
      if (cap > 0) w = smax(w, cap, 0.5 * Math.min(w, cap));
    }
    if (b.snout && this.ol) {
      // outline-defined pipette snouts (seahorses, pipefishes): the tube stays round where the trunk ratio would flatten it
      const ws = hd * (b.snout.comp ?? 0.78) * (1 - smooth(b.snout.len * 1.05, b.snout.len * 1.85 + 0.06, s));
      w = smax(w, ws, 0.3 * Math.min(w, ws));
    } else if (b.snout) {
      const comp = b.snout.comp ?? 0.78;
      const env = 1 - smooth(b.snout.len * 1.05, b.snout.len * 1.85 + 0.06, s);
      w = smax(w, this.snoutR(s) * comp * env, b.snout.r * 0.75 * smooth(b.snout.len * 0.4, b.snout.len * 1.0, s));
    }
    return w;
  }
  private discW(s: number) {
    const d = this.sp.body.disc!;
    if (s <= 0) return 0;
    const tail = d.tailW * (1 - 0.72 * smooth(d.end, 1, s));
    let w: number;
    if (s <= d.pW) {
      const t = clamp(s / Math.max(1e-4, d.pW));
      w = d.span * Math.pow(this.front(t, 0.14), d.fr);
      if (d.head) {
        const headW = d.head * this.front(s / 0.032, 0.8) * (1 - smooth(d.pW * 0.45, d.pW * 0.92, s));
        w = smax(w, headW, 0.026 * d.span);
      }
    } else if (s <= d.end) {
      const t = clamp((s - d.pW) / Math.max(1e-4, d.end - d.pW));
      // Smooth zero-slope apex at s = d.pW (rounded-falcate wingtip) + subtle rounded posterior axillary lobe
      const trail = Math.pow(Math.max(0, 1 - Math.pow(t, 1.34)), d.bk);
      const axil = 0.055 * Math.sin(PI * Math.pow(t, 0.85)) * (1 - smooth(0.78, 1, t));
      w = d.span * clamp(trail + axil, 0, 1);
    } else w = 0;
    const tailEnv = s > d.pW * 0.42 ? tail * smooth(d.pW * 0.42, d.pW * 0.75, s) : 0;
    return smax(w, tailEnv, d.tailW * 1.35);
  }
  /** half perimeter of a section (SL units) – used for isotropic texturing */
  halfPerim(s: number) {
    const h = (this.top(s) + this.bot(s)) / 2;
    const w = this.hw(s);
    return PI * Math.sqrt((h * h + w * w) / 2) + 1e-4;
  }
  normY(s: number, yn: number) {
    return yn >= 0 ? yn * this.top(s) : yn * this.bot(s);
  }
  // ── centreline (supports seahorse-like bending) ───────────────────────────
  private buildCenterline() {
    const K = this.K;
    const bend = this.sp.body.bend;
    const f = bend && bend.length > 1 ? curve(bend) : () => 0;
    this.cx = new Float64Array(K + 1);
    this.cy = new Float64Array(K + 1);
    this.th = new Float64Array(K + 1);
    let x = 0, y = 0;
    for (let i = 0; i <= K; i++) {
      const s = i / K;
      const t = f(s) * DEG;
      this.th[i] = t;
      this.cx[i] = x;
      this.cy[i] = y;
      x += -Math.cos(t) / K;
      y += -Math.sin(t) / K;
    }
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (let i = 0; i <= K; i++) {
      mnx = Math.min(mnx, this.cx[i]); mxx = Math.max(mxx, this.cx[i]);
      mny = Math.min(mny, this.cy[i]); mxy = Math.max(mxy, this.cy[i]);
    }
    const ox = (mnx + mxx) / 2, oy = bend ? (mny + mxy) / 2 : 0;
    for (let i = 0; i <= K; i++) { this.cx[i] -= ox; this.cy[i] -= oy; }
  }
  private sample(arr: Float64Array, s: number) {
    const f = clamp(s) * this.K;
    const i = Math.min(this.K - 1, Math.floor(f));
    const t = f - i;
    if (s > 1) return arr[this.K] + (arr[this.K] - arr[this.K - 1]) * (s - 1) * this.K;
    if (s < 0) return arr[0] + (arr[1] - arr[0]) * s * this.K;
    return lerp(arr[i], arr[i + 1], t);
  }
  heading(s: number) {
    return this.sample(this.th, clamp(s));
  }
  /** local (s, y, z) in SL units → object space */
  local(s: number, y: number, z: number, out = new THREE.Vector3()) {
    const t = this.heading(s);
    const nx = -Math.sin(t), ny = Math.cos(t);
    const cx = this.sample(this.cx, s), cy = this.sample(this.cy, s);
    return out.set((cx + nx * y) * this.L, (cy + ny * y) * this.L, z * this.L);
  }
  /** backward tangent and dorsal normal (object space, unit) */
  frame(s: number) {
    const t = this.heading(s);
    return {
      T: new THREE.Vector3(-Math.cos(t), -Math.sin(t), 0),
      N: new THREE.Vector3(-Math.sin(t), Math.cos(t), 0),
    };
  }
  // ── operculum (gill cover) ────────────────────────────────────────────────
  hasOpercle() {
    return this.opercle;
  }
  /**
   * Station where the gill cover meets the shoulder at texture height hN (0 dorsal … 1 ventral).
   * Head length is measured to the hind-most point of the cover, so the margin (plus its soft membrane)
   * reaches HL at mid flank and sweeps forward toward the nape above and the isthmus below.
   */
  opercleS(hN: number) {
    const hl = this.sp.HL;
    const bow = 1 - Math.pow(Math.sin(PI * clamp((hN - 0.16) / 0.72)), 0.8);
    // below the cheek the branchiostegal membrane runs forward under the head toward the isthmus
    const isth = smooth(0.6, 0.9, hN);
    return hl * (1 - 0.064 * bow - 0.28 * (hN - 0.52) * (hN - 0.52) - 0.27 * isth * isth) - clamp(0.022 * hl, 0.003, 0.007);
  }
  private gillKind(): 'opercle' | 'restricted' | 'pore' | 'slits' | 'none' {
    const sp = this.sp, id = sp.id;
    // jawless fishes have no gill cover at all: seven separate branchial pores (built by oral.ts), whatever the genome says
    if (sp.mouth.kind === 'disc' || /hagfish|lamprey/.test(id)) return 'none';
    if (sp.gill?.kind) return sp.gill.kind;
    if (sp.plan === 'ray' || sp.body.disc || sp.group.startsWith('Rays')) return 'none'; // batoid slits are ventral
    if (sp.skin.kind === 'placoid') return 'slits';
    if (sp.HL <= 0.1) return 'none';
    if (/moray|seahorse|seadragon|pipefish|frogfish|anglerfish/.test(id)) return 'pore';
    if (sp.group.startsWith('Eels') || /eel|goby|mudskipper|puffer|porcupine|trigger|cowfish|boxfish|ocean-sunfish|ratfish/.test(id)) return 'restricted';
    return 'opercle';
  }
  private pecSpanH() {
    const f = this.sp.fins.pec;
    if (!f) return { h: 0.6, dh: 0 };
    const s1 = clamp(f.s, 0.01, 0.98);
    return { h: this.phiAtY(s1, this.normY(s1, f.y)) / PI, dh: (0.7 * f.base * Math.cos(f.splay * DEG)) / this.halfPerim(s1) };
  }
  private makeGills(): GillOpening[] {
    const sp = this.sp, hl = sp.HL, e = sp.eye, pec = sp.fins.pec;
    const kind = this.gillKind();
    if (kind === 'none') return [];
    const sH = clamp(hl, 0.03, 0.9);
    const hwH = this.hw(sH), hp = this.halfPerim(sH);
    const pk = this.pecSpanH();
    if (kind === 'slits') {
      const lay = sp.color.layers?.find((l) => l.k === 'gills') as Extract<Layer, { k: 'gills' }> | undefined;
      const at = lay?.at?.length ? lay.at : [0, 1, 2, 3, 4].map((i) => hl * (0.8 + 0.07 * i));
      const h0 = clamp(lay?.h0 ?? 0.30, 0.22, 0.38);
      // Move the pectoral base behind the branchial basket instead of clipping the slits to fit it.
      const h1 = clamp(Math.max(h0 + 0.38, lay?.h1 ?? 0.79), 0.70, 0.87);
      const gap = at.length > 1 ? (at[at.length - 1] - at[0]) / (at.length - 1) : 0.015;
      const depth = clamp(0.165 * hwH, 0.0048, 0.014), len = Math.min(gap * 0.84, 0.024);
      return at.map((a0, i) => ({
        kind: 'slit' as const, h0: h0 + i * 0.007, h1: h1 - i * 0.008,
        depth, over: 0.0021, thick: 0.0010, arches: 1, amp: 0.44,
        edge: (h: number) => { const v = ((h - h0) / (h1 - h0)) * 2 - 1; return a0 + 0.0032 - 0.0052 * v * v; },
        len: () => len,
      }));
    }
    // the pocket never reaches the orbit or the jaw joint
    const front = Math.max(e.d > 0 ? e.s + 0.8 * e.d : 0, this.jaw ? this.hinge.s + 0.006 : 0) + 0.01;
    if (kind === 'opercle') {
      const edge = (h: number) => this.opercleS(h);
      // the opening starts at the level of the upper orbit margin (posttemporal) and runs down to the isthmus
      const yTop = e.d > 0 ? this.normY(e.s, this.eyeYn) + 0.6 * e.d : 0.6 * this.top(sH);
      const hTop = clamp(this.phiAtY(sH, Math.min(yTop, 0.92 * this.top(sH))) / PI, 0.21, 0.34);
      return [{
        kind: 'opercle', h0: hTop, h1: 0.90, depth: clamp(0.28 * hwH, 0.006, 0.028), over: clamp(0.032 * hl, 0.0048, 0.0095),
        thick: clamp(0.012 * hl, 0.0015, 0.0032), arches: 4, amp: 1.05, edge,
        len: (h: number) => clamp(Math.min(0.38 * hl, edge(h) - front), 0.018, 0.21),
      }];
    }
    const pore = kind === 'pore';
    const axil = pore && !!pec && /frogfish|anglerfish/.test(sp.id); // lophiiform pore: in the pectoral axil
    const organHeight = Math.max(0.85 * (pec?.base ?? 0.03), (this.top(sH) + this.bot(sH)) * 0.23);
    const half = pore ? clamp(0.012 / hp, 0.03, 0.065) : clamp(organHeight / hp, 0.11, 0.20);
    const over = pore ? 0.0015 : clamp(0.016 * hl, 0.002, 0.005);
    let hc = pec ? pk.h - (pore ? 0 : 0.3 * half) : 0.5;
    let sE = hl - over;
    if (/seahorse|seadragon|pipefish/.test(sp.id)) hc = 0.3;
    if (axil && pec) { hc = pk.h + pk.dh + half + 0.02; sE = pec.s + pec.base * 0.6 + 0.02; }
    hc = clamp(hc, 0.2 + half, 0.9 - half);
    const h0 = hc - half, h1 = hc + half, bow = pore ? 0.005 : 0.02 * hl;
    const edge = (h: number) => { const v = ((h - h0) / (h1 - h0)) * 2 - 1; return sE - bow * v * v; };
    return [{
      kind: pore ? 'pore' : 'slit', h0, h1, axil, over, edge,
      depth: pore ? 0.0035 : clamp(0.18 * hwH, 0.004, 0.016), thick: pore ? 0.001 : clamp(0.01 * hl, 0.0014, 0.0026),
      arches: pore ? 0 : 2, amp: pore ? 0.4 : 0.8,
      len: (h: number) => (pore ? 0.014 : clamp(Math.min(0.22 * hl, edge(h) - front), 0.016, 0.2)),
    }];
  }
  /** depth (SL) of the gill chamber under the cover at (s, hN): deepest just in front of the shoulder wall */
  gillDepth(g: GillOpening, s: number, h: number) {
    const v = (h - g.h0) / (g.h1 - g.h0);
    if (v <= 0 || v >= 1) return 0;
    const E = g.edge(h), len = g.len(h);
    if (s >= E || s <= E - len) return 0;
    const wall = Math.min(0.005, 0.3 * len);
    return g.depth * Math.pow(smooth(0, 0.6, (s - (E - len)) / len), 1.3) * (1 - smooth(E - wall, E, s)) * Math.pow(Math.sin(PI * v), 0.6);
  }
  /** 0…1 swing of the gill COVER at (s, hN): hinged in front, free behind, tied down at both ends of the opening */
  gillSwing(g: GillOpening, s: number, h: number) {
    const v = (h - g.h0) / (g.h1 - g.h0);
    if (v <= 0 || v >= 1) return 0;
    const E = g.edge(h), len = g.len(h);
    return g.amp * smooth(0, 0.25, v) * (1 - smooth(0.75, 1, v)) * Math.pow(smooth(E - 1.5 * len, E, Math.min(s, E)), 1.5);
  }
  /** swing of the body skin / chamber floor: follows the cover in front of the pocket, fixed inside it and on the shoulder */
  gillFloor(g: GillOpening, s: number, h: number) {
    const E = g.edge(h);
    if (s >= E) return 0;
    const wall = Math.min(0.005, 0.3 * g.len(h));
    return this.gillSwing(g, s, h) * (1 - smooth(0, 0.25, this.gillDepth(g, s, h) / g.depth)) * (1 - smooth(E - 2 * wall, E - wall, s));
  }
  /** skinning weight of the body loft for the opercular pump */
  gillWeight(s: number, phi: number) {
    if (!this.gills.length || s > this.gS1) return 0;
    const hN = (phi <= PI ? phi : PI2 - phi) / PI;
    let w = 0;
    for (const g of this.gills) w = Math.max(w, this.gillFloor(g, s, hN));
    return w;
  }
  private placePec() {
    const f = this.sp.fins.pec;
    if (!f) return 0;
    let s = f.s;
    const { h, dh } = this.pecSpanH();
    const reach = dh + 0.012;
    // cleithrum + the part of the fin base that leans forward of its origin
    const fwd = 0.35 * f.base * Math.sin(f.splay * DEG) + 0.1 * f.base + 0.007;
    for (const g of this.gills) {
      if (g.axil) continue;
      for (let k = 0; k <= 12; k++) {
        const hh = h - reach + (2 * reach * k) / 12;
        if (hh <= g.h0 || hh >= g.h1) continue;
        const v = (hh - g.h0) / (g.h1 - g.h0);
        s = Math.max(s, g.edge(hh) + g.over * Math.sqrt(Math.sin(PI * v)) + fwd);
      }
    }
    return Math.min(s, 0.9);
  }
  private foilEnv(s: number) {
    let foil = 0;
    for (const [bs, e, ww] of this.sp.body.wbumps ?? []) {
      if (e > 0.04) {
        const d = (s - bs) / (ww * 1.15);
        foil = Math.max(foil, Math.exp(-d * d * d * d) * smooth(0.002, 0.012, Math.max(0, s)));
      }
    }
    return foil;
  }
  // ── cross-section ─────────────────────────────────────────────────────────
  sectionYZ(s: number, phi: number): [number, number] {
    const b = this.sp.body;
    const ro = this.sp.rostrum;
    const { flat } = this;
    const kR = this.tipRound(s);
    const ed = lerp(this.ed, Math.min(this.ed, 1), kR), ev = lerp(this.ev, Math.min(this.ev, 1), kR);
    const c = Math.cos(phi), sn = Math.sin(phi);
    // lenticular blade edge on flat swords, paddles and saws ahead of the skull
    const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
    const foil = this.foilEnv(s);
    const edLoc = lerp(lerp(ed, 0.56, foil * 0.72), 1.18, blade);
    const evLoc = lerp(lerp(ev, 0.58, foil * 0.72), 1.18, blade);
    const y = c >= 0 ? this.top(s) * Math.pow(c, edLoc) : -this.bot(s) * Math.pow(-c, evLoc);
    // lateral width profile: epaxial muscular shoulder fullness + pterygiophore fin-crest taper + ventral keel
    const ez = lerp(c >= 0 ? ed : lerp(ed, ev, 0.7), 0.86, blade);
    const uSn = Math.abs(sn);
    let wShape = Math.pow(uSn, ez);
    if (b.disc) {
      // Batoid 3D hydrofoil cross-section: raised central cranial-visceral fuselage sloping via a smooth,
      // strictly monotonic concave fillet into sleek, thin cartilaginous pectoral wings.
      const wDisc = this.hw(s);
      const d = b.disc;
      if (wDisc > d.tailW * 1.45) {
        const bodyH = this.top(s) + this.bot(s);
        const coreFrac = clamp((bodyH * 1.18) / Math.max(0.03, wDisc), 0.14, 0.88);
        const wingBlend = smooth(d.tailW * 1.45, d.tailW * 3.2, wDisc);
        const hydrofoil = coreFrac * Math.pow(uSn, 0.94) + (1 - coreFrac) * Math.pow(uSn, 5.8);
        wShape = lerp(wShape, hydrofoil, wingBlend);
      }
    } else if (b.sq < 3.2 && blade < 0.95) {
      const bodyK = 1 - blade;
      wShape *= 1 + 0.065 * c * (1 - flat * 0.6) * bodyK;
      const kv = b.keelVentral ?? 0;
      if (kv > 0 && c < 0) wShape *= 1 - kv * 0.38 * Math.pow(-c, 1.4) * bodyK;
      // hydrodynamic pterygiophore ridge compression into dorsal & anal fin bases (eliminates tubby flat backs)
      const crest = b.crest ?? clamp((0.6 - b.W) * 0.58, 0.05, 0.28);
      const ac = Math.abs(c);
      if (ac > 0.64 && s > 0.14) {
        const ridge = Math.pow((ac - 0.64) / 0.36, 1.55) * (c > 0 ? 1 : 1 - flat * 0.85);
        wShape *= 1 - crest * ridge * smooth(0.14, 0.28, s) * bodyK;
      }
    }
    let w = this.hw(s) * wShape;
    if (this.opercle) {
      const hl = this.sp.HL;
      // smooth lateral opercular fullness (mid-flank gill cover, never creasing the midlines)
      const op = smooth(hl * 0.3, hl * 0.82, s) * (1 - smooth(hl * 0.84, hl * 1.22, s));
      w *= 1 + 0.028 * op * sn * sn;
    }
    // cranial relief: brow shelf, cheek fullness and the preopercular step (see headForm)
    const hf = this.headForm(s, phi);
    if (hf !== 1) w *= hf;
    // gill chamber: the skin under each gill cover is recessed (the cover itself is built by gills.ts)
    if (!this.rawMode && s > this.gS0 && s < this.gS1) {
      const hN = Math.acos(clamp(c, -1, 1)) / PI;
      let d = 0;
      for (const g of this.gills) d = Math.max(d, this.gillDepth(g, s, hN));
      if (d > 0) w = Math.max(w * 0.4, w - d * Math.min(1, 1.25 * Math.abs(sn)));
    }
    // hydrodynamic lateral caudal peduncle keel (tunas, billfishes, lamnid sharks, jacks)
    if (b.keel && s > 0.79 && s < 0.995) {
      const ks = Math.sin(PI * clamp((s - 0.8) / 0.19));
      const kp = Math.exp(-Math.pow(c / 0.2, 2));
      w += b.keel * ks * kp * Math.abs(sn);
    }
    return [y, Math.sign(sn) * w];
  }
  surface(s: number, phi: number, out = new THREE.Vector3()) {
    const [y, z] = this.sectionYZ(s, phi);
    return this.local(s, y, z, out);
  }
  /** lateral-projection height (SL) of the skin at (s, φ): the y of sectionYZ without the width work */
  yAt(s: number, phi: number) {
    const ro = this.sp.rostrum;
    const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
    const foil = this.foilEnv(s);
    const kR = this.tipRound(s);
    const edLoc = lerp(lerp(lerp(this.ed, Math.min(this.ed, 1), kR), 0.56, foil * 0.72), 1.18, blade);
    const evLoc = lerp(lerp(lerp(this.ev, Math.min(this.ev, 1), kR), 0.58, foil * 0.72), 1.18, blade);
    const c = Math.cos(phi);
    return c >= 0
      ? this.top(s) * Math.pow(c, edLoc)
      : -this.bot(s) * Math.pow(-c, evLoc);
  }
  /**
   * Station of the free hind edge of the preopercle at texture height h (0 dorsal … 1 ventral): the edge the
   * cheek rises to, just in front of the hinge line of the opercular plates (edge − len), overlapping it by
   * a twentieth of the pocket it covers – the same line head.ts draws its sutures from.
   */
  preopS(g: GillOpening, h: number) {
    return g.edge(h) - g.len(h) * 1.05 - 0.05 * g.over;
  }
  /**
   * Cranial relief of the loft itself, as a lateral-width multiplier at (s, φ): a low brow shelf over the
   * orbit, the fullness of the cheek between eye and jaw joint, and the small step where the cheek meets
   * the gill cover along the preopercle edge. headmap.ts paints the matching bones and sutures onto this
   * form. Kept clear of both midlines so the loft never creases there.
   */
  headForm(s: number, phi: number) {
    const sp = this.sp, hl = sp.HL, e = sp.eye;
    if (this.bent || sp.plan !== 'fish' || sp.body.disc || hl < 0.06 || s > hl * 1.3 || s <= 0.003) return 1;
    const sn = Math.sin(phi);
    if (Math.abs(sn) < 0.28) return 1;
    const c = Math.cos(phi);
    const lat = Math.pow(clamp((Math.abs(sn) - 0.25) / 0.75, 0, 1), 1.45);
    let m = 1;
    if (e.d > 0) {
      const t = Math.max(0.04, this.top(s));
      const ce = clamp(this.normY(e.s, this.eyeYn) / t, -0.85, 0.88);
      const ds = (s - e.s) / (1.05 * e.d + 0.012);
      // supraorbital brow ridge: frontal bone arching over the upper orbit
      m += 0.021 * Math.exp(-ds * ds) * Math.exp(-Math.pow((c - ce - 0.32) / 0.26, 2)) * lat;
      // lachrymal / suborbital shelf below and slightly ahead of the orbit
      const dLach = (s - (e.s - 0.32 * e.d)) / (0.85 * e.d + 0.01);
      m += 0.014 * Math.exp(-dLach * dLach) * Math.exp(-Math.pow((c - ce + 0.28) / 0.26, 2)) * lat;
      // nasal capsule boss on the preorbital snout
      if (e.s > 0.025) {
        const sNas = e.s * 0.55;
        const dNas = (s - sNas) / Math.max(0.008, e.s * 0.28);
        m += 0.012 * Math.exp(-dNas * dNas) * Math.exp(-Math.pow((c - (ce + 0.16)) / 0.24, 2)) * lat;
      }
      // adductor mandibulae cheek muscle swelling between the orbit, jaw hinge, and preopercle
      const sCheek = e.s + 0.58 * Math.max(0.018, this.hinge.s - e.s);
      const dc = (s - sCheek) / Math.max(0.018, 0.58 * Math.max(0.025, this.hinge.s - e.s));
      m += 0.026 * Math.exp(-dc * dc) * Math.exp(-Math.pow((c - ce + 0.40) / 0.38, 2)) * lat;
    }
    // preopercular step & anterior opercular boss
    const g = this.gills.find((q) => q.kind === 'opercle');
    if (g) {
      const hN = (phi <= PI ? phi : PI2 - phi) / PI;
      if (hN > g.h0 - 0.04 && hN < g.h1 + 0.02) {
        const pre = this.preopS(g, clamp(hN, g.h0, g.h1));
        const mar = g.edge(clamp(hN, g.h0, g.h1));
        m *= 1 + 0.014 * (1 - smooth(pre - 0.0035, pre + 0.0035, s)) * smooth(0.008, 0.03, s) * lat;
        // subtle opercular bone convexity over the upper hyomandibular socket
        const uOp = (s - pre) / Math.max(0.01, mar - pre);
        if (uOp > 0 && uOp < 1) {
          const vOp = (hN - g.h0) / Math.max(0.05, g.h1 - g.h0);
          m += 0.011 * Math.sin(PI * uOp) * Math.exp(-Math.pow((vOp - 0.32) / 0.28, 2)) * lat;
        }
      }
    }
    return m;
  }
  /** angle φ on the right flank at which the section reaches height y (kept just off the midlines) */
  phiAtY(s: number, y: number) {
    return this.phiLim(s, y, 0.985);
  }
  /** as phiAtY, but allowed to reach the dorsal / ventral midline exactly */
  phiRaw(s: number, y: number) {
    return this.phiLim(s, y, 1);
  }
  private phiLim(s: number, y: number, lim: number) {
    const ro = this.sp.rostrum;
    const blade = ro && (ro.kind === 'sword' || ro.kind === 'paddle' || ro.kind === 'saw') ? 1 - smooth(-0.02, 0.07, s) : 0;
    const foil = this.foilEnv(s);
    const kR = this.tipRound(s);
    const edLoc = lerp(lerp(lerp(this.ed, Math.min(this.ed, 1), kR), 0.56, foil * 0.72), 1.18, blade);
    const evLoc = lerp(lerp(lerp(this.ev, Math.min(this.ev, 1), kR), 0.58, foil * 0.72), 1.18, blade);
    const t = this.top(s), b = this.bot(s);
    let c: number;
    if (y >= 0) c = t < 1e-7 ? 0 : Math.pow(Math.min(y / t, lim), 1 / edLoc);
    else c = b < 1e-7 ? 0 : -Math.pow(Math.min(-y / b, lim), 1 / evLoc);
    return Math.acos(clamp(c, -1, 1));
  }
  /** outward surface point & normal for an attachment at (s, normalised y) on the right/left flank */
  attach(s: number, yn: number, side: 1 | -1 = 1) {
    const s1 = clamp(s, this.sMin + 0.0005, 0.9995);
    const phi = this.phiAtY(s1, this.normY(s1, yn));
    const ph = side === 1 ? phi : PI2 - phi;
    return { p: this.surface(s1, ph), n: this.normalAt(s1, ph), phi: ph };
  }
  // ── mouth & fleshy plasticity ─────────────────────────────────────────────
  /** height of the oral cleft at s (from the midline arch to the rictus) */
  mouthY(s: number) {
    const { mouthTip: a, rictus: r, sSym, wrap } = this;
    const m = this.sp.mouth;
    if (wrap !== 0 && s < a.s) {
      const y = lerp(this.arcY0, a.y, clamp((s - sSym) / Math.max(1e-6, a.s - sSym)));
      return clamp(y, -this.bot(s), this.top(s));
    }
    const t = clamp((s - a.s) / Math.max(1e-4, r.s - a.s));
    const y = lerp(a.y, r.y, t) + m.curve * m.gape * Math.sin(PI * t);
    return clamp(y, -this.bot(s) * 0.96, this.top(s) * 0.96);
  }
  hasJaw() {
    return this.jaw;
  }
  /** φ of the mouth seam for any station (on the midline in front of the arch, smoothly continued past the rictus) */
  seamPhi(s: number) {
