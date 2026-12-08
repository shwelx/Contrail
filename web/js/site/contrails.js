import { AIRLINER } from "../features/planes/icons.js";

// Planes crossing the hero, each leaving a contrail that fades behind it, and now
// and then a rocket climbing from the bottom edge on a widening exhaust plume.
// Plane paths bend a little, like real routes on a curved earth.
const TRAIL_MS = 6000;      // how long a contrail stays visible
const PLUME_MS = 5000;      // how long a rocket's thin trail stays visible
const PLANE_PX = 13;        // drawn size of a plane
const shape = new Path2D(`${AIRLINER.wing} ${AIRLINER.tail} ${AIRLINER.body}`);
// a rocket on a 4 × 18 grid, nose up, centred on its middle
// a rocket on a 7 × 19 grid, nose up, centred on its middle, with small fins
const ROCKET = new Path2D("M0 -9.5 C1.6 -7 2 -4.5 2 -1.5 L2 5 L3.6 8.4 L3.6 9.5 L-3.6 9.5 L-3.6 8.4 L-2 5 L-2 -1.5 C-2 -4.5 -1.6 -7 0 -9.5 Z");

export function startContrails(canvas, { still = false } = {}) {
  const ctx = canvas.getContext("2d");
  const flights = [];
  const rockets = [];
  let w = 0, h = 0, dpr = 1, last = 0, raf = 0, visible = true, nextLaunch = 0;

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const want = Math.max(3, Math.min(8, Math.round((w * h) / 200000))); // a few planes, not a swarm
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
      speed: 22 + Math.random() * 28,              // px per second
      turn: (Math.random() - 0.5) * 0.03,          // radians per second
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

  // Rockets: ignite on the ground, hold while smoke billows out sideways, lift off
  // slowly, speed up, and lean into their turn. Smoke is particles that grow and
  // fade; a flickering flame sits under the engine.
  const smoke = [];
  const MAX_SMOKE = 700;
  function launch(now) {
    const x = w * (0.58 + Math.random() * 0.3);
    const r = {
      x, y: h * 0.9, ground: h * 0.9 + 14, t0: now, hold: 900,
      // lean toward the middle of the screen, so the climb stays in view
      angle: -Math.PI / 2, lean: (x > w * 0.74 ? -1 : 1) * (0.05 + Math.random() * 0.04),
      speed: 0, accel: 22 + Math.random() * 10, trail: [], emit: 0,
    };
    rockets.push(r);
    return r;
  }
  function puff(x, y, vx, vy, r0, grow, life, alpha) {
    if (smoke.length >= MAX_SMOKE) smoke.shift();
    smoke.push({ x, y, vx, vy, r: r0, grow, life, age: 0, alpha });
  }
  function flyRocket(r, dt, now) {
    const t = now - r.t0;
    const nozzleX = r.x - Math.cos(r.angle) * 16, nozzleY = r.y - Math.sin(r.angle) * 16;
    // ground cloud: thick at ignition, thinning out as the rocket climbs away
    if (t < 2600) {
      const n = t < r.hold ? 3 : 1;
      for (let k = 0; k < n; k++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        puff(r.x + side * Math.random() * 6, r.ground, side * (30 + Math.random() * 90), -(4 + Math.random() * 14),
          3 + Math.random() * 3, 9 + Math.random() * 10, 2.6 + Math.random() * 1.6, 0.15);
      }
    }
    if (t > r.hold) {
      r.speed += r.accel * dt;
      if (r.y < h * 0.7) r.angle += r.lean * dt; // pitch over once clear of the tower
      r.x += Math.cos(r.angle) * r.speed * dt;
      r.y += Math.sin(r.angle) * r.speed * dt;
      // exhaust column: puffs left behind the nozzle, drifting a little
      r.emit += dt * 140;
      while (r.emit >= 1) {
        r.emit -= 1;
        const back = 10 + Math.random() * 20;
        puff(nozzleX + (Math.random() - 0.5) * 3, nozzleY + (Math.random() - 0.5) * 3,
          -Math.cos(r.angle) * back + (Math.random() - 0.5) * 8, -Math.sin(r.angle) * back + (Math.random() - 0.5) * 8,
          2.5, 8 + Math.random() * 8, 1.6 + Math.random() * 1.4, 0.13);
      }
    }
    const tail = r.trail[r.trail.length - 1];
    if (!tail || Math.hypot(r.x - tail.x, r.y - tail.y) > 3) r.trail.push({ x: r.x, y: r.y, t: now });
    while (r.trail.length && now - r.trail[0].t > PLUME_MS) r.trail.shift();
  }
  function stepSmoke(dt) {
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age >= p.life) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 1.2 * dt;
      p.r += p.grow * dt;
    }
  }
  function drawSmoke(dt) {
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age >= p.life) { smoke.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 1.2 * dt; // air slows the smoke down
      p.r += p.grow * dt;
      const k = 1 - p.age / p.life;
      ctx.fillStyle = `rgba(255,255,255,${(p.alpha * k * k).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawRocket(r, now) {
    // a thin, fading line keeps the climb readable once the smoke has thinned out
    for (let j = 1; j < r.trail.length; j++) {
      const a = r.trail[j - 1], b = r.trail[j];
      const age = 1 - (now - b.t) / PLUME_MS;
      ctx.strokeStyle = `rgba(255,255,255,${(age * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle + Math.PI / 2);
    // flame: a glowing teardrop under the engine, longer as the rocket speeds up
    if (now - r.t0 > 150) {
      const len = 14 + Math.min(26, r.speed * 0.25) + Math.random() * 6;
      const g = ctx.createRadialGradient(0, 15, 0, 0, 15, len);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.35, "rgba(255,255,255,0.45)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 14 + len * 0.45, 3.2 + Math.random(), len * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.scale(1.7, 1.7);
    ctx.fillStyle = "#fff";
    ctx.fill(ROCKET);
    ctx.restore();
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
        ctx.strokeStyle = `rgba(255,255,255,${(age * age * 0.3).toFixed(3)})`;
        ctx.lineWidth = 0.5 + age;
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
    if (now >= nextLaunch && !rockets.length) { launch(now); nextLaunch = now + 5000 + Math.random() * 5000; }
    drawSmoke(dt);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      flyRocket(r, dt, now);
      drawRocket(r, now);
      if (r.y < -160 || r.x < -160 || r.x > w + 160) rockets.splice(i, 1);
    }
    if (!still && visible) raf = requestAnimationFrame(step);
  }

  resize();
  addEventListener("resize", resize);
  // start with a rocket already climbing, so the first frame shows one
  {
    const t0 = performance.now(), r = launch(t0);
    r.t0 = t0 - 4200;
    for (let k = 126; k > 0; k--) { const at = t0 - k * 33; flyRocket(r, 1 / 30, at); stepSmoke(1 / 30); }
    nextLaunch = t0 + 7000;
  }
  // only animate while the hero is on screen
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible && !still) { last = 0; raf = requestAnimationFrame(step); }
  }).observe(canvas);
  step(performance.now()); // reduced motion still gets one still frame
}
