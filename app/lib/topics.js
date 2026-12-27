// Topic = một second brain độc lập (bộ vault + thẻ project riêng) sống chung một app.
// Khai báo ở app/topics.json; topic ĐẦU TIÊN là mặc định. Không có file này thì coi
// như chỉ có một topic lấy từ app/vaults.json — tương thích với kho cũ.
//
//   { "<id>": { "label": "...", "description": "...",
//               "vaults": "<đường dẫn tới vaults.json>",      (tương đối so với app/)
//               "projects": "<thư mục thẻ project>" } }       (tương đối so với app/)
//
// "dir" của từng vault tính tương đối so với thư mục chứa file vaults.json của topic đó.
import { readFile } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';

const readJson = async (p) => JSON.parse(await readFile(p, 'utf8'));

export const isValidTopicId = (id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);

export async function loadTopics(appDir) {
  let cfg;
  try {
    cfg = await readJson(resolve(appDir, 'topics.json'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    cfg = { default: { label: 'Second Brain', vaults: 'vaults.json', projects: '../projects' } };
  }
  const repoRoot = resolve(appDir, '..');
  const out = [];
  for (const [id, t] of Object.entries(cfg)) {
    if (!isValidTopicId(id)) throw new Error(`topics.json: id "${id}" chỉ được gồm chữ thường, số, gạch nối đơn`);
    const vaultsFile = resolve(appDir, t.vaults || 'vaults.json');
    const raw = await readJson(vaultsFile);
    const vaults = {};
    for (const [vid, v] of Object.entries(raw)) {
      vaults[vid] = { ...v, dir: resolve(dirname(vaultsFile), v.dir) };
    }
    const projectsDir = resolve(appDir, t.projects || '../projects');
    out.push({
      id,
      label: t.label || id,
      description: t.description || '',
      vaults,
      projectsDir,
      // đường dẫn thư mục project tính từ gốc repo — frontend dùng để dựng link GitHub
      projectsPath: relative(repoRoot, projectsDir).split(sep).join('/'),
    });
  }
  if (!out.length) throw new Error('topics.json: chưa khai báo topic nào');
  return out;
}
