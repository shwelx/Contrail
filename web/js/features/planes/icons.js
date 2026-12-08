export const PLANE = {
  outline: "#000",
  schemes: {
    // grey in the air, pure white when on your list, dark when parked
    "plane-air": { light: "#e0e0e0", dark: "#9e9e9e", engine: "#7a7a7a" },
    "plane-watch": { light: "#ffffff", dark: "#f0f0f0", engine: "#c4c4c4" },
    "plane-ground": { light: "#6e6e6e", dark: "#474747", engine: "#383838" },
  },
};

// Airliner icon on a 64-unit grid, nose up.
export const AIRLINER = {
  wing: "M35 23 L60 37 Q61.5 38 61.5 39.5 L61.5 41 L35.5 35 Z M29 23 L4 37 Q2.5 38 2.5 39.5 L2.5 41 L28.5 35 Z",
  tail: "M34.5 49 L45 55.5 L45 58 L34 56 Z M29.5 49 L19 55.5 L19 58 L30 56 Z",
  body: "M32 2.5 C35 2.5 36 7 36 11 L36 50 C36 55 34 60.5 32 61.5 C30 60.5 28 55 28 50 L28 11 C28 7 29 2.5 32 2.5 Z",
  engines: '<rect x="42" y="27" width="3.6" height="9" rx="1.6"/><rect x="19" y="27" width="3.6" height="9" rx="1.6"/>',
};
export const airlinerSvg = (fill, size, heading = 0, stroke = "") =>
  `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" style="transform:rotate(${Number(heading) || 0}deg)">` +
  `<g fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="3" stroke-linejoin="round" paint-order="stroke"` : ""}>` +
  `<path d="${AIRLINER.wing} ${AIRLINER.tail} ${AIRLINER.body}"/>${AIRLINER.engines}</g></svg>`;

export function planeImage({ light, dark, engine }) {
  const px = 2, size = 32;
  const c = document.createElement("canvas");
  c.width = c.height = size * px;
  const ctx = c.getContext("2d");
  ctx.scale((size * px) / 64, (size * px) / 64);
  ctx.lineJoin = "round";

  const wing = new Path2D(AIRLINER.wing);
  const tail = new Path2D(AIRLINER.tail);
  const body = new Path2D(AIRLINER.body);
  const engines = new Path2D();
  for (const x of [42, 19]) engines.roundRect(x, 27, 3.6, 9, 1.6);

  ctx.strokeStyle = PLANE.outline;
  ctx.lineWidth = 3;
  for (const p of [wing, tail, engines, body]) ctx.stroke(p);

  const span = ctx.createLinearGradient(0, 0, 64, 0);
  span.addColorStop(0, dark); span.addColorStop(0.5, light); span.addColorStop(1, dark);
  ctx.fillStyle = span;
  ctx.fill(wing);
  ctx.fill(tail);
  ctx.fillStyle = engine;
  ctx.fill(engines);

  const round = ctx.createLinearGradient(28, 0, 36, 0);
  round.addColorStop(0, dark); round.addColorStop(0.45, light); round.addColorStop(1, dark);
  ctx.fillStyle = round;
  ctx.fill(body);

  ctx.fillStyle = PLANE.outline;
  ctx.beginPath();
  ctx.moveTo(29.6, 9); ctx.quadraticCurveTo(32, 6.6, 34.4, 9); ctx.lineTo(34.4, 10.6); ctx.quadraticCurveTo(32, 9.4, 29.6, 10.6); ctx.closePath();
  ctx.fill();

  return { image: ctx.getImageData(0, 0, c.width, c.height), pixelRatio: px };
}
