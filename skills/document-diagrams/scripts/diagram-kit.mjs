// Builders for document diagrams: hand-placed SVG, one function per diagram kind.
// Every builder returns an SVG string; render.mjs turns it into a PNG.

export const FONT = `"PingFang TC","Hiragino Sans GB",sans-serif`;
export const C = { line: '#42526E', node: '#DEEBFF', nodeStroke: '#0052CC', lane: '#F4F5F7', laneAlt: '#FFFFFF', laneHead: '#EBECF0', text: '#172B4D', pain: '#DE350B' };

const LANE_HEAD = 110, COL = 150, LANE_H = 96, NW = 124, NH = 48, PAD = 16;

export function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

export function textLines(x, y, label, size = 14, color = C.text, weight = 400) {
  const lines = label.split('\n');
  const lh = size + 4;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  return lines.map((l, i) =>
    `<text x="${x}" y="${y0 + i * lh}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="middle" dominant-baseline="central" font-family='${FONT}'>${esc(l)}</text>`).join('');
}

export function swimlane({ lanes, cols, nodes, edges }) {
  const W = LANE_HEAD + cols * COL + PAD, H = lanes.length * LANE_H;
  const pos = {};
  for (const n of nodes) {
    const cx = LANE_HEAD + (n.col - 0.5) * COL;
    const cy = (n.lane + 0.5) * LANE_H;
    pos[n.id] = { cx, cy, l: cx - NW / 2, r: cx + NW / 2, t: cy - NH / 2, b: cy + NH / 2 };
  }
  let s = '';
  lanes.forEach((name, i) => {
    s += `<rect x="0" y="${i * LANE_H}" width="${W}" height="${LANE_H}" fill="${i % 2 ? C.laneAlt : C.lane}" stroke="#C1C7D0"/>`;
    s += `<rect x="0" y="${i * LANE_H}" width="${LANE_HEAD}" height="${LANE_H}" fill="${C.laneHead}" stroke="#C1C7D0"/>`;
    s += textLines(LANE_HEAD / 2, (i + 0.5) * LANE_H, name, 15, C.text, 600);
  });
  const labels = [];
  for (const e of edges) {
    const a = pos[e.from], b = pos[e.to];
    let pts;
    if (e.route === 'hv') { // horizontal from source side, then vertical into target
      const sx = b.cx > a.cx ? a.r : a.l;
      const ty = b.cy > a.cy ? b.t : b.b;
      pts = [[sx, a.cy], [b.cx, a.cy], [b.cx, ty]];
    } else if (e.route === 'vh') { // vertical from source, then horizontal into target
      const sy = b.cy > a.cy ? a.b : a.t;
      const tx = b.cx > a.cx ? b.l : b.r;
      pts = [[a.cx, sy], [a.cx, b.cy], [tx, b.cy]];
    } else { // straight horizontal
      pts = [[b.cx > a.cx ? a.r : a.l, a.cy], [b.cx > a.cx ? b.l : b.r, b.cy]];
    }
    s += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${C.line}" stroke-width="1.6" ${e.dashed ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#arrow)"/>`;
    if (e.label) {
      const seg = e.labelSeg ?? (pts.length === 3 && e.route === 'vh' ? 1 : 0);
      const [p, q] = [pts[seg], pts[seg + 1]];
      labels.push({ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, text: e.label });
    }
  }
  for (const n of nodes) {
    const p = pos[n.id];
    s += `<rect x="${p.l}" y="${p.t}" width="${NW}" height="${NH}" rx="8" fill="${C.node}" stroke="${C.nodeStroke}" stroke-width="1.4"/>`;
    s += textLines(p.cx, p.cy, n.label, 14);
    if (n.pain) s += textLines(p.cx, p.b + 13, n.pain, 12, C.pain, 600);
  }
  for (const l of labels) {
    const w = l.text.length * 13 + 10;
    s += `<rect x="${l.x - w / 2}" y="${l.y - 10}" width="${w}" height="20" rx="4" fill="#FFFFFF" stroke="#DFE1E6"/>`;
    s += textLines(l.x, l.y, l.text, 12, C.line);
  }
  return svg(W, H, s);
}

export function svg(W, H, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.line}"/></marker></defs>${body}</svg>`;
}

export function vmodel({
  left = ['需求規格', '系統設計', '細部設計', '程式實作'],
  right = ['驗收測試 (UAT)', '系統測試', '整合測試', '單元測試'],
  pairLabel = '作為驗收依據',
  footLeft = '左側：文件，由上往下寫',
  footRight = '右側：測試，由下往上做',
} = {}) {
  const W = 1100, H = 400, bw = 150, bh = 48, stepX = 100, stepY = 84, top = 30;
  let s = '';
  const L = left.map((t, i) => ({ t, cx: 110 + i * stepX, cy: top + bh / 2 + i * stepY }));
  const R = right.map((t, i) => ({ t, cx: W - 110 - i * stepX, cy: top + bh / 2 + i * stepY }));
  // pairing lines (dashed, drawn first)
  for (let i = 0; i < 3; i++) {
    s += `<line x1="${L[i].cx + bw / 2}" y1="${L[i].cy}" x2="${R[i].cx - bw / 2}" y2="${R[i].cy}" stroke="#97A0AF" stroke-width="1.4" stroke-dasharray="6 5" marker-end="url(#arrow)"/>`;
    s += `<rect x="${W / 2 - 52}" y="${L[i].cy - 11}" width="104" height="22" rx="4" fill="#FFFFFF"/>`;
    s += textLines(W / 2, L[i].cy, pairLabel, 12, '#6B778C');
  }
  // V edges
  for (let i = 0; i < 3; i++) {
    s += `<line x1="${L[i].cx}" y1="${L[i].cy + bh / 2}" x2="${L[i + 1].cx}" y2="${L[i + 1].cy - bh / 2}" stroke="${C.line}" stroke-width="1.6" marker-end="url(#arrow)"/>`;
    s += `<line x1="${R[i + 1].cx}" y1="${R[i + 1].cy - bh / 2}" x2="${R[i].cx}" y2="${R[i].cy + bh / 2}" stroke="${C.line}" stroke-width="1.6" marker-end="url(#arrow)"/>`;
  }
  s += `<line x1="${L[3].cx + bw / 2}" y1="${L[3].cy}" x2="${R[3].cx - bw / 2}" y2="${R[3].cy}" stroke="${C.line}" stroke-width="1.6" marker-end="url(#arrow)"/>`;
  for (const n of [...L, ...R]) {
    s += `<rect x="${n.cx - bw / 2}" y="${n.cy - bh / 2}" width="${bw}" height="${bh}" rx="8" fill="${C.node}" stroke="${C.nodeStroke}" stroke-width="1.4"/>`;
    s += textLines(n.cx, n.cy, n.t, 15, C.text, 600);
  }
  s += textLines(200, H - 22, footLeft, 13, '#6B778C');
  s += textLines(W - 200, H - 22, footRight, 13, '#6B778C');
  return svg(W, H, s);
}


export function context({ title, left, right, legend = {} }) {
  const lg = { left: '人員（圓角）', right: '外部系統（方角）', ...legend };
  const W = 1000, rowH = 92, n = Math.max(left.length, right.length), H = n * rowH + 40;
  const cw = 230, ch = Math.min(H - 60, 200), cx = W / 2, cy = H / 2;
  const aw = 130, ah = 48;
  let s = `<rect x="${cx - cw / 2}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="14" fill="#0052CC"/>`;
  s += textLines(cx, cy, title, 17, '#FFFFFF', 700);
  const side = (items, isLeft) => items.forEach((it, i) => {
    const y = 20 + rowH * (i + 0.5) + (n - items.length) * rowH / 2;
    const x = isLeft ? 90 : W - 90;
    const fill = it.kind === 'system' ? '#E3FCEF' : C.node, stroke = it.kind === 'system' ? '#00875A' : C.nodeStroke;
    const x1 = isLeft ? x + aw / 2 : cx + cw / 2, x2 = isLeft ? cx - cw / 2 : x - aw / 2;
    const yy = Math.max(cy - ch / 2 + 12, Math.min(cy + ch / 2 - 12, y));
    s += `<path d="M${x1},${isLeft ? y : yy} C${(x1 + x2) / 2},${isLeft ? y : yy} ${(x1 + x2) / 2},${isLeft ? yy : y} ${x2},${isLeft ? yy : y}" fill="none" stroke="${C.line}" stroke-width="1.6" marker-end="url(#arrow)" ${it.both ? 'marker-start="url(#arrow)"' : ''}/>`;
    const lx = (x1 + x2) / 2, ly = (y + yy) / 2;
    const w = Math.max(...it.label.split('\n').map(l => l.length)) * 13 + 12, h = it.label.split('\n').length * 17 + 6;
    s += `<rect x="${lx - w / 2}" y="${ly - h / 2}" width="${w}" height="${h}" rx="4" fill="#FFFFFF" stroke="#DFE1E6"/>`;
    s += textLines(lx, ly, it.label, 12, C.line);
    s += `<rect x="${x - aw / 2}" y="${y - ah / 2}" width="${aw}" height="${ah}" rx="${it.kind === 'system' ? 4 : 24}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
    s += textLines(x, y, it.name, 14, C.text, 600);
  });
  side(left, true); side(right, false);
  s += textLines(90, H - 12, lg.left, 12, '#6B778C');
  s += textLines(W - 90, H - 12, lg.right, 12, '#6B778C');
  return svg(W, H, s);
}


export function entityBox(e) {
  const w = e.w || 210, head = 34, row = 21, h = head + e.attrs.length * row + 10;
  const erp = e.src === 'erp';
  const fill = erp ? '#E3FCEF' : C.node, stroke = erp ? '#00875A' : C.nodeStroke;
  let s = `<rect x="${e.x}" y="${e.y}" width="${w}" height="${h}" rx="6" fill="#FFFFFF" stroke="${stroke}" stroke-width="1.4"/>`;
  s += `<path d="M${e.x},${e.y + head} L${e.x},${e.y + 6} Q${e.x},${e.y} ${e.x + 6},${e.y} L${e.x + w - 6},${e.y} Q${e.x + w},${e.y} ${e.x + w},${e.y + 6} L${e.x + w},${e.y + head} Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
  s += textLines(e.x + w / 2, e.y + head / 2, e.name, 15, C.text, 700);
  e.attrs.forEach((a, i) => {
    s += `<text x="${e.x + 12}" y="${e.y + head + 14 + i * row}" font-size="13" fill="${C.text}" dominant-baseline="central" font-family='${FONT}'>${esc(a)}</text>`;
  });
  return { svg: s, box: { l: e.x, r: e.x + w, t: e.y, b: e.y + h, cx: e.x + w / 2, cy: e.y + h / 2 } };
}

export function domainModel({ W, H, entities, links, legend }) {
  const B = {}; let boxes = '';
  for (const e of entities) { const r = entityBox(e); B[e.id] = r.box; boxes += r.svg; }
  let s = '';
  const labels = [];
  for (const l of links) {
    const pts = l.pts(B);
    s += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
    const [a, a2] = [pts[0], pts[1]], [z, z2] = [pts[pts.length - 1], pts[pts.length - 2]];
    const near = (p, q, t = '') => { const dx = Math.sign(q[0] - p[0]), dy = Math.sign(q[1] - p[1]); const off = 12 + t.length * 4; return [p[0] + dx * off + (dy ? 10 + t.length * 4 : 0), p[1] + dy * 16 + (dx ? -11 : 0)]; };
    if (l.m1) { const [x, y] = near(a, a2, l.m1); labels.push(textLines(x, y, l.m1, 13, '#5E6C84', 700)); }
    if (l.m2) { const [x, y] = near(z, z2, l.m2); labels.push(textLines(x, y, l.m2, 13, '#5E6C84', 700)); }
    if (l.label) {
      const seg = l.labelSeg ?? 0; const [p, q] = [pts[seg], pts[seg + 1]];
      const lx = (p[0] + q[0]) / 2, ly = (p[1] + q[1]) / 2 + (l.labelDy || 0), w = l.label.length * 13 + 12;
      labels.push(`<rect x="${lx - w / 2}" y="${ly - 10}" width="${w}" height="20" rx="4" fill="#FFFFFF" stroke="#DFE1E6"/>` + textLines(lx, ly, l.label, 12, C.line));
    }
  }
  if (legend) {
    const lg = { note: '※ 屬性值來自 ERP，本系統只讀取', own: '本系統管理', external: '來自 ERP（唯讀）', ...(legend === true ? {} : legend) };
    s += `<text x="40" y="${H - 26}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(lg.note)}</text>`;
    s += `<rect x="${W - 330}" y="${H - 34}" width="16" height="16" rx="3" fill="${C.node}" stroke="${C.nodeStroke}"/>` + `<text x="${W - 308}" y="${H - 26}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(lg.own)}</text>`;
    s += `<rect x="${W - 210}" y="${H - 34}" width="16" height="16" rx="3" fill="#E3FCEF" stroke="#00875A"/>` + `<text x="${W - 188}" y="${H - 26}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(lg.external)}</text>`;
  }
  return svg(W, H, s + boxes + labels.join(''));
}

export function stateMachine({ W, H, nodes, group, edges }) {
  const NWs = 170, NHs = 54, P = {};
  let s = '';
  if (group) {
    s += `<rect x="${group.x}" y="${group.y}" width="${group.w}" height="${group.h}" rx="18" fill="#FAFBFC" stroke="#97A0AF" stroke-width="1.4" stroke-dasharray="7 5"/>`;
    s += `<text x="${group.x + 16}" y="${group.y + 18}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(group.label)}</text>`;
  }
  for (const n of nodes) {
    if (n.start) { P[n.id] = { cx: n.x, cy: n.y, l: n.x - 9, r: n.x + 9, t: n.y - 9, b: n.y + 9 }; continue; }
    P[n.id] = { cx: n.x + NWs / 2, cy: n.y + NHs / 2, l: n.x, r: n.x + NWs, t: n.y, b: n.y + NHs };
  }
  const lab = [];
  for (const e of edges) {
    const pts = e.pts(P);
    s += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${e.dashed ? '#97A0AF' : C.line}" stroke-width="1.6" ${e.dashed ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#arrow)"/>`;
    if (e.label) {
      const seg = e.labelSeg ?? 0; const [p, q] = [pts[seg], pts[seg + 1]];
      const lx = (p[0] + q[0]) / 2 + (e.dx || 0), ly = (p[1] + q[1]) / 2 + (e.dy || 0);
      const lines = e.label.split('\n'), w = Math.max(...lines.map(t => t.length)) * 13 + 12, h = lines.length * 17 + 6;
      lab.push(`<rect x="${lx - w / 2}" y="${ly - h / 2}" width="${w}" height="${h}" rx="4" fill="#FFFFFF" stroke="#DFE1E6"/>` + textLines(lx, ly, e.label, 12, C.line));
    }
  }
  for (const n of nodes) {
    const p = P[n.id];
    if (n.start) { s += `<circle cx="${p.cx}" cy="${p.cy}" r="9" fill="${C.text}"/>`; continue; }
    const term = n.terminal;
    s += `<rect x="${p.l}" y="${p.t}" width="${NWs}" height="${NHs}" rx="27" fill="${n.dashed ? '#FFFFFF' : C.node}" stroke="${n.dashed ? '#97A0AF' : C.nodeStroke}" stroke-width="${term ? 3 : 1.4}" ${n.dashed ? 'stroke-dasharray="6 5"' : ''}/>`;
    s += textLines(p.cx, p.cy, n.label, 15, n.dashed ? '#6B778C' : C.text, 600);
  }
  return svg(W, H, s + lab.join(''));
}

export function sequence({ W, parts, steps }) {
  const top = 30, ph = 46, pw = 150, gap = 40;
  const X = {}; parts.forEach(p => X[p.id] = p.x);
  let y = top + ph + 30; let body = ''; const frames = [];
  for (const st of steps) {
    if (st.pad) { y += st.pad; continue; }
    if (st.alt) { frames.push({ y0: y, label: st.alt, sections: [] }); y += 30; continue; }
    if (st.else) { const f = frames[frames.length - 1]; f.sections.push({ y: y, label: st.else }); y += 30; continue; }
    if (st.end) { const f = frames.pop(); body += frame(f, y); y += 22; continue; }
    const x1 = X[st.from], x2 = X[st.to];
    if (st.from === st.to) {
      body += `<polyline points="${x1},${y} ${x1 + 40},${y} ${x1 + 40},${y + 22} ${x1 + 4},${y + 22}" fill="none" stroke="${C.line}" stroke-width="1.5" marker-end="url(#arrow)"/>`;
      body += `<text x="${x1 + 50}" y="${y + 11}" font-size="13" fill="${C.text}" dominant-baseline="central" font-family='${FONT}'>${esc(st.text)}</text>`;
      y += 22 + gap;
    } else {
      body += `<line x1="${x1}" y1="${y}" x2="${x2 + (x2 > x1 ? -3 : 3)}" y2="${y}" stroke="${C.line}" stroke-width="1.5" ${st.reply ? 'stroke-dasharray="6 4"' : ''} marker-end="url(#arrow)"/>`;
      const lx = (x1 + x2) / 2, w = st.text.length * 13 + 12;
      body += `<rect x="${lx - w / 2}" y="${y - 22}" width="${w}" height="18" fill="#FFFFFF"/>` + textLines(lx, y - 13, st.text, 13, C.text);
      y += gap;
    }
  }
  function frame(f, yEnd) {
    const x0 = 20, x1 = W - 20;
    let s = `<rect x="${x0}" y="${f.y0}" width="${x1 - x0}" height="${yEnd - f.y0}" fill="none" stroke="#97A0AF" stroke-width="1.2"/>`;
    s += `<path d="M${x0},${f.y0} h52 v14 l-8,8 h-44 z" fill="#EBECF0" stroke="#97A0AF"/>` + `<text x="${x0 + 8}" y="${f.y0 + 11}" font-size="12" font-weight="700" fill="${C.text}" dominant-baseline="central" font-family='${FONT}'>alt</text>`;
    s += `<text x="${x0 + 62}" y="${f.y0 + 12}" font-size="12" fill="#5E6C84" dominant-baseline="central" font-family='${FONT}'>${esc(f.label)}</text>`;
    for (const sec of f.sections) {
      s += `<line x1="${x0}" y1="${sec.y}" x2="${x1}" y2="${sec.y}" stroke="#97A0AF" stroke-width="1.2" stroke-dasharray="6 4"/>`;
      s += `<text x="${x0 + 62}" y="${sec.y + 13}" font-size="12" fill="#5E6C84" dominant-baseline="central" font-family='${FONT}'>${esc(sec.label)}</text>`;
    }
    return s;
  }
  const H = y + 10;
  let head = '';
  for (const p of parts) {
    head += `<line x1="${p.x}" y1="${top + ph}" x2="${p.x}" y2="${H - 10}" stroke="#C1C7D0" stroke-width="1.4" stroke-dasharray="5 4"/>`;
    const erp = p.kind === 'system';
    head += `<rect x="${p.x - pw / 2}" y="${top}" width="${pw}" height="${ph}" rx="${erp ? 4 : 8}" fill="${erp ? '#E3FCEF' : C.node}" stroke="${erp ? '#00875A' : C.nodeStroke}" stroke-width="1.4"/>` + textLines(p.x, top + ph / 2, p.name, 14, C.text, 600);
  }
  return svg(W, H, head + body);
}

/** A point on a box's side: 'l' | 'r' | 't' | 'b', shifted along that side by off. */
export const side = (b, which, off = 0) => which === 'r' ? [b.r, b.cy + off] : which === 'l' ? [b.l, b.cy + off] : which === 't' ? [b.cx + off, b.t] : [b.cx + off, b.b];

export function blockDiagram({ W, H, groups, nodes, edges, legend }) {
  let s = '';
  for (const g of groups) {
    s += `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="14" fill="#FAFBFC" stroke="#97A0AF" stroke-width="1.4" stroke-dasharray="7 5"/>`;
    s += `<text x="${g.x + 16}" y="${g.y + 20}" font-size="14" font-weight="700" fill="#42526E" dominant-baseline="central" font-family='${FONT}'>${esc(g.label)}</text>`;
  }
  const lab = [];
  for (const e of edges) {
    s += `<polyline points="${e.pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${C.line}" stroke-width="1.6" marker-end="url(#arrow)"/>`;
    if (e.label) {
      const seg = e.labelSeg ?? 0; const [p, q] = [e.pts[seg], e.pts[seg + 1]];
      const lx = (p[0] + q[0]) / 2, ly = (p[1] + q[1]) / 2;
      const lines = e.label.split('\n'), w = Math.max(...lines.map(t => t.length)) * 13 + 12, h = lines.length * 17 + 6;
      lab.push(`<rect x="${lx - w / 2}" y="${ly - h / 2}" width="${w}" height="${h}" rx="4" fill="#FFFFFF" stroke="#DFE1E6"/>` + textLines(lx, ly, e.label, 12, C.line));
    }
  }
  for (const n of nodes) {
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    if (n.kind === 'db') {
      const ry = 14;
      s += `<path d="M${n.x},${n.y + ry} A${n.w / 2},${ry} 0 0,1 ${n.x + n.w},${n.y + ry} L${n.x + n.w},${n.y + n.h - ry} A${n.w / 2},${ry} 0 0,1 ${n.x},${n.y + n.h - ry} Z" fill="#F4F5F7" stroke="#5E6C84" stroke-width="1.4"/>`;
      s += `<path d="M${n.x},${n.y + ry} A${n.w / 2},${ry} 0 0,0 ${n.x + n.w},${n.y + ry}" fill="none" stroke="#5E6C84" stroke-width="1.4"/>`;
      s += textLines(cx, cy + 8, n.label, 14, C.text, 600);
      continue;
    }
    const ext = n.kind === 'ext';
    s += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${ext ? 4 : 8}" fill="${ext ? '#E3FCEF' : C.node}" stroke="${ext ? '#00875A' : C.nodeStroke}" stroke-width="1.4"/>`;
    s += textLines(cx, cy, n.label, n.size || 14, C.text, 600);
  }
  if (legend) {
    const lg = { own: '本系統的元件', external: '外部系統', db: '資料庫', arrows: '箭頭：呼叫方向', ...(legend === true ? {} : legend) };
    const y = H - 26; let x = 40;
    for (const [fill, stroke, t] of [[C.node, C.nodeStroke, lg.own], ['#E3FCEF', '#00875A', lg.external], ['#F4F5F7', '#5E6C84', lg.db]]) {
      s += `<rect x="${x}" y="${y - 8}" width="16" height="16" rx="3" fill="${fill}" stroke="${stroke}"/><text x="${x + 22}" y="${y}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(t)}</text>`;
      x += 130;
    }
    s += `<text x="${x + 20}" y="${y}" font-size="12" fill="#6B778C" dominant-baseline="central" font-family='${FONT}'>${esc(lg.arrows)}</text>`;
  }
  return svg(W, H, s + lab.join(''));
}
