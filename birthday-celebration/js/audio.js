/* ==========================================================================
   OPTIONAL WEB AUDIO API CHIMES & AMBIENT SOUNDSCAPE
   Zero external audio files; synthesized softly on demand after user gesture.
   ========================================================================== */

(function (ns) {
  let ctx = null;
  let enabled = false;
  let ambientTimer = null;
  let activeTrackId = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNote(freq, duration = 0.7, volume = 0.055, delay = 0, type = "sine") {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playSparkle(force = false) {
    if (!enabled && !force) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playNote(f, 0.55, 0.038, i * 0.055, "triangle");
    });
  }

  function playWishChime(force = false) {
    if (!enabled && !force) return;
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      playNote(f, 0.85, 0.04, i * 0.07, "sine");
    });
  }

  function playBlow() {
    if (!enabled) return;
    playNote(329.63, 0.35, 0.03, 0, "sine");
    playNote(261.63, 0.5, 0.025, 0.08, "triangle");
  }

  function stopAmbient() {
    if (ambientTimer) {
      clearInterval(ambientTimer);
      ambientTimer = null;
    }
    activeTrackId = null;
  }

  function playAmbientTrack(track) {
    if (activeTrackId === track.id) {
      stopAmbient();
      return null;
    }
    stopAmbient();
    activeTrackId = track.id;

    const triggerChord = () => {
      track.notes.forEach((freq, i) => {
        playNote(freq, 3.2, 0.022, i * 0.24, i % 2 === 0 ? "sine" : "triangle");
      });
    };
    triggerChord();
    ambientTimer = setInterval(triggerChord, 4200);
    return activeTrackId;
  }

  ns.Audio = {
    setEnabled(flag) {
      enabled = Boolean(flag);
      if (enabled) ensureContext();
      else stopAmbient();
    },
    isEnabled: () => enabled,
    playSparkle,
    playWishChime,
    playBlow,
    playAmbientTrack,
    stopAmbient,
    getActiveTrackId: () => activeTrackId
  };
})(window.BirthdayApp);
