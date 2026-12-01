// All sound is synthesised with WebAudio — short oscillator bleeps, no audio
// files, no network. The context is created lazily on the first user gesture
// (browsers block audio before one), and M toggles mute.

/** Fresh audio state. Call `ensureAudio` from a gesture handler first. */
export function createAudio() {
  return { context: null, muted: false, master: null };
}

/** Create the AudioContext (once) and resume it; safe to call repeatedly. */
export function ensureAudio(audio) {
  if (audio.context === null) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.context.destination);
  }
  if (audio.context.state === 'suspended') void audio.context.resume();
}

/** Flip mute on/off; returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.35;
  return audio.muted;
}

function blip(audio, { type, from, to, duration, volume, delay = 0 }) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime + delay;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** A short square-wave shot. */
export function playShoot(audio) {
  blip(audio, { type: 'square', from: 880, to: 420, duration: 0.07, volume: 0.16 });
}

/** A falling sawtooth burst when an enemy pops. */
export function playExplosion(audio) {
  blip(audio, { type: 'sawtooth', from: 320, to: 48, duration: 0.28, volume: 0.3 });
  blip(audio, { type: 'triangle', from: 160, to: 40, duration: 0.2, volume: 0.2, delay: 0.02 });
}

/** A rising two-note chime when a power-up is collected. */
export function playPickup(audio) {
  blip(audio, { type: 'sine', from: 660, to: 660, duration: 0.09, volume: 0.25 });
  blip(audio, { type: 'sine', from: 990, to: 990, duration: 0.14, volume: 0.25, delay: 0.09 });
}

/** A low thud when the ship is hit. */
export function playPlayerHit(audio) {
  blip(audio, { type: 'sawtooth', from: 180, to: 30, duration: 0.4, volume: 0.4 });
}

/** A bright arpeggio when a wave is cleared. */
export function playWaveClear(audio) {
  [523, 659, 784].forEach((freq, i) => {
    blip(audio, { type: 'sine', from: freq, to: freq, duration: 0.12, volume: 0.22, delay: i * 0.09 });
  });
}
