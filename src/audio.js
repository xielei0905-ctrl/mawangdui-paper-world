// src/audio.js
// Chinese pentatonic (D Gong) felt-piano & guzheng-like harp storybook score + warm paper foley.
// Fixes: mute-before-unlock never plays a burst, flap cooldown prevents clipping during bulk unfold,
// and tab visibilitychange pauses/resumes music cleanly.
import { FeltPianoPlayer } from 'papercraft/lib/paper-music.js';
import { PaperSound } from 'papercraft/lib/paper-sound.js';

const MAWANGDUI_SCORE = {
  bpm: 72,
  gain: 0.50,
  dry: 0.82,
  wet: 0.36,
  reverbDuration: 2.4,
  seed: 2026,
  chordVel: 0.13,
  bassVel: 0.19,
  melodyVel: 0.24,
  bars: [
    { beats: 4, chord: [50, 57, 62, 66], bass: [[0, 38, 0.21]], melody: [[0, 74, 0.24], [1.5, 76, 0.22], [2.5, 78, 0.25], [3.5, 74, 0.20]] },
    { beats: 4, chord: [47, 54, 59, 64], bass: [[0, 47, 0.20]], melody: [[0, 71, 0.24], [2, 69, 0.22], [3, 71, 0.21]] },
    { beats: 4, chord: [43, 50, 57, 62], bass: [[0, 43, 0.20]], melody: [[0, 74, 0.23], [1, 71, 0.21], [2, 69, 0.23], [3, 66, 0.20]] },
    { beats: 4, chord: [45, 52, 57, 64], bass: [[0, 45, 0.21]], melody: [[0, 69, 0.25], [2, 74, 0.23], [3, 76, 0.21]] },
    { beats: 4, chord: [50, 57, 64, 66], bass: [[0, 38, 0.21]], melody: [[0, 78, 0.26], [1, 81, 0.27], [2.5, 78, 0.23], [3.5, 76, 0.21]] },
    { beats: 4, chord: [52, 59, 62, 69], bass: [[0, 40, 0.20]], melody: [[0, 74, 0.24], [1.5, 71, 0.22], [3, 69, 0.21]] },
    { beats: 4, chord: [43, 50, 55, 62], bass: [[0, 43, 0.20], [2, 45, 0.19]], melody: [[0, 71, 0.23], [1, 74, 0.24], [2, 76, 0.23], [3, 74, 0.21]] },
    { beats: 4, chord: [50, 57, 62, 69], bass: [[0, 38, 0.21]], melody: [[0, 74, 0.25], [2, 69, 0.21]] },
  ],
};

export function createAudio() {
  const sfx = new PaperSound({ voicing: 'warm' });
  const music = new FeltPianoPlayer(MAWANGDUI_SCORE);
  let unlocked = false;
  let muted = false;
  let lastFlapAt = 0;
  let audioCtx = null;
  let activeZone = 'kitchen';
  const ambGains = {};
  let ambTimer = null;

  function initZoneAmbients(ctx) {
    if (!ctx || ambGains.kitchen) return;
    audioCtx = ctx;
    // Create shared 2-second filtered noise buffer (zero external audio files needed!)
    const sr = ctx.sampleRate;
    const buf = ctx.createBuffer(1, sr * 2, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.0;
    }

    const masterAmb = ctx.createGain();
    masterAmb.gain.value = 1.0;
    masterAmb.connect(ctx.destination);
    ambGains._master = masterAmb;

    const makeBed = (key, filterType, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.value = freq;
      flt.Q.value = q;
      const gn = ctx.createGain();
      gn.gain.value = 0.0001;
      src.connect(flt);
      flt.connect(gn);
      gn.connect(masterAmb);
      src.start();
      ambGains[key] = gn;
    };

    // 5 themed zone beds: kitchen hearth, market crowd murmur, hall silk-and-bamboo, courtyard birds/breeze, Xiang River water!
    makeBed('kitchen',   'bandpass', 420, 1.4);
    makeBed('market',    'bandpass', 720, 0.9);
    makeBed('courtyard', 'bandpass', 1100, 1.8);
    makeBed('heaven',    'lowpass',  540, 0.9);

    // Hall silk-and-bamboo gentle harmonic drone
    const hallGn = ctx.createGain();
    hallGn.gain.value = 0.0001;
    hallGn.connect(masterAmb);
    for (const freq of [293.66, 440.0]) { // D4 + A4 soft fifth
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const sub = ctx.createGain();
      sub.gain.value = 0.012;
      osc.connect(sub);
      sub.connect(hallGn);
      osc.start();
    }
    ambGains.hall = hallGn;

    // Periodic micro-events: kitchen fire crackle, market bustle chatter/clapper, hall se-zither harmonics, courtyard bird chirps!
    ambTimer = setInterval(() => {
      if (muted || document.hidden || !audioCtx || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;
      if (activeZone === 'kitchen' && Math.random() < 0.58) {
        // Soft firewood crackle pop
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1400 + Math.random() * 1400, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
        g.gain.setValueAtTime(0.025, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
        osc.connect(g); g.connect(masterAmb);
        osc.start(now); osc.stop(now + 0.045);
      } else if (activeZone === 'market' && Math.random() < 0.55) {
        // Soft Han marketplace wooden vendor clapper / warm crowd cadence
        const osc = audioCtx.createOscillator();
        const flt = audioCtx.createBiquadFilter();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        const f0 = 360 + Math.random() * 240;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.65, now + 0.08);
        flt.type = 'bandpass'; flt.frequency.value = 820; flt.Q.value = 2.4;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.022, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        osc.connect(flt); flt.connect(g); g.connect(masterAmb);
        osc.start(now); osc.stop(now + 0.11);
      } else if (activeZone === 'hall' && Math.random() < 0.36) {
        // Gentle D-Gong pentatonic silk-zither (se) harmonic pluck
        const notes = [587.33, 659.25, 739.99, 880.0, 987.77];
        const f0 = notes[Math.floor(Math.random() * notes.length)];
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.014, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        osc.connect(g); g.connect(masterAmb);
        osc.start(now); osc.stop(now + 0.58);
      } else if (activeZone === 'courtyard' && Math.random() < 0.46) {
        // Crisp double-note garden bird chirp
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        const f0 = 2200 + Math.random() * 900;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.32, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, now + 0.17);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.018, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(g); g.connect(masterAmb);
        osc.start(now); osc.stop(now + 0.19);
      }
    }, 1250);

    setZoneAmbient(activeZone);
  }

  function setZoneAmbient(zoneId) {
    activeZone = zoneId || 'kitchen';
    if (!audioCtx || !ambGains.kitchen) return;
    const now = audioCtx.currentTime;
    const levels = { kitchen: 0.055, market: 0.068, hall: 0.55, courtyard: 0.044, heaven: 0.075 };
    for (const k of ['kitchen', 'market', 'hall', 'courtyard', 'heaven']) {
      const tgt = (!muted && !document.hidden && k === activeZone) ? levels[k] : 0.0001;
      ambGains[k].gain.setTargetAtTime(tgt, now, 0.45);
    }
  }

  function unlock() {
    if (unlocked || muted) return;
    unlocked = true;
    const ctx = sfx.unlock();
    music.unlock(ctx);
    music.start();
    initZoneAmbients(ctx);
  }

  function setMuted(m) {
    muted = m;
    if (m) {
      // Never unlock or start audio when muting!
      if (unlocked) {
        music.setMuted(true);
        setZoneAmbient(activeZone);
      }
    } else {
      if (!unlocked) unlock();
      music.setMuted(false);
      setZoneAmbient(activeZone);
    }
  }

  // Pause music & ambients cleanly when tab goes to background
  document.addEventListener('visibilitychange', () => {
    if (!unlocked) return;
    music.setMuted(document.hidden || muted);
    setZoneAmbient(activeZone);
  });

  function flap(size = 0.55, up = true, pan = 0) {
    if (muted || !unlocked) return;
    const now = performance.now();
    if (now - lastFlapAt < 220) return; // Rate-limit so bulk unfold never clips!
    lastFlapAt = now;
    sfx.flap({ size, up, pan, distance: 0.1 });
  }

  function step(surface = 'stone', foot = 0) {
    if (muted || !unlocked) return;
    sfx.step({ surface, foot, pan: foot ? 0.08 : -0.08 });
  }

  function chime(notes = [69, 74, 76, 78]) {
    if (muted || !unlocked) return;
    music.chime(notes, { vel: 0.16, step: 0.065 });
  }

  // Procedural heavy wooden gate creak + resonant latch thud (1.1s, zero external files)
  function doorCreak() {
    if (muted || !unlocked) return;
    const ctx = audioCtx || music?.ctx;
    if (!ctx || ctx.state !== 'running') {
      sfx.flap({ size: 0.95, up: true, pan: 0, distance: 0.1 });
      return;
    }
    const t = ctx.currentTime;
    // 1. Low wooden latch knock
    const knockOsc = ctx.createOscillator();
    const knockGn = ctx.createGain();
    knockOsc.type = 'triangle';
    knockOsc.frequency.setValueAtTime(145, t);
    knockOsc.frequency.exponentialRampToValueAtTime(62, t + 0.11);
    knockGn.gain.setValueAtTime(0.18, t);
    knockGn.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    knockOsc.connect(knockGn);
    knockGn.connect(ctx.destination);
    knockOsc.start(t);
    knockOsc.stop(t + 0.14);

    // 2. Heavy timber hinge creak sweep (0.06s .. 1.05s)
    const creakOsc = ctx.createOscillator();
    const creakFlt = ctx.createBiquadFilter();
    const creakGn = ctx.createGain();
    creakOsc.type = 'sawtooth';
    creakOsc.frequency.setValueAtTime(132, t + 0.06);
    creakOsc.frequency.linearRampToValueAtTime(168, t + 0.45);
    creakOsc.frequency.linearRampToValueAtTime(118, t + 0.98);
    creakFlt.type = 'bandpass';
    creakFlt.frequency.setValueAtTime(420, t + 0.06);
    creakFlt.frequency.linearRampToValueAtTime(620, t + 0.52);
    creakFlt.frequency.linearRampToValueAtTime(340, t + 1.02);
    creakFlt.Q.value = 5.5;
    creakGn.gain.setValueAtTime(0.0001, t + 0.06);
    creakGn.gain.linearRampToValueAtTime(0.065, t + 0.22);
    creakGn.gain.linearRampToValueAtTime(0.048, t + 0.72);
    creakGn.gain.exponentialRampToValueAtTime(0.0001, t + 1.08);
    creakOsc.connect(creakFlt);
    creakFlt.connect(creakGn);
    creakGn.connect(ctx.destination);
    creakOsc.start(t + 0.06);
    creakOsc.stop(t + 1.12);
  }

  return {
    unlock,
    setMuted,
    setZoneAmbient,
    isMuted: () => muted,
    isUnlocked: () => unlocked,
    flap,
    step,
    chime,
    doorCreak,
  };
}
