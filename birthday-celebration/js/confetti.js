/* ==========================================================================
   SYNCHRONIZED CONFETTI & FIREWORKS CANVAS ENGINE
   Reads the live theme CSS custom properties so bursts always match the UI.
   ========================================================================== */

(function (ns) {
  let canvas = null;
  let ctx = null;
  let particles = [];
  let rafId = null;
  let dpr = 1;

  function init() {
    canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getPalette() {
    const styles = getComputedStyle(document.documentElement);
    const p = styles.getPropertyValue("--accent-primary").trim() || "#f6c97a";
    const s = styles.getPropertyValue("--accent-secondary").trim() || "#ff5f9e";
    const t = styles.getPropertyValue("--accent-tertiary").trim() || "#9e74ff";
    return [p, s, t, "#ffffff", "#ffe8b6"];
  }

  function burst(options = {}) {
    if (!canvas) init();
    if (!ctx) return;

    const palette = getPalette();
    const count = options.count || 90;
    const originX = options.x !== undefined ? options.x : window.innerWidth * 0.5;
    const originY = options.y !== undefined ? options.y : window.innerHeight * 0.38;
    const spread = options.spread || Math.PI * 1.1;
    const baseAngle = options.angle !== undefined ? options.angle : -Math.PI / 2;
    const power = options.power || 11;

    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * spread;
      const v = (0.35 + Math.random() * 0.85) * power;
      const shapes = ["rect", "circle", "ribbon"];
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1.5,
        size: 5 + Math.random() * 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.25,
        alpha: 1,
        decay: 0.008 + Math.random() * 0.008,
        gravity: 0.19 + Math.random() * 0.08
      });
    }

    if (!rafId) loop();
  }

  function fireworks(rounds = 3) {
    for (let r = 0; r < rounds; r++) {
      setTimeout(() => {
        const x = window.innerWidth * (0.2 + Math.random() * 0.6);
        const y = window.innerHeight * (0.18 + Math.random() * 0.35);
        burst({ x, y, count: 68, spread: Math.PI * 2, angle: 0, power: 9.5 });
      }, r * 360);
    }
  }

  function loop() {
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.rot += p.rotSpeed;
      p.alpha -= p.decay;

      if (p.alpha <= 0 || p.y > window.innerHeight + 30) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "ribbon") {
        ctx.fillRect(-p.size, -p.size * 0.25, p.size * 2, p.size * 0.5);
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.72);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  ns.Confetti = { init, burst, fireworks };
})(window.BirthdayApp);
