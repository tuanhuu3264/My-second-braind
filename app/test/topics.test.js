import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadTopics, isValidTopicId } from '../lib/topics.js';
import { createTopicServer } from '../server.js';

let root, server, base;
const NOTE = (slug, vault) => `---\nslug: ${slug}\ntitle: ${slug}\nvault: ${vault}\nbranch: A\norder: 1\nstatus: todo\n---\n\n# ${slug}\n`;

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'sb-topics-'));
  const app = join(root, 'app');
  await mkdir(join(app), { recursive: true });
  await mkdir(join(root, 'vaults/a'), { recursive: true });
  await mkdir(join(root, 'topics/hai/vaults/b'), { recursive: true });
  await writeFile(join(root, 'vaults/a/mot.md'), NOTE('mot', 'a'));
  await writeFile(join(root, 'topics/hai/vaults/b/hai.md'), NOTE('hai', 'b'));
  await writeFile(join(app, 'vaults.json'), JSON.stringify({ a: { label: 'A', dir: '../vaults/a', branches: { A: 'x' } } }));
  await writeFile(join(root, 'topics/hai/vaults.json'), JSON.stringify({ b: { label: 'B', dir: 'vaults/b', branches: { A: 'y' } } }));
  await writeFile(join(app, 'topics.json'), JSON.stringify({
    mot: { label: 'Một', vaults: 'vaults.json', projects: '../projects' },
    hai: { label: 'Hai', vaults: '../topics/hai/vaults.json', projects: '../topics/hai/projects' },
  }));
  const topics = await loadTopics(app);
  server = createTopicServer(topics);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  await rm(root, { recursive: true, force: true });
});

test('isValidTopicId chỉ nhận chữ thường, số, gạch nối đơn', () => {
  assert.ok(isValidTopicId('topic-moi'));
  assert.ok(!isValidTopicId('a--b'));
  assert.ok(!isValidTopicId('Có dấu'));
});

test('loadTopics: dir của vault tính theo vị trí file vaults.json của topic', async () => {
  const topics = await loadTopics(join(root, 'app'));
  assert.deepEqual(topics.map((t) => t.id), ['mot', 'hai']);
  assert.equal(topics[1].vaults.b.dir, join(root, 'topics/hai/vaults/b'));
  assert.equal(topics[1].projectsPath, 'topics/hai/projects');
});

test('loadTopics: không có topics.json thì rơi về 1 topic từ vaults.json', async () => {
  const app2 = join(root, 'app2');
  await mkdir(app2, { recursive: true });
  await writeFile(join(app2, 'vaults.json'), JSON.stringify({ a: { label: 'A', dir: '../vaults/a' } }));
  const topics = await loadTopics(app2);
  assert.equal(topics.length, 1);
  assert.equal(topics[0].id, 'default');
});

test('GET /api/topics liệt kê topic theo thứ tự khai báo', async () => {
  const { topics } = await (await fetch(`${base}/api/topics`)).json();
  assert.deepEqual(topics.map((t) => t.id), ['mot', 'hai']);
});

test('không truyền ?topic → topic đầu tiên; ?topic=hai → vault của topic hai', async () => {
  const d1 = await (await fetch(`${base}/api/vaults`)).json();
  assert.deepEqual(d1.vaults.map((v) => v.id), ['a']);
  const d2 = await (await fetch(`${base}/api/vaults?topic=hai`)).json();
  assert.deepEqual(d2.vaults.map((v) => v.id), ['b']);
  const n2 = await (await fetch(`${base}/api/notes?vault=b&topic=hai`)).json();
  assert.deepEqual(n2.notes.map((n) => n.slug), ['hai']);
});

test('topic lạ → 404', async () => {
  const r = await fetch(`${base}/api/vaults?topic=khong-co`);
  assert.equal(r.status, 404);
});
