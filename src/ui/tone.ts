/** A tone in the speakers, in the waveform the shaker plays it. */
export class Tone {
  private context: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gain: GainNode | null = null;

  start(frequency: number, volume: number, type: OscillatorType = 'sine') {
    if (!this.context) this.context = new AudioContext();
    const { context } = this;
    void context.resume();
    if (!this.oscillator) {
      this.gain = context.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(context.destination);
      this.oscillator = context.createOscillator();
      this.oscillator.type = type;
      this.oscillator.connect(this.gain);
      this.oscillator.start();
    }
    this.set(frequency, volume, type);
  }

  set(frequency: number, volume: number, type: OscillatorType = 'sine') {
    if (!this.context || !this.oscillator || !this.gain) return;
    if (this.oscillator.type !== type) this.oscillator.type = type;
    const now = this.context.currentTime;
    this.oscillator.frequency.setTargetAtTime(frequency, now, 0.01);
    this.gain.gain.setTargetAtTime(volume, now, 0.03);
  }

  stop() {
    if (!this.context || !this.oscillator || !this.gain) return;
    const { oscillator, gain } = this;
    gain.gain.setTargetAtTime(0, this.context.currentTime, 0.03);
    oscillator.stop(this.context.currentTime + 0.2);
    this.oscillator = null;
    this.gain = null;
  }
}
