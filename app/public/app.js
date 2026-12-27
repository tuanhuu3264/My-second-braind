const DONE = new Set(['✅']);
const STATUS_KEY = { '⬜': 'todo', '🟡': 'learning', '✅': 'done', '🔁': 'review' };
const STATUS_VAR = { '⬜': '--todo', '🟡': '--yellow', '✅': '--green', '🔁': '--blue' };
const STATUS_TEXT = { '⬜': 'Chưa học', '🟡': 'Đang học', '✅': 'Đã nắm', '🔁': 'Cần ôn' };
// Màu lấy từ biến CSS của theme đang bật → đồ thị đổi màu theo sáng/tối.
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const statusColor = (s) => cssVar(STATUS_VAR[s] || '--todo');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// bảng màu nhận diện nhánh (chỉ cho khung làn + nhãn, không phải status).
// Gán theo THỨ TỰ nhánh nên số nhánh bao nhiêu cũng chạy được.
const BRANCH_PALETTE = ['#7aa2f7', '#bb9af7', '#f7768e', '#9ece6a', '#e0af68', '#7dcfff', '#ff9e64'];
const VAULT_KEY = 'sb.vault';
const THEME_KEY = 'sb.theme';

const state = { notes: [], bySlug: new Map(), current: null, raw: '', graphMode: 'path',
  filter: 'all', query: '', sequence: [], readOnly: false,
  vaults: [], vault: null, branchNames: {}, branchColor: {} };
let cy = null;

const $ = (sel) => document.querySelector(sel);

// Mọi lời gọi API đều phải kèm vault đang chọn.
// Ở chế độ tĩnh (mở bằng file:// hoặc GitHub Pages, không có server), SBStatic
// chặn tại đây và trả dữ liệu từ index.json — phần còn lại của app không đổi.
function api(path, opts) {
  if (window.SBStatic && window.SBStatic.on) {
    return window.SBStatic.handle(path, opts, state.vault);
  }
  const sep = path.includes('?') ? '&' : '?';
  const url = state.vault ? `${path}${sep}vault=${encodeURIComponent(state.vault)}` : path;
  return fetch(window.SBStatic ? window.SBStatic.withTopic(url) : url, opts);
}

// Nạp cấu hình nhánh của vault đang chọn (tên hiển thị + màu theo thứ tự).
function applyVaultConfig() {
  const v = state.vaults.find((x) => x.id === state.vault) || state.vaults[0];
  const branches = (v && v.branches) || {};
  state.branchNames = {};
  state.branchColor = {};
  Object.keys(branches).forEach((key, i) => {
    state.branchNames[key] = `Nhánh ${key} · ${branches[key]}`;
    state.branchColor[key] = BRANCH_PALETTE[i % BRANCH_PALETTE.length];
  });
  const name = (v && v.label) || 'Second Brain';
  const topic = currentTopic();
  document.title = `${name} · ${topic ? topic.label + ' · ' : ''}Second Brain`;
  const dot = $('#vault-dot');
  if (dot) dot.style.background = (v && v.color) || 'var(--accent)';
}
const currentVault = () => state.vaults.find((x) => x.id === state.vault) || null;
// topic đang mở (null nếu kho chỉ có một topic)
const SB = () => window.SBStatic || null;
const currentTopic = () => { const s = SB(); return (s && s.topics.find((t) => t.id === s.topic)) || null; };
// khoá localStorage nhớ môn đang chọn — mỗi topic nhớ riêng
const vaultKey = () => { const s = SB(); return s && s.topic && !s.isDefaultTopic() ? `${VAULT_KEY}.${s.topic}` : VAULT_KEY; };

// ---------- toast ----------
function toast(msg, type = '') {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' ' + type : '');
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('fade'); setTimeout(() => t.remove(), 300); }, 2600);
}

// chuẩn hoá để tìm kiếm không phân biệt dấu / hoa thường
function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

// ---------- marked + KaTeX ----------
// Cho KaTeX "chiếm" token $...$ / $$...$$ TRƯỚC khi marked xử lý (nếu để marked
// chạy trước, nó sẽ phá \\, &, backslash trong công thức).
if (typeof marked !== 'undefined' && typeof katex !== 'undefined') {
  const renderTex = (tex, display) => {
    try { return katex.renderToString(tex, { displayMode: display, throwOnError: false }); }
    catch { return display ? `$$${tex}$$` : `$${tex}$`; }
  };
  marked.use({
    extensions: [
      {
        name: 'mathBlock', level: 'block',
        start(src) { return src.indexOf('$$'); },
        tokenizer(src) {
          const m = /^\$\$([\s\S]+?)\$\$/.exec(src);
          if (m) return { type: 'mathBlock', raw: m[0], text: m[1].trim() };
        },
        renderer(t) { return renderTex(t.text, true); },
      },
      {
        name: 'mathInline', level: 'inline',
        start(src) { return src.indexOf('$'); },
        tokenizer(src) {
          const m = /^\$([^$\n]+?)\$/.exec(src);
          if (m) return { type: 'mathInline', raw: m[0], text: m[1] };
        },
        renderer(t) { return renderTex(t.text, false); },
      },
    ],
  });
}

// ---------- data ----------
async function loadNotes() {
  const res = await api('/api/notes');
  const { notes } = await res.json();
  state.notes = notes;
  state.bySlug = new Map(notes.map((n) => [n.slug, n]));
  state.sequence = computeSequence();
  renderSidebar();
  renderOverall();
  renderGraph();
}

// thứ tự đọc phẳng toàn cục: nhánh A→F (theo order), rồi note không nhánh
function computeSequence() {
  const seq = [];
  const groups = {};
  const noBranch = [];
  for (const n of state.notes) {
    if (n.branch) (groups[n.branch] ||= []).push(n);
    else noBranch.push(n);
  }
  for (const b of Object.keys(state.branchNames).filter((x) => groups[x])) {
    groups[b].sort((x, y) => (x.order ?? 99) - (y.order ?? 99)).forEach((n) => seq.push(n.slug));
  }
  noBranch.sort((a, b) => a.title.localeCompare(b.title)).forEach((n) => seq.push(n.slug));
  return seq;
}

// thanh tiến độ tổng trên topbar
function renderOverall() {
  const total = state.notes.length;
  const done = state.notes.filter((n) => DONE.has(n.status)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  $('#ov-fill').style.width = pct + '%';
  $('#ov-label').textContent = `${done}/${total} · ${pct}%`;
}

// ---------- sidebar (lộ trình đọc) ----------
function passesFilter(n) {
  if (state.filter !== 'all' && n.status !== state.filter) return false;
  if (state.query && !norm(n.title).includes(state.query) && !norm(n.slug).includes(state.query)) return false;
  return true;
}

function renderSidebar() {
  const el = $('#sidebar-list');
  el.innerHTML = '';
  const groups = {};
  const noBranch = [];
  for (const n of state.notes) {
    if (n.branch) (groups[n.branch] ||= []).push(n);
    else noBranch.push(n);
  }
  const order = Object.keys(state.branchNames).filter((b) => groups[b]);
  let shown = 0;
  for (const b of order) {
    const all = groups[b].sort((x, y) => (x.order ?? 99) - (y.order ?? 99));
    const items = all.filter(passesFilter);
    if (!items.length) continue;
    shown += items.length;
    const done = all.filter((n) => DONE.has(n.status)).length; // tiến độ tính trên toàn nhánh
    const pct = Math.round((done / all.length) * 100);
    const g = document.createElement('div');
    g.className = 'branch-group';
    g.innerHTML = `<h3><span class="bname">${esc(state.branchNames[b])}</span><span class="cnt">${done}/${all.length}</span></h3>
      <div class="branch-bar"><i style="width:${pct}%"></i></div>`;
    for (const n of items) g.appendChild(noteItem(n));
    el.appendChild(g);
  }
  const others = noBranch.filter(passesFilter).sort((a, b) => a.title.localeCompare(b.title));
  if (others.length) {
    shown += others.length;
    const g = document.createElement('div');
    g.className = 'branch-group';
    g.innerHTML = `<h3><span class="bname">Khác</span><span class="cnt">${others.length}</span></h3>`;
    for (const n of others) g.appendChild(noteItem(n));
    el.appendChild(g);
  }
  if (!shown) el.innerHTML = '<div class="no-match">Không có note nào khớp.</div>';
}

function noteItem(n) {
  const d = document.createElement('div');
  d.className = 'note-item' + (n.slug === state.current ? ' active' : '');
  d.dataset.slug = n.slug;
  d.title = STATUS_TEXT[n.status] || '';
  d.innerHTML = `<span class="ord">${n.order ?? ''}</span><i class="st st-${STATUS_KEY[n.status] || 'todo'}"></i><span class="nt">${esc(n.title)}</span>`;
  d.onclick = () => openNote(n.slug);
  return d;
}

// ---------- graph (cytoscape) ----------
const COL_W = 250; // bề rộng mỗi làn nhánh
const ROW_H = 76;  // khoảng cách dọc giữa các note

function graphStyle() {
  const c = { ink: cssVar('--ink'), accent: cssVar('--accent'), node: cssVar('--node-bg'),
    muted: cssVar('--muted'), soft: cssVar('--panel-2') };
  return [
    // note (card bo góc): viền = trạng thái
    { selector: 'node.note', style: {
      shape: 'round-rectangle', 'background-color': c.node, 'background-opacity': 0.97,
      'border-width': 2, 'border-color': 'data(color)',
      label: 'data(label)', color: c.ink, 'font-size': 10,
      'text-wrap': 'wrap', 'text-max-width': 132, 'text-valign': 'center', 'text-halign': 'center',
      width: 158, height: 46, 'transition-property': 'border-width, opacity', 'transition-duration': '120ms' } },
    { selector: 'node.note.sel', style: { 'border-color': c.accent, 'border-width': 4, 'background-color': c.soft } },
    { selector: 'node.note.hover', style: { 'border-width': 3 } },
    // cạnh: thứ tự đọc (đậm, có mũi tên) vs liên kết chéo (mờ, đứt)
    { selector: 'edge[dep = 1]', style: {
      width: 2.5, 'line-color': c.accent, 'line-opacity': 0.8, 'target-arrow-color': c.accent,
      'target-arrow-shape': 'triangle', 'arrow-scale': 1, 'curve-style': 'bezier' } },
    { selector: 'edge[dep = 0]', style: {
      width: 1, 'line-color': c.muted, 'line-style': 'dashed', 'line-opacity': 0.35,
      'target-arrow-shape': 'none', 'curve-style': 'bezier' } },
    // làm mờ phần ngoài vùng đang hover (focus + context)
    { selector: '.faded', style: { opacity: 0.1 } },
  ];
}

// Độ sâu phụ thuộc của mỗi note: entry (không tiền đề) = 0, càng cần nhiều tiền đề càng sang phải.
function computeDepths() {
  const memo = new Map();
  const visiting = new Set();
  function depth(slug) {
    if (memo.has(slug)) return memo.get(slug);
    if (visiting.has(slug)) return 0; // chặn vòng lặp
    visiting.add(slug);
    const n = state.bySlug.get(slug);
    const prereqs = (n?.prev || []).filter((p) => state.bySlug.has(p));
    let d = 0;
    for (const p of prereqs) d = Math.max(d, depth(p) + 1);
    visiting.delete(slug);
    memo.set(slug, d);
    return d;
  }
  for (const n of state.notes) depth(n.slug);
  return memo;
}

function buildGraphElements() {
  const elements = [];
  const seen = new Set(state.notes.map((n) => n.slug));

  // xếp theo cột = độ sâu phụ thuộc (trái → phải)
  const depths = computeDepths();
  const byDepth = {};
  for (const n of state.notes) (byDepth[depths.get(n.slug)] ||= []).push(n);
  const levels = Object.keys(byDepth).map(Number).sort((a, b) => a - b);

  const positions = {};
  for (const d of levels) {
    const items = byDepth[d].sort(
      (x, y) =>
        (x.branch || 'Z').localeCompare(y.branch || 'Z') ||
        (x.order ?? 99) - (y.order ?? 99) ||
        x.title.localeCompare(y.title),
    );
    const offset = ((items.length - 1) * ROW_H) / 2; // căn giữa cột theo chiều dọc
    items.forEach((n, row) => {
      positions[n.slug] = { x: d * COL_W, y: row * ROW_H - offset };
      elements.push({
        data: {
          id: n.slug,
          label: n.title,
          color: statusColor(n.status),
        },
        classes: 'note',
      });
    });
  }

  // cạnh: thứ tự đọc (prev → note, đi sang phải) + liên kết chéo (mờ)
  for (const n of state.notes) {
    for (const p of n.prev || []) {
      if (seen.has(p)) elements.push({ data: { id: `dep-${p}-${n.slug}`, source: p, target: n.slug, dep: 1 } });
    }
    const skip = new Set([...(n.prev || []), ...(n.next || [])]);
    for (const l of n.links || []) {
      if (seen.has(l) && l !== n.slug && !skip.has(l)) {
        elements.push({ data: { id: `lnk-${n.slug}-${l}`, source: n.slug, target: l, dep: 0 } });
      }
    }
  }
  return { elements, positions };
}

function renderGraph() {
  if (cy) { cy.destroy(); cy = null; } // huỷ instance cũ, tránh leak khi render lại
  const mount = document.getElementById('cy');
  if (!mount) return;
  const { elements, positions } = buildGraphElements();

  const layout = state.graphMode === 'web'
    ? { name: 'cose', animate: false, nodeRepulsion: 9000, idealEdgeLength: 70, padding: 30 }
    : { name: 'preset', positions: (n) => positions[n.id()], fit: true, padding: 36 };

  cy = cytoscape({
    container: mount,
    elements,
    style: graphStyle(),
    layout,
    wheelSensitivity: 0.2,
    minZoom: 0.2,
    maxZoom: 2.5,
  });

  // mở note khi bấm (chỉ node note, không phải làn)
  cy.on('tap', 'node.note', (e) => openNote(e.target.id()));

  // hover: sáng vùng liên quan, mờ phần còn lại
  const dimmable = cy.nodes('.note').add(cy.edges());
  cy.on('mouseover', 'node.note', (e) => {
    const hood = e.target.closedNeighborhood();
    dimmable.difference(hood).addClass('faded');
    e.target.addClass('hover');
  });
  cy.on('mouseout', 'node.note', () => cy.elements().removeClass('faded hover'));

  // Vault lớn mà "vừa khung" thì chữ trên thẻ bé không đọc nổi → phóng tới mức đọc được,
  // neo vào đầu lộ trình. Muốn xem toàn cảnh thì bấm "Vừa khung".
  if (state.graphMode === 'path' && cy.zoom() < 0.5 && state.sequence.length) {
    const first = cy.getElementById(state.sequence[0]);
    if (first.length) {
      cy.zoom(0.62);
      const p = first.position();
      cy.pan({ x: 110 - p.x * 0.62, y: cy.height() / 2 - p.y * 0.62 });
    }
  }
  if (state.current) highlightGraph(state.current);
}

function setGraphMode(mode) {
  state.graphMode = mode;
  document.querySelectorAll('#graph-toolbar [data-mode]').forEach((b) =>
    b.classList.toggle('active', b.dataset.mode === mode));
  renderGraph();
}

function fitGraph() {
  if (cy) cy.animate({ fit: { padding: 36 } }, { duration: 250 });
}

function highlightGraph(slug) {
  if (!cy) return;
  cy.nodes('.note').removeClass('sel');
  const node = cy.getElementById(slug);
  if (node && node.length) {
    node.addClass('sel');
    cy.animate({ center: { eles: node }, zoom: Math.max(cy.zoom(), 0.8) }, { duration: 220 });
  }
}

// ---------- viewer / open note ----------
// Bỏ khối YAML frontmatter ở đầu file — metadata đã hiện ở phần đầu khung đọc.
const stripFrontmatter = (md) => String(md || '').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/, '');

// [[slug]] · [[slug|bí danh]] · [[vault/slug]] (liên môn)
function resolveLink(target) {
  const t = target.trim();
  const i = t.indexOf('/');
  if (i > 0) {
    const vault = t.slice(0, i), slug = t.slice(i + 1);
    if (state.vaults.some((v) => v.id === vault)) return { vault, slug, cross: vault !== state.vault };
  }
  return { vault: state.vault, slug: t, cross: false };
}

function renderMarkdown(content) {
  let html = marked.parse(stripFrontmatter(content));
  html = html.replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, s, alias) => {
    const r = resolveLink(s);
    const missing = !r.cross && !state.bySlug.has(r.slug);
    const text = (alias || (r.cross ? r.slug : s)).trim();
    return `<a class="wikilink${r.cross ? ' xv' : ''}${missing ? ' missing' : ''}" data-vault="${esc(r.vault)}" data-slug="${esc(r.slug)}"${missing ? ' title="Chưa có note này"' : ''}>${text}</a>`;
  });
  return html;
}

function renderMeta(meta) {
  const box = $('#note-meta');
  if (!meta) { box.hidden = true; return; }
  const v = currentVault();
  const parts = [];
  if (v) parts.push(`<span class="tag vault" style="background:${esc(v.color || '#7aa2f7')}">${esc(v.label)}</span>`);
  if (meta.branch) parts.push(`<span class="tag" title="${esc(state.branchNames[meta.branch] || '')}">Nhánh ${esc(meta.branch)}${meta.order != null ? ' · #' + meta.order : ''}</span>`);
  parts.push(`<span class="tag status"><i class="st st-${STATUS_KEY[meta.status] || 'todo'}"></i>${STATUS_TEXT[meta.status] || ''}</span>`);
  for (const t of (meta.tags || []).slice(0, 6)) parts.push(`<span class="tag">#${esc(t)}</span>`);
  const date = meta.updated || meta.created;
  if (date) parts.push(`<span class="muted">${esc(date)}</span>`);
  box.innerHTML = parts.join('');
  box.hidden = false;
}

function backlinksHtml(slug) {
  const refs = state.notes.filter((n) => n.slug !== slug &&
    ((n.links || []).includes(slug) || (n.prev || []).includes(slug) || (n.next || []).includes(slug)));
  if (!refs.length) return '';
  return `<section class="backlinks"><h4>Được nhắc tới từ ${refs.length} note</h4><div class="bl">${
    refs.map((n) => `<a class="wikilink-bl" data-slug="${esc(n.slug)}">${esc(n.title)}</a>`).join('')}</div></section>`;
}

// hash dạng  #<vault>-<slug>  (chỉ chữ, số, gạch nối → chép link gửi người khác được)
function setHash(h) {
  const s = SB();
  const full = (s ? s.hashPrefix() : '') + (h || '');
  try { history.replaceState(null, '', full ? '#' + full : location.pathname + location.search); } catch { /* sandbox */ }
}
function setMobilePanel(name) {
  document.body.dataset.mpanel = name;
  document.querySelectorAll('#mnav [data-mpanel]').forEach((b) =>
    b.classList.toggle('active', b.dataset.mpanel === name));
  if (name === 'graph' && cy) { cy.resize(); if (state.current) highlightGraph(state.current); }
}

async function openNote(slug, opts = {}) {
  const res = await api(`/api/note/${slug}`);
  if (!res.ok) { toast('Không mở được note: ' + slug, 'err'); return; }
  const { content } = await res.json();
  state.current = slug;
  state.raw = content;

  const meta = state.bySlug.get(slug);
  $('#note-title').textContent = meta ? meta.title : slug;
  if (meta) $('#status-select').value = meta.status;
  $('#status-select').hidden = state.readOnly;
  renderMeta(meta);

  const viewer = $('#viewer');
  viewer.innerHTML = renderMarkdown(content) + backlinksHtml(slug);
  // H1 đầu bài trùng tiêu đề đã hiện ở đầu khung → bỏ cho đỡ lặp
  const h1 = viewer.querySelector(':scope > h1:first-child');
  if (h1 && meta && h1.textContent.trim() === meta.title.trim()) h1.remove();
  // bảng rộng cuộn ngang trong khung riêng, không đẩy vỡ cột đọc
  viewer.querySelectorAll(':scope > table').forEach((t) => {
    const w = document.createElement('div');
    w.className = 'tbl-wrap';
    t.replaceWith(w);
    w.appendChild(t);
  });
  viewer.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  viewer.querySelectorAll('a.wikilink').forEach((a) => {
    a.onclick = () => {
      const { vault, slug: t } = a.dataset;
      if (vault && vault !== state.vault) return window.SBApp.gotoNote(vault, t);
      if (state.bySlug.has(t)) openNote(t);
      else toast('Chưa có note: ' + t, 'err');
    };
  });
  viewer.querySelectorAll('a.wikilink-bl').forEach((a) => { a.onclick = () => openNote(a.dataset.slug); });
  viewer.scrollTop = 0;

  $('#editor').hidden = true;
  $('#viewer').hidden = false;
  $('#btn-edit').hidden = state.readOnly;
  $('#btn-save').hidden = true;
  $('#btn-copylink').hidden = false;
  updateNav(slug);

  document.querySelectorAll('.note-item').forEach((e) =>
    e.classList.toggle('active', e.dataset.slug === slug));
  const active = document.querySelector('.note-item.active');
  if (active) active.scrollIntoView({ block: 'nearest' });
  highlightGraph(slug);
  setHash(`${state.vault}-${slug}`);
  if (!opts.keepPanel) setMobilePanel('read');
}

// Màn chào: tổng quan môn đang chọn + lối vào nhanh.
function renderWelcome() {
  const v = currentVault();
  const total = state.notes.length;
  const count = (st) => state.notes.filter((n) => n.status === st).length;
  const done = count('✅');
  const groups = {};
  for (const n of state.notes) if (n.branch) (groups[n.branch] ||= []).push(n);
  const rows = Object.keys(state.branchNames).filter((b) => groups[b]).map((b) => {
    const all = groups[b], d = all.filter((n) => DONE.has(n.status)).length;
    const label = ((v && v.branches) || {})[b] || '';
    return `<li><b>${esc(b)}</b><span>${esc(label)}</span><span class="pbar"><i style="width:${Math.round((d / all.length) * 100)}%;background:var(--green)"></i></span><span class="pnum">${d}/${all.length}</span></li>`;
  }).join('');
  const resume = state.sequence.find((s) => state.bySlug.get(s)?.status === '🟡')
    || state.sequence.find((s) => !DONE.has(state.bySlug.get(s)?.status));
  $('#note-title').textContent = v ? v.label : 'Second Brain';
  $('#note-meta').hidden = true;
  $('#btn-copylink').hidden = true;
  $('#btn-edit').hidden = true;
  $('#status-select').hidden = true;
  $('#note-nav').hidden = true;
  $('#editor').hidden = true;
  const viewer = $('#viewer');
  viewer.hidden = false;
  viewer.innerHTML = `<div class="welcome">
    <div class="w-kicker"><span class="vdot" style="background:${esc((v && v.color) || '#7aa2f7')}"></span>Môn đang chọn</div>
    <h1>${esc(v ? v.label : 'Second Brain')}</h1>
    ${state.vaults.length ? '' : '<p class="w-sub">Topic này chưa có môn nào. Khai báo môn trong file <code>vaults.json</code> của topic rồi thêm note vào thư mục tương ứng.</p>'}
    <p class="w-sub">${total} note nguyên tử, xếp theo lộ trình ${Object.keys(groups).length} nhánh. Chọn một note ở cột lộ trình hoặc trên đồ thị để đọc.</p>
    <div class="w-stats">
      <div class="w-stat"><b>${total}</b><span>note</span></div>
      <div class="w-stat"><b>${done}</b><span>đã nắm</span></div>
      <div class="w-stat"><b>${count('🟡')}</b><span>đang học</span></div>
      <div class="w-stat"><b>${total ? Math.round((done / total) * 100) : 0}%</b><span>tiến độ</span></div>
    </div>
    <div class="w-actions">
      ${state.sequence.length ? '<button class="primary" data-go="first">▶ Bắt đầu từ note đầu</button>' : ''}
      ${resume && resume !== state.sequence[0] ? `<button data-go="resume" title="${esc(state.bySlug.get(resume)?.title || '')}">↪ Học tiếp: ${esc(state.bySlug.get(resume)?.title || resume)}</button>` : ''}
    </div>
    ${rows ? `<ul class="w-branches">${rows}</ul>` : ''}
    <p class="w-tip"><kbd>←</kbd> <kbd>→</kbd> chuyển note theo lộ trình · <kbd>/</kbd> lọc trong môn · <kbd>Ctrl</kbd> <kbd>K</kbd> tìm toàn kho</p>
  </div>`;
  const go = (sel, slug) => { const b = viewer.querySelector(sel); if (b && slug) b.onclick = () => openNote(slug); };
  go('[data-go="first"]', state.sequence[0]);
  go('[data-go="resume"]', resume);
}

// ---------- điều hướng Trước / Sau theo lộ trình ----------
function updateNav(slug) {
  const nav = $('#note-nav');
  const seq = state.sequence;
  const i = seq.indexOf(slug);
  if (i === -1) { nav.hidden = true; return; }
  nav.hidden = false;
  const prev = i > 0 ? seq[i - 1] : null;
  const next = i < seq.length - 1 ? seq[i + 1] : null;
  const bp = $('#nav-prev'), bn = $('#nav-next');
  bp.disabled = !prev; bn.disabled = !next;
  bp.title = prev ? '‹ ' + (state.bySlug.get(prev)?.title || prev) : '';
  bn.title = next ? (state.bySlug.get(next)?.title || next) + ' ›' : '';
  bp.dataset.slug = prev || ''; bn.dataset.slug = next || '';
  $('#nav-pos').textContent = `${i + 1} / ${seq.length}`;
}

// ---------- editor ----------
$('#btn-edit').onclick = () => {
  if (!state.current) return;
  $('#editor').value = state.raw || '';
  $('#viewer').hidden = true;
  $('#editor').hidden = false;
  $('#btn-edit').hidden = true;
  $('#btn-save').hidden = false;
  $('#note-nav').hidden = true;
  $('#editor').focus();
};

$('#btn-save').onclick = async () => {
  if (!state.current) return;
  const content = $('#editor').value;
  const res = await api(`/api/note/${state.current}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    toast('Lưu thất bại', 'err');
    return;
  }
  const slug = state.current;
  await loadNotes();
  await openNote(slug);
  toast('Đã lưu', 'ok');
};

$('#status-select').onchange = async (e) => {
  if (!state.current) return;
  const status = e.target.value;
  const res = await api(`/api/note/${state.current}/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    toast('Đổi trạng thái thất bại', 'err');
    return;
  }
  const slug = state.current;
  await loadNotes();
  await openNote(slug);
  toast('Đã đổi trạng thái ' + status, 'ok');
};

// ---------- new note ----------
function slugify(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// modal tạo note mới
function openPrompt() {
  $('#prompt-modal').hidden = false;
  const inp = $('#prompt-input');
  inp.value = '';
  $('#prompt-slug').textContent = '';
  inp.focus();
}
function closePrompt() { $('#prompt-modal').hidden = true; }

$('#btn-new').onclick = openPrompt;
$('#prompt-close').onclick = closePrompt;
$('#prompt-cancel').onclick = closePrompt;
$('#prompt-modal').onclick = (e) => { if (e.target.id === 'prompt-modal') closePrompt(); };
$('#prompt-input').oninput = (e) => {
  const slug = slugify(e.target.value);
  $('#prompt-slug').textContent = slug ? 'file: ' + slug + '.md' : '';
};
$('#prompt-input').onkeydown = (e) => {
  if (e.key === 'Enter') { e.preventDefault(); $('#prompt-ok').click(); }
};

$('#prompt-ok').onclick = async () => {
  const title = $('#prompt-input').value.trim();
  if (!title) return;
  const slug = slugify(title);
  if (!slug) { toast('Tên không hợp lệ', 'err'); return; }
  const res = await api('/api/note', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ slug, title }),
  });
  if (res.status === 409) { toast('Note đã tồn tại: ' + slug, 'err'); return; }
  if (!res.ok) { toast('Tạo thất bại', 'err'); return; }
  closePrompt();
  await loadNotes();
  await openNote(slug);
  toast('Đã tạo note', 'ok');
  $('#btn-edit').click();
};

// ---------- graph toolbar ----------
document.querySelectorAll('#graph-toolbar [data-mode]').forEach((b) => {
  b.onclick = () => setGraphMode(b.dataset.mode);
});
const btnFit = document.getElementById('btn-fit');
if (btnFit) btnFit.onclick = fitGraph;

// ---------- tìm kiếm + lọc sidebar ----------
$('#search').oninput = (e) => { state.query = norm(e.target.value); renderSidebar(); };
document.querySelectorAll('#filters .chip').forEach((c) => {
  c.onclick = () => {
    state.filter = c.dataset.status;
    document.querySelectorAll('#filters .chip').forEach((x) => x.classList.toggle('active', x === c));
    renderSidebar();
  };
});

// ---------- điều hướng Trước / Sau ----------
function goRelative(dir) {
  const seq = state.sequence;
  const i = state.current ? seq.indexOf(state.current) : -1;
  const j = i === -1 ? (dir > 0 ? 0 : seq.length - 1) : i + dir;
  if (j >= 0 && j < seq.length) openNote(seq[j]);
}
$('#nav-prev').onclick = () => goRelative(-1);
$('#nav-next').onclick = () => goRelative(1);

// ---------- phím tắt ----------
function inEditing() {
  const a = document.activeElement;
  return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT');
}
function anyModalOpen() {
  return !$('#import-modal').hidden || !$('#prompt-modal').hidden;
}
document.addEventListener('keydown', (e) => {
  // Ctrl/Cmd+S: lưu khi đang sửa
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    if (!$('#btn-save').hidden) { e.preventDefault(); $('#btn-save').click(); }
    return;
  }
  if (e.key === 'Escape') {
    if (!$('#prompt-modal').hidden) return closePrompt();
    if (!$('#import-modal').hidden) return closeImport();
    if (!$('#btn-save').hidden && state.current) return openNote(state.current); // huỷ sửa
    return;
  }
  if (anyModalOpen()) return;
  // các phím sau chỉ chạy khi không gõ trong ô nhập
  if (inEditing()) return;
  if (e.key === '/') { e.preventDefault(); $('#search').focus(); return; }
  if (e.key === 'e' || e.key === 'E') {
    if (state.current && !$('#btn-edit').hidden) { e.preventDefault(); $('#btn-edit').click(); }
    return;
  }
  if (e.key === 'ArrowLeft') { e.preventDefault(); goRelative(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); goRelative(1); }
});

// ---------- thanh kéo-thả chỉnh rộng cột ----------
function initResizers() {
  const main = document.querySelector('main');
  const readVar = (name, fallback) => {
    const v = main.style.getPropertyValue(name).trim();
    return v ? parseFloat(v) : fallback;
  };
  document.querySelectorAll('.resizer').forEach((rz) => {
    rz.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const side = rz.dataset.resize;
      const startX = e.clientX;
      const startC1 = readVar('--c1', 300);
      const startC3 = readVar('--c3', 460);
      rz.classList.add('dragging');
      document.body.classList.add('col-resizing');
      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        if (side === 'left') {
          main.style.setProperty('--c1', Math.min(600, Math.max(180, startC1 + dx)) + 'px');
        } else {
          main.style.setProperty('--c3', Math.min(900, Math.max(260, startC3 - dx)) + 'px');
        }
        if (cy) cy.resize();
      };
      const onUp = () => {
        rz.classList.remove('dragging');
        document.body.classList.remove('col-resizing');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        if (cy) cy.resize();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  });
}
initResizers();
window.addEventListener('resize', () => { if (cy) cy.resize(); });

// ---------- nhập slide → AI tách node ----------
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('Không đọc được file'));
    r.onload = () => resolve(String(r.result).split(',')[1] || ''); // bỏ tiền tố data:...;base64,
    r.readAsDataURL(file);
  });
}

function openImport() { $('#import-modal').hidden = false; }
function closeImport() {
  $('#import-modal').hidden = true;
  $('#import-body').innerHTML = '';
  $('#import-status').textContent = '';
  $('#import-save').hidden = true;
  $('#import-file').value = '';
}

$('#btn-import').onclick = () => $('#import-file').click();
$('#import-close').onclick = closeImport;
$('#import-modal').onclick = (e) => { if (e.target.id === 'import-modal') closeImport(); };

$('#import-file').onchange = async () => {
  const file = $('#import-file').files[0];
  if (!file) return;
  openImport();
  $('#import-title').textContent = `📄 ${file.name}`;
  $('#import-save').hidden = true;
  $('#import-status').textContent = '';
  $('#import-body').innerHTML = '<div class="import-spin">⏳ Claude đang đọc slide và tách node… (có thể mất 20–60 giây)</div>';
  try {
    const dataBase64 = await readFileAsBase64(file);
    const res = await api('/api/import-slide', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dataBase64 }),
    });
    const data = await res.json();
    if (!res.ok) {
      $('#import-body').innerHTML = `<div class="import-hint">❌ ${data.error || 'Lỗi không rõ'}</div>`;
      return;
    }
    renderImportCards(data.notes || []);
  } catch (e) {
    $('#import-body').innerHTML = `<div class="import-hint">❌ ${e.message}</div>`;
  }
};

function importCard(n) {
  const card = document.createElement('div');
  card.className = 'note-card';
  const joins = (a) => (a || []).join(', ');
  card.innerHTML = `
    <div class="nc-head">
      <input type="checkbox" class="nc-check" checked />
      <input class="nc-slug" value="${escAttr(n.slug)}" placeholder="slug" />
      <input class="nc-branch" value="${escAttr(n.branch)}" placeholder="A–F" />
      <input class="nc-order" type="number" value="${n.order ?? ''}" placeholder="#" />
    </div>
    <div class="nc-grid">
      <div class="nc-full"><label>Tiêu đề</label><input class="nc-title" value="${escAttr(n.title)}" /></div>
      <div class="nc-full"><label>Tóm tắt 1 câu</label><input class="nc-summary" value="${escAttr(n.summary)}" /></div>
      <div><label>Tiền đề (prev) — cách nhau dấu phẩy</label><input class="nc-prev" value="${escAttr(joins(n.prev))}" /></div>
      <div><label>Học tiếp (next)</label><input class="nc-next" value="${escAttr(joins(n.next))}" /></div>
      <div class="nc-full"><label>Tags</label><input class="nc-tags" value="${escAttr(joins(n.tags))}" /></div>
      <div class="nc-full"><label>Nội dung (markdown)</label><textarea class="nc-body">${escHtml(n.body || '')}</textarea></div>
    </div>`;
  const check = card.querySelector('.nc-check');
  check.onchange = () => card.classList.toggle('off', !check.checked);
  return card;
}

function escAttr(s) { return String(s ?? '').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
function escHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function splitList(s) { return String(s || '').split(/[,\s]+/).map((x) => x.trim()).filter(Boolean); }

function renderImportCards(notes) {
  const body = $('#import-body');
  body.innerHTML = '';
  if (!notes.length) {
    body.innerHTML = '<div class="import-hint">Không tách được note nào từ slide này.</div>';
    return;
  }
  for (const n of notes) body.appendChild(importCard(n));
  $('#import-status').textContent = `${notes.length} note đề xuất — sửa/bỏ chọn nếu cần.`;
  $('#import-save').hidden = false;
}

$('#import-save').onclick = async () => {
  const cards = [...document.querySelectorAll('#import-body .note-card')].filter(
    (c) => c.querySelector('.nc-check').checked);
  if (!cards.length) { toast('Chưa chọn note nào', 'err'); return; }
  const notes = cards.map((c) => {
    const v = (sel) => c.querySelector(sel).value.trim();
    const orderRaw = v('.nc-order');
    return {
      slug: v('.nc-slug'),
      title: v('.nc-title'),
      summary: v('.nc-summary'),
      branch: v('.nc-branch'),
      order: orderRaw ? Number(orderRaw) : 0,
      prev: splitList(v('.nc-prev')),
      next: splitList(v('.nc-next')),
      tags: splitList(v('.nc-tags')),
      body: c.querySelector('.nc-body').value,
    };
  });
  $('#import-save').disabled = true;
  $('#import-status').textContent = 'Đang lưu…';
  try {
    const res = await api('/api/import-save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ notes }),
    });
    const { saved = [], skipped = [] } = await res.json();
    await loadNotes();
    toast(`✅ Đã lưu ${saved.length} note`, 'ok');
    if (skipped.length) toast(`Bỏ qua ${skipped.length}: ${skipped.map((s) => `${s.slug} (${s.reason})`).join(', ')}`, 'err');
    closeImport();
  } catch (e) {
    toast('Lưu thất bại: ' + e.message, 'err');
  } finally {
    $('#import-save').disabled = false;
  }
};

// ---------- vault switcher ----------
function renderVaultSwitcher() {
  const box = $('#vault-switch');
  const sel = $('#vault-select');
  if (!box || !sel || state.vaults.length < 2) return;
  sel.innerHTML = '';
  for (const v of state.vaults) {
    const o = document.createElement('option');
    o.value = v.id;
    o.textContent = v.count != null ? `${v.label} · ${v.count}` : v.label;
    sel.appendChild(o);
  }
  sel.value = state.vault;
  sel.onchange = () => switchVault(sel.value);
  box.hidden = false;
}

// ---------- topic switcher ----------
// Mỗi topic là một second brain riêng (môn, đồ thị, dashboard, tìm kiếm riêng).
function renderTopicSwitcher() {
  const s = SB();
  const box = $('#topic-switch');
  const sel = $('#topic-select');
  if (!s || !box || !sel || s.topics.length < 2) return;
  sel.innerHTML = '';
  for (const t of s.topics) {
    const o = document.createElement('option');
    o.value = t.id;
    o.textContent = t.label;
    if (t.description) o.title = t.description;
    sel.appendChild(o);
  }
  sel.value = s.topic;
  const cur = currentTopic();
  box.title = `Đổi topic${cur && cur.description ? ' — đang mở: ' + cur.description : ''}`;
  sel.onchange = () => s.switchTopic(sel.value, '');
  box.hidden = false;
}

async function switchVault(id) {
  if (id === state.vault) return;
  state.vault = id;
  try { localStorage.setItem(vaultKey(), id); } catch { /* storage bị chặn */ }
  // đổi vault → note đang mở không còn ý nghĩa
  state.current = null;
  state.raw = '';
  state.query = '';
  $('#search').value = '';
  applyVaultConfig();
  renderVaultSwitcher();
  await loadNotes();
  renderWelcome();
  setHash(id);
}

// Cho views.js điều khiển: mở note ở vault bất kỳ, đổi vault.
window.SBApp = {
  state,
  async gotoVault(id) {
    if (window.SBViews) window.SBViews.setTab('learn');
    await switchVault(id);
    setMobilePanel('list');
  },
  setHash,
  currentHash: () => (state.current ? `${state.vault}-${state.current}` : state.vault || ''),
  refreshTheme: () => renderGraph(),
  async gotoNote(vault, slug) {
    if (window.SBViews) window.SBViews.setTab('learn');
    if (vault && vault !== state.vault) await switchVault(vault);
    await openNote(slug);
  },
};

// ---------- theme sáng / tối ----------
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const b = $('#btn-theme');
  if (b) b.textContent = t === 'light' ? '☀️' : '🌙';
}
$('#btn-theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, t); } catch { /* storage bị chặn */ }
  applyTheme(t);
  renderGraph();                                   // đồ thị đọc màu từ biến CSS
  if (window.SBViews && window.SBViews.refreshTheme) window.SBViews.refreshTheme();
};
applyTheme(document.documentElement.dataset.theme || 'dark');

// ---------- chép link note ----------
$('#btn-copylink').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); toast('Đã chép link note', 'ok'); }
  catch { toast('Không chép được — hãy chép từ thanh địa chỉ', 'err'); }
};

// ---------- panel trên điện thoại ----------
document.querySelectorAll('#mnav [data-mpanel]').forEach((b) => {
  b.onclick = () => setMobilePanel(b.dataset.mpanel);
});

// ---------- định tuyến theo hash ----------
const TAB_HASH = { 'lien-mon': 'cross', dashboard: 'dash', timeline: 'time' };
async function route() {
  const s = SB();
  // hash trỏ sang topic khác (bấm link, sửa địa chỉ) → nạp lại ở topic đó
  const target = s ? s.topicOfHash(location.hash) : null;
  if (target && target !== s.topic) return s.switchTopic(target, s.splitHash(location.hash).rest);
  const h = s ? s.splitHash(location.hash).rest : decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  if (TAB_HASH[h]) { if (window.SBViews) window.SBViews.setTab(TAB_HASH[h]); return; }
  // vault id dài nhất khớp trước, phòng khi id này là tiền tố của id kia
  const v = [...state.vaults].sort((a, b) => b.id.length - a.id.length)
    .find((x) => h === x.id || h.startsWith(x.id + '-'));
  if (!v) return;
  const slug = h.slice(v.id.length + 1);
  if (window.SBViews) window.SBViews.setTab('learn', true);
  if (v.id !== state.vault) await switchVault(v.id);
  if (slug && slug !== state.current && state.bySlug.has(slug)) await openNote(slug);
}
window.addEventListener('hashchange', route);

async function init() {
  let mode = 'server';
  try {
    // SBStatic tự dò: có server thì dùng API, không thì rơi về index.json
    const boot = window.SBStatic ? await window.SBStatic.boot() : null;
    const vaults = boot ? boot.vaults : (await (await fetch('/api/vaults')).json()).vaults || [];
    mode = boot ? boot.mode : 'server';
    state.vaults = vaults;
    let saved = null;
    try { saved = localStorage.getItem(vaultKey()); } catch { /* storage bị chặn */ }
    state.vault = vaults.some((v) => v.id === saved) ? saved : (vaults[0] && vaults[0].id) || null;
    applyVaultConfig();
    renderVaultSwitcher();
    renderTopicSwitcher();
  } catch {
    // server kiểu cũ (1 vault, không có /api/vaults) → vẫn chạy được
  }
  if (mode === 'static') {
    // Không có server → ẩn mọi nút ghi để không bấm vào rồi báo lỗi khó hiểu.
    state.readOnly = true;
    for (const n of document.querySelectorAll('.rw-only, #btn-edit, #status-select')) n.hidden = true;
    $('#ro-badge').hidden = false;
  }
  if (mode === 'none') {
    $('#sidebar-list').innerHTML = '<div class="no-match">Không nạp được dữ liệu. Trang cần được phục vụ qua HTTP (không mở bằng file://) và có <code>index.json</code> bên cạnh.</div>';
    return;
  }
  await loadNotes();
  renderWelcome();
  await route();
}

init();
