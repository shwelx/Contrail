import { AIRLINER } from "../features/planes/icons.js";

// Planes crossing the hero, each leaving a contrail that fades behind it.
// Paths bend a little, like real routes on a curved earth.
const TRAIL_MS = 9000;      // how long a contrail stays visible
const PLANE_PX = 13;        // drawn size of a plane
const shape = new Path2D(`${AIRLINER.wing} ${AIRLINER.tail} ${AIRLINER.body}`);

export function startContrails(canvas, { still = false } = {}) {
  const ctx = canvas.getContext("2d");
  const flights = [];
  let w = 0, h = 0, dpr = 1, last = 0, raf = 0, visible = true;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const want = Math.max(6, Math.min(22, Math.round((w * h) / 70000)));
    while (flights.length < want) flights.push(spawn(true));
    flights.length = want;
  }

  // start just outside one edge and head across, toward a point on the far side
  function spawn(anywhere = false) {
    const edge = Math.floor(Math.random() * 4);
    const m = 60;
    const from = [[-m, Math.random() * h], [w + m, Math.random() * h], [Math.random() * w, -m], [Math.random() * w, h + m]][edge];
    const to = [[w + m, Math.random() * h], [-m, Math.random() * h], [Math.random() * w, h + m], [Math.random() * w, -m]][edge];
    const f = {
      x: from[0], y: from[1],
      angle: Math.atan2(to[1] - from[1], to[0] - from[0]),
      speed: 28 + Math.random() * 46,              // px per second
      turn: (Math.random() - 0.5) * 0.05,          // radians per second
      size: PLANE_PX * (0.7 + Math.random() * 0.5),
      trail: [],
    };
    // on the first frame, scatter planes mid-flight with some trail already drawn
    if (anywhere) {
      const t = Math.random() * 0.8;
      f.x = from[0] + (to[0] - from[0]) * t; f.y = from[1] + (to[1] - from[1]) * t;
      const now = performance.now();
      for (let i = 30; i > 0; i--) {
        const back = (i * TRAIL_MS) / 40;
        f.trail.push({ x: f.x - Math.cos(f.angle) * f.speed * back / 1000, y: f.y - Math.sin(f.angle) * f.speed * back / 1000, t: now - back });
      }
    }
    return f;
  }

  function step(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";

    for (let i = 0; i < flights.length; i++) {
      const f = flights[i];
      f.angle += f.turn * dt;
      f.x += Math.cos(f.angle) * f.speed * dt;
      f.y += Math.sin(f.angle) * f.speed * dt;
      const tail = f.trail[f.trail.length - 1];
      if (!tail || Math.hypot(f.x - tail.x, f.y - tail.y) > 4) f.trail.push({ x: f.x, y: f.y, t: now });
      while (f.trail.length && now - f.trail[0].t > TRAIL_MS) f.trail.shift();

      // contrail: thin near the oldest end, brighter and wider at the plane
      for (let j = 1; j < f.trail.length; j++) {
        const a = f.trail[j - 1], b = f.trail[j];
        const age = 1 - (now - b.t) / TRAIL_MS;
        ctx.strokeStyle = `rgba(255,255,255,${(age * age * 0.5).toFixed(3)})`;
        ctx.lineWidth = 0.6 + age * 1.4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle + Math.PI / 2); // the icon points up
      const s = f.size / 64;
      ctx.scale(s, s); ctx.translate(-32, -32);
      ctx.fillStyle = "#fff";
      ctx.fill(shape);
      ctx.restore();

      const far = 160;
      if (f.x < -far || f.x > w + far || f.y < -far || f.y > h + far) flights[i] = spawn();
    }
    if (!still && visible) raf = requestAnimationFrame(step);
  }

  resize();
  addEventListener("resize", resize);
  // only animate while the hero is on screen
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible && !still) { last = 0; raf = requestAnimationFrame(step); }
  }).observe(canvas);
  step(performance.now()); // reduced motion still gets one still frame
}
