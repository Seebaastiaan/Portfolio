/**
 * Every sound in the room is made here, out of noise and a few oscillators.
 * There are no recordings, so there is nothing to download or to license.
 */
export class RoomSound {
  private context = new AudioContext();
  private out = this.context.createGain();
  private noise = this.makeNoise();
  private hiss: GainNode | null = null;

  constructor() {
    const { currentTime } = this.context;
    this.out.gain.setValueAtTime(0, currentTime);
    this.out.gain.linearRampToValueAtTime(0.7, currentTime + 1.2);
    this.out.connect(this.context.destination);

    // The city through the glass, and the hum of the lamp.
    this.loop(260, "lowpass", 0.09);
    this.loop(900, "bandpass", 0.008);
    this.tone(60, "sine", 0.018);
    this.tone(120, "triangle", 0.005);
  }

  close() {
    const { currentTime } = this.context;
    this.out.gain.cancelScheduledValues(currentTime);
    this.out.gain.setTargetAtTime(0, currentTime, 0.08);
    window.setTimeout(() => void this.context.close(), 400);
  }

  /** The chair, then the clothes settling. */
  sit() {
    this.burst({ from: 340, to: 180, q: 9, gain: 0.16, seconds: 0.5, wait: 0.9 });
    this.burst({ from: 900, to: 400, q: 1, gain: 0.05, seconds: 0.4, wait: 1.3 });
  }

  /** A relay, the tube charging, and a breath of static. */
  power(index: number) {
    this.thump(110 - index * 6, 0.3);
    this.burst({ from: 5200, to: 1800, q: 0.7, gain: 0.07, seconds: 0.7 });
  }

  /** Leaning towards something, or back. */
  move() {
    this.burst({ from: 260, to: 620, q: 0.8, gain: 0.035, seconds: 0.6 });
  }

  /** A switch, or a key of the recorder. */
  click() {
    this.thump(190, 0.14);
    this.burst({ from: 2600, to: 2200, q: 2, gain: 0.08, seconds: 0.04 });
  }

  key() {
    const pitch = 1900 + Math.random() * 900;
    this.burst({ from: pitch, to: pitch * 0.8, q: 3, gain: 0.09, seconds: 0.035 });
  }

  /** Three rounds of the bell at the side of a ring. */
  bell() {
    for (const wait of [0, 0.34, 0.68]) {
      for (const [partial, level] of [[1, 0.09], [2.76, 0.05], [5.4, 0.03]]) {
        this.ring(740 * partial, level, 1.4 / partial, wait);
      }
    }
  }

  /** Something small landing on the desk, twice. */
  hop() {
    this.thump(150, 0.2, 0.42);
    this.thump(130, 0.08, 0.68);
  }

  /** A platter spinning up. */
  spin() {
    this.burst({ from: 180, to: 2400, q: 14, gain: 0.12, seconds: 1.1 });
    this.click();
  }

  /** The hiss of the tape while the reels turn. */
  tape(rolling: boolean) {
    this.hiss ??= this.loop(4200, "highpass", 0);
    this.hiss.gain.setTargetAtTime(
      rolling ? 0.012 : 0,
      this.context.currentTime,
      0.12,
    );
    this.click();
  }

  private makeNoise() {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, sampleRate * 3, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private filtered(type: BiquadFilterType, frequency: number, q = 0.7) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.context.createGain();
    source.connect(filter).connect(gain).connect(this.out);
    return { source, filter, gain };
  }

  private loop(frequency: number, type: BiquadFilterType, level: number) {
    const { source, gain } = this.filtered(type, frequency);
    gain.gain.value = level;
    source.start();
    return gain;
  }

  private tone(frequency: number, type: OscillatorType, level: number) {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.value = level;
    oscillator.connect(gain).connect(this.out);
    oscillator.start();
  }

  private burst(sound: {
    from: number;
    to: number;
    q: number;
    gain: number;
    seconds: number;
    wait?: number;
  }) {
    const start = this.context.currentTime + (sound.wait ?? 0);
    const end = start + sound.seconds;
    const { source, filter, gain } = this.filtered("bandpass", sound.from, sound.q);
    filter.frequency.setValueAtTime(sound.from, start);
    filter.frequency.exponentialRampToValueAtTime(sound.to, end);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(sound.gain, start + sound.seconds * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.start(start, Math.random() * 2);
    source.stop(end);
  }

  private ring(frequency: number, level: number, seconds: number, wait: number) {
    const start = this.context.currentTime + wait;
    const oscillator = this.context.createOscillator();
    oscillator.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  private thump(frequency: number, level: number, wait = 0) {
    const start = this.context.currentTime + wait;
    const oscillator = this.context.createOscillator();
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency / 2.5, start + 0.12);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  }
}
