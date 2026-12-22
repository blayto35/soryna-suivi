// Courbe de progression en SVG : une série, axe temporel, ligne d'objectif,
// réticule + infobulle au survol, étiquette de fin. Pas de dépendance.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const dayNum = (d) => SS.parseDay(d).getTime() / 86400000;

  /**
   * opts : {
   *   points: [{ date, score, value, sub }]  value = texte fort de l'infobulle
   *   yMin, yMax, yTicks: [{ v, label, color? }]
   *   ref: { v, label } | null              ligne d'objectif
   *   endLabel: string
   * }
   */
  function drawLineChart(container, opts) {
    container.innerHTML = '';
    const pts = opts.points;
    const W = container.clientWidth || 600;
    const H = container.clientHeight || 270;
    const m = { top: 14, right: 130, bottom: 26, left: 62 };
    const iw = Math.max(50, W - m.left - m.right);
    const ih = Math.max(50, H - m.top - m.bottom);

    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.ariaLabel || 'Courbe de progression' }, container);
    const tip = document.createElement('div');
    tip.className = 'tooltip hidden';
    container.appendChild(tip);

    // Échelle X : dates (si une seule date, on étale sur ±7 jours)
    let x0 = dayNum(pts[0].date);
    let x1 = dayNum(pts[pts.length - 1].date);
    if (x1 - x0 < 1) {
      x0 -= 7;
      x1 += 7;
    }
    const X = (d) => m.left + ((dayNum(d) - x0) / (x1 - x0)) * iw;
    const Y = (v) => m.top + ih - ((v - opts.yMin) / (opts.yMax - opts.yMin)) * ih;

    // Grille + axe Y
    const g = el('g', {}, svg);
    for (const t of opts.yTicks) {
      const y = Y(t.v);
      el('line', { class: 'grid', x1: m.left, x2: m.left + iw, y1: y, y2: y }, g);
      if (t.color) el('line', { class: 'tier-tick', x1: m.left - 6, x2: m.left - 2, y1: y, y2: y, stroke: t.color }, g);
      const lab = el('text', { class: 'axis-label', x: m.left - 10, y: y + 4, 'text-anchor': 'end' }, g);
      lab.textContent = t.label;
    }

    // Axe X : 4 à 6 dates
    const span = x1 - x0;
    const n = Math.max(2, Math.min(6, Math.floor(iw / 110)));
    for (let i = 0; i <= n; i++) {
      const day = SS.isoDay(new Date((x0 + (span * i) / n) * 86400000 + 43200000));
      const lab = el('text', { class: 'axis-label', x: X(day), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === n ? 'end' : 'middle' }, g);
      lab.textContent = SS.fmtDay(day);
    }

    // Ligne d'objectif (pointillés, couleur de texte secondaire)
    if (opts.ref && opts.ref.v >= opts.yMin && opts.ref.v <= opts.yMax) {
      const y = Y(opts.ref.v);
      el('line', { class: 'ref', x1: m.left, x2: m.left + iw, y1: y, y2: y }, svg);
      const t = el('text', { class: 'ref-label', x: m.left + iw + 8, y: y + 4 }, svg);
      t.textContent = opts.ref.label;
    }

    // Aire + ligne
    const xy = pts.map((p) => [X(p.date), Y(p.score)]);
    const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    if (xy.length > 1) {
      el('path', { class: 'area', d: `${d} L${xy[xy.length - 1][0]},${m.top + ih} L${xy[0][0]},${m.top + ih} Z` }, svg);
      el('path', { class: 'line', d }, svg);
    }

    // Réticule
    const cross = el('line', { class: 'cross hidden', y1: m.top, y2: m.top + ih, x1: 0, x2: 0 }, svg);

    // Points (anneau couleur surface)
    const dots = xy.map(([x, y]) => el('circle', { class: 'pt', cx: x, cy: y, r: 4 }, svg));

    // Étiquette de fin
    if (opts.endLabel) {
      const [lx, ly] = xy[xy.length - 1];
      const refY = opts.ref ? Y(opts.ref.v) : -99;
      const dy = Math.abs(ly - refY) < 16 ? (ly > refY ? 14 : -10) : 4;
      const t = el('text', { class: 'end-label', x: lx + 10, y: ly + dy }, svg);
      t.textContent = opts.endLabel;
    }

    // Survol : le réticule s'aimante au point le plus proche en X
    const hit = el('rect', { x: m.left - 10, y: 0, width: iw + 20, height: H, fill: 'transparent' }, svg);
    let hot = -1;
    const show = (i) => {
      if (i === hot) return;
      if (hot >= 0) dots[hot].setAttribute('r', 4);
      hot = i;
      if (i < 0) {
        tip.classList.add('hidden');
        cross.classList.add('hidden');
        return;
      }
      const [x, y] = xy[i];
      dots[i].setAttribute('r', 6);
      cross.setAttribute('x1', x);
      cross.setAttribute('x2', x);
      cross.classList.remove('hidden');
      const p = pts[i];
      tip.replaceChildren();
      const strong = document.createElement('strong');
      strong.textContent = p.value;
      const date = document.createElement('div');
      const key = document.createElement('span');
      key.className = 'key';
      date.append(key, SS.fmtDay(p.date, true));
      tip.append(strong, date);
      if (p.sub) {
        const s = document.createElement('div');
        s.textContent = p.sub;
        tip.append(s);
      }
      tip.style.left = `${(x / W) * 100}%`;
      tip.style.top = `${y}px`;
      tip.classList.remove('hidden');
    };
    hit.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      let best = 0;
      xy.forEach(([x], i) => {
        if (Math.abs(x - px) < Math.abs(xy[best][0] - px)) best = i;
      });
      show(best);
    });
    hit.addEventListener('pointerleave', () => show(-1));
  }

  window.drawLineChart = drawLineChart;
})();
