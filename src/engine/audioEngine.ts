/**
 * Web Audio API 航電音效與四軸無刷馬達聲學合成器
 * 完全免外部音檔載入，即時響應油門轉速、檢查確認與緊急返航警報
 */
export class AvionicsAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.playBeep(880, 0.08, 0.08);
    } else if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.motorOsc1 = this.ctx.createOscillator();
    this.motorOsc2 = this.ctx.createOscillator();
    this.filterNode = this.ctx.createBiquadFilter();
    this.motorGain = this.ctx.createGain();

    this.motorOsc1.type = 'sawtooth';
    this.motorOsc2.type = 'triangle';
    this.motorOsc1.frequency.value = 115;
    this.motorOsc2.frequency.value = 232;

    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 420;
    this.filterNode.Q.value = 2.4;

    this.motorGain.gain.value = 0;

    this.motorOsc1.connect(this.filterNode);
    this.motorOsc2.connect(this.filterNode);
    this.filterNode.connect(this.motorGain);
    this.motorGain.connect(this.ctx.destination);

    this.motorOsc1.start();
    this.motorOsc2.start();
  }

  public updateMotorSound(armed: boolean, throttleEffort: number, altitude: number): void {
    if (!this.enabled || !this.ctx || !this.motorGain || !this.motorOsc1 || !this.motorOsc2 || !this.filterNode) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!armed) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const effort = Math.min(1.5, Math.max(0, throttleEffort));
    const altAttenuation = Math.max(0.35, 1 - altitude * 0.015);
    const baseFreq = 122 + effort * 68;

    this.motorOsc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.motorOsc2.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.06);
    this.filterNode.frequency.setTargetAtTime(380 + effort * 460, now, 0.08);
    this.motorGain.gain.setTargetAtTime((0.025 + effort * 0.022) * altAttenuation, now, 0.08);
  }

  public playBeep(freq = 740, duration = 0.09, volume = 0.09): void {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  public playArmChime(armed: boolean): void {
    if (!this.enabled) return;
    if (armed) {
      this.playBeep(523, 0.08, 0.09);
      setTimeout(() => this.playBeep(659, 0.08, 0.09), 90);
      setTimeout(() => this.playBeep(784, 0.14, 0.1), 180);
    } else {
      this.playBeep(659, 0.08, 0.08);
      setTimeout(() => this.playBeep(440, 0.14, 0.08), 90);
    }
  }

  public playSuccessChime(): void {
    if (!this.enabled) return;
    this.playBeep(660, 0.09, 0.09);
    setTimeout(() => this.playBeep(880, 0.1, 0.1), 100);
    setTimeout(() => this.playBeep(1174, 0.18, 0.1), 210);
  }

  public playEmergencyAlert(): void {
    if (!this.enabled) return;
    this.playBeep(960, 0.14, 0.12);
    setTimeout(() => this.playBeep(640, 0.14, 0.12), 160);
    setTimeout(() => this.playBeep(960, 0.16, 0.12), 320);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
