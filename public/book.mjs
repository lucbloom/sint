// Render a two-sided sheet on a bent 3D surface, hinged along the spine.
const width = 150;
const height = Math.round(width * 297 / 210);
const margin = 72;
const columns = 18;
const rows = 4;

function paper(reverse) {
  const image = document.createElement('canvas');
  image.width = width * 3;
  image.height = height * 3;
  const ctx = image.getContext('2d');
  ctx.scale(3, 3);
  const wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, '#fff7de');
  wash.addColorStop(1, '#ebce97');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#c4a16a';
  ctx.strokeRect(7, 6, width - 14, height - 12);
  ctx.fillStyle = '#813448';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Georgia';
  ctx.fillText(reverse ? 'Leukerhof' : 'Straatregister', width / 2, 75);
  ctx.font = '14px Georgia';
  ctx.fillText('✦', width / 2, 48);
  for (let y = 92; y <= 155; y += 9) {
    ctx.fillStyle = '#c5ab83';
    ctx.fillRect(31, y, y === 155 ? 57 : 88, 1);
  }
  ctx.font = '9px Georgia';
  ctx.fillText(reverse ? '12' : '11', width / 2, height - 14);
  return image;
}

function triangle(ctx, image, points, back) {
  const [a,b,c] = points;
  // Source coordinates are in texture pixels. Mirror the back in sheet space.
  const u = p => (back ? width - p.u : p.u) * 3;
  const du1 = u(b)-u(a), du2 = u(c)-u(a);
  const dv1 = (b.v-a.v)*3, dv2 = (c.v-a.v)*3;
  const det = du1*dv2-du2*dv1;
  const dx1 = b.x-a.x, dx2 = c.x-a.x, dy1 = b.y-a.y, dy2 = c.y-a.y;
  const xx = (dx1*dv2-dx2*dv1)/det, xy = (dx2*du1-dx1*du2)/det;
  const yx = (dy1*dv2-dy2*dv1)/det, yy = (dy2*du1-dy1*du2)/det;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.closePath();
  ctx.clip();
  ctx.transform(xx,yx,xy,yy,a.x-xx*u(a)-xy*a.v*3,a.y-yx*u(a)-yy*a.v*3);
  ctx.drawImage(image,0,0);
  ctx.restore();
}

export function bookRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const front = paper(false), back = paper(true);
  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  canvas.width = (2*width+2*margin)*scale;
  canvas.height = (height+2*margin)*scale;
  return function draw(progress) {
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,canvas.width/scale,canvas.height/scale);
    ctx.translate(width+margin, margin);
    const bend = Math.sin(Math.PI*progress);
    const grid = [];
    for (let j=0;j<=rows;j++) {
      const v = height*j/rows;
      let x=0, z=0;
      const row=[];
      for (let i=0;i<=columns;i++) {
        if (i) {
          const u=(i-.5)/columns;
          const angle = progress*Math.PI + bend*((.63 + .35*v/height)*Math.sin(Math.PI*u) - .45*u);
          x += Math.cos(angle)*width/columns;
          z += Math.sin(angle)*width/columns;
        }
        const perspective = 540/(540-z);
        row.push({x:24+(x-24)*perspective, y:175+(v-175)*perspective,
          z, u:width*i/columns, v, shadowX:x+z*.27, shadowY:v+z*.07});
      }
      grid.push(row);
    }
    const panels=[];
    for(let j=0;j<rows;j++) for(let i=0;i<columns;i++) {
      const points=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
      panels.push({points,depth:points.reduce((sum,p)=>sum+p.z,0)/4});
    }
    if (bend>.01) {
      ctx.save();
      ctx.beginPath();ctx.rect(-width,0,width*2,height);ctx.clip();
      const rim=[...grid[0],...grid.slice(1).map(row=>row[columns]),...grid[rows].slice(0,-1).reverse(),grid[0][0]];
      ctx.beginPath();rim.forEach((p,i)=>i?ctx.lineTo(p.shadowX,p.shadowY):ctx.moveTo(p.shadowX,p.shadowY));
      ctx.fillStyle='rgba(62,36,22,'+(.24*bend)+')';ctx.fill();ctx.restore();
    }
    panels.sort((a,b)=>a.depth-b.depth);
    for(const {points:[a,b,c,d]} of panels) {
      const reverse=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x)<0;
      const texture=reverse?back:front;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();
      ctx.fillStyle='#f7e6c0';ctx.fill();ctx.strokeStyle='#f7e6c0';ctx.lineWidth=.55;ctx.stroke();
      triangle(ctx,texture,[a,b,c],reverse);triangle(ctx,texture,[a,c,d],reverse);
      const shade=.22*bend*(.25+.75*Math.sin(Math.PI*(a.u+b.u)/(2*width)));
      ctx.fillStyle='rgba(82,53,24,'+shade+')';ctx.fill();
    }
  };
}
