export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private sfx: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private nextStepTime = 0;
  private step = 0;
  private muted = false;

  async start(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.music = this.context.createGain();
      this.sfx = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.music.gain.value = 0.34;
      this.sfx.gain.value = 0.72;
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.context.destination);
      this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let seed = 731;
      for (let i = 0; i < data.length; i += 1) {
        seed = (seed * 16807) % 2147483647;
        data[i] = (seed / 1073741823.5 - 1) * 0.7;
      }
      const wind = this.context.createBufferSource();
      this.windFilter = this.context.createBiquadFilter();
      this.windGain = this.context.createGain();
      wind.buffer = this.noiseBuffer;
      wind.loop = true;
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 500;
      this.windFilter.Q.value = 0.7;
      this.windGain.gain.value = 0.02;
      wind.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      wind.start();
      this.nextStepTime = this.context.currentTime + 0.05;
    }
    await this.context.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.context && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.context.currentTime, 0.03);
  }

  update(speed: number, active: boolean): void {
    const context = this.context;
    if (!context || !this.windGain || !this.windFilter) return;
    const intensity = Math.max(0, Math.min(1, speed / 48));
    this.windGain.gain.setTargetAtTime(active ? 0.025 + intensity * 0.16 : 0.018, context.currentTime, 0.08);
    this.windFilter.frequency.setTargetAtTime(350 + intensity * 1500, context.currentTime, 0.08);
    if (!active) {
      this.nextStepTime = context.currentTime + 0.05;
      return;
    }
    const stepDuration = 60 / 150 / 2;
    while (this.nextStepTime < context.currentTime + 0.12) {
      this.scheduleStep(this.step, this.nextStepTime);
      this.nextStepTime += stepDuration;
      this.step = (this.step + 1) % 32;
    }
  }

  private tone(frequency: number, when: number, duration: number, type: OscillatorType, volume: number, destination: AudioNode): void {
    const context = this.context;
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.03);
  }

  private noise(when: number, duration: number, volume: number, frequency: number, destination: AudioNode): void {
    const context = this.context;
    if (!context || !this.noiseBuffer) return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(when);
    source.stop(when + duration + 0.02);
  }

  private scheduleStep(step: number, when: number): void {
    if (!this.music) return;
    const bass = [55, 55, 65.41, 49][Math.floor(step / 8) % 4];
    if (step % 4 === 0) this.tone(bass, when, 0.22, 'sawtooth', 0.16, this.music);
    if (step % 2 === 0) this.tone(bass * 2, when, 0.09, 'square', 0.055, this.music);
    const lead = [220, 261.63, 329.63, 293.66, 220, 196, 164.81, 196];
    if (step % 2 === 1 || step % 8 === 6) {
      const frequency = lead[(step + Math.floor(step / 8)) % lead.length] * (step % 16 > 11 ? 2 : 1);
      this.tone(frequency, when, 0.12, 'sawtooth', 0.045, this.music);
    }
    if (step % 8 === 0 || step % 8 === 4) {
      this.tone(72, when, 0.12, 'sine', 0.22, this.music);
      this.noise(when, 0.08, 0.08, 180, this.music);
    }
    if (step % 8 === 4 || step % 8 === 7) this.noise(when, 0.13, 0.12, 1800, this.music);
    if (step % 2 === 0) this.noise(when, 0.035, 0.035, 6500, this.music);
  }

  ring(): void {
    if (!this.context || !this.sfx) return;
    const now = this.context.currentTime;
    this.tone(880, now, 0.08, 'sine', 0.16, this.sfx);
    this.tone(1320, now + 0.055, 0.12, 'sine', 0.12, this.sfx);
  }

  jump(): void {
    if (!this.context || !this.sfx) return;
    this.tone(180, this.context.currentTime, 0.16, 'square', 0.1, this.sfx);
  }

  spin(): void {
    if (!this.context || !this.sfx) return;
    const now = this.context.currentTime;
    this.noise(now, 0.28, 0.16, 2400, this.sfx);
    this.tone(110, now, 0.25, 'sawtooth', 0.12, this.sfx);
  }

  grind(): void {
    if (!this.context || !this.sfx) return;
    this.noise(this.context.currentTime, 0.07, 0.07, 4200, this.sfx);
  }

  spring(): void {
    if (!this.context || !this.sfx) return;
    const now = this.context.currentTime;
    this.tone(140, now, 0.22, 'sine', 0.16, this.sfx);
    this.tone(420, now + 0.08, 0.18, 'triangle', 0.12, this.sfx);
  }

  hit(): void {
    if (!this.context || !this.sfx) return;
    const now = this.context.currentTime;
    this.noise(now, 0.25, 0.22, 900, this.sfx);
    this.tone(70, now, 0.22, 'sawtooth', 0.16, this.sfx);
  }

  checkpoint(): void {
    const destination = this.sfx;
    if (!this.context || !destination) return;
    const now = this.context.currentTime;
    [440, 554.37, 659.25].forEach((frequency, index) => this.tone(frequency, now + index * 0.07, 0.18, 'triangle', 0.11, destination));
  }

  finish(): void {
    const destination = this.sfx;
    if (!this.context || !destination) return;
    const now = this.context.currentTime;
    [220, 277.18, 329.63, 440].forEach((frequency, index) => this.tone(frequency, now + index * 0.09, 0.5, 'sawtooth', 0.1, destination));
  }
}
