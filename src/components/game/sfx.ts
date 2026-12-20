"use client";
/** Every sound is synthesized with Web Audio: no files to load or license. */
import { setVoiceMuted } from "@/lib/voice";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let drone: { stop: () => void } | null = null;

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
  setVoiceMuted(m);
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05);
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.2, at = 0, slideTo?: number) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function noise(dur: number, gain: number, freq: number, at = 0, type: BiquadFilterType = "lowpass", sweepTo?: number) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

export const sfx = {
  click: () => tone(520, 0.05, "triangle", 0.08),
  coin: () => {
    tone(1568, 0.09, "triangle", 0.12);
    tone(2093, 0.16, "triangle", 0.1, 0.06);
  },
  toss: () => noise(0.35, 0.12, 600, 0, "bandpass", 2400),
  splash: () => {
    noise(0.6, 0.35, 1400, 0, "lowpass", 300);
    tone(220, 0.35, "sine", 0.18, 0, 70);
  },
  surface: () => {
    tone(240, 0.35, "sine", 0.14, 0, 720);
    noise(0.3, 0.12, 800, 0, "bandpass", 3000);
  },
  door: () => {
    noise(0.08, 0.25, 900, 0, "bandpass");
    noise(0.08, 0.2, 700, 0.12, "bandpass");
  },
  thread: () => {
    tone(1200, 0.04, "square", 0.08);
    tone(330, 0.28, "sawtooth", 0.16, 0.02, 110);
  },
  hit: () => {
    tone(70, 0.4, "sine", 0.45, 0, 40);
    noise(0.18, 0.3, 2000, 0, "lowpass", 200);
  },
  alarm: () => {
    for (let i = 0; i < 3; i++) {
      tone(660, 0.16, "square", 0.09, i * 0.36);
      tone(880, 0.16, "square", 0.09, i * 0.36 + 0.18);
    }
  },
  seize: () => tone(440, 0.6, "sawtooth", 0.1, 0, 90),
  stamp: () => {
    tone(80, 0.3, "sine", 0.5, 0, 38);
    noise(0.14, 0.35, 700);
  },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, "triangle", 0.12, i * 0.09)),
  lost: () => [392, 330, 262].forEach((f, i) => tone(f, 0.45, "triangle", 0.12, i * 0.16)),
  buy: () => {
    [784, 988, 1175].forEach((f, i) => tone(f, 0.18, "triangle", 0.12, i * 0.06));
    tone(1568, 0.3, "sine", 0.08, 0.2);
  },
  medal: () => {
    [659, 880, 1047, 1319].forEach((f, i) => tone(f, 0.22, "triangle", 0.12, i * 0.08));
    tone(1760, 0.5, "sine", 0.07, 0.34);
  },
  tick: () => tone(1900, 0.03, "square", 0.04),
  whoosh: () => noise(0.5, 0.18, 300, 0, "bandpass", 3000),
  heartbeat: () => {
    tone(55, 0.14, "sine", 0.35);
    tone(50, 0.16, "sine", 0.28, 0.2);
  },
  key: () => {
    tone(1400, 0.06, "triangle", 0.1);
    tone(1700, 0.08, "triangle", 0.1, 0.07);
    noise(0.1, 0.08, 4000, 0.02, "highpass");
  },
};

/** Low night drone under play. Two detuned saws through a slow-breathing lowpass; rainy nights add rain and far thunder. */
export function startDrone(rain = false) {
  const c = ac();
  if (!c || !master || drone) return;
  const g = c.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(0.05, c.currentTime, 1.5);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 320;
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(f.frequency);
  const oscs = [55, 55.4, 82.4].map((freq) => {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = freq;
    o.connect(f);
    o.start();
    return o;
  });
  f.connect(g).connect(master);
  lfo.start();

  let rainSrc: AudioBufferSourceNode | null = null;
  let rainGain: GainNode | null = null;
  let thunder: number | null = null;
  if (rain) {
    rainSrc = c.createBufferSource();
    rainSrc.buffer = noiseBuffer(c);
    rainSrc.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1100;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 6000;
    rainGain = c.createGain();
    rainGain.gain.value = 0;
    rainGain.gain.setTargetAtTime(0.07, c.currentTime, 1.2);
    rainSrc.connect(hp).connect(lp).connect(rainGain).connect(master);
    rainSrc.start();
    // the same 11 s period as the lightning on screen; thunder lags the flash anyway
    const rumble = () => noise(2.8, 0.22, 160, 0, "lowpass", 45);
    thunder = window.setTimeout(function roll() {
      rumble();
      thunder = window.setTimeout(roll, 11000);
    }, 5000);
  }

  drone = {
    stop: () => {
      g.gain.setTargetAtTime(0, c.currentTime, 0.4);
      rainGain?.gain.setTargetAtTime(0, c.currentTime, 0.4);
      if (thunder !== null) clearTimeout(thunder);
      setTimeout(() => {
        oscs.forEach((o) => o.stop());
        lfo.stop();
        rainSrc?.stop();
      }, 1500);
      drone = null;
    },
  };
}

export function stopDrone() {
  drone?.stop();
}

let music: number | null = null;
/** The record player: a slow pentatonic loop. */
export function toggleMusic(): boolean {
  if (music !== null) {
    clearInterval(music);
    music = null;
    return false;
  }
  const notes = [262, 311, 349, 392, 466, 523, 466, 392, 349, 311];
  const bass = [131, 131, 104, 117];
  let i = 0;
  music = window.setInterval(() => {
    tone(notes[(i * 3) % notes.length], 0.5, "triangle", 0.05);
    if (i % 4 === 0) tone(bass[(i / 4) % bass.length], 1.2, "sine", 0.08);
    i++;
  }, 360);
  return true;
}

export function stopMusic() {
  if (music !== null) clearInterval(music);
  music = null;
}
