// Đóng gói toàn kho thành dist/ tự chứa — mở bằng file:// hoặc đẩy GitHub Pages,
// không cần chạy Node.
//
//   node scripts/build-index.mjs
//
// Sinh ra:
//   dist/index.json              topic mặc định: note (metadata + md) + graph + dashboard
//   dist/topics/<id>/index.json  các topic còn lại
//   dist/topics.json             mục lục topic
//   dist/*            bản sao của public/ (html, css, js, vendor)
import { readFile, writeFile, mkdir, readdir, copyFile, stat, rm } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAllNotes, loadProjects, buildGraph } from '../lib/graph.js';
import { buildDashboard, buildTimeline } from '../lib/dashboard.js';
import { readNote } from '../lib/vault.js';
import { loadTopics } from '../lib/topics.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP = resolve(__dirname, '..');
const DIST = resolve(APP, '../dist');
const PUBLIC = join(APP, 'public');

// Dựng index cho MỘT topic: note (metadata + nội dung md) + graph + dashboard.
async function buildTopicIndex(topic) {
  const { vaults } = topic;
  const noteMap = await loadAllNotes(vaults);
  const projects = await loadProjects(topic.projectsDir);
  const graph = buildGraph(noteMap, projects, vaults);
  const dashboard = { ...buildDashboard(noteMap, graph, vaults), timeline: buildTimeline(noteMap) };

  // nội dung markdown nhúng thẳng vào index → bản tĩnh đọc được note mà không cần server
  const notes = {};
  for (const [id, n] of noteMap) {
    let content = '';
    try { content = await readNote(vaults[n.vault].dir, n.slug); } catch { /* bỏ qua */ }
    notes[id] = { ...n, content };
  }
  return {
    generatedAt: new Date().toISOString(),
    topic: { id: topic.id, label: topic.label, projectsPath: topic.projectsPath },
    vaults: Object.entries(vaults).map(([id, v]) => ({
      id, label: v.label || id, branches: v.branches || {}, color: v.color, type: v.type,
    })),
    stats: { notes: noteMap.size, projects: projects.length, ...graph.stats },
    graph,
    dashboard,
    notes,
    projects: projects.map((p) => ({ slug: p.slug, title: p.title, status: p.status, tags: p.tags })),
  };
}

const topics = await loadTopics(APP);
await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

// Topic đầu tiên (mặc định) → dist/index.json, giữ nguyên đường dẫn cũ.
// Các topic còn lại → dist/topics/<id>/index.json. dist/topics.json là mục lục.
const manifest = [];
const report = [];
for (const [i, topic] of topics.entries()) {
  console.log(`▸ topic ${topic.id}: đọc note, dựng đồ thị…`);
  const index = await buildTopicIndex(topic);
  const rel = i === 0 ? 'index.json' : `topics/${topic.id}/index.json`;
  await mkdir(dirname(join(DIST, rel)), { recursive: true });
  await writeFile(join(DIST, rel), JSON.stringify(index), 'utf8');
  const size = (await stat(join(DIST, rel))).size;
  manifest.push({
    id: topic.id, label: topic.label, description: topic.description, index: rel,
    notes: index.stats.notes, vaults: index.vaults.length,
  });
  report.push(`   ${topic.id.padEnd(12)} ${rel}  ${(size / 1024 / 1024).toFixed(2)} MB · ${index.stats.notes} note · ${index.stats.projects} project · ${index.stats.nodes} node · ${index.stats.edges} cạnh`);
}
await writeFile(join(DIST, 'topics.json'), JSON.stringify(manifest), 'utf8');

// copy public/ sang dist/ (đệ quy, giữ nguyên cây thư mục vendor)
async function copyDir(src, dst) {
  await mkdir(dst, { recursive: true });
  for (const e of await readdir(src, { withFileTypes: true })) {
    const s = join(src, e.name), d = join(dst, e.name);
    if (e.isDirectory()) await copyDir(s, d);
    else await copyFile(s, d);
  }
}
console.log('▸ copy public/…');
await copyDir(PUBLIC, DIST);

console.log(`\n✅ dist/ sẵn sàng — ${topics.length} topic`);
for (const line of report) console.log(line);
console.log(`\n   Xem thử:  npx serve ../dist      (hoặc: python -m http.server -d ../dist)`);
console.log('   Deploy:   đẩy cả thư mục dist/ lên GitHub Pages.');
console.log('\n   ⚠️ KHÔNG mở trực tiếp bằng file:// — trình duyệt chặn fetch() qua giao thức');
console.log('      file, nên index.json không nạp được. Phải phục vụ qua HTTP.');
