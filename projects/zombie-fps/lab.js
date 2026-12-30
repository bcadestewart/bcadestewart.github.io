'use strict';

const byId = id => document.getElementById(id);

function options(id, choose) {
  const group = byId(id);
  const buttons = Array.from(group.querySelectorAll('button'));
  buttons.forEach((button, key) => {
    button.addEventListener('click', () => {
      buttons.forEach((item, k) => item.setAttribute('aria-pressed', String(k === key)));
      choose(key);
    });
  });
  group.hidden = false;
}

function captures() {
  const photo = byId('scene'), caption = byId('caption'), dialog = byId('lightbox');
  const scenes = [
    [photo.getAttribute('src'), photo.alt, caption.textContent],
    ['gun-range.png', 'A row of numbered targets under the lights of the outdoor gun range.',
      'Gun Range. I can reset to the same station and repeat a shot. This image appears in the Test Lab launcher.']
  ];
  options('gallery', key => {
    const [src, alt, description] = scenes[key];
    photo.src = src;
    photo.alt = alt;
    byId('scene-id').textContent = '0' + (key + 1) + ' / 02';
    caption.textContent = description;
  });
  caption.setAttribute('aria-live', 'polite');
  if (typeof dialog.showModal !== 'function') return;
  byId('expand').hidden = false;
  byId('expand').addEventListener('click', () => {
    const full = byId('full-image');
    full.src = photo.src;
    full.alt = photo.alt;
    byId('full-caption').textContent = caption.textContent;
    dialog.showModal();
  });
  byId('close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

function benchmark() {
  const one = [59.97,31.70,5,1,'five','1,104','1,216'];
  const two = [55.03,37.57,10,2,'ten','1,108','1,207'];
  function render(key) {
    const [start, end, cold, warm, n, mem1, mem2] = key === 0 ? one : two;
    const ratio = 100 * end / start;
    byId('fresh-count').textContent = cold + ' launches';
    byId('fresh-time').textContent = start.toFixed(2) + ' s';
    byId('reuse-count').textContent = warm + (warm === 1 ? ' launch' : ' launches');
    byId('reuse-time').textContent = end.toFixed(2) + ' s';
    byId('reuse-bar').style.background =
      'linear-gradient(90deg, var(--mint) ' + ratio + '%, #232e33 ' + ratio + '%)';
    byId('saved').textContent = (100 - ratio).toFixed(1) + '%';
    byId('saving-label').textContent = 'less elapsed time for ' + n + ' captures';
    byId('memory').textContent = 'All ' + n + ' captures passed in each mode. Mean peak memory per client increased from ' + mem1 + ' to ' + mem2 + ' MiB.';
  }
  options('workers', render);
  render(0);
}

function lightingWalk() {
  // A stand-alone visualization of a regular grid, computed for this article.
  const count = 1261;
  const nodes = Array.from({length:64}, (_, id) => ({id, x:(id % 8) * 9, y:Math.floor(id / 8) * 9}));
  const rays = nodes.map(node => nodes.map(p => {
    const r = Math.hypot(p.x-node.x, p.y-node.y, 3);
    return 2 * Math.pow(Math.max(0, 1 - r / 12), 1.8);
  }));
  let previous, biggest = 0, example = 0;
  const crossings = [];
  const frames = Array.from({length:count}, (_, k) => {
    const x = k / 20, y = 4 + 0.6 * x;
    const dist = nodes.map(p => Math.hypot(x-p.x, y-p.y, 1.4 - 0.03*Math.sin(9*x)));
    const order = nodes.map(p=>p.id).sort((a,b)=>dist[a]-dist[b] || a-b);
    const on = order.slice(0,16), edge = dist[order[16]];
    const levels = on.map(i => {
      const fraction = Math.min(1, (edge-dist[i])/4);
      return fraction ** 2 * (3-2*fraction);
    });
    const hard = new Float64Array(64), fade = new Float64Array(64);
    on.forEach((i, j) => rays[i].forEach((weight, target) => {
      hard[target] += weight;
      fade[target] += weight * levels[j];
    }));
    let a = 0, b = 0, lamp = -1;
    if (previous) {
      for (let j=0; j<nodes.length; j++) {
        const change = Math.abs(previous.hard[j]-hard[j]);
        if (change > a) { a=change; lamp=j; }
        b=Math.max(b, Math.abs(previous.fade[j]-fade[j]));
      }
      if (a >= 0.1) {
        crossings.push(k);
        if (a > biggest) { biggest=a; example=k; }
      }
    }
    previous={x,y,on,levels,hard,fade,a,b,lamp};
    return previous;
  });
  return {nodes,frames,example,crossings,peaks:['a','b'].map(key=>Math.max(...frames.map(f=>f[key])))};
}

const letter = x => 'ABCDEFGH'[x];
const nameOf = id => letter(id % 8) + (Math.floor(id / 8) + 1);
const coord = meters => 70 + meters * (476 / 63);

function drawMap(ctx, nodes, frame, mode, selected) {
  const size = ctx.canvas.width;
  ctx.setTransform(size / 600, 0, 0, size / 600, 0, 0);
  ctx.clearRect(0, 0, 600, 600);
  // The map is drawn 600 units wide, so enlarge its labels when it is shown smaller.
  const label = Math.max(44 / 3, 11 * 600 / (ctx.canvas.clientWidth || 600));
  ctx.font = `500 ${label}px ui-monospace, Menlo, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#344349';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let n = 0; n < 8; n++) {
    const pos = coord(n * 9);
    ctx.moveTo(44, pos); ctx.lineTo(572, pos);
    ctx.moveTo(pos, 44); ctx.lineTo(pos, 572);
    ctx.fillStyle = n === selected % 8 ? '#fff4de' : '#85969c';
    ctx.fillText(letter(n), pos, 24);
    ctx.fillStyle = n === Math.floor(selected / 8) ? '#fff4de' : '#85969c';
    ctx.fillText(String(n+1), 22, pos);
  }
  ctx.stroke();
  const lit = new Map(frame.on.map((id, n) => [id, mode === 'hard' ? 1 : frame.levels[n]]));
  ctx.globalCompositeOperation = 'lighter';
  for (const [id, level] of lit) {
    const x = coord(nodes[id].x), y = coord(nodes[id].y);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 68);
    glow.addColorStop(0, 'rgba(255,185,73,.75)');
    glow.addColorStop(.17, 'rgba(255,172,61,.38)');
    glow.addColorStop(.55, 'rgba(230,144,55,.145)');
    glow.addColorStop(1, 'rgba(236,152,54,0)');
    ctx.globalAlpha = level;
    ctx.fillStyle = glow;
    ctx.fillRect(x-68,y-68,136,136);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.setLineDash([5,7]);
  ctx.beginPath();
  ctx.moveTo(coord(0),coord(4)); ctx.lineTo(coord(63),coord(41.8));
  ctx.strokeStyle = '#99e9d6bc'; ctx.lineWidth = 2; ctx.stroke();
  ctx.setLineDash([]);
  nodes.forEach(node => {
    const x = coord(node.x), y = coord(node.y);
    const level = lit.get(node.id) || 0;
    ctx.beginPath(); ctx.arc(x,y,4.7,0,2*Math.PI);
    ctx.fillStyle = '#54636b'; ctx.fill();
    ctx.globalAlpha = level; ctx.fillStyle = '#fff1bd'; ctx.fill();
    ctx.globalAlpha = 1;
    if (node.id === selected) {
      ctx.strokeStyle = '#091015aa'; ctx.lineWidth = 5; ctx.strokeRect(x-15,y-15,30,30);
      ctx.strokeStyle = '#f9fbff'; ctx.lineWidth = 2.6; ctx.strokeRect(x-15,y-15,30,30);
    }
  });
  ctx.save();
  ctx.translate(coord(frame.x),coord(frame.y)); ctx.rotate(Math.atan(0.6));
  ctx.beginPath(); ctx.moveTo(15,0); ctx.lineTo(-12,-11); ctx.lineTo(-7,0);
  ctx.lineTo(-12,11); ctx.closePath();
  ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a2226'; ctx.stroke();
  ctx.fillStyle = '#99ffec'; ctx.fill();
  ctx.restore();
}

function lighting() {
  const grid = byId('grid'), ctx = grid.getContext('2d');
  if (!ctx) return;
  const {nodes, frames, crossings, peaks} = lightingWalk();
  const panel = byId('experiment'), slider = byId('position'), probe = byId('lamp-id');
  const play = byId('play'), last = frames.length - 1;
  let k = Number(slider.value), selected = frames[k].lamp;
  let method = 0, mode = 'hard', request = 0, start = 0;
  nodes.forEach(p => probe.add(new Option('Lamp ' + nameOf(p.id), p.id)));
  const fieldY = value => 89 - value * 48;
  const fieldX = n => 420 * n / last;

  function plot() {
    probe.value = String(selected);
    const path = frames.map((f,i) => (i === 0 ? 'M' : 'L') +
      fieldX(i).toFixed(2) + ' ' + fieldY(f[mode][selected]).toFixed(2)).join('');
    byId('trace').setAttribute('d',path);
    byId('area').setAttribute('d',path + 'V94H0Z');
    byId('graph').setAttribute('aria-label', 'Relative floor brightness under lamp ' +
      nameOf(selected) + ' along the full walk, ' + (method ? 'gradual fade' : 'original cutoff'));
  }

  function refresh() {
    const now = frames[k][mode][selected], prev = frames[Math.max(0,k-1)][mode][selected];
    const pos = fieldX(k);
    slider.value = String(k);
    const count = (k+1).toLocaleString('en-US') + ' / 1,261';
    byId('counter').textContent = count;
    byId('cursor').setAttribute('d', 'M' + pos + ' 0V94');
    byId('here').setAttribute('cx',pos);
    byId('here').setAttribute('cy',fieldY(now));
    byId('before').textContent = k ? prev.toFixed(3) : '—';
    byId('after').textContent = now.toFixed(3);
    byId('delta').textContent = k ? Math.abs(now-prev).toFixed(3) : '—';
    slider.setAttribute('aria-valuetext', 'Position ' + count + ', lamp ' + nameOf(selected) +
      ', brightness ' + now.toFixed(3) + ', change ' + byId('delta').textContent);
    drawMap(ctx, nodes, frames[k], mode, selected);
  }

  function setMethod(index) {
    method = index;
    mode = method ? 'fade' : 'hard';
    const passing = peaks[index] < .1;
    panel.querySelector('.controls').classList.toggle('fixed',passing);
    byId('peak').textContent = peaks[index].toFixed(3);
    byId('verdict').textContent = passing ? 'Pass' : 'Fail';
    plot();
    refresh();
  }

  function playIcon(active) {
    play.querySelector('path').setAttribute('d',active ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 3l11 7-11 7z');
    play.querySelector('span').textContent = active ? 'Pause' : k === last ? 'Replay' : 'Play walk';
  }
  function stop() {
    if (request) cancelAnimationFrame(request);
    request = 0;
    playIcon(false);
  }
  function tick(time) {
    const step = Math.min(last,Math.max(0,Math.round((time-start) * .064)));
    if (step !== k) { k = step; refresh(); }
    if (step === last) stop();
    else request = requestAnimationFrame(tick);
  }
  function inspect(id) {
    stop();
    selected = id;
    plot();
    refresh();
  }
  play.addEventListener('click', () => {
    if (request) { stop(); return; }
    if (k === last) { k = 0; refresh(); }
    start = performance.now() - k / .064;
    playIcon(true);
    request = requestAnimationFrame(tick);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); });
    observer.observe(panel);
  }
  byId('jump').addEventListener('click', () => {
    k = crossings.find(n => n > k) ?? crossings[0];
    inspect(frames[k].lamp);
  });
  slider.addEventListener('input', () => {
    k = Number(slider.value);
    stop();
    refresh();
  });
  probe.addEventListener('change', () => inspect(Number(probe.value)));
  grid.addEventListener('click', event => {
    const rect = grid.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 600 / rect.width;
    const y = (event.clientY - rect.top) * 600 / rect.height;
    const hit = nodes.find(p => Math.hypot(x - coord(p.x), y - coord(p.y)) < 33);
    if (hit) inspect(hit.id);
  });
  byId('reset').addEventListener('click', () => {
    k = Number(slider.defaultValue);
    inspect(frames[k].lamp);
  });
  byId('tip').hidden = false;
  options('lighting-mode', idx => { stop(); setMethod(idx); });
  panel.hidden = false;
  setMethod(0);
  window.addEventListener('resize', refresh);
}

captures();
benchmark();
lighting();
