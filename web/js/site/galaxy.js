// A black-and-white galaxy behind "Look up.": a starfield that thickens into a
// soft band of light across the middle, turning slowly, with stars twinkling.
const TURN_DEG_PER_S = 0.8;

// a rough bell curve, for stars that crowd toward the band's centre line
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;

export function startGalaxy(canvas, { still = false } = {}) {
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, dpr = 1, raf = 0, visible = false, angle = 0, last = 0;
  let stars = [];

  // stars sit on a disc bigger than the canvas, so turning never shows an edge
  function build() {
    const R = Math.hypot(w, h) * 0.62;
    const count = Math.round(Math.min(1800, (w * h) / 650));
    stars = Array.from({ length: count }, (_, i) => {
      const inBand = i < count * 0.65;
      const along = (Math.random() * 2 - 1) * R;
      const across = inBand ? gauss() * R * 0.16 : (Math.random() * 2 - 1) * R;
      return {
        x: along, y: across,
        r: Math.random() < 0.04 ? 1 + Math.random() * 0.9 : 0.3 + Math.random() * 0.7,
        a: 0.25 + Math.random() * 0.75,
        tw: 0.6 + Math.random() * 2.2, ph: Math.random() * Math.PI * 2, // twinkle speed and phase
      };
    });
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    build();
    draw(performance.now());
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.38 + angle); // the band crosses at a slant

    // the band's glow: a wide, soft streak of light along the centre line
    const R = Math.hypot(w, h) * 0.62;
    for (const [thick, alpha] of [[0.32, 0.05], [0.16, 0.07], [0.06, 0.08]]) {
      const g = ctx.createLinearGradient(0, -R * thick, 0, R * thick);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-R, -R * thick, R * 2, R * thick * 2);
    }
    // a brighter core in the middle
    // (a round gradient squashed into an oval, so it fades all the way to its edge)
    ctx.save();
    ctx.scale(1, 0.34);
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.35);
    core.addColorStop(0, "rgba(255,255,255,0.10)");
    core.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const t = now / 1000;
    for (const s of stars) {
      const twinkle = still ? 1 : 0.65 + 0.35 * Math.sin(t * s.tw + s.ph);
      ctx.fillStyle = `rgba(255,255,255,${(s.a * twinkle).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function frame(now) {
    angle += ((TURN_DEG_PER_S * Math.PI) / 180) * Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    draw(now);
    if (visible) raf = requestAnimationFrame(frame);
  }

  resize();
  addEventListener("resize", resize);
  // only animate while the section is on screen
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting && !still;
    cancelAnimationFrame(raf);
    if (visible) { last = 0; raf = requestAnimationFrame(frame); }
  }).observe(canvas);
}
