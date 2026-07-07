let ctx = null;

function getContext() {
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
    }
    return ctx;
  } catch {
    return null;
  }
}

export function beep({ frequency = 440, duration = 0.08, volume = 0.05, type = 'square' } = {}) {
  try {
    const audioCtx = getContext();
    if (!audioCtx) return;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.value = volume;
    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);
  } catch {
    /* WebAudio unavailable — degrade gracefully */
  }
}
