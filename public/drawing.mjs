import { accuracy, outline, requiredCoverage, size } from './flower.mjs';

export function drawFlower(container, onChange) {
  const rays = Array.from({length:8}, (_, i) => `<i style="--angle:${i * 45}deg"></i>`).join('');
  container.innerHTML = `<div class="drawing-pad"><canvas width="512" height="512" aria-label="Teken de grijze bloem over"></canvas><span class="flower-check" role="img" aria-label="Bloem klaar" hidden>✓${rays}</span></div><button type="button">Wis tekening</button>`;
  const canvas = container.querySelector('canvas');
  const check = container.querySelector('.flower-check');
  // Cancel native panning only for gestures that start on the drawing surface.
  const blockPan = event => { if (event.cancelable) event.preventDefault(); };
  for (const type of ['touchstart','touchmove']) {
    canvas.addEventListener(type, blockPan, {passive:false});
  }
  const ctx = canvas.getContext('2d');
  const ink = new Set();
  let active = null;
  let previous;
  ctx.scale(canvas.width/size, canvas.height/size);
  ctx.lineJoin = ctx.lineCap = 'round';
  function update() {
    const cells = Array.from(ink);
    const complete = accuracy(cells) >= requiredCoverage;
    check.hidden = !complete;
    onChange(complete, cells);
  }
  function reset() {
    ink.clear();
    ctx.clearRect(0,0,size,size);
    ctx.beginPath();
    outline.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    ctx.strokeStyle = '#aaa5a5';
    ctx.lineWidth = 3;
    ctx.stroke();
    update();
  }
  function paint(event) {
    const box = canvas.getBoundingClientRect();
    const clamp = n => Math.min(size-1, Math.max(0,n));
    const x = clamp((event.clientX-box.left)*size/box.width);
    const y = clamp((event.clientY-box.top)*size/box.height);
    const [px,py] = previous || [x,y];
    const steps = Math.max(1, Math.ceil(Math.hypot(x-px,y-py)*2));
    for (let i=0; i<=steps; i++) {
      ink.add(Math.round(px+(x-px)*i/steps) + size*Math.round(py+(y-py)*i/steps));
    }
    ctx.strokeStyle = '#a22b56';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px,py);
    ctx.lineTo(x+.001,y);
    ctx.stroke();
    previous = [x,y];
    update();
  }
  canvas.onpointerdown = e => {
    if (active !== null || e.button !== 0) return;
    active = e.pointerId;
    canvas.setPointerCapture(active);
    previous = null;
    paint(e);
  };
  canvas.onpointermove = e => { if (e.pointerId === active) paint(e); };
  canvas.onpointerup = e => { if (e.pointerId === active) { paint(e); active = null; } };
  canvas.onlostpointercapture = canvas.onpointercancel = e => { if (e.pointerId === active) active = null; };
  container.querySelector('button').onclick = reset;
  reset();
}
