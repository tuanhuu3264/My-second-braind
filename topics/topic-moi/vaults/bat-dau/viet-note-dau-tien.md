---
slug: viet-note-dau-tien
title: Viết note đầu tiên
vault: bat-dau
type: concept
branch: A
order: 1
status: learning
tags: [huong-dan]
prev: []
next: [noi-cac-note]
created: 2026-12-27
---

# Viết note đầu tiên

> Tóm tắt 1 câu: mỗi note là một file `.md` nói về **đúng một ý**, có phần đầu (frontmatter) cho app biết nó nằm ở đâu trong lộ trình.

## 💡 Ý chính

- Note của topic này nằm trong `topics/topic-moi/vaults/<môn>/`, mỗi note một file, tên file chính là `slug`.
- Copy khung từ `templates/_TEMPLATE-atomic-note.md` rồi sửa phần đầu:

| Trường | Ý nghĩa |
|---|---|
| `slug` | Tên file không dấu, không đuôi `.md` |
| `title` | Tiêu đề hiện trên app |
| `vault` | Id của môn, khớp với `vaults.json` của topic |
| `branch` · `order` | Nhánh nào, thứ mấy trong nhánh — quyết định vị trí ở cột lộ trình |
| `status` | `todo` · `learning` · `done` · `review` |
| `prev` | Các note cần đọc trước — tạo mũi tên "thứ tự đọc" trên đồ thị |

## 🧩 Ví dụ

Note bạn đang đọc là một ví dụ: mở file `viet-note-dau-tien.md` để xem nó được viết thế nào.
Xoá cả ba note mẫu này khi bạn đã có note của riêng mình.

Đọc tiếp: [[noi-cac-note]]
