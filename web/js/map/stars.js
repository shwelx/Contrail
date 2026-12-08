// Plain starfield behind the globe: small white dots scattered evenly, a few twinkling.
// Drawn on its own canvas under the map; space on the map is see-through.

export function startStars(canvas, { still = false } = {}) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, dpr = 1, stars = [];

  function build() {
    const count = Math.round((w * h) / 2600);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() < 0.06 ? 1.1 + Math.random() * 0.5 : 0.4 + Math.random() * 0.5,
      a: 0.2 + Math.random() * 0.6,
      // about one in four twinkles, each at its own pace
      tw: Math.random() < 0.25 ? 0.4 + Math.random() * 1.2 : 0,
      ph: Math.random() * Math.PI * 2,
    }));
  }

  function draw(now) {
    const t = now / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fff";
    for (const s of stars) {
      ctx.globalAlpha = s.tw ? s.a * (0.55 + 0.45 * Math.sin(t * s.tw + s.ph)) : s.a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    build();
    draw(performance.now());
  }
  addEventListener("resize", resize);
  resize();
  if (still) return;

  // ~20 fps is plenty for a twinkle
  let last = 0;
  (function loop(now) {
    if (!document.hidden && now - last > 50) { last = now; draw(now); }
    requestAnimationFrame(loop);
  })(performance.now());
}
