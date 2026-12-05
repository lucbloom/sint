const shapes = [
  ['mijter', 'M5 26V13l3-4 8-7 8 7 3 4v13Z', 'M16 7v15m-6-9h12M6 22h20'],
  ['pakje', 'M5 11h22v16H5Zm-2-3h26v5H3Z', 'M16 8v19'],
  ['sportschoen', 'M3 19 5 10 10 10 12 14 16 11 22 17 27 18Q30 19 30 22v3Q27 27 21 27H4Q2 26 2 24v-3Z', 'M3 23h18q5 0 8-2M14 15l4-1m-2 4 4-2m-2 4 4-2'],
  ['staf', 'M13.5 32V9c0-6 4-9 9-9 4.7 0 8 3.2 8 7.6 0 4.1-3.1 7.1-6.8 7.1-3.2 0-5.3-2-5.3-4.8 0-2.6 2-4.6 4.6-4.6 1.8 0 3.2 1.1 3.2 2.5 0 1.3-.9 2.2-2.1 2.2-1 0-1.6-.6-1.6-1.4-.7.2-1.1.7-1.1 1.4 0 1.1 1 1.8 2.3 1.8 2.2 0 3.8-1.7 3.8-4.1s-2-4.4-5.1-4.4c-3.2 0-5.4 2.2-5.4 5.7v23Z', 'M15.2 14v15', 'translate(-3 1) rotate(34 16 16)'],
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
  const [rowAxis, columnAxis] = shuffle([0,1,2]);
  const odd = shuffle(Array.from({length:9}, (_, i) => i).filter(i => i !== previous?.odd))[0];
  const row = Math.floor(odd / 3);
  const column = odd % 3;
  const cards = Array.from({length:9}, () => []);
  for (const [axis, size] of [shapes.length, colors.length, 4].entries()) {
    const hasError = axis === rowAxis || axis === columnAxis;
    const pool = shuffle(Array.from({length:size}, (_, i) => i));
    if (axis === 2 && !hasError) pool.splice(pool.indexOf(3), 1);
    const old = new Set(previous?.cards.map(card => card[axis]));
    const fresh = pool.find(value => !old.has(value));
    if (fresh !== undefined) pool.unshift(...pool.splice(pool.indexOf(fresh), 1));
    const rows = shuffle([0,1,2]);
    const cols = shuffle([0,1,2]);
    for (const [i, card] of cards.entries()) card.push(pool[(rows[Math.floor(i/3)] + cols[i%3]) % 3]);

    if (hasError) {
      // Copy a value from the perpendicular line, then replace its source
      // with a fourth value. Only the intended line gets a duplicate.
      const source = axis === rowAxis
        ? ((row + 1 + Math.floor(Math.random() * 2)) % 3) * 3 + column
        : row * 3 + (column + 1 + Math.floor(Math.random() * 2)) % 3;
      cards[odd][axis] = cards[source][axis];
      cards[source][axis] = pool[3];
    }
  }
  return {cards, odd};
}

function picture([shape, color, count]) {
  const [name, outline, detail, transform = ''] = shapes[shape];
  const [tone, fill] = colors[color];
  const bow = name === 'pakje'
    ? '<path d="M16 8C8 10 5 5 8 3Q11 1 16 8Q21 1 24 3C27 5 24 10 16 8Z" fill="#ffd04f" stroke="#996016" stroke-width="1.15" stroke-linejoin="round"/>'
    : '';
  const icon = `<svg viewBox="0 0 32 32" aria-hidden="true"><g transform="${transform}"><path d="${outline}" fill="${fill}" stroke="#3d2439" stroke-width="1.25" stroke-linejoin="round"/><path d="${detail}" stroke="#fff1d5" stroke-width="1.8" stroke-linecap="round" fill="none"/>${bow}</g></svg>`;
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
