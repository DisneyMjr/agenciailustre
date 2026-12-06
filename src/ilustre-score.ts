const BPM = 128;
const BEAT = 60 / BPM;
const BARS = 8;
const DURATION = BARS * 4 * BEAT;
const RATE = 24000;
const TAU = 2 * Math.PI;

// Original eight-bar composition. The same beat grid drives the image and audio.
export function scorePulse(time: number) {
  const beat = (time / BEAT) % 4;
  return Math.exp(-(beat % 1) * 7) * (Math.floor(beat) === 0 ? 1 : 0.66);
}

function compose(context: AudioContext) {
  const buffer = context.createBuffer(1, RATE * DURATION, RATE);
  const mix = buffer.getChannelData(0);
  let seed = 1893;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  const render = (start: number, length: number, voice: (t: number) => number) => {
    const offset = Math.round(start * RATE);
    for (let i = 0; i < Math.round(length * RATE); i++) {
      mix[(offset + i) % mix.length] += voice(i / RATE);
    }
  };
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
  const roots = [33, 33, 29, 29, 36, 36, 31, 31];
  const arp = [0, 7, 12, 15, 12, 7, 19, 12];

  for (let bar = 0; bar < BARS; bar++) {
    const root = roots[bar];
    const start = bar * 4 * BEAT;
    for (let beat = 0; beat < 4; beat++) {
      const at = start + beat * BEAT;
      render(at, 0.32, (t) => (
        Math.sin(TAU * (48 * t + 2.4 * (1 - Math.exp(-45 * t)))) *
        Math.exp(-t * 15) * Math.min(1, t * 430) * 0.43
      ));
      if (beat % 2) {
        let prior = 0;
        render(at, 0.18, (t) => {
          const next = noise();
          const snap = next - prior;
          prior = next;
          const tails = Math.exp(-t * 27) * (0.65 + 0.35 * Math.cos(t * 370));
          return (snap * 0.115 + Math.sin(TAU * 174 * t) * 0.08) * tails;
        });
      }
    }
    for (let step = 0; step < 16; step++) {
      const at = start + step * BEAT / 4;
      if (step % 2 || step % 4 === 2) {
        let prior = 0;
        const decay = step % 4 === 2 ? 34 : 88;
        render(at, 0.11, (t) => {
          const next = noise();
          const hat = next - prior;
          prior = next;
          return hat * Math.exp(-decay * t) * 0.064;
        });
      }
      if (step % 4 !== 0) {
        const frequency = hz(root + (step % 8 === 7 ? 12 : 0));
        render(at, 0.11, (t) => {
          const phase = TAU * frequency * t;
          return (Math.sin(phase) + Math.sin(2 * phase) * 0.37 + Math.sin(3 * phase) * 0.2) *
            Math.sin(Math.PI * t / 0.11) ** 1.5 * 0.16;
        });
      }
      if (step % 2 === 0) {
        const interval = arp[step / 2] - (bar > 1 && bar < 6 && step === 6 ? 1 : 0);
        const frequency = hz(root + 24 + interval);
        const pluck = (t: number) =>
          Math.sin(TAU * frequency * t + 1.8 * Math.exp(-t * 16) * Math.sin(TAU * frequency * 2 * t)) *
          Math.min(1, t * 240) * Math.exp(-t * 13);
        render(at, 0.34, (t) => pluck(t) * 0.13);
        render(at + BEAT * 0.75, 0.32, (t) => pluck(t) * 0.036);
      }
    }
  }
  for (let i = 0; i < mix.length; i++) mix[i] = Math.tanh(mix[i] * 1.35);
  return buffer;
}

export function createIlustreScore() {
  const AudioEngine = window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioEngine) throw new Error("Web Audio indisponível");

  const context = new AudioEngine();
  const gain = context.createGain();
  gain.connect(context.destination);
  let buffer: AudioBuffer | undefined;
  let source: AudioBufferSourceNode | undefined;
  let started = 0;
  let revision = 0;

  return {
    async play() {
      const request = ++revision;
      await context.resume();
      if (request !== revision) return;
      if (context.state !== "running") throw new Error("Áudio indisponível");
      buffer ??= compose(context);
      const next = context.createBufferSource();
      next.buffer = buffer;
      next.loop = true;
      next.connect(gain);
      started = context.currentTime + 0.045;
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(0.58, started + 0.055);
      next.start(started);
      source = next;
    },
    time() {
      return Math.max(0, context.currentTime - (context.outputLatency || 0) - started);
    },
    stop() {
      revision++;
      if (!source) return;
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.013);
      source.stop(now + 0.065);
      const previous = source;
      previous.onended = () => previous.disconnect();
      source = undefined;
    },
    dispose() {
      revision++;
      if (source) source.stop();
      void context.close().catch(() => {});
    },
  };
}
