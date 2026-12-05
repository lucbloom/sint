const shapes = [
  ['mijter', 'm6 22 1-12 9-7 9 7 1 12-10 5Z', 'M16 8v14m-6-9h12'],
  ['pakje', 'M5 11h22v16H5Zm-2-3h26v5H3Z', 'M16 8v19m0-19C5 8 7 0 12 4l4 4c11 0 9-8 4-4Z'],
  ['laars', 'M11 4h13l1 20q0 4-5 4H5q-5 0-3-5 2-4 9-4Z', 'M12 9h12m-12 4h12'],
  ['staf', 'M14 29V11a8 8 0 1 1 8 8v-5a3 3 0 1 0-3-3v18Z', 'm14 24 5-4m-5 8 5-4'],
  ['pepernoot', 'M4 20a12 12 0 0 1 24 0q0 6-12 6T4 20Z', 'm11 15 1 1m5-4 1 1m3 5 1 1']
];
const colors = [
  ['rood','#b3324b'], ['blauw','#285db1'], ['groen','#187759'],
  ['paars','#763c9b'], ['oranje','#bb5611']
];

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function makePuzzle(previous) {
  const previousPool = (axis) => Array.from(new Set(previous?.cards.map(card => card[axis]) ?? []));
  function trio(size, axis) {
    const old = previousPool(axis);
    const all = Array.from({length:size}, (_, i) => i);
    const fresh = shuffle(all.filter(value => !old.includes(value)));
    return [fresh[0], ...shuffle(all.filter(value => value !== fresh[0])).slice(0, 2)];
  }
  const axes = [trio(shapes.length, 0), trio(colors.length, 1), shuffle([0,1,2])];
  // Every attribute follows a constant or a Latin square, until one value is replaced.
  const constant = Math.floor(Math.random() * 3);
  const squares = axes.map((values, axis) => {
    const [a,b,c] = values;
    if (axis < 2 && axis === constant) return () => a;
    const rows = shuffle([0,1,2]);
    const cols = shuffle([0,1,2]);
    return (row,col) => [a,b,c][(rows[row] + cols[col]) % 3];
  });
  const cards = Array.from({length:9}, (_, i) => squares.map(square => square(Math.floor(i/3), i%3)));
  const odd = shuffle(cards.map((_, i) => i).filter(i => i !== previous?.odd))[0];
  const changed = Math.floor(Math.random() * axes.length);
  const before = cards[odd][changed];
  cards[odd][changed] = axes[changed].find(value => value !== before);
  return {cards, odd};
}

function picture([shape, color, count]) {
  const [name, outline, detail] = shapes[shape];
  const [tone, fill] = colors[color];
  const icon = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${outline}" fill="${fill}" stroke="#3d2439" stroke-width="1.25" stroke-linejoin="round"/><path d="${detail}" stroke="#fff1d5" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>`;
  return {label: `${count + 1} × ${tone}, ${name}`, icons:icon.repeat(count + 1)};
}

export function mountLogic(host, next, burst) {
  const board = document.createElement('div');
  board.className = 'logic-board';
  const status = document.createElement('p');
  status.className = 'logic-status';
  status.setAttribute('role','status');
  host.append(board,status);
  let puzzle, timer;

  function deal(focus = false) {
    puzzle = makePuzzle(puzzle);
    board.replaceChildren(...puzzle.cards.map((card, index) => {
      const choice = document.createElement('button');
      const {label, icons} = picture(card);
      choice.type = 'button';
      choice.dataset.count = card[2] + 1;
      choice.setAttribute('aria-label', label);
      choice.innerHTML = icons;
      choice.onclick = event => {
        if (index !== puzzle.odd) {
          status.textContent = 'Jammer, dat is niet de goede.';
          deal(event.detail === 0);
          return;
        }
        status.textContent = 'Gevonden!';
        choice.classList.add('logic-correct');
        choice.insertAdjacentHTML('beforeend','<span class="logic-check" aria-hidden="true">✓</span>');
        const {left, top, width, height} = choice.getBoundingClientRect();
        burst(left + width / 2, top + height / 2);
        for (const tile of board.children) tile.disabled = true;
        timer = setTimeout(next, 3100);
      };
      return choice;
    }));
    if (focus) board.firstElementChild.focus();
  }
  deal();
  return () => clearTimeout(timer);
}
