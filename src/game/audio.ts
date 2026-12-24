import { clamp, getProf, VehicleDef } from './data';

interface HornNodes {
  o1: OscillatorNode;
  o2: OscillatorNode;
  o3: OscillatorNode | null;
  g: GainNode;
}

export class SimAudio {
  private audioCtx: AudioContext | null = null;
  private mainOsc!: OscillatorNode;
  private subOsc!: OscillatorNode;
  private harmOsc!: OscillatorNode;
  private harm2Osc!: OscillatorNode;
  private lfoOsc!: OscillatorNode;
  private lugLfo!: OscillatorNode;
  private turboOsc!: OscillatorNode;
  private whineOsc!: OscillatorNode;
  private jakeOsc!: OscillatorNode;
  private lfoGain!: GainNode;
  private lugGain!: GainNode;
  private turboGain!: GainNode;
  private whineGain!: GainNode;
  private jakeGain!: GainNode;
  private masterGain!: GainNode;
  private subGain!: GainNode;
  private harmGain!: GainNode;
  private harm2Gain!: GainNode;
  private engFilter!: BiquadFilterNode;
  private intakeFilter!: BiquadFilterNode;
  private shaper!: WaveShaperNode;
  private screechGain!: GainNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private roadGain!: GainNode;
  private roadFilter!: BiquadFilterNode;
  private rattleGain!: GainNode;
  private jetGain!: GainNode;
  private jetFilter!: BiquadFilterNode;
  private noiseBuffer: AudioBuffer | null = null;
  private hornNodes: HornNodes | null = null;
  private starterTimerId: number | null = null;
  private combustionTimerId: number | null = null;
  private starterSession = 0;
  private lastGasForFx = 0;

  public soundEnabled = true;
  public platformMuted = false;
  public fxCooldown = { bov: 0, pop: 0, squeal: 0, bumpF: 0, bumpR: 0, crash: 0, horn: 0, lane: 0 };

  public setPlatformMuted(muted: boolean): void {
    this.platformMuted = muted;
    if (muted) {
      this.stopHorn();
      if (this.audioCtx) {
        const t = this.audioCtx.currentTime;
        [
          this.masterGain,
          this.turboGain,
          this.whineGain,
          this.screechGain,
          this.windGain,
          this.roadGain,
          this.jakeGain,
          this.rattleGain,
          this.lugGain,
          this.jetGain,
        ].forEach((g) => g?.gain?.setTargetAtTime(0, t, 0.02));
      }
    }
  }

  private makeDistortionCurve(a = 14): Float32Array<ArrayBuffer> {
    const n = 256;
    const c = new Float32Array(new ArrayBuffer(n * 4));
    for (let i = 0; i < n; i++) c[i] = Math.tanh(((i * 2) / n - 1) * (1 + a * 0.13));
    return c;
  }

  public init(veh: VehicleDef): void {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.audioCtx = ctx;

    const bSz = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bSz, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bSz; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    const mkO = (t: OscillatorType) => {
      const o = ctx.createOscillator();
      o.type = t;
      return o;
    };
    const mkG = (v: number) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };

    this.mainOsc = mkO('sawtooth');
    this.subOsc = mkO('sine');
    this.harmOsc = mkO('triangle');
    this.harm2Osc = mkO('sawtooth');
    this.lfoOsc = mkO('sine');
    this.lugLfo = mkO('triangle');
    this.turboOsc = mkO('sine');
    this.whineOsc = mkO('triangle');
    this.jakeOsc = mkO('sawtooth');

    this.lfoGain = mkG(0);
    this.lugGain = mkG(0);
    this.turboGain = mkG(0);
    this.whineGain = mkG(0);
    this.jakeGain = mkG(0);
    this.masterGain = mkG(0);
    this.subGain = mkG(0.85);
    this.harmGain = mkG(0.42);
    this.harm2Gain = mkG(0.18);

    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 240;
    this.engFilter.Q.value = 2.4;

    this.intakeFilter = ctx.createBiquadFilter();
    this.intakeFilter.type = 'peaking';
    this.intakeFilter.frequency.value = 420;
    this.intakeFilter.Q.value = 1.4;
    this.intakeFilter.gain.value = 3.5;

    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = this.makeDistortionCurve(14);
    this.shaper.oversample = '2x';

    this.lfoOsc.connect(this.lfoGain);
    this.lfoGain.connect(this.engFilter.frequency);
    this.lugLfo.connect(this.lugGain);
    this.lugGain.connect(this.masterGain.gain);

    this.mainOsc.connect(this.shaper);
    this.harmOsc.connect(this.harmGain);
    this.harmGain.connect(this.shaper);
    this.harm2Osc.connect(this.harm2Gain);
    this.harm2Gain.connect(this.shaper);
    this.shaper.connect(this.engFilter);
    this.subOsc.connect(this.subGain);
    this.subGain.connect(this.engFilter);
    this.engFilter.connect(this.intakeFilter);
    this.intakeFilter.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    this.turboOsc.connect(this.turboGain);
    this.turboGain.connect(ctx.destination);
    this.whineOsc.connect(this.whineGain);
    this.whineGain.connect(ctx.destination);

    const jF = ctx.createBiquadFilter();
    jF.type = 'lowpass';
    jF.frequency.value = 210;
    this.jakeOsc.connect(jF);
    jF.connect(this.jakeGain);
    this.jakeGain.connect(ctx.destination);

    const mkN = (tp: BiquadFilterType, fr: number, q: number, gv: number): [BiquadFilterNode, GainNode] => {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = tp;
      f.frequency.value = fr;
      f.Q.value = q;
      const g = mkG(gv);
      s.connect(f);
      f.connect(g);
      g.connect(ctx.destination);
      s.start();
      return [f, g];
    };

    [, this.screechGain] = mkN('bandpass', 1180, 5.5, 0);
    [this.windFilter, this.windGain] = mkN('bandpass', 340, 0.9, 0);
    [this.roadFilter, this.roadGain] = mkN('lowpass', 190, 0.7, 0);
    [, this.rattleGain] = mkN('bandpass', 680, 2, 0);
    [this.jetFilter, this.jetGain] = mkN('lowpass', 480, 1.2, 0);

    [
      this.mainOsc,
      this.subOsc,
      this.harmOsc,
      this.harm2Osc,
      this.lfoOsc,
      this.lugLfo,
      this.turboOsc,
      this.whineOsc,
      this.jakeOsc,
    ].forEach((o) => o.start());

    this.applyVehicleShape(veh);
  }

  public applyVehicleShape(veh: VehicleDef): void {
    if (!this.audioCtx || !this.shaper) return;
    const p = getProf(veh.sound);
    this.shaper.curve = this.makeDistortionCurve(p.dist);
    this.mainOsc.type = p.wave;
    this.engFilter.Q.value = p.q;
  }

  public oneShotNoise(dur: number, freq: number, type: BiquadFilterType, q: number, vol: number, freqEnd?: number): void {
    if (!this.audioCtx || !this.soundEnabled || !this.noiseBuffer) return;
    const t = this.audioCtx.currentTime;
    const s = this.audioCtx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const f = this.audioCtx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    if (q) f.Q.value = q;
    const g = this.audioCtx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.audioCtx.destination);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  public playTone(tp: OscillatorType, f1: number, f2: number, dur: number, vol: number): void {
    if (!this.audioCtx || !this.soundEnabled) return;
    const t = this.audioCtx.currentTime;
    const o = this.audioCtx.createOscillator();
    const g = this.audioCtx.createGain();
    o.type = tp;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.audioCtx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  public cancelStarter(): void {
    if (this.starterTimerId !== null) window.clearTimeout(this.starterTimerId);
    if (this.combustionTimerId !== null) window.clearTimeout(this.combustionTimerId);
    this.starterTimerId = null;
    this.combustionTimerId = null;
    this.starterSession++;
  }

  public playStarterCrank(veh: VehicleDef, onDone: () => void): void {
    this.cancelStarter();
    const myS = this.starterSession;
    if (!this.audioCtx || !this.soundEnabled) {
      this.starterTimerId = window.setTimeout(() => {
        if (myS === this.starterSession) onDone();
      }, 280);
      return;
    }
    const ctx = this.audioCtx;
    const t = ctx.currentTime;
    let pul = 3;
    let itv = 0.095;
    let pit = 120;
    let fc = 420;
    let cb = false;

    if (veh.cat === 'plane') {
      pul = veh.planeType === 'jet' || veh.planeType === 'fighter' ? 2 : 4;
      itv = 0.15;
      pit = veh.planeType === 'prop' || veh.planeType === 'cargo' ? 95 : 240;
      fc = 600;
      cb = true;
    } else if (veh.cat === 'truck' || veh.cat === 'bus') {
      pul = 4;
      itv = 0.145;
      pit = veh.id.startsWith('semi_') ? 72 : 84;
      fc = 340;
      cb = true;
    } else if (veh.cat === 'tractor') {
      pul = 5;
      itv = 0.165;
      pit = 68;
      fc = 300;
      cb = true;
    } else if (veh.id === 'bullet' || veh.id === 'cruiser') {
      pul = 3;
      itv = 0.12;
      pit = 95;
      fc = 380;
      cb = true;
    } else if (veh.cat === 'bike') {
      pul = 3;
      itv = 0.068;
      pit = 195;
      fc = 650;
    } else {
      pul = 3;
      itv = 0.08;
      pit = 140;
      fc = 520;
    }

    for (let i = 0; i < pul; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      o.type = veh.cat === 'car' ? 'triangle' : 'sawtooth';
      o.frequency.setValueAtTime(pit, t + i * itv);
      o.frequency.linearRampToValueAtTime(pit * 0.72, t + i * itv + itv * 0.72);
      lp.type = 'lowpass';
      lp.frequency.value = fc;
      g.gain.setValueAtTime(0.001, t + i * itv);
      g.gain.linearRampToValueAtTime(0.08, t + i * itv + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * itv + itv * 0.88);
      o.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      o.start(t + i * itv);
      o.stop(t + i * itv + itv * 0.92);
    }

    if (cb) {
      this.combustionTimerId = window.setTimeout(() => {
        if (myS === this.starterSession) {
          this.oneShotNoise(0.28, 350, 'lowpass', 1, 0.09);
        }
      }, (pul - 0.3) * itv * 1000);
    }
    this.starterTimerId = window.setTimeout(() => {
      if (myS === this.starterSession) onDone();
    }, pul * itv * 1000);
  }

  public playGearShiftClunk(cat: string): void {
    const h = cat === 'truck' || cat === 'bus' || cat === 'tractor';
    this.playTone('triangle', h ? 155 : 290, h ? 58 : 110, h ? 0.08 : 0.045, h ? 0.11 : 0.06);
  }

  public playGrind(): void {
    this.playTone('sawtooth', 88, 88, 0.17, 0.08);
    this.playTone('square', 123, 123, 0.17, 0.06);
  }

  public playStallCough(): void {
    this.playTone('sawtooth', 52, 22, 0.085, 0.09);
    window.setTimeout(() => this.playTone('sawtooth', 38, 20, 0.085, 0.08), 90);
  }

  public playAirBrakeHiss(cat: string): void {
    if (cat === 'truck' || cat === 'bus') this.oneShotNoise(0.25, 2650, 'bandpass', 1.4, 0.065);
  }

  public playTurboBlowOff(): void {
    this.oneShotNoise(0.22, 2900, 'bandpass', 4, 0.048, 1100);
  }

  public playExhaustPop(): void {
    this.oneShotNoise(0.07, 520, 'lowpass', 1, 0.09);
    window.setTimeout(() => this.oneShotNoise(0.07, 480, 'lowpass', 1, 0.07), 85);
  }

  public playSuspensionThud(i: number): void {
    this.playTone('sine', 105, 30, 0.17, clamp(0.06 + i * 0.14, 0.04, 0.22));
  }

  public playBrakeSqueal(): void {
    this.playTone('sine', 2150 + Math.random() * 220, 2150, 0.16, 0.015);
  }

  public playStallBeep(): void {
    this.playTone('square', 880, 880, 0.14, 0.045);
  }

  public playGearServo(): void {
    this.oneShotNoise(0.38, 420, 'bandpass', 3, 0.045, 220);
  }

  public playBlast(): void {
    this.oneShotNoise(0.85, 1100, 'lowpass', 1, 0.32, 70);
  }

  public playSuccessChime(): void {
    [523.25, 659.25, 783.99].forEach((f, i) => window.setTimeout(() => this.playTone('triangle', f, f, 0.25, 0.06), i * 90));
  }

  public playCrash(intensity = 0.7): void {
    if (!this.audioCtx || !this.soundEnabled) return;
    const s = clamp(intensity, 0.25, 1.2);
    // Low sub thud + metallic body crunch + short scrape tail
    this.playTone('sine', 135, 28, 0.28, clamp(0.18 * s, 0.06, 0.28));
    this.playTone('sawtooth', 92, 34, 0.22, clamp(0.08 * s, 0.03, 0.14));
    this.oneShotNoise(0.24 + s * 0.12, 920 + s * 420, 'bandpass', 1.1, clamp(0.14 * s, 0.05, 0.24), 210);
    window.setTimeout(() => {
      this.oneShotNoise(0.22, 1850, 'bandpass', 2.4, clamp(0.065 * s, 0.02, 0.11), 650);
    }, 55);
  }

  public playTrafficHorn(pitchMul = 1): void {
    if (!this.audioCtx || !this.soundEnabled) return;
    const ctx = this.audioCtx;
    const t = ctx.currentTime;
    const base = 305 * clamp(pitchMul, 0.7, 1.5);
    [base, base * 1.25].forEach((f) => {
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.04, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.36);
      lp.type = 'lowpass';
      lp.frequency.value = 1150;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.035);
      g.gain.setValueAtTime(0.038, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  }

  public playLaneWhoosh(): void {
    if (!this.audioCtx || !this.soundEnabled) return;
    this.oneShotNoise(0.16, 420, 'bandpass', 1.3, 0.038, 190);
  }

  public update(
    dt: number,
    veh: VehicleDef,
    gear: number,
    rpm: number,
    gas: number,
    running: boolean,
    loadRatio: number,
    climbStrain: number,
    slipAmt: number,
    speedMs: number,
    jakeActive: boolean,
    lugging: boolean,
    sportTune: boolean,
    afterburner: boolean
  ): void {
    if (!this.audioCtx) return;
    const t = this.audioCtx.currentTime;
    if (!this.soundEnabled || this.platformMuted) {
      [
        this.masterGain,
        this.turboGain,
        this.whineGain,
        this.screechGain,
        this.windGain,
        this.roadGain,
        this.jakeGain,
        this.rattleGain,
        this.lugGain,
        this.jetGain,
      ].forEach((g) => g.gain.setTargetAtTime(0, t, 0.04));
      return;
    }

    (Object.keys(this.fxCooldown) as Array<keyof typeof this.fxCooldown>).forEach((k) => {
      if (this.fxCooldown[k] > 0) this.fxCooldown[k] = Math.max(0, this.fxCooldown[k] - dt);
    });

    this.screechGain.gain.setTargetAtTime(slipAmt > 0.1 ? clamp(slipAmt * 0.09, 0, 0.11) : 0, t, 0.03);
    const absS = Math.abs(speedMs);
    this.windFilter.frequency.setTargetAtTime(260 + absS * 26, t, 0.08);
    this.windGain.gain.setTargetAtTime(absS > 3 ? clamp((absS - 3) / 48, 0, 1) * 0.062 : 0, t, 0.08);
    // Continuous tire-on-asphalt road rumble scaling with speed (ground vehicles only)
    const isAir = veh.cat === 'plane';
    this.roadFilter.frequency.setTargetAtTime(125 + absS * 7.5, t, 0.09);
    this.roadGain.gain.setTargetAtTime(!isAir && absS > 1.5 ? clamp((absS - 1.5) / 34, 0, 1) * 0.055 : 0, t, 0.09);
    this.jakeOsc.frequency.setTargetAtTime(28 + (rpm / veh.maxRpm) * 18, t, 0.04);
    this.jakeGain.gain.setTargetAtTime(jakeActive && running ? 0.058 : 0, t, 0.04);

    if (!running || rpm < 50) {
      [this.masterGain, this.turboGain, this.whineGain, this.rattleGain, this.lugGain, this.jetGain].forEach((g) =>
        g.gain.setTargetAtTime(0, t, 0.05)
      );
      return;
    }

    const p = getProf(veh.sound);
    const nR = clamp(rpm / veh.maxRpm, 0, 1);
    const sportBonus = sportTune && veh.cat !== 'plane' ? 1.12 : 1;
    const str = clamp(loadRatio * 0.65 + climbStrain * 0.75, 0, 1.35);
    const freq = (p.base + nR * p.span) * (1 - str * (gas > 0.15 ? 0.15 : 0.05)) * sportBonus;
    const filt = clamp((p.filtBase + gas * p.filtSpan + nR * p.filtSpan * 0.78) * (1 - str * 0.12) + str * gas * 145, 60, 4400);
    const lfoF = p.lfoMul > 0 ? Math.max(4, (rpm / 60) * p.lfoMul) : 10;
    const safeLfo = Math.min(p.lfoDepth * (0.7 + gas * 0.65) * (1 + str * 0.75), Math.max(0, filt - 35));

    this.mainOsc.frequency.setTargetAtTime(freq, t, 0.025);
    this.subOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.025);
    this.harmOsc.frequency.setTargetAtTime(freq * p.harm, t, 0.025);
    this.harm2Osc.frequency.setTargetAtTime(freq * 2, t, 0.025);
    this.subGain.gain.setTargetAtTime(p.sub * (1 + str * 0.55), t, 0.05);
    this.intakeFilter.frequency.setTargetAtTime(340 + gas * 620, t, 0.05);
    this.intakeFilter.gain.setTargetAtTime(2 + gas * 5, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(filt, t, 0.035);
    this.lfoOsc.frequency.setTargetAtTime(lfoF, t, 0.035);
    this.lfoGain.gain.setTargetAtTime(safeLfo, t, 0.035);

    const revB = gear === -1 ? 1.8 : 1;
    if (p.whine > 0 && (absS > 2 || veh.cat === 'plane')) {
      this.whineOsc.frequency.setTargetAtTime(320 + nR * 1850 + absS * 8, t, 0.05);
      this.whineGain.gain.setTargetAtTime(p.whine * revB * (0.35 + gas * 0.65) * (0.3 + nR * 0.7), t, 0.05);
    } else {
      this.whineGain.gain.setTargetAtTime(0, t, 0.05);
    }

    if (veh.cat === 'plane' && (veh.planeType === 'jet' || veh.planeType === 'fighter')) {
      const ab = afterburner ? 1.75 : 1;
      this.jetFilter.frequency.setTargetAtTime((360 + gas * 1400) * ab, t, 0.06);
      this.jetGain.gain.setTargetAtTime((0.04 + gas * 0.09) * ab, t, 0.05);
    } else {
      this.jetGain.gain.setTargetAtTime(0, t, 0.05);
    }

    if (p.turbo > 0 && nR > 0.28 && gas > 0.2) {
      this.turboOsc.frequency.setTargetAtTime(1280 + nR * 2200 - str * 160, t, 0.06);
      this.turboGain.gain.setTargetAtTime(p.turbo * gas * nR * (1 + str * 0.6), t, 0.06);
    } else {
      this.turboGain.gain.setTargetAtTime(0, t, 0.05);
    }

    this.rattleGain.gain.setTargetAtTime(p.rattle * (0.6 + nR * 0.6 + str * 0.4), t, 0.06);
    this.lugLfo.frequency.setTargetAtTime(11, t, 0.04);
    this.lugGain.gain.setTargetAtTime(lugging ? 0.038 : 0, t, 0.04);

    if (this.lastGasForFx > 0.6 && gas < 0.15 && nR > 0.5 && veh.cat !== 'plane') {
      if (p.turbo > 0.005 && this.fxCooldown.bov <= 0) {
        this.playTurboBlowOff();
        this.fxCooldown.bov = 0.7;
      } else if ((veh.id === 'yellow_gt' || veh.id === 'blue_r1' || veh.id === 'naked_blk' || sportTune) && this.fxCooldown.pop <= 0) {
        this.playExhaustPop();
        this.fxCooldown.pop = 0.65;
      }
    }
    this.lastGasForFx = gas;
    this.masterGain.gain.setTargetAtTime(0.05 + gas * 0.048 + nR * 0.028 + str * gas * 0.024, t, 0.04);
  }

  public startHorn(veh: VehicleDef): void {
    this.init(veh);
    if (!this.audioCtx || !this.soundEnabled || this.hornNodes) return;
    const ctx = this.audioCtx;
    const map: Record<string, [number, number, number, OscillatorType, number]> = {
      air_indian: [293, 369, 440, 'sawtooth', 0.075],
      air_deep: [220, 277, 0, 'sawtooth', 0.085],
      air_dual: [311, 392, 0, 'sawtooth', 0.08],
      car_beep: [440, 554, 0, 'triangle', 0.065],
      car_dual: [392, 493, 0, 'sawtooth', 0.07],
      tractor_horn: [320, 328, 0, 'square', 0.055],
      bike_horn: [520, 650, 0, 'triangle', 0.075],
    };
    const m = map[veh.horn] || [330, 415, 0, 'sawtooth', 0.08];
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o1.type = m[3];
    o2.type = m[3];
    o1.frequency.value = m[0];
    o2.frequency.value = m[1];
    flt.type = 'lowpass';
    flt.frequency.value = 1450;
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(m[4], ctx.currentTime + 0.03);
    o1.connect(flt);
    o2.connect(flt);
    let o3: OscillatorNode | null = null;
    if (m[2] > 0) {
      o3 = ctx.createOscillator();
      o3.type = m[3];
      o3.frequency.value = m[2];
      o3.connect(flt);
      o3.start();
    }
    flt.connect(g);
    g.connect(ctx.destination);
    o1.start();
    o2.start();
    this.hornNodes = { o1, o2, o3, g };
  }

  public stopHorn(): void {
    if (!this.hornNodes || !this.audioCtx) return;
    const { o1, o2, o3, g } = this.hornNodes;
    g.gain.setTargetAtTime(0.0001, this.audioCtx.currentTime, 0.03);
    window.setTimeout(() => {
      try {
        o1.stop();
        o2.stop();
        if (o3) o3.stop();
      } catch {
        // ignore
      }
    }, 80);
    this.hornNodes = null;
  }

  public dispose(): void {
    this.cancelStarter();
    this.stopHorn();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
