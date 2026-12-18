export function distance(a, b) {
  const x = a.look,
    y = b.look;
  const color = Math.abs(x.hue - y.hue) / 180;
  const physiology = Math.hypot(
    (a.fluidity - b.fluidity) * 0.5,
    (a.stability - b.stability) * 0.45,
    a.adipose - b.adipose,
    a.seal - b.seal,
    a.cooling - b.cooling,
    a.heat - b.heat,
  );
  const anatomy = Math.hypot(
    a.claw - b.claw,
    a.scent - b.scent,
    a.focus - b.focus,
    a.fangs - b.fangs,
    a.molars - b.molars,
  );
  const form =
    0.48 * Math.abs(x.complexity - y.complexity) +
    0.24 * Math.min(color, 2 - color) +
    0.35 * Math.abs(x.build - y.build) +
    0.21 * Math.abs(x.curve - y.curve) +
    0.14 * Math.abs(x.crest - y.crest) +
    0.16 * Math.abs(x.tail - y.tail) +
    0.16 * Math.abs(x.fin - y.fin) +
    0.28 * Math.abs(Math.log(x.span / y.span)) +
    0.18 * Math.abs(Math.log(x.stretch / y.stretch)) +
    0.26 * Math.abs(Math.min(1, x.legs) - Math.min(1, y.legs)) +
    0.23 * Math.abs(a.fins - b.fins) +
    0.21 * Math.abs(a.enzyme - b.enzyme) +
    0.14 * Math.abs(a.grip - b.grip) +
    0.16 * Math.abs(a.fur - b.fur) +
    0.19 * Math.abs(a.plume - b.plume) +
    0.17 * Math.abs(a.scales - b.scales) +
    0.16 * Math.abs(a.stride - b.stride) +
    0.17 * Math.abs(a.shell - b.shell);
  return Math.hypot(form, 0.24 * physiology, 0.29 * anatomy);
}
export function classify(w, p) {
  let nearest = null,
    score = 0.52;
  for (const [id, rep] of w.forms) {
    const d = distance(p, rep);
    if (d < score) {
      score = d;
      nearest = id;
    }
  }
  if (nearest === null) {
    nearest = ++w.formId;
    w.forms.set(nearest, p);
  }
  return nearest;
}
export function relatives(w, id, up = false) {
  const found = new Map([[id, 0]]);
  for (const [n, depth] of found) {
    const node = w.tree.get(n);
    for (const next of up ? node.parents : node.offspring)
      if (!found.has(next)) found.set(next, depth + 1);
  }
  found.delete(id);
  return found;
}
