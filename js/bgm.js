class BackgroundMusic {
  constructor() {
    this.context = null;
    this.masterGain = null;
    this.effectsGain = null;
    this.padOscillators = [];
    this.schedulerId = null;
    this.nextNoteTime = 0;
    this.step = 0;
    this.chordIndex = -1;
    this.volume = 0.2;
    this.enabled = true;
    this.chords = [
      [130.81, 164.81, 196.00],
      [110.00, 130.81, 164.81],
      [87.31, 110.00, 130.81],
      [98.00, 123.47, 146.83]
    ];
  }

  async start() {
    if (!this.enabled) return;

    this.ensureAudioContext();
    if (!this.masterGain) this.createAudioGraph();
    await this.context.resume();
    if (!this.enabled) return;

    this.masterGain.gain.cancelScheduledValues(this.context.currentTime);
    this.masterGain.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.35);

    if (this.schedulerId === null) {
      this.nextNoteTime = this.context.currentTime + 0.05;
      this.schedulerId = window.setInterval(() => this.scheduleNotes(), 100);
    }
  }

  ensureAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      throw new Error("此瀏覽器不支援 Web Audio API");
    }

    if (!this.context) this.context = new AudioContextConstructor();
    if (!this.effectsGain) {
      this.effectsGain = this.context.createGain();
      this.effectsGain.connect(this.context.destination);
    }
  }

  createAudioGraph() {
    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.context.destination);

    this.padOscillators = this.chords[0].map((frequency) => {
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.value = 0.035;
      oscillator.connect(gain);
      gain.connect(this.masterGain);
      oscillator.start();
      return oscillator;
    });
  }

  async playClick() {
    this.ensureAudioContext();
    if (this.context.state === "suspended") await this.context.resume();

    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const startTime = this.context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(740, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(520, startTime + 0.07);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.055, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.075);
    oscillator.connect(gain);
    gain.connect(this.effectsGain);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.08);
  }

  scheduleNotes() {
    const now = this.context.currentTime;
    while (this.nextNoteTime < now + 0.15) {
      const chordIndex = Math.floor(this.step / 8) % this.chords.length;
      const chord = this.chords[chordIndex];

      if (chordIndex !== this.chordIndex) {
        chord.forEach((frequency, index) => {
          this.padOscillators[index].frequency.setTargetAtTime(
            frequency,
            this.nextNoteTime,
            0.45
          );
        });
        this.chordIndex = chordIndex;
      }

      if (this.step % 2 === 0) {
        const note = chord[(this.step / 2) % chord.length] * 2;
        this.playNote(note, this.nextNoteTime);
      }

      this.nextNoteTime += 0.25;
      this.step += 1;
    }
  }

  playNote(frequency, startTime) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.12, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);
    oscillator.connect(gain);
    gain.connect(this.masterGain);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.46);
  }

  setVolume(volume) {
    const parsedVolume = Number(volume);
    if (Number.isFinite(parsedVolume)) {
      this.volume = Math.min(1, Math.max(0, parsedVolume));
    }
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume : 0,
        this.context.currentTime,
        0.08
      );
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  stop() {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(0, this.context.currentTime, 0.12);
    }
  }
}
