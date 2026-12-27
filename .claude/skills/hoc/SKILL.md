---
name: hoc
description: Buổi học theo project — chủ repo nói đang làm gì hoặc đang kẹt ở đâu, Claude giải thích dựa trên note đã có, hỏi lại để kiểm tra hiểu, rồi ghi khái niệm mới thành atomic note và nối vào thẻ project trong Second Brain. Dùng khi người dùng gõ /hoc, hoặc nói muốn học một khái niệm, ôn lại note, hay ghi lại điều vừa học được khi làm project.
---

# /hoc — học bằng project, ghi lại thành note

Đối số (nếu có) là việc người học đang làm, ví dụ: `/hoc đang làm project nhận diện biển số, kẹt ở anchor box`.
Không có đối số thì hỏi một câu: hôm nay đang làm project gì và đang kẹt ở đâu.

Nguyên tắc xuyên suốt: **người học phải tự nói lại được thì mới tính là hiểu**. Bạn giải thích,
hỏi, sửa; phần "Ý chính" của note là lời của họ. Đừng viết sẵn cả note rồi đưa cho họ đọc.

Đọc `CLAUDE.md` ở gốc repo trước (bản đồ kho, luật viết note, cách push). Nếu phiên này chưa
đọc `CONVENTIONS.md` thì đọc trước khi tạo note đầu tiên.

## Bước 1 — Xác định bối cảnh

1. **Topic nào?** Đọc `app/topics.json`. Nếu câu mở đầu chưa cho biết, hỏi người học buổi này thuộc topic nào. Mọi note, thẻ project và liên kết của buổi nằm trong đúng một topic.
2. **Project nào?** Tìm thẻ project trong thư mục `projects` của topic. Chưa có thì ghi nhớ để tạo ở bước 4.
3. **Đã biết gì?** Tìm các note liên quan tới chủ đề trong topic (theo slug, tiêu đề, tag) và đọc chúng, kể cả `status`. Đây là nền để giải thích: nhắc lại note cũ bằng tên thay vì giảng lại từ đầu.
4. Nếu người học đưa đường dẫn code của project, đọc phần liên quan để lấy ví dụ thật từ chính project của họ.

Nói ngắn cho người học biết bạn tìm thấy gì: note nào đã có, note nào còn `learning`, khái niệm nào chưa có note.

## Bước 2 — Giải thích

- Đi từ vấn đề trong project của họ tới khái niệm, không đi ngược lại.
- Mỗi lượt một khái niệm. Nối với note họ đã có ("cái này dựa trên `gradient-descent` bạn đã học: …").
- Dùng ví dụ, con số, đoạn code từ project của họ khi có.
- Nếu khái niệm cần một tiền đề mà họ chưa có note và chưa nắm, dừng lại học tiền đề đó trước.

## Bước 3 — Kiểm tra hiểu

Sau mỗi khái niệm:

1. Bảo người học **tự diễn đạt lại bằng lời của mình**, 2–4 câu.
2. Hỏi 2–3 câu kiểm tra: một câu "tại sao", một câu áp vào project của họ, một câu về chỗ dễ nhầm.
3. Sửa chỗ sai cụ thể: nói rõ câu nào sai và sai ở đâu. Đừng khen chung chung.
4. Xếp trạng thái theo kết quả:
   - Tự giải thích đúng và trả lời được câu áp dụng → `done`
   - Hiểu ý chính nhưng còn vấp → `learning`
   - Note cũ đã `done` mà giờ trả lời sai → `review`

Người học nói "bỏ qua kiểm tra" thì làm theo, nhưng ghi note với `status: learning`.

## Bước 4 — Ghi vào kho

Trước khi ghi, liệt kê cho người học những gì sắp tạo hoặc sửa (tên file, nhánh, liên kết) và chờ họ đồng ý.

**Note khái niệm mới** — một file cho mỗi khái niệm, copy từ `templates/_TEMPLATE-atomic-note.md`:

- Kiểm tra chưa có note trùng. Có rồi thì bổ sung note cũ.
- `branch` phải có trong `vaults.json` của topic. Cần nhánh mới hoặc môn mới thì đề xuất tên và thêm vào `vaults.json` sau khi họ đồng ý.
- `order` = số lớn nhất hiện có trong nhánh + 1.
- `prev` = những note thật sự cần biết trước (đã tồn tại).
- "💡 Ý chính": dùng lời người học đã nói ở bước 3, đã sửa chỗ sai.
- "🧩 Trực giác / Ví dụ": ví dụ lấy từ project của họ.
- "⚠️ Lỗi thường gặp": chính chỗ họ vừa nhầm, nếu có.
- "❓ Câu hỏi mở": điều họ còn thắc mắc mà buổi này chưa giải quyết.
- Bỏ mục nào không có nội dung thật. Không điền cho đủ khung.

**Note cũ** — cập nhật `status` theo bước 3, thêm `updated`, thêm liên kết tới note mới nếu có quan hệ thật.

**Thẻ project** — chưa có thì tạo từ `templates/_TEMPLATE-project.md`; có rồi thì thêm các note mới vào `related` (dạng `môn/slug`) và ghi một dòng vào phần cách làm hoặc bài học: buổi này giải quyết được gì.

## Bước 5 — Kiểm tra

```bash
cd app && npm test && node scripts/build-index.mjs
```

- Số note của topic trong dòng thống kê phải tăng đúng bằng số note vừa tạo.
- `dashboard.totals.broken` trong file index của topic không được tăng. Tăng thì sửa liên kết gãy trước khi báo xong.

## Bước 6 — Chốt buổi

Báo ngắn gọn:

- Note đã tạo và đã sửa, kèm trạng thái.
- Khái niệm nào còn `learning` hoặc `review` — đây là việc của buổi sau.
- 1–2 gợi ý học tiếp, lấy từ các note `todo`/`learning` mà tiền đề đã đủ.

Sau đó hỏi có push lên trang không. Chỉ khi họ đồng ý mới commit, push và chạy deploy theo
mục "Push và deploy" trong `CLAUDE.md`, rồi đưa link tới note mới.

## Các kiểu buổi khác

- **Chỉ ôn** ("ôn lại môn X", "kiểm tra tôi"): bỏ bước 2, lấy các note `learning`/`review` của môn đó, hỏi theo bước 3, cập nhật `status`.
- **Chỉ ghi** ("tôi vừa học xong X, ghi lại giúp"): vẫn làm bước 3 phần tự diễn đạt lại, vì "Ý chính" phải là lời của họ.
- **Rà project** ("project này còn thiếu note gì"): đọc code và thẻ project, liệt kê khái niệm đang dùng mà chưa có note, xếp theo thứ tự nên học; chưa tạo note nào cho tới khi học tới.
