export type Effect = "jump" | "shard" | "stomp" | "hurt" | "checkpoint" | "bossHit" | "win" | "lose" | "heal" | "power";
export type Track = "menu" | 0 | 1 | 2 | 3 | 4;
export type Channel = "music" | "sfx";
export type AudioSettings = Record<Channel, boolean>;

interface Tone {
  note: number;
  at: number;
  length: number;
  wave: OscillatorType;
  volume: number;
  slideTo?: number;
}

interface Song {
  bpm: number;
  roots: readonly number[];
  melody: readonly (number | null)[];
}

const SETTINGS_KEY = "tidecoat-audio-v1";
const LOOKAHEAD_S = 0.3;
const TICK_MS = 80;
const STEPS_PER_BAR = 8;

const _ = null;

// Notes are MIDI numbers. One root per bar, one melody entry per eighth note.
const SONGS: Record<Track, Song> = {
  menu: {
    bpm: 76,
    roots: [45, 41, 48, 43],
    melody: [69, _, 72, _, 76, _, 72, _, 69, _, 72, _, 77, _, _, _, 67, _, 72, _, 76, _, 79, _, 74, _, 71, _, 67, _, _, _],
  },
  0: {
    bpm: 108,
    roots: [48, 43, 45, 41],
    melody: [72, _, 76, 79, _, 76, 74, _, 71, _, 74, 79, _, 74, 71, _, 69, _, 72, 76, _, 72, 76, 81, 77, _, 76, 72, _, 69, 72, _],
  },
  1: {
    bpm: 124,
    roots: [50, 46, 48, 45],
    melody: [74, 77, _, 81, 77, _, 74, 72, 70, _, 74, 77, _, 74, 70, _, 72, 76, _, 79, 76, _, 72, 76, 69, _, 73, 76, 81, _, 76, 73],
  },
  2: {
    bpm: 142,
    roots: [40, 40, 41, 39],
    melody: [76, _, 79, 76, 83, _, 82, _, 76, _, 79, 76, 84, _, 83, _, 77, _, 81, 77, 84, _, 81, _, 75, 78, 81, 84, 87, _, 83, _],
  },
  3: {
    bpm: 132,
    roots: [45, 43, 41, 40],
    melody: [69, _, 72, 76, _, 72, 69, _, 67, _, 71, 74, _, 71, 67, _, 65, _, 69, 72, _, 77, 76, 72, 71, _, 76, 71, 68, _, 71, 76],
  },
  4: {
    bpm: 156,
    roots: [38, 38, 39, 37],
    melody: [74, _, 77, 74, 81, _, 80, _, 74, _, 77, 74, 82, _, 81, _, 75, _, 79, 75, 82, 79, _, 75, 73, 76, 80, 85, 80, _, 76, 73],
  },
};

const arpeggio = (notes: number[], step: number, wave: OscillatorType, volume: number): Tone[] =>
  notes.map((note, index) => ({ note, at: index * step, length: step * 1.6, wave, volume }));

const EFFECTS: Record<Effect, readonly Tone[]> = {
  jump: [{ note: 60, slideTo: 74, at: 0, length: 0.14, wave: "square", volume: 0.18 }],
  shard: arpeggio([88, 95], 0.06, "triangle", 0.35),
  stomp: [{ note: 55, slideTo: 36, at: 0, length: 0.16, wave: "square", volume: 0.3 }],
  hurt: [{ note: 58, slideTo: 34, at: 0, length: 0.35, wave: "sawtooth", volume: 0.25 }],
  checkpoint: arpeggio([72, 79, 84], 0.09, "triangle", 0.3),
  bossHit: [
    { note: 48, slideTo: 24, at: 0, length: 0.4, wave: "sawtooth", volume: 0.35 },
    { note: 72, slideTo: 60, at: 0, length: 0.2, wave: "square", volume: 0.2 },
  ],
  win: arpeggio([72, 76, 79, 84], 0.13, "square", 0.22),
  heal: arpeggio([76, 81, 88], 0.08, "triangle", 0.35),
  power: arpeggio([72, 76, 79, 84, 88, 91], 0.06, "square", 0.2),
  lose: arpeggio([67, 63, 60, 55], 0.18, "triangle", 0.35),
};

const loadSettings = (): AudioSettings => {
  const fallback: AudioSettings = { music: true, sfx: true };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<AudioSettings>) };
  } catch {
    return fallback;
  }
};

let settings = loadSettings();
let context: AudioContext | null = null;
let track: Track | null = null;
let trackOutput: GainNode | null = null;
let timer: number | undefined;
let step = 0;
let nextStepAt = 0;

const playTone = (audio: AudioContext, output: AudioNode, tone: Tone, start: number): void => {
  const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const begin = start + tone.at;
  const end = begin + tone.length;
  oscillator.type = tone.wave;
  oscillator.frequency.setValueAtTime(frequency(tone.note), begin);
  if (tone.slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(frequency(tone.slideTo), end);
  gain.gain.setValueAtTime(0.0001, begin);
  gain.gain.exponentialRampToValueAtTime(tone.volume, begin + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain).connect(output);
  oscillator.start(begin);
  oscillator.stop(end);
};

const stepTones = ({ roots, melody }: Song, index: number, stepLength: number): Tone[] => {
  const root = roots[Math.floor(index / STEPS_PER_BAR) % roots.length]!;
  const lead = melody[index % melody.length];
  const tones: Tone[] = [];
  if (index % 2 === 0) {
    tones.push({ note: root + (index % 4 === 0 ? 0 : 7), at: 0, length: stepLength * 1.8, wave: "triangle", volume: 0.3 });
  }
  if (lead != null) tones.push({ note: lead, at: 0, length: stepLength * 1.5, wave: "square", volume: 0.07 });
  return tones;
};

const schedule = (): void => {
  if (!context || context.state !== "running" || track === null || !trackOutput) return;
  const song = SONGS[track];
  const stepLength = 30 / song.bpm;
  nextStepAt = Math.max(nextStepAt, context.currentTime);
  while (nextStepAt < context.currentTime + LOOKAHEAD_S) {
    for (const tone of stepTones(song, step, stepLength)) playTone(context, trackOutput, tone, nextStepAt);
    nextStepAt += stepLength;
    step++;
  }
};

const silenceTrack = (): void => {
  window.clearInterval(timer);
  // Disconnecting also cuts notes already queued inside the lookahead window.
  trackOutput?.disconnect();
  trackOutput = null;
};

const startTrack = (): void => {
  silenceTrack();
  if (!context || track === null || !settings.music) return;
  trackOutput = context.createGain();
  trackOutput.gain.value = 0.6;
  trackOutput.connect(context.destination);
  step = 0;
  nextStepAt = context.currentTime;
  timer = window.setInterval(schedule, TICK_MS);
};

const resume = (): void => {
  context?.resume().catch((error: unknown) => console.warn("Audio resume failed", error));
};

/** Browsers only allow audio after a user gesture. Returns a cleanup function. */
export const bindAudio = (): (() => void) => {
  const unlock = () => {
    if (!context) {
      try {
        context = new AudioContext();
      } catch (error) {
        console.warn("Audio unavailable", error);
        return;
      }
      startTrack();
    }
    if (context.state !== "running") resume();
  };
  const onVisibility = () => {
    if (!document.hidden) resume();
    else context?.suspend().catch((error: unknown) => console.warn("Audio suspend failed", error));
  };
  const gestures = ["pointerdown", "pointerup", "touchend", "keydown"] as const;
  gestures.forEach((name) => window.addEventListener(name, unlock));
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    gestures.forEach((name) => window.removeEventListener(name, unlock));
    document.removeEventListener("visibilitychange", onVisibility);
  };
};

export const playMusic = (next: Track): (() => void) => {
  track = next;
  startTrack();
  return () => {
    track = null;
    silenceTrack();
  };
};

export const playEffect = (effect: Effect): void => {
  if (!context || context.state !== "running" || !settings.sfx) return;
  const now = context.currentTime;
  for (const tone of EFFECTS[effect]) playTone(context, context.destination, tone, now);
};

export const getAudioSettings = (): AudioSettings => settings;

export const toggleChannel = (channel: Channel): AudioSettings => {
  settings = { ...settings, [channel]: !settings[channel] };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("Audio settings not persisted", error);
  }
  if (channel === "music") startTrack();
  return settings;
};
