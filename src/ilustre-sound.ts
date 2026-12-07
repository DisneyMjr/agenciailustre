// Original 124 BPM pattern. The visual pulse reads the same clock as the sound.
const beatSeconds = 60 / 124;

async function awaitStart(start: Promise<unknown>, signal: AbortSignal) {
  signal.throwIfAborted();
  let abort: () => void = () => {};
  try {
    await Promise.race([start, new Promise<never>((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
    })]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

export async function startIlustreSound(signal: AbortSignal) {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.34;
  master.connect(context.destination);
  try { await awaitStart(context.resume(), signal); } catch (error) {
    await context.close();
    throw error;
  }
  const origin = context.currentTime + 0.065;
  const interval = beatSeconds / 4;
  const noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.12), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function tone(time: number, type: OscillatorType, from: number, to: number, gain: number, duration: number) {
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(from, time);
    voice.frequency.exponentialRampToValueAtTime(to, time + duration);
    envelope.gain.setValueAtTime(0.001, time);
    envelope.gain.exponentialRampToValueAtTime(gain, time + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + duration);
    voice.connect(envelope).connect(master);
    voice.start(time);
    voice.stop(time + duration + 0.01);
  }

  function hat(time: number, strong: boolean) {
    const voice = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const length = strong ? 0.095 : 0.045;
    voice.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = 7400;
    envelope.gain.setValueAtTime(strong ? 0.14 : 0.055, time);
    envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
    voice.connect(filter).connect(envelope).connect(master);
    voice.start(time);
    voice.stop(time + length);
  }

  let step = 0;
  const notes = [55, 55, 65.406, 49];
  const schedule = () => {
    const now = context.currentTime;
    step = Math.max(step, Math.ceil((now - origin) / interval));
    while (origin + step * interval <= now + 0.14) {
      const time = origin + step * interval;
      const bar = Math.floor(step / 16) % 4;
      const index = step++ % 16;
      const root = notes[bar];
      if (index % 4 === 0) tone(time, "sine", 137, 39, 0.65, 0.24);
      if (index % 2 === 0 || index === 15) hat(time, index % 4 === 2);
      if ([2, 5, 8, 11, 14].includes(index)) {
        const note = root * (index === 14 ? 1.5 : 1);
        tone(time, "triangle", note, note, 0.22, 0.17);
      }
      if ([3, 7, 10, 13].includes(index)) {
        const note = root * [4, 6, 8, 9][[3, 7, 10, 13].indexOf(index)];
        tone(time, "sine", note, note * 0.998, 0.062, 0.36);
      }
    }
  };
  schedule();
  const timer = window.setInterval(schedule, 25);
  return {
    pulse: () => Math.exp(-(Math.max(0, (context.currentTime - origin) / beatSeconds) % 1) * 8),
    stop: () => {
      window.clearInterval(timer);
      if (context.state !== "closed") void context.close().catch(() => {});
    },
  };
}

export async function startUploadedSound(url: string, onError: () => void, signal: AbortSignal) {
  const context = new AudioContext();
  const player = new Audio(url);
  player.loop = true;
  player.preload = "none";
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.42;
  const volume = context.createGain();
  volume.gain.value = 0.55;
  const source = context.createMediaElementSource(player);
  source.connect(analyser).connect(volume).connect(context.destination);

  function stop() {
    player.removeEventListener("error", onError);
    player.pause();
    player.removeAttribute("src");
    player.load();
    if (context.state !== "closed") void context.close().catch(() => {});
  }

  try {
    await awaitStart(Promise.all([context.resume(), player.play()]), signal);
  } catch (error) {
    stop();
    throw error;
  }
  player.addEventListener("error", onError);
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const bassEnd = Math.ceil(160 * analyser.fftSize / context.sampleRate);
  return {
    pulse: () => {
      if (player.paused) return 0;
      analyser.getByteFrequencyData(bins);
      let energy = 0;
      for (let i = 1; i <= bassEnd; i++) energy += bins[i];
      return Math.min(1, energy / (bassEnd * 255));
    },
    stop,
  };
}
