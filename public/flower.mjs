// The drawing uses a fixed grid so fingers, mice and the server share one scale.
export const size = 128;
export const outline = [];
for (let i = 0; i <= 360; i++) {
  const a = 2 * Math.PI * i / 360;
  const radius = 31 + 10 * Math.cos(5 * (a + Math.PI / 2));
  outline.push([64 + radius * Math.cos(a), 64 + radius * Math.sin(a)]);
}

const guide = new Set(outline.map(([x,y]) => Math.round(x) + size * Math.round(y)));
function neighbors(cell) {
  const x = cell % size;
  const y = Math.floor(cell / size);
  const nearby = [];
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (dx*dx + dy*dy <= 16 && x+dx >= 0 && x+dx < size && y+dy >= 0 && y+dy < size)
        nearby.push(x + dx + size * (y + dy));
    }
  }
  return nearby;
}
const targets = new Map();
for (const cell of guide) {
  for (const adjacent of neighbors(cell)) {
    if (!targets.has(adjacent)) targets.set(adjacent, []);
    targets.get(adjacent).push(cell);
  }
}

export function accuracy(cells) {
  if (!Array.isArray(cells) || cells.length > size*size) return 0;
  const ink = new Set(cells);
  const covered = new Set();
  let onLine = 0;
  for (const cell of ink) {
    if (!Number.isInteger(cell) || cell < 0 || cell >= size*size) return 0;
    const hits = targets.get(cell);
    if (hits) {
      onLine++;
      for (const target of hits) covered.add(target);
    }
  }
  return ink.size ? Math.floor(100 * Math.min(covered.size / guide.size, onLine / ink.size)) : 0;
}
