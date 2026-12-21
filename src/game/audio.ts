import { OnFootWeaponId, WeaponId } from './types';

export class AlpineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.36;
      master.connect(ctx.destination);
      this.masterGain = master;

      // White noise buffer for tire skid, explosions & snow wind
      const bufferSize = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Continuous low engine rumble
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 220;
      const engGain = ctx.createGain();
      engGain.gain.value = 0.0;
      osc.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = engGain;

      // Continuous filtered noise for tire drift hiss
      const driftSrc = ctx.createBufferSource();
      driftSrc.buffer = buf;
      driftSrc.loop = true;
      const dFilter = ctx.createBiquadFilter();
      dFilter.type = 'bandpass';
      dFilter.frequency.value = 920;
      dFilter.Q.value = 1.6;
      const dGain = ctx.createGain();
      dGain.gain.value = 0;
      driftSrc.connect(dFilter);
      dFilter.connect(dGain);
      dGain.connect(master);
      driftSrc.start();
      this.driftFilter = dFilter;
      this.driftGain = dGain;
    } catch {
      // Ignore audio init errors in restricted sandboxes
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
  }

  public updateContinuous(speedNorm: number, skidIntensity: number, isBoosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.driftGain || !this.driftFilter) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const targetFreq = 48 + speedNorm * 95 + (isBoosting ? 42 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.06 + speedNorm * 0.06 + (isBoosting ? 0.04 : 0), now, 0.08);

    this.driftFilter.frequency.setTargetAtTime(750 + skidIntensity * 850, now, 0.05);
    this.driftGain.gain.setTargetAtTime(skidIntensity * 0.14, now, 0.06);
  }

  public playWeapon(weaponId: WeaponId): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (weaponId === 'autocannon' || weaponId === 'bushidoCarbine' || weaponId === 'blackdraco') {
      osc.type = weaponId === 'blackdraco' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'bushidoCarbine' ? 310 : 220, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (weaponId === 'rail_slug' || weaponId === 'mini223') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(weaponId === 'mini223' ? 680 : 980, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (weaponId === 'mortar_rockets' || weaponId === 'harborShotgun') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(weaponId === 'harborShotgun' ? 145 : 170, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      // emp_arc
      osc.type = 'square';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public playOnFootWeapon(weaponId: OnFootWeaponId): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (weaponId === 'baretta9' || weaponId === 'glizzy19') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'glizzy19' ? 420 : 370, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.065);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (weaponId === 'mozzburg300') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.19);
      gain.gain.setValueAtTime(0.34, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(680, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.28, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        n.connect(f).connect(ng).connect(this.masterGain);
        n.start(now);
        n.stop(now + 0.18);
      }
    } else if (weaponId === 'black_draco_762') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(275, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.085);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (weaponId === 'stampede_3030') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.14);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(1150, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        n.connect(f).connect(ng).connect(this.masterGain);
        n.start(now);
        n.stop(now + 0.13);
      }
    } else if (weaponId === 'mini14_223' || weaponId === 'winchesstar300') {
      osc.type = 'sawtooth';
      const startFreq = weaponId === 'winchesstar300' ? 760 : 540;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.16);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      // rpeeg rocket launch whoosh
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.34);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.37);
      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(920, now);
        f.frequency.exponentialRampToValueAtTime(180, now + 0.35);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.26, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        n.connect(f).connect(ng).connect(this.masterGain);
        n.start(now);
        n.stop(now + 0.38);
      }
    }
  }

  public playReload(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [290, 440].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.09, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.06);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.07);
    });
  }

  public playCameraShutter(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp two-stage mechanical DSLR shutter click
    [0, 0.055].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(idx === 0 ? 2200 : 1450, now + offset);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.042);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now + offset);
      src.stop(now + offset + 0.048);
    });
  }

  public playExplosion(heavy = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 520 : 380, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + (heavy ? 0.55 : 0.34));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.5 : 0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.58 : 0.36));

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now);
    src.stop(now + (heavy ? 0.6 : 0.38));
  }

  public playImpact(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(Math.min(0.4, 0.12 + intensity * 0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playComboChime(tier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [330, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, tier - 1))];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.setValueAtTime(freq * 1.25, now + 0.06);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCashReward(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.16, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
