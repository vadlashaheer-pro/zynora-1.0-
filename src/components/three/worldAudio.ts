import type { WorldWeatherId } from '../../types/zynoraWorld';

type AudioBiome =
  | 'city'
  | 'forest'
  | 'village'
  | 'fantasy'
  | 'island'
  | 'desert'
  | 'polar'
  | 'cave'
  | 'underwater';

/**
 * Zero-dependency Web Audio API procedural sound engine for Zynora World.
 * Synthesizes region ambience (city hum, forest breeze, village calm, fantasy shimmer,
 * ocean waves, rain hiss) and tactile SFX (footsteps, interactions, build snaps, clues).
 */
export class ZynoraWorldAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private muted = true;
  private volume = 0.45;
  private biome: AudioBiome = 'city';
  private weather: string = 'sunny';
  private isIndoors = false;
  private lastStepTime = 0;
  private ambientCueTimer = 3.5;

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Filtered pink-ish noise bed for wind / surf / rain
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
      }

      this.noiseSource = this.ctx.createBufferSource();
      this.noiseSource.buffer = noiseBuffer;
      this.noiseSource.loop = true;

      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'lowpass';
      this.noiseFilter.frequency.value = 420;

      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0.12;

      this.noiseSource.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      this.noiseSource.start();

      // Subtle harmonic drone for city/fantasy ambience
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sine';
      this.droneOsc.frequency.value = 110;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.025;
      this.droneOsc.connect(this.droneGain);
      this.droneGain.connect(this.masterGain);
      this.droneOsc.start();

      // Dynamic vehicle/helicopter engine synthesizer
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0001;
      this.engineOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      this.applyAmbienceProfile();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted) {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.12);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  public setAmbience(biome: AudioBiome, weather: WorldWeatherId | string, isIndoors = false) {
    if (this.biome === biome && this.weather === weather && this.isIndoors === isIndoors) return;
    this.biome = biome;
    this.weather = weather;
    this.isIndoors = isIndoors;
    this.applyAmbienceProfile();
  }

  public tickAmbientLife(dt: number, isNight: boolean, isIndoors: boolean): void {
    if (this.muted || !this.ctx || isIndoors || this.biome === 'underwater' || this.biome === 'cave') return;
    const harsh = this.weather === 'stormy' || this.weather === 'sandstorm';
    if (harsh) return;

    this.ambientCueTimer -= dt;
    if (this.ambientCueTimer > 0) return;
    this.ambientCueTimer = 4.5 + Math.random() * 6.5;

    if (isNight) {
      // Soft rhythmic evening cricket chirp in village / forest / grasslands
      if (this.biome === 'village' || this.biome === 'forest' || this.biome === 'fantasy') {
        this.playTone(3200, 0.045, 'sine', 0.014, 0);
        this.playTone(3320, 0.045, 'sine', 0.012, 0.075);
      }
    } else if (this.biome === 'forest' || this.biome === 'village' || this.biome === 'island') {
      // Gentle melodic daytime bird trill
      const base = 1550 + Math.random() * 480;
      this.playTone(base, 0.07, 'sine', 0.018, 0);
      this.playTone(base * 1.18, 0.09, 'sine', 0.016, 0.085);
    }
  }

  private applyAmbienceProfile() {
    if (!this.ctx || !this.noiseFilter || !this.noiseGain || !this.droneOsc || !this.droneGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const isRain = this.weather === 'rain' || this.weather === 'rainy';
    const isStorm = this.weather === 'stormy';
    const isWindy = this.weather === 'windy' || this.weather === 'sandstorm';
    const isSnow = this.weather === 'snowy';

    let filterFreq = 380;
    let noiseVol = 0.12;
    let droneFreq = 110;
    let droneVol = 0.02;

    switch (this.biome) {
      case 'city':
        filterFreq = 260;
        noiseVol = 0.1;
        droneFreq = 98;
        droneVol = 0.022;
        break;
      case 'forest':
        filterFreq = 680;
        noiseVol = 0.15;
        droneFreq = 146.83;
        droneVol = 0.012;
        break;
      case 'village':
        filterFreq = 520;
        noiseVol = 0.11;
        droneFreq = 164.81;
        droneVol = 0.015;
        break;
      case 'fantasy':
        filterFreq = 760;
        noiseVol = 0.1;
        droneFreq = 220;
        droneVol = 0.032;
        break;
      case 'island':
        filterFreq = 440;
        noiseVol = 0.24;
        droneFreq = 130.81;
        droneVol = 0.012;
        break;
      case 'desert':
        filterFreq = 580;
        noiseVol = 0.19;
        droneFreq = 123.47;
        droneVol = 0.014;
        break;
      case 'polar':
        filterFreq = 920;
        noiseVol = 0.22;
        droneFreq = 174.61;
        droneVol = 0.016;
        break;
      case 'cave':
        filterFreq = 220;
        noiseVol = 0.09;
        droneFreq = 82.41;
        droneVol = 0.032;
        break;
      case 'underwater':
        filterFreq = 180;
        noiseVol = 0.26;
        droneFreq = 73.42;
        droneVol = 0.025;
        break;
    }

    if (isStorm) {
      filterFreq = Math.max(filterFreq, 1650);
      noiseVol = Math.min(0.42, noiseVol + 0.24);
    } else if (isRain) {
      filterFreq = Math.max(filterFreq, 1350);
      noiseVol = Math.min(0.36, noiseVol + 0.16);
    } else if (isWindy) {
      filterFreq = Math.max(filterFreq, 980);
      noiseVol = Math.min(0.32, noiseVol + 0.12);
    } else if (isSnow) {
      filterFreq = Math.min(filterFreq, 460);
      noiseVol = Math.max(0.08, noiseVol * 0.85);
    }

    // Muffle outdoor ambience naturally when stepping inside a home, café, market, office, or library
    if (this.isIndoors) {
      filterFreq = Math.min(filterFreq, 320);
      noiseVol *= 0.42;
      droneVol *= 0.7;
    }

    this.noiseFilter.frequency.setTargetAtTime(filterFreq, now, 0.4);
    this.noiseGain.gain.setTargetAtTime(noiseVol, now, 0.4);
    this.droneOsc.frequency.setTargetAtTime(droneFreq, now, 0.5);
    this.droneGain.gain.setTargetAtTime(droneVol, now, 0.5);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delay = 0
  ) {
    if (this.muted || !this.ensureContext() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep(isRunning: boolean) {
    if (this.muted) return;
    const now = performance.now();
    const interval = isRunning ? 280 : 440;
    if (now - this.lastStepTime < interval) return;
    this.lastStepTime = now;
    const pitch = this.biome === 'island' ? 120 : this.biome === 'forest' ? 150 : 185;
    this.playTone(pitch + Math.random() * 24, 0.065, 'triangle', 0.045);
  }

  public playJump() {
    this.playTone(230, 0.08, 'sine', 0.06, 0);
    this.playTone(360, 0.11, 'sine', 0.05, 0.045);
  }

  public playInteract() {
    this.playTone(523.25, 0.12, 'sine', 0.09, 0);
    this.playTone(659.25, 0.16, 'sine', 0.08, 0.07);
  }

  public playBuildPlace() {
    this.playTone(280, 0.08, 'triangle', 0.12, 0);
    this.playTone(420, 0.11, 'sine', 0.08, 0.04);
  }

  public playBuildDelete() {
    this.playTone(300, 0.09, 'sawtooth', 0.06, 0);
    this.playTone(190, 0.12, 'triangle', 0.07, 0.05);
  }

  public playClueFound() {
    this.playTone(587.33, 0.14, 'sine', 0.1, 0);
    this.playTone(739.99, 0.16, 'sine', 0.1, 0.09);
    this.playTone(880, 0.25, 'triangle', 0.11, 0.18);
  }

  public playMysterySolved() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.34, 'triangle', 0.11, idx * 0.1);
    });
  }

  public playTravelWhoosh() {
    this.playTone(320, 0.22, 'sine', 0.08, 0);
    this.playTone(640, 0.28, 'sine', 0.07, 0.08);
  }

  public playMineHit() {
    this.playTone(170, 0.07, 'square', 0.09, 0);
    this.playTone(310, 0.08, 'triangle', 0.07, 0.03);
  }

  public playSwordSwing() {
    this.playTone(460, 0.06, 'sawtooth', 0.06, 0);
    this.playTone(210, 0.1, 'triangle', 0.08, 0.04);
  }

  public playHarvest() {
    this.playTone(440, 0.09, 'sine', 0.08, 0);
    this.playTone(660, 0.13, 'triangle', 0.09, 0.06);
  }

  public updateVehicleEngine(active: boolean, speedRatio: number, isAerial = false) {
    if (!this.ctx || !this.engineOsc || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    const baseFreq = isAerial ? 38 + clamped * 28 : 54 + clamped * 96;
    const filterFreq = isAerial ? 240 + clamped * 260 : 180 + clamped * 440;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.08);
    this.engineGain.gain.setTargetAtTime(isAerial ? 0.055 : 0.045 + clamped * 0.025, now, 0.1);
  }

  public playHorn() {
    this.playTone(392, 0.24, 'sawtooth', 0.09, 0);
    this.playTone(493.88, 0.24, 'sawtooth', 0.08, 0);
  }

  public playDoorToggle(isOpen: boolean) {
    this.playTone(isOpen ? 210 : 280, 0.1, 'triangle', 0.08, 0);
    this.playTone(isOpen ? 290 : 190, 0.12, 'sine', 0.06, 0.06);
  }

  public playChestOpen() {
    this.playTone(440, 0.12, 'triangle', 0.09, 0);
    this.playTone(554.37, 0.14, 'triangle', 0.09, 0.08);
    this.playTone(659.25, 0.22, 'sine', 0.1, 0.16);
  }

  public playCoinTrade() {
    this.playTone(880, 0.09, 'sine', 0.08, 0);
    this.playTone(1318.5, 0.14, 'sine', 0.09, 0.07);
  }

  public playWaterSplash() {
    this.playTone(190, 0.12, 'sine', 0.07, 0);
    this.playTone(135, 0.18, 'triangle', 0.06, 0.05);
  }

  public dispose() {
    try {
      this.noiseSource?.stop();
      this.droneOsc?.stop();
      this.engineOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already-closed context
    }
    this.ctx = null;
  }
}
