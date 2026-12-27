# 🧠 Second Brain — MSA-FPT

Kho kiến thức gộp của toàn bộ chương trình học, kèm web app để xem đồ thị liên môn và theo dõi tiến độ.

**467 note · 9 vault · 10 project · 2810 cạnh đồ thị · 304 cạnh liên môn**

**🌐 Xem online (bản chỉ đọc): https://tuanhuu3264.github.io/My-second-braind/** — xem mục [Host](#host) bên dưới để bật.
Bản gốc của kho: https://haihpse150218.github.io/My-second-braind/

**Repo liên quan** — kho này là *thẻ tham chiếu*, code thật nằm ở các repo riêng:
[machine-learning](https://github.com/haihpse150218/machine-learning) (nguồn gốc kho + app) ·
[DSP501](https://github.com/haihpse150218/DSP501) ·
[Super-Resolution](https://github.com/haihpse150218/Super-Resolution) ·
[img_video_processing](https://github.com/haihpse150218/img_video_processing) ·
[Methods-of-Learning-and-Scientific-Research](https://github.com/haihpse150218/Methods-of-Learning-and-Scientific-Research) ·
[DoAn-ViIC](https://github.com/haihpse150218/DoAn-ViIC) 🔒

---

## Chạy

```bash
cd app
npm install     # lần đầu
npm start       # → http://localhost:5173
```

| Lệnh | Việc |
|---|---|
| `npm start` | Chạy web app (đọc + ghi) |
| `npm test` | 75 test |
| `npm run check` | Kiểm link gãy 3 vault chính |
| `npm run build` | Đóng gói `dist/` tĩnh để deploy |

**Bản tĩnh** (không cần Node): `npm run build` rồi phục vụ `dist/` qua HTTP — `npx serve ../dist`. App tự dò: không thấy `/api` thì đọc `index.json` và chuyển sang chế độ chỉ đọc.
Đừng mở `dist/index.html` bằng `file://` — trình duyệt chặn `fetch()` qua giao thức file.

## 🗂️ Topic — nhiều second brain trong một trang

Ô **Topic** ở góc trên trái chuyển giữa các second brain độc lập: mỗi topic có bộ môn, đồ thị, dashboard, timeline và tìm kiếm riêng. Khai báo ở [`app/topics.json`](app/topics.json); topic đứng đầu là topic mở mặc định.

| Topic | Nằm ở | Ghi chú |
|---|---|---|
| `msa` — MSA-FPT | `vaults/` · `projects/` · [`app/vaults.json`](app/vaults.json) | Kho gốc, giữ nguyên chỗ cũ |
| `topic-moi` — Topic mới | [`topics/topic-moi/`](topics/topic-moi/) | Khung trống kèm 3 note hướng dẫn — đổi tên rồi viết note của bạn |

**Thêm topic:** copy `topics/topic-moi/` thành `topics/<id>/`, sửa `vaults.json` trong đó (đường dẫn `dir` tính từ chính thư mục topic), rồi thêm một khối vào `app/topics.json`:

```json
"<id>": {
  "label": "Tên topic",
  "description": "Một dòng mô tả",
  "vaults": "../topics/<id>/vaults.json",
  "projects": "../topics/<id>/projects"
}
```

Id chỉ gồm chữ thường, số, gạch nối đơn. Link tới note của topic không mặc định có thêm tiền tố: `…/#<topic>--<vault>-<slug>`. Bản build sinh `dist/topics.json` và `dist/topics/<id>/index.json`; server local nhận `?topic=<id>` trên mọi route `/api/*`.

## Host

Bản build là trang tĩnh thuần (`dist/`), không cần server. Hai cách, chọn một:

| Cách | Làm gì | Kết quả |
|---|---|---|
| **GitHub Pages** | Repo → *Settings → Pages → Source: **GitHub Actions***. Workflow [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) tự build + deploy mỗi lần push `main`. | `https://<user>.github.io/My-second-braind/` |
| **Vercel** | *Add New → Project → Import* repo này. [`vercel.json`](vercel.json) đã khai sẵn lệnh build và thư mục `dist`, không phải chỉnh gì. | `https://<project>.vercel.app/` |

Link tới từng note chép được: `…/#<vault>-<slug>` (vd `#dl-vit`), tab thì `#lien-mon` · `#dashboard` · `#timeline`.

## ⚖️ App Bàn biện chứng — không cần Node

Máy không có Node vẫn dùng được: app tĩnh một file, mở bằng double-click.

| | |
|---|---|
| Mở nhanh | [`app-bien-chung/index.html`](app-bien-chung/index.html) — chế độ copy prompt tay |
| **Claude tự chạy** | [`app-bien-chung/run.bat`](app-bien-chung/run.bat) → http://127.0.0.1:8787 — chạy cả pipeline 6 pha, **chỉ local, không cần API key** |
| Tài liệu | [`app-bien-chung/README.md`](app-bien-chung/README.md) |

11 điểm neo của phép biện chứng (2 nguyên lý · 6 phạm trù · 3 quy luật) thành **15 lăng kính** xếp theo 6 pha; system prompt lấy thẳng từ `.claude/agents/tbc-*.md` nên app và Claude Code không bao giờ lệch nhau. Mỗi note nhánh D của vault `triet` có nút mở đúng lăng kính của nó.

```bash
cd app-bien-chung
python build.py     # sinh lại data.js sau khi sửa agent/note
python serve.py     # hoặc double-click run.bat
```

## 👁️ Trang học learn-vision — CNN, YOLO và Transformer nhìn ảnh thế nào

Trang tương tác một file, 7 bước: ảnh là bảng số → CNN → YOLO → attention → ViT → DETR/RT-DETR → chọn YOLO hay RT-DETR. Mỗi khái niệm trỏ về note tương ứng trong vault `dl`.

**🌐 Xem online: https://tuanhuu3264.github.io/My-second-braind/learn-vision/** · hoặc mở [`app/public/learn-vision/index.html`](app/public/learn-vision/index.html) bằng trình duyệt.

## 4 tab

| Tab | Dùng để |
|---|---|
| 🎓 **Học** | Đọc note theo lộ trình từng môn — sidebar, đồ thị phụ thuộc, trình đọc (backlink, link liên môn `[[vault/slug]]`), sửa tại chỗ |
| 🌉 **Liên môn** | Đồ thị gộp mọi vault. Bật *"chỉ cạnh liên môn"* để thấy chỗ các môn chạm nhau |
| 📊 **Dashboard** | Tiến độ từng vault/nhánh · gợi ý học tiếp · note mồ côi · link gãy |
| 🕒 **Timeline** | Số note viết theo tháng, tô màu theo môn |

Giao diện sáng / tối (nút 🌙 góc phải), dùng được trên điện thoại (thanh *Lộ trình · Đồ thị · Đọc* ở đáy).

`Ctrl+K` — tìm toàn kho (tiêu đề · tag · nội dung, bỏ dấu tiếng Việt: gõ `dao ham` ra `đạo hàm`).

---

## Cấu trúc

```
Second-brain/
├── vaults/       ZONE 1 — note nguyên tử. PHẲNG 1 cấp. App đọc, lên đồ thị.
│   ├── ml/       Machine Learning        86 note
│   ├── dl/       Deep Learning          124 note
│   ├── nckh/     Nghiên cứu khoa học     51 note (tóm tắt paper)
│   ├── dsp/      Digital Signal Proc.    21 note
│   ├── ivp/      Image & Video Proc.     65 note
│   ├── iot/      IoT Application Dev.    57 note · đang học (kỳ 2026-10), 7 file trong _inbox/
│   ├── triet/    Triết học Mác–Lênin     21 note · 5/10 nhánh có note
│   ├── tamly/    Tâm lý học               2 note · 2/13 nhánh có note
│   └── mlops/    MLOps (DDM501)          28 note · đang học (từ 2026-11-28), mới có Lesson 01
├── hub/          ZONE 2 — MOC liên môn (MASTER · map-lien-mon · lo-trinh-tong · tong-hop-kho)
├── projects/     ZONE 3 — thẻ tham chiếu project (KHÔNG chứa code)
├── templates/    5 mẫu note
├── app/          web app — Node thuần, không framework, vendor offline
└── dist/         bản tĩnh (sinh ra bởi npm run build)
```

**Vào từ đâu:** [`hub/MASTER.md`](hub/MASTER.md)

---

## 3 luật phải nhớ

**1. Tên file phải khớp `^[a-z0-9-]+\.md$`**
Chữ thường, không dấu, không `_`, không khoảng trắng.
> 🚨 Sai định dạng → app **bỏ qua im lặng**, không báo lỗi. Note biến mất khỏi kho mà không có dấu hiệu gì. Đây là lỗi số 1 dễ mắc.

**2. Vault phẳng 1 cấp**
`listNotes()` không đệ quy. Note trong thư mục con thì app không thấy — `_inbox/` và `_archive/` cố ý nằm ngoài tầm đọc.

**3. YAML frontmatter thắng, dòng đậm là dự phòng**
Note giữ **cả hai**: frontmatter YAML (để máy đọc) và khối `**Trạng thái:** / **📖 Lộ trình:**` (tương thích ngược). Field nào thiếu trong YAML mới rơi xuống dòng đậm.

Đặc tả đầy đủ: [`CONVENTIONS.md`](CONVENTIONS.md)

---

## Thêm note mới

```bash
cp templates/_TEMPLATE-atomic-note.md vaults/ml/gradient-descent.md
```

1. Sửa `slug` trong frontmatter cho khớp tên file
2. Điền `vault` · `type` · `branch` · `order` · `status`
3. Nối `prev`/`next` **hai chiều** — sửa cả note hàng xóm
4. Thêm vào lộ trình trong `vaults/<id>/SECOND_BRAIN_*.md`
5. `node app/check-links.js ../vaults/ml` — phải 0 link chết

Liên kết: `[[cung-vault]]` · `[[dl/lien-mon]]` · `[Ra ngoài kho](D:\MSA-FPT\...)` (đường dẫn **tuyệt đối**)

---

## Script bảo trì

Đều nằm ở `app/scripts/`, đều có `--dry-run`:

| Script | Việc |
|---|---|
| `migrate-frontmatter.mjs <vault> [--reorder]` | Sinh YAML từ dòng đậm. `--reorder` suy `branch`+`order` từ lộ trình trong file hub |
| `build-index.mjs` | Đóng gói `dist/` tĩnh |
| `import-nckh.mjs` | Nạp note tóm tắt paper |
| `import-inbox.mjs` | Nạp note thô vào `_inbox/` |
| `chain-nckh.mjs` | Nối chuỗi note paper cùng nhóm |
| `link-projects.mjs` | Thêm `**Dùng trong:**` từ note ngược về project |
| `fix-crossvault-links.mjs` | Đổi link chết thành link liên môn |
| `build-nckh-hub.mjs` | Sinh lại `SECOND_BRAIN_NCKH.md` |

---

## Bản gốc

Kho này được **COPY** từ 13 thư mục trong `D:\MSA-FPT\`. **Bản gốc còn nguyên, không bị đụng tới** — có thể đối chiếu hoặc quay lại bất cứ lúc nào.

Nhật ký dựng kho + việc còn dở: [`PROGRESS.md`](PROGRESS.md)
