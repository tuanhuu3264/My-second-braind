// Lớp dữ liệu — cho phép trang chạy ở HAI chế độ:
//   server : có Node chạy nền, gọi /api/* như bình thường (đọc + ghi)
//   static : mở bằng file:// hoặc GitHub Pages, đọc dist/index.json (CHỈ ĐỌC)
//
// Toàn bộ việc chuyển chế độ gói gọn ở đây: app.js chỉ cần gọi api() như cũ,
// hàm này giả lập Response nên phần còn lại của app không phải biết gì.
(function () {
  const S = {
    on: false,      // true = đang chạy chế độ tĩnh
    idx: null,      // nội dung index.json
    notesByVault: new Map(),
  };

  // Giả lập đối tượng Response để app.js dùng y như fetch thật.
  const fake = (obj, ok = true, status = 200) => ({
    ok, status,
    json: async () => obj,
    text: async () => JSON.stringify(obj),
  });

  const READONLY = fake({ error: 'Chế độ chỉ đọc — không có server' }, false, 405);

  // ── topic: mỗi topic là một second brain độc lập ──
  // Hash của topic KHÔNG mặc định có tiền tố "<topic>--" (vd #topic-moi--bat-dau-xyz);
  // topic mặc định giữ hash trần (#dl-vit) để link cũ vẫn đúng.
  const TOPIC_KEY = 'sb.topic';
  S.topics = [];      // [{id, label, description, ...}] — rỗng nếu kho chỉ có 1 topic
  S.topic = null;     // id topic đang mở
  S.splitHash = function splitHash(raw) {
    let h = '';
    try { h = decodeURIComponent(String(raw || '').replace(/^#/, '')); } catch { /* hash hỏng */ }
    const i = h.indexOf('--');
    return i > 0 ? { topic: h.slice(0, i), rest: h.slice(i + 2) } : { topic: null, rest: h };
  };
  S.isDefaultTopic = () => !S.topics.length || S.topic === S.topics[0].id;
  S.hashPrefix = () => (S.isDefaultTopic() ? '' : S.topic + '--');
  // Topic mà một hash trỏ tới: có tiền tố → topic đó; hash trần khác rỗng → topic mặc định.
  S.topicOfHash = function topicOfHash(raw) {
    if (!S.topics.length) return null;
    const { topic, rest } = S.splitHash(raw);
    if (topic) return S.topics.some((t) => t.id === topic) ? topic : null;
    return rest ? S.topics[0].id : null;
  };
  function pickTopic() {
    if (!S.topics.length) return null;
    const fromHash = S.topicOfHash(location.hash);
    if (fromHash) return fromHash;
    let saved = null;
    try { saved = localStorage.getItem(TOPIC_KEY); } catch { /* storage bị chặn */ }
    return S.topics.some((t) => t.id === saved) ? saved : S.topics[0].id;
  }
  // Đổi topic = nạp lại trang ở topic mới (mọi trạng thái đều thuộc về một topic).
  S.switchTopic = function switchTopic(id, rest) {
    if (!S.topics.some((t) => t.id === id)) return;
    try { localStorage.setItem(TOPIC_KEY, id); } catch { /* storage bị chặn */ }
    const prefix = id === S.topics[0].id ? '' : id + '--';
    const h = prefix + (rest || '');
    try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); }
    catch { location.hash = h; }
    location.reload();
  };
  // Thêm ?topic= vào lời gọi API khi chạy với server.
  S.withTopic = function withTopic(path) {
    if (!S.topic || S.isDefaultTopic()) return path;
    return path + (path.includes('?') ? '&' : '?') + 'topic=' + encodeURIComponent(S.topic);
  };

  S.boot = async function boot() {
    try {
      const rt = await fetch('/api/topics', { cache: 'no-store' });
      if (rt.ok) {
        S.topics = (await rt.json()).topics || [];
        S.topic = pickTopic();
      }
      const r = await fetch(S.withTopic('/api/vaults'), { cache: 'no-store' });
      if (r.ok) { S.on = false; return { mode: 'server', vaults: (await r.json()).vaults || [] }; }
    } catch { /* không có server → thử chế độ tĩnh */ }

    try {
      S.topics = [];
      try {
        const rt = await fetch('topics.json', { cache: 'no-store' });
        if (rt.ok) S.topics = await rt.json();
      } catch { /* bản build cũ không có topics.json → 1 topic */ }
      S.topic = pickTopic();
      const meta = S.topics.find((t) => t.id === S.topic);
      const r = await fetch((meta && meta.index) || 'index.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('no index');
      S.idx = await r.json();
      S.on = true;
      for (const [id, n] of Object.entries(S.idx.notes || {})) {
        const v = id.split('/')[0];
        if (!S.notesByVault.has(v)) S.notesByVault.set(v, []);
        S.notesByVault.get(v).push(n);
      }
      // số note mỗi vault — hiện cạnh tên môn ở ô chọn môn
      for (const v of S.idx.vaults || []) v.count = (S.notesByVault.get(v.id) || []).length;
      document.documentElement.classList.add('static-mode');
      return { mode: 'static', vaults: S.idx.vaults || [] };
    } catch {
      return { mode: 'none', vaults: [] };
    }
  };

  // Định tuyến offline. Chỉ phục vụ các route ĐỌC; mọi route ghi trả 405.
  S.handle = function handle(path, opts, vault) {
    const method = (opts && opts.method) || 'GET';
    if (method !== 'GET') return Promise.resolve(READONLY);

    const [p, qs] = path.split('?');
    const params = new URLSearchParams(qs || '');
    const v = params.get('vault') || vault;

    if (p === '/api/vaults') return Promise.resolve(fake({ vaults: S.idx.vaults || [] }));
    if (p === '/api/graph') return Promise.resolve(fake(S.idx.graph));
    if (p === '/api/dashboard') return Promise.resolve(fake(S.idx.dashboard));

    if (p === '/api/notes') {
      return Promise.resolve(fake({ notes: (S.notesByVault.get(v) || []).map(stripContent) }));
    }

    if (p.startsWith('/api/note/')) {
      const slug = p.slice('/api/note/'.length).split('/')[0];
      const n = (S.idx.notes || {})[`${v}/${slug}`];
      return Promise.resolve(n
        ? fake({ slug, content: n.content })
        : fake({ error: 'not found' }, false, 404));
    }

    if (p === '/api/search') {
      const q = norm(params.get('q') || '');
      if (!q) return Promise.resolve(fake({ q, results: [] }));
      const out = [];
      for (const [id, n] of Object.entries(S.idx.notes || {})) {
        const t = norm(n.title), sl = norm(n.slug), body = norm(n.content || '');
        let score = 0;
        if (sl === q) score += 100;
        if (t.includes(q)) score += t.startsWith(q) ? 50 : 30;
        if (sl.includes(q)) score += 20;
        if (norm((n.tags || []).join(' ')).includes(q)) score += 15;
        const bi = body.indexOf(q);
        if (bi !== -1) score += 5;
        if (!score) continue;
        let snippet = n.summary || '';
        if (bi !== -1) snippet = (n.content || '').slice(Math.max(0, bi - 60), bi + 120).replace(/\s+/g, ' ').trim();
        out.push({ id, vault: n.vault, slug: n.slug, title: n.title, status: n.status, type: n.type, score, snippet });
      }
      out.sort((a, b) => b.score - a.score);
      return Promise.resolve(fake({ q, results: out.slice(0, 40) }));
    }

    return Promise.resolve(fake({ error: 'not found' }, false, 404));
  };

  function stripContent(n) { const { content, ...rest } = n; return rest; }
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  }

  window.SBStatic = S;
})();
