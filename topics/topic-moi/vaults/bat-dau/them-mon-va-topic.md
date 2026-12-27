---
slug: them-mon-va-topic
title: Thêm môn mới, đổi tên topic, thêm topic
vault: bat-dau
type: concept
branch: A
order: 3
status: todo
tags: [huong-dan]
prev: [noi-cac-note]
next: []
created: 2026-12-27
---

# Thêm môn mới, đổi tên topic, thêm topic

> Tóm tắt 1 câu: **topic** là một second brain riêng (khai ở `app/topics.json`); mỗi topic gồm nhiều **môn** (khai ở `vaults.json` của topic đó).

## 💡 Ý chính

**Thêm một môn vào topic này** — sửa `topics/topic-moi/vaults.json`, thêm một khối rồi tạo thư mục tương ứng:

```json
"ten-mon": {
  "label": "Tên môn hiện trên app",
  "dir": "vaults/ten-mon",
  "type": "concept",
  "color": "#0ea5e9",
  "branches": { "A": "Nhánh đầu tiên", "B": "Nhánh thứ hai" }
}
```

**Đổi tên topic** — sửa `label` và `description` của `topic-moi` trong `app/topics.json`.
Muốn đổi cả id (phần hiện trên link) thì đổi khoá `topic-moi` và tên thư mục `topics/topic-moi/` cho khớp.

**Thêm topic thứ ba** — copy thư mục `topics/topic-moi/` thành `topics/<id-moi>/`, rồi thêm một khối vào `app/topics.json`:

```json
"id-moi": {
  "label": "Tên topic",
  "description": "Một dòng mô tả",
  "vaults": "../topics/id-moi/vaults.json",
  "projects": "../topics/id-moi/projects"
}
```

## 🧩 Lưu ý

- Topic đứng **đầu tiên** trong `app/topics.json` là topic mở mặc định.
- Các topic độc lập với nhau: đồ thị, dashboard, tìm kiếm chỉ tính trong topic đang chọn.
- Sửa xong thì push lên `main`, trang tự build lại.

Quay lại: [[viet-note-dau-tien]]
