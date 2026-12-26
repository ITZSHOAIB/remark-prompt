// A chameleon drawn as scales on a canvas. Each scale changes color by itself,
// so a new color runs through the skin from the mouth. It faces left, in a
// drawing of 360 by 210 with its feet on y = 200.
const width = 360;
const height = 210;
const full = Math.PI * 2;
const mouthAt = [36, 124];
const eyeAt = [82, 95];

export const clamp = (value, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value));
const between = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((value, i) => between(value, b[i], t));
const rgb = (hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const css = (color) => `rgb(${color.map(Math.round).join(" ")})`;
const black = [0, 0, 0];

// ---- Shape: every limb is a chain of circles along a smooth curve ----

// Catmull-Rom through [x, y, radius] points.
function chain(points, step = 1.4) {
  const circles = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)];
    const [b, c] = [points[i], points[i + 1]];
    const d = points[Math.min(points.length - 1, i + 2)];
    const count = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step);
    for (let k = 0; k < count; k++) {
      const t = k / count;
      circles.push(
        b.map(
          (_, n) =>
            0.5 *
            (2 * b[n] +
              (c[n] - a[n]) * t +
              (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t ** 2 +
              (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3),
        ),
      );
    }
  }
  return [...circles, points.at(-1)];
}

const foot = (x, side) =>
  chain([
    [x + 9 * side, 197, 4.6],
    [x, 194, 6],
    [x - 9 * side, 197.4, 4.8],
  ]);

const coil = Array.from({ length: 27 }, (_, i) => {
  const t = i / 26;
  const angle = -Math.PI / 2 + t * full * 1.72;
  const reach = between(37, 5, t ** 0.86);
  return [
    303 + Math.cos(angle) * reach,
    151 + Math.sin(angle) * reach,
    between(15.5, 3.2, t ** 0.8),
  ];
});
const tail = chain(
  [[238, 112, 27], [262, 111, 21], [284, 113, 17.5], ...coil],
  1,
);
const torso = chain([
  [112, 112, 22],
  [136, 105, 31],
  [164, 97, 40],
  [194, 97, 42],
  [222, 106, 35],
  [246, 112, 25],
]);
const farHind = chain([
  [216, 126, 14],
  [204, 153, 8.5],
  [211, 174, 6],
  [200, 190, 5.5],
]);
const farFront = chain([
  [162, 122, 13],
  [172, 150, 8.5],
  [165, 174, 6],
  [172, 190, 5.5],
]);
const hind = chain([
  [224, 122, 20],
  [248, 150, 11.5],
  [240, 171, 8],
  [226, 190, 6.6],
]);
const front = chain([
  [140, 118, 16],
  [120, 146, 10],
  [124, 168, 7.4],
  [136, 190, 6.4],
]);
const headPath =
  "M34 121 C35 112 46 104 54 95 C64 82 76 74 90 63 C104 52 118 40 136 33 C141 31 143 35 142 41 C139 60 139 78 142 98 C143 116 134 134 116 139 C96 144 66 139 46 132 C38 129 33 126 34 121 Z";

// From the back to the front.
const shapes = [
  { kind: "far", circles: farHind, hip: farHind[0], beat: 1 },
  { kind: "far", circles: foot(198, -1), hip: farHind[0], beat: 1 },
  { kind: "far", circles: farFront, hip: farFront[0], beat: 0 },
  { kind: "far", circles: foot(174, 1), hip: farFront[0], beat: 0 },
  { kind: "tail", circles: tail },
  { kind: "body", circles: torso },
  { kind: "leg", circles: hind, hip: hind[0], beat: 0 },
  { kind: "leg", circles: foot(226, 1), hip: hind[0], beat: 0 },
  { kind: "leg", circles: front, hip: front[0], beat: 1 },
  { kind: "leg", circles: foot(136, 1), hip: front[0], beat: 1 },
  { kind: "head" },
];

// ---- Markings: which color a scale has, and how much light it gets ----

const stripes = {
  body: (x, y) => Math.sin((x + (y - 100) * 0.28) / 5.6) > 0.42 && y < 128,
  tail: (x, y) => {
    let nearest = 0;
    let least = Number.POSITIVE_INFINITY;
    for (const [i, circle] of tail.entries()) {
      const distance = Math.hypot(circle[0] - x, circle[1] - y);
      if (distance < least) [least, nearest] = [distance, i];
    }
    return nearest > 24 && nearest % 26 < 10;
  },
  leg: (_, y) => Math.sin(y / 4.6) > 0.72,
  far: () => false,
  head: (x, y) => {
    const cheek = Math.hypot(x - 112, y - 112);
    if (cheek > 15 && cheek < 20 && x > 98) return true;
    return x + y * 0.55 > 158 && y < 78 && Math.sin((x - y) / 6) > 0.3;
  },
};

function crest(circles, from, to, size) {
  const spikes = [];
  for (let i = from; i < to; i += 5) {
    const [x, y, radius] = circles[i];
    const next = circles[i + 2] ?? circles.at(-1);
    const angle = Math.atan2(next[1] - y, next[0] - x) - Math.PI / 2;
    spikes.push({
      x: x + Math.cos(angle) * (radius - 1),
      y: y + Math.sin(angle) * (radius - 1),
      angle,
      size: size(i),
    });
  }
  return spikes;
}

let drawing;
// Worked out once, when the first chameleon is drawn.
function measure() {
  if (drawing) return drawing;
  const context = document.createElement("canvas").getContext("2d");
  const space = 3.9;
  const parts = shapes.map(({ kind, circles, hip, beat }) => {
    const path = new Path2D(kind === "head" ? headPath : undefined);
    for (const [x, y, radius] of circles ?? []) {
      path.moveTo(x + radius, y);
      path.arc(x, y, radius, 0, full);
    }
    const inside = (x, y) => context.isPointInPath(path, x, y);
    const scales = [];
    for (let row = 0; row * space * 0.866 < height; row++)
      for (let column = 0; column * space < width; column++) {
        const x = (column + (row % 2) / 2) * space;
        const y = row * space * 0.866;
        if (!inside(x, y)) continue;
        // Larger scales in the middle, smaller to the edge and underneath.
        let light = kind === "far" ? 0.2 : 0.42;
        for (const reach of [2, 4.5, 8, 13]) {
          const around = Array.from({ length: 8 }, (_, i) =>
            inside(
              x + Math.cos((i / 8) * full) * reach,
              y + Math.sin((i / 8) * full) * reach,
            ),
          );
          if (around.includes(false)) break;
          light += 0.1;
        }
        if (!inside(x - 3, y - 9)) light += 0.22;
        if (!inside(x + 2, y + 10)) light -= 0.3;
        scales.push({
          x,
          y,
          radius: clamp(light, 0.16) * space * 0.56,
          color: stripes[kind](x, y) ? "band" : "lit",
        });
      }
    return { kind, path, scales, hip, beat };
  });
  drawing = {
    parts,
    spikes: [
      ...crest(
        torso,
        6,
        torso.length - 4,
        (i) => 7.5 * Math.sin(Math.PI * clamp(i / torso.length, 0.12, 0.9)),
      ),
      ...crest(tail, 4, 60, (i) => between(5, 2, i / 60)),
    ],
  };
  return drawing;
}

const read = (skin) =>
  Object.fromEntries(
    Object.entries(skin).map(([name, color]) => [name, rgb(color)]),
  );
// How long a color takes to reach the end of the tail, in milliseconds.
const spread = 1100;

export class Chameleon {
  #canvas;
  #context;
  #calm;
  #before;
  #after;
  #started = Number.NEGATIVE_INFINITY;
  #eye = [0, 0];
  #lid = 0;
  #throat = 0;
  #seen = false;
  #phase = 0;
  #stride = 0;
  #walked = Number.NEGATIVE_INFINITY;
  #asleep = false;
  #frame = 0;

  constructor(canvas, skin, calm) {
    this.#canvas = canvas;
    this.#context = canvas.getContext("2d");
    this.#calm = calm;
    this.#before = this.#after = read(skin);
    new ResizeObserver(() => this.#fit()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.#seen = entry.isIntersecting;
      this.#draw();
    }).observe(canvas);
    setInterval(() => {
      if (!this.#asleep && Math.random() < 0.6)
        this.#pulse(260, (t) => (this.#lid = t));
    }, 2600);
  }

  #fit() {
    const density = Math.min(devicePixelRatio, 2);
    this.#canvas.width = this.#canvas.clientWidth * density;
    this.#canvas.height = this.#canvas.clientHeight * density;
    this.#paint();
  }

  // On the screen, in CSS pixels.
  #onScreen([x, y]) {
    const box = this.#canvas.getBoundingClientRect();
    const scale = box.width / width;
    return [box.left + x * scale, box.top + y * scale];
  }

  mouth() {
    return this.#onScreen(mouthAt);
  }

  see(x, y) {
    if (!this.#seen || this.#asleep) return;
    const [left, top] = this.#onScreen(eyeAt);
    const distance = Math.hypot(x - left, y - top) || 1;
    const turn = Math.min(1, distance / 60) / distance;
    this.#eye = [(x - left) * turn, (y - top) * turn];
    this.#draw();
  }

  // `distance` is how far it is from where it set off, in CSS pixels. Its legs
  // keep up with it, also on the way back.
  walk(distance) {
    const scale = this.#canvas.clientWidth / width || 1;
    this.#phase = (distance / scale / 92) * full;
    this.#walked = performance.now();
    this.#draw();
  }

  sleep(asleep) {
    this.#asleep = asleep;
    this.#lid = asleep ? 1 : 0;
    this.#draw();
  }

  swallow() {
    this.#pulse(420, (t) => (this.#throat = t));
  }

  change(skin) {
    this.#before = this.#after;
    this.#after = read(skin);
    this.#started = this.#calm.matches
      ? Number.NEGATIVE_INFINITY
      : performance.now();
    this.#draw();
  }

  // Runs a value from 0 to 1 and back.
  #pulse(duration, set) {
    if (this.#calm.matches || !this.#seen) return;
    const start = performance.now();
    const step = (now) => {
      const t = clamp((now - start) / duration);
      set(Math.sin(Math.PI * t));
      this.#draw();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  #draw() {
    if (this.#frame || !this.#seen) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      // From standing to walking, and back when it hasn't moved for a while.
      const goal = performance.now() - this.#walked < 140 ? 1 : 0;
      this.#stride += (goal - this.#stride) * 0.22;
      if (this.#stride < 0.01) this.#stride = 0;
      this.#paint();
      if (performance.now() - this.#started < spread || this.#stride)
        this.#draw();
    });
  }

  #paint() {
    const context = this.#context;
    const scale = this.#canvas.width / width;
    if (!scale) return;
    const [before, after] = [this.#before, this.#after];
    const reach = ((performance.now() - this.#started) / spread) * 400;
    const done = reach >= 400;
    // How far the new color has come at this place, from 0 to 1.
    const arrived = (x, y) =>
      done
        ? 1
        : clamp((reach - Math.hypot(x - mouthAt[0], y - mouthAt[1])) / 46);
    const colorAt = (name, x, y) => {
      const t = arrived(x, y);
      if (t === 1) return css(after[name]);
      return css(t ? mix(before[name], after[name], t) : before[name]);
    };
    const dot = (x, y, radius) => {
      context.beginPath();
      context.arc(x, y, radius, 0, full);
      context.fill();
    };
    const under = (path, dark) => {
      const fill = (skin) => {
        context.fillStyle = css(mix(skin.base, black, dark));
        context.fill(path);
      };
      if (done) return fill(after);
      fill(before);
      context.save();
      context.beginPath();
      context.arc(...mouthAt, Math.max(0, reach - 18), 0, full);
      context.clip();
      fill(after);
      context.restore();
    };

    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    const { parts, spikes } = measure();
    const bob = Math.abs(Math.sin(this.#phase)) * -2.2 * this.#stride;
    context.translate(0, bob);
    for (const { kind, path, scales, hip, beat } of parts) {
      if (kind === "tail")
        for (const { x, y, angle, size } of spikes) {
          context.fillStyle = colorAt("base", x, y);
          context.beginPath();
          for (const [turn, length] of [
            [-1.57, 3],
            [-0.35, size],
            [1.57, 3],
          ])
            context.lineTo(
              x + Math.cos(angle + turn) * length,
              y + Math.sin(angle + turn) * length,
            );
          context.fill();
        }
      context.save();
      if (hip && this.#stride) {
        // A leg swings from the hip, and its foot leaves the ground.
        const at = this.#phase + beat * Math.PI;
        const lift = Math.max(0, Math.cos(at)) * 7 * this.#stride;
        context.translate(hip[0], hip[1] - bob - lift);
        context.rotate(Math.sin(at) * 0.3 * this.#stride);
        context.translate(-hip[0], -hip[1]);
      }
      context.save();
      if (kind !== "far") {
        // Separates a part from the one behind it.
        context.shadowColor = "rgb(0 0 0 / 0.38)";
        context.shadowBlur = 5 * scale;
        context.shadowOffsetY = 1.5 * scale;
      }
      under(path, kind === "far" ? 0.28 : 0);
      context.restore();
      for (const { x, y, radius, color } of scales) {
        context.fillStyle = colorAt(color, x, y);
        // A scale swells as the color passes through it.
        const swell = done ? 0 : Math.sin(Math.PI * arrived(x, y));
        dot(x, y, radius * (1 + 0.75 * swell));
      }
      context.restore();
    }

    context.strokeStyle = css(mix(after.base, black, 0.55));
    context.lineWidth = 1.8;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(36, 123);
    context.quadraticCurveTo(66, 126 + this.#throat * 7, 103, 119);
    context.stroke();

    // The eye is a cone of scales that turns, with the pupil at its tip.
    const [eyeX, eyeY] = eyeAt;
    const [turnX, turnY] = this.#eye.map((value) => value * 6.5);
    context.fillStyle = colorAt("base", eyeX, eyeY);
    dot(eyeX, eyeY, 18);
    for (const [radius, count, color] of [
      [15.6, 24, "lit"],
      [11.6, 18, "band"],
      [8, 13, "lit"],
    ]) {
      const forward = (18 - radius) / 18;
      context.fillStyle = colorAt(color, eyeX, eyeY);
      for (let i = 0; i < count; i++)
        dot(
          eyeX + Math.cos((i / count) * full) * radius + turnX * forward,
          eyeY + Math.sin((i / count) * full) * radius + turnY * forward,
          1.75 - forward * 0.3,
        );
    }
    context.fillStyle = "#0c0b0a";
    context.beginPath();
    context.ellipse(
      eyeX + turnX,
      eyeY + turnY,
      5.4,
      5.4 * (1 - this.#lid * 0.92),
      0,
      0,
      full,
    );
    context.fill();
    if (this.#lid > 0.5) return;
    context.fillStyle = "#fff";
    dot(eyeX + turnX - 1.7, eyeY + turnY - 1.9, 1.55);
  }
}

// The tongue shoots out to a point, sticks, and comes back, with the color of
// what it caught on its tip. Resolves when it is back in the mouth.
export function tongue(svg, from, to, caught) {
  const add = (name, values) => {
    const element = document.createElementNS(
      "http://www.w3.org/2000/svg",
      name,
    );
    for (const [key, value] of Object.entries(values))
      element.setAttribute(key, value);
    svg.append(element);
    return element;
  };
  const line = add("path", { class: "tongue" });
  const tip = add("circle", { class: "tip", r: 8 });
  const food = caught && add("circle", { class: `morsel ${caught.value}` });
  const start = performance.now();
  return new Promise((done) => {
    const step = (now) => {
      const time = now - start;
      const back = clamp((time - 300) / 260);
      const out = Math.min(1 - (1 - clamp(time / 170)) ** 3, 1 - back ** 2);
      const x = between(from[0], to[0], out);
      const y = between(from[1], to[1], out);
      const slack = (back ? 26 : 6) * Math.sin(Math.PI * out);
      line.setAttribute(
        "d",
        `M${from} Q${(from[0] + x) / 2 - slack} ${(from[1] + y) / 2 + slack} ${x} ${y}`,
      );
      for (const end of [tip, food]) {
        end?.setAttribute("cx", x);
        end?.setAttribute("cy", y);
      }
      food?.setAttribute("r", time > 170 ? 17 * Math.min(1, out * 1.3) : 0);
      if (time < 560) return requestAnimationFrame(step);
      for (const part of [line, tip, food]) part?.remove();
      done();
    };
    requestAnimationFrame(step);
  });
}
