export class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor(muted = false) {
    this.muted = muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.01);
  }

  public playTurn(): void {
    this.playTone(210, 260, 0.035, 'triangle', 0.045);
  }

  public playEat(comboMultiplier = 1): void {
    const boost = (comboMultiplier - 1) * 75;
    this.playTone(520 + boost, 780 + boost, 0.07, 'square', 0.06, 0);
    this.playTone(780 + boost, 1040 + boost, 0.08, 'triangle', 0.07, 0.05);
  }

  public playBonus(): void {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.05, 0.08, 'square', 0.065, idx * 0.045);
    });
  }

  public playLevelUp(): void {
    this.playTone(440, 440, 0.07, 'triangle', 0.07, 0);
    this.playTone(554.37, 554.37, 0.07, 'triangle', 0.07, 0.07);
    this.playTone(659.25, 880, 0.14, 'triangle', 0.08, 0.14);
  }

  public playGameOver(): void {
    this.playTone(320, 160, 0.18, 'sawtooth', 0.08, 0);
    this.playTone(220, 75, 0.32, 'sawtooth', 0.09, 0.15);
  }
}
