// Procedural rink sound, no audio files: granite rumble on pebbled ice, the
// clack of a takeout, brush swish, a crowd that gasps and cheers. Everything
// is synthesised with WebAudio and starts on the first user gesture.

export function makeAudio() {
  let ctx = null, master = null, rumble = null, brush = null, enabled = true;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = enabled ? 0.85 : 0;
    master.connect(ctx.destination);
    rumble = loopedNoise(320, 'lowpass', 0);   // stone on ice
    brush = loopedNoise(2600, 'bandpass', 0);  // brushes
    return true;
  }
  function noiseBuffer() {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03; // pinkish
      data[i] = last * 3.2;
    }
    return buf;
  }
  function loopedNoise(freq, type, gainValue) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(); src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = gainValue;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
    return { src, filter, gain };
  }
  function burst(freq, type, dur, gainValue, slideTo) {
    if (!ensure()) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer();
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(); src.stop(t + dur + 0.05);
  }
  function tone(freq, dur, gainValue, type = 'sine', when = 0) {
    if (!ensure()) return;
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + when;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(gainValue, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setEnabled(on) { enabled = on; if (master) master.gain.value = on ? 0.85 : 0; },
    // Continuous beds, driven every frame from the physics state.
    setRumble(speed, sweeping) {
      if (!ctx) return;
      const t = ctx.currentTime;
      rumble.gain.gain.setTargetAtTime(Math.min(0.5, speed * 0.075), t, 0.08);
      rumble.filter.frequency.setTargetAtTime(180 + speed * 70, t, 0.1);
      brush.gain.gain.setTargetAtTime(sweeping * 0.16, t, 0.06);
      brush.filter.frequency.setTargetAtTime(1900 + sweeping * 1400, t, 0.08);
    },
    clack(strength) {
      burst(2100, 'bandpass', 0.09, 0.25 + strength * 0.6, 900);
      tone(1180 + strength * 500, 0.07, 0.10 + strength * 0.16, 'triangle');
    },
    release() { burst(700, 'lowpass', 0.18, 0.16, 240); },
    sweepShout() { tone(660, 0.12, 0.05, 'square'); tone(880, 0.14, 0.05, 'square', 0.1); },
    click() { tone(920, 0.05, 0.06, 'triangle'); },
    chargeTick(power) { tone(420 + power * 520, 0.04, 0.035, 'sine'); },
    scoreChime(points) {
      const base = [523, 659, 784, 1047];
      for (let i = 0; i < Math.min(4, 1 + points); i++) tone(base[i], 0.5, 0.10, 'triangle', i * 0.11);
    },
    crowdCheer(big) {
      burst(900, 'bandpass', big ? 2.2 : 1.2, big ? 0.5 : 0.28, 1400);
      burst(1500, 'bandpass', 1.4, 0.18, 900);
    },
    crowdGasp() { burst(1200, 'bandpass', 0.55, 0.22, 500); },
    hogWhistle() { tone(2350, 0.28, 0.08, 'sine'); tone(2350, 0.28, 0.08, 'sine', 0.34); },
    fanfare() {
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.8, 0.11, 'triangle', i * 0.16));
      this.crowdCheer(true);
    },
  };
}
