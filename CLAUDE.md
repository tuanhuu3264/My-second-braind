# Second Brain — hướng dẫn cho Claude

Kho note nguyên tử của chủ repo, kèm web app xem lộ trình và đồ thị kiến thức.
Trang công khai: https://tuanhuu3264.github.io/My-second-braind/

Chủ repo học bằng cách **làm project rồi ghi lại thành note**. Việc chính của bạn ở đây là
học cùng họ và ghi kiến thức vào kho đúng quy ước — không phải viết note thay họ.
Trả lời bằng tiếng Việt.

## Bản đồ kho

| Chỗ | Là gì |
|---|---|
| `app/topics.json` | Danh sách topic. Mỗi topic là một second brain độc lập; topic đầu là mặc định |
| `vaults/<môn>/` · `projects/` · `app/vaults.json` | Topic `msa` (chương trình MSA-FPT) |
| `topics/<id>/vaults.json` · `topics/<id>/vaults/<môn>/` · `topics/<id>/projects/` | Các topic khác (hiện có `topic-moi`) |
| `templates/` | Mẫu note, mẫu thẻ project |
| `CONVENTIONS.md` | Quy ước đầy đủ — **đọc trước khi tạo note đầu tiên của phiên** |
| `app/` | Web app: `server.js` (đọc-ghi, local), `scripts/build-index.mjs` (bản tĩnh), `public/` (giao diện) |

## Luật viết note (tóm tắt — chi tiết ở `CONVENTIONS.md`)

- Một note = một ý = một file `.md`, đặt **phẳng** trong thư mục môn. Tên file = `slug`: chữ thường, không dấu, gạch nối.
- Frontmatter bắt buộc: `slug`, `title`, `vault`, `type`, `status` (`todo` · `learning` · `done` · `review`).
  Nên có: `branch` + `order` (vị trí trên lộ trình, `branch` phải có trong `vaults.json` của topic), `prev` (note cần biết trước), `tags`, `created`.
- Liên kết: `[[slug]]` cùng môn, `[[môn/slug]]` sang môn khác **trong cùng topic**. Không liên kết chéo topic.
- Chỉ liên kết tới note **đã tồn tại**. Trước khi viết `[[x]]` hoặc `prev: [x]`, kiểm tra file `x.md` có thật.
- Trước khi tạo note mới, tìm xem kho đã có note cho khái niệm đó chưa (theo slug và theo tiêu đề). Có rồi thì bổ sung note cũ, đừng tạo bản trùng.
- Thẻ project: copy `templates/_TEMPLATE-project.md` vào thư mục `projects` của topic; `related` liệt kê các note project dùng, dạng `môn/slug`. Thẻ chỉ tham chiếu — code thật nằm ở `repo_path`.
- Phần "💡 Ý chính" là lời của chủ repo. Giữ cách diễn đạt của họ, chỉ sửa chỗ sai kiến thức và nói rõ đã sửa gì.

## Kiểm tra trước khi push

```bash
cd app
npm test                              # phải qua hết
node scripts/build-index.mjs          # build mọi topic; đọc dòng thống kê xem số note có tăng đúng không
```

Sau khi build, mở `dist/index.json` (topic `msa`) hoặc `dist/topics/<id>/index.json` và xem
`dashboard.totals.broken` — số link gãy không được tăng so với trước khi bạn sửa.
`npm run check` chỉ kiểm link của vài vault trong topic `msa`.

Xem thử giao diện: `npm start` → http://localhost:5173 (đọc-ghi, có ô chuyển topic).

## Push và deploy

- Chỉ commit và push khi chủ repo bảo. Push thẳng lên `main` là cách làm thường lệ của repo này.
- Push cần tài khoản `tuanhuu3264`: kiểm tra bằng `gh api user -q .login`, sai thì `gh auth switch --user tuanhuu3264`.
- Push **không** tự kích hoạt deploy trên repo này (là fork). Sau khi push, chạy:
  ```bash
  gh workflow run deploy-pages.yml -R tuanhuu3264/My-second-braind --ref main
  ```
  rồi đợi lần chạy xong (`gh run watch`) và mở trang kiểm tra note mới đã hiện.
- Link tới note: `…/#<môn>-<slug>` với topic mặc định, `…/#<topic>--<môn>-<slug>` với topic khác.

## Không làm

- Không xoá hay viết lại hàng loạt note cũ nếu không được yêu cầu.
- Không đưa code, dataset, file lớn của project vào repo này.
- Không đổi `status` sang `done` khi chủ repo chưa tự giải thích lại được khái niệm đó.
