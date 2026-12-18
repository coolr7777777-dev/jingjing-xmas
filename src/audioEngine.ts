export interface SongDef {
  title: string;
  bpm: number;
  // [midiNote, durationBeats, bassMidi?]
  notes: Array<[number, number, number?]>;
}

const SONGS: SongDef[] = [
  {
    title: '星愿颂',
    // We Wish You a Merry Christmas (Warm G Major Celesta & Harp)
    bpm: 132,
    notes: [
      [62, 1, 50],
      [67, 1, 55], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5],
      [64, 1, 52], [64, 1], [64, 1],
      [69, 1, 57], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5],
      [66, 1, 50], [62, 1], [62, 1],
      [71, 1, 55], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5],
      [67, 1, 52], [64, 1], [62, 0.5], [62, 0.5],
      [64, 1, 48], [69, 1, 50], [66, 1],
      [67, 2.5, 55],
    ],
  },
  {
    title: '平安夜',
    // Silent Night (Dreamy C Major Music Box)
    bpm: 96,
    notes: [
      [67, 1.5, 48], [69, 0.5], [67, 1, 52], [64, 3, 48],
      [67, 1.5, 48], [69, 0.5], [67, 1, 52], [64, 3, 48],
      [74, 2, 55], [74, 1], [71, 3, 55],
      [72, 2, 48], [72, 1], [67, 3, 52],
      [69, 2, 53], [69, 1], [72, 1.5, 57], [71, 0.5], [69, 1],
      [67, 1.5, 48], [69, 0.5], [67, 1, 52], [64, 3, 48],
      [74, 2, 55], [74, 1], [77, 1.5, 53], [74, 0.5], [71, 1],
      [72, 3, 48], [76, 3, 52],
      [72, 1.5, 48], [67, 0.5], [64, 1], [67, 1.5, 55], [65, 0.5], [62, 1],
      [60, 4, 48],
    ],
  },
  {
    title: '铃儿响',
    // Jingle Bells (Sparkling F Major Sleigh Music Box)
    bpm: 152,
    notes: [
      [69, 1, 53], [69, 1], [69, 2, 57],
      [69, 1, 53], [69, 1], [69, 2, 60],
      [69, 1, 53], [72, 1], [65, 1.5, 50], [67, 0.5],
      [69, 3.5, 53],
      [70, 1, 58], [70, 1], [70, 1.5], [70, 0.5],
      [70, 1, 53], [69, 1], [69, 1], [69, 0.5], [69, 0.5],
      [69, 1, 55], [67, 1], [67, 1], [69, 1],
      [67, 2, 48], [72, 2, 60],
      [69, 1, 53], [69, 1], [69, 2, 57],
      [69, 1, 53], [69, 1], [69, 2, 60],
      [69, 1, 53], [72, 1], [65, 1.5, 50], [67, 0.5],
      [69, 3.5, 53],
      [70, 1, 58], [70, 1], [70, 1.5], [70, 0.5],
      [70, 1, 53], [69, 1], [69, 1], [69, 0.5], [69, 0.5],
      [72, 1, 55], [72, 1], [70, 1], [67, 1],
      [65, 3.5, 53],
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class MusicBoxAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;

  private isEnabled = true;
  private isUnlocked = false;
  private songIndex = 0;
  private noteCursor = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private pulseValue = 0;

  public get enabled(): boolean {
    return this.isEnabled;
  }

  public get currentSongTitle(): string {
    return SONGS[this.songIndex].title;
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.52;
    this.masterGain.connect(this.ctx.destination);

    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 0.68;
    this.dryGain.connect(this.masterGain);

    this.convolver = this.ctx.createConvolver();
    this.convolver.buffer = this.createHallImpulse(2.4, 2.6);

    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0.42;
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.masterGain);
  }

  private createHallImpulse(durationSec: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return impulse;
  }

  public async unlockAndStart(): Promise<void> {
    this.ensureContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (!this.isUnlocked) {
      this.isUnlocked = true;
      if (this.isEnabled) {
        this.startScheduler();
      }
    }
  }

  public toggle(): boolean {
    this.isEnabled = !this.isEnabled;
    if (this.isEnabled) {
      void this.unlockAndStart();
      this.startScheduler();
    } else {
      this.stopScheduler();
    }
    return this.isEnabled;
  }

  public nextSong(): string {
    this.songIndex = (this.songIndex + 1) % SONGS.length;
    this.noteCursor = 0;
    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
    if (!this.isEnabled) {
      this.isEnabled = true;
    }
    void this.unlockAndStart();
    this.startScheduler();
    return this.currentSongTitle;
  }

  private startScheduler(): void {
    if (!this.ctx || this.timerId !== null) return;
    this.nextNoteTime = Math.max(this.ctx.currentTime + 0.06, this.nextNoteTime);
    this.timerId = window.setInterval(() => this.scheduleTick(), 60);
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleTick(): void {
    if (!this.ctx || !this.isEnabled) return;
    const song = SONGS[this.songIndex];
    const secPerBeat = 60 / song.bpm;

    while (this.nextNoteTime < this.ctx.currentTime + 0.22) {
      const [midi, beats, bassMidi] = song.notes[this.noteCursor];
      this.playCelestaNote(midiToFreq(midi), this.nextNoteTime, beats * secPerBeat * 1.45, 0.24);
      // High shimmer octave tine
      this.playCelestaNote(midiToFreq(midi + 12), this.nextNoteTime + 0.012, beats * secPerBeat * 0.9, 0.075);

      if (bassMidi !== undefined) {
        this.playHarpBass(midiToFreq(bassMidi), this.nextNoteTime, beats * secPerBeat * 2.2, 0.14);
      }

      this.pulseValue = 1.0;
      this.nextNoteTime += beats * secPerBeat;
      this.noteCursor = (this.noteCursor + 1) % song.notes.length;
    }
  }

  private playCelestaNote(freq: number, startTime: number, duration: number, peakGain: number): void {
    if (!this.ctx || !this.dryGain || !this.convolver) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // Metallic music-box bell overtone (2.998x slight detune shimmer)
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.996, startTime);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(0.28, duration * 0.5));

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(0.35, duration));

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);

    env.connect(this.dryGain);
    env.connect(this.convolver);

    osc1.start(startTime);
    osc2.start(startTime);
    const stopAt = startTime + Math.max(0.4, duration) + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  private playHarpBass(freq: number, startTime: number, duration: number, peakGain: number): void {
    if (!this.ctx || !this.dryGain || !this.convolver) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.2, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(0.6, duration));

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.dryGain);
    env.connect(this.convolver);

    osc.start(startTime);
    osc.stop(startTime + Math.max(0.65, duration) + 0.05);
  }

  /**
   * Plays a sparkling fairy harp glissando when morphing 3D formations or opening Jingjing's gift card.
   */
  public playMagicChime(): void {
    if (!this.isEnabled) return;
    this.ensureContext();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const scale = [72, 76, 79, 83, 84, 88, 91];
    const now = this.ctx.currentTime;
    scale.forEach((midi, idx) => {
      this.playCelestaNote(midiToFreq(midi), now + idx * 0.045, 0.85, 0.11);
    });
    this.pulseValue = 1.0;
  }

  /**
   * Plays a delicate crystalline firework burst chime.
   */
  public playFireworkSparkle(): void {
    if (!this.isEnabled) return;
    this.ensureContext();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const chord = [79, 83, 86, 91, 95];
    const now = this.ctx.currentTime;
    chord.forEach((midi, idx) => {
      this.playCelestaNote(midiToFreq(midi), now + idx * 0.028, 1.1, 0.09);
    });
    this.pulseValue = 1.0;
  }

  public getAndDecayPulse(dt: number): number {
    this.pulseValue = Math.max(0, this.pulseValue - dt * 2.4);
    return this.pulseValue;
  }
}
