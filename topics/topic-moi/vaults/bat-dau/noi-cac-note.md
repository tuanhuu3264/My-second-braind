---
slug: noi-cac-note
title: Nối các note thành mạng lưới
vault: bat-dau
type: concept
branch: A
order: 2
status: todo
tags: [huong-dan]
prev: [viet-note-dau-tien]
next: [them-mon-va-topic]
created: 2026-12-27
---

# Nối các note thành mạng lưới

> Tóm tắt 1 câu: đồ thị không vẽ tay — nó sinh ra từ `prev` ở đầu note và các `[[liên kết]]` trong nội dung.

## 💡 Ý chính

- **Thứ tự đọc** (mũi tên đậm): khai `prev: [slug-note-truoc]` ở đầu note.
- **Liên kết** (nét đứt): đặt slug của note kia trong hai cặp ngoặc vuông, ở bất kỳ đâu trong nội dung — như [[viet-note-dau-tien]]. Muốn hiện chữ khác thì thêm dấu `|` rồi tới chữ hiển thị — như [[viet-note-dau-tien|note mở đầu]].
- **Liên môn** (nét cam ở tab Liên môn): thêm id môn và dấu `/` trước slug để trỏ sang note của môn khác trong cùng topic.
- Cuối mỗi note, app tự liệt kê các note nhắc tới nó (backlink) — không phải ghi tay.

## 🧩 Ví dụ

Note này khai `prev: [viet-note-dau-tien]` nên trên đồ thị có mũi tên từ [[viet-note-dau-tien]] sang đây.

Đọc tiếp: [[them-mon-va-topic]]
