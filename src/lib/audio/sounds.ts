// Synthesised sounds via the Web Audio API — no audio files needed.
// Browsers require a user gesture before audio plays; call from click/key/flip handlers.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseBuffer(ac: AudioContext, seconds: number) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** A short paper "swish": filtered noise with a quick rise and fall. */
export function playPageFlip(volume = 0.6) {
  const ac = getCtx();
  if (!ac || volume <= 0) return;
  const dur = 0.35;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, dur);
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(1200, ac.currentTime);
  filter.frequency.exponentialRampToValueAtTime(4200, ac.currentTime + dur * 0.6);
  const gain = ac.createGain();
  const peak = Math.min(1, volume) * 0.35;
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(peak, ac.currentTime + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
  src.stop(ac.currentTime + dur);
}

export interface AmbientHandle {
  stop: () => void;
  setVolume: (v: number) => void;
}

/** Looping ambient bed: "rain" = hiss, "library" = low, soft room tone. */
export function startAmbient(kind: "rain" | "library", volume = 0.3): AmbientHandle | null {
  const ac = getCtx();
  if (!ac) return null;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac, 4);
  src.loop = true;
  const filter = ac.createBiquadFilter();
  if (kind === "rain") {
    filter.type = "highpass";
    filter.frequency.value = 1500;
  } else {
    filter.type = "lowpass";
    filter.frequency.value = 400;
  }
  const gain = ac.createGain();
  const scale = kind === "rain" ? 0.12 : 0.18;
  gain.gain.value = Math.min(1, volume) * scale;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start();
  return {
    stop: () => {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
      src.disconnect();
    },
    setVolume: (v) => {
      gain.gain.value = Math.min(1, v) * scale;
    },
  };
}
