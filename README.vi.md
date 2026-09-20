# OpenCode Run Groups

Giữ **câu hỏi và kết quả cuối** ở ngoài; gom thinking, lời cập nhật giữa chừng và tool vào một nhóm Run có thể mở/thu gọn.

Fork cộng đồng từ [opencode-fold-tools 0.1.1](https://github.com/ningzimu/opencode-fold-tools), lấy cảm hứng cách Pi trình bày tổng quan. [English](README.md).

```text
Câu hỏi của bạn

▸ ✓ Run (9 calls · 8 turns) · bash ×7 · task ×2
  took 2m14s · tok ↑5.3k ↓9.1k R1.9M · $0.052
  model provider/model-name · subagents 2 calls · 2 sessions

Câu trả lời cuối
```

Số liệu trên chỉ để minh hoạ. Header dùng màu trạng thái, dòng thống kê/model dùng chữ dịu hơn theo theme.

## Cài đặt

Đã kiểm trên **OpenCode 1.18.29**. Cần Git và Node.js 22 trở lên.

```sh
git clone --branch v0.3.1 https://github.com/nguyenngothuong/opencode-run-groups.git
cd opencode-run-groups
npm ci --ignore-scripts
npm run install:plugin
```

Thoát rồi mở lại OpenCode. Giữ thư mục vừa clone vì OpenCode nạp trực tiếp file ở đó. Chưa publish npm.

Bộ cài sao lưu cấu hình, giữ comment JSONC và các thiết lập khác; tự thay entry npm `opencode-fold-tools` bằng fork này. Nếu bản gốc được cài bằng đường dẫn local, hoặc có plugin sửa tool khác như `opencode-fold-diffs`, hãy gỡ/tắt entry đó trước, tránh chạy trùng.

Chọn file cấu hình riêng: thêm `-- --config /duong-dan/tui.jsonc` vào lệnh cài/gỡ. Nếu có cả tui.json và tui.jsonc, phải chọn rõ file.

## Hỗ trợ OpenCode v2 (0.4.0)

Một checkout phục vụ cả hai thế hệ TUI:

- **v1** (1.18.x): giữ nguyên — loader đọc `index.js` qua file URL trong `tui.json`.
- **v2** (>= 2.0.7): entrypoint mới `tui.js`. v2 resolve plugin theo *thư mục* và đòi TUI entry là `tui.js`, nên đăng ký thư mục (không phải `index.js`) trong `~/.config/opencode/cli.json`:

```json
{ "plugins": ["file:///duong-dan-tuyet-doi/toi/opencode-run-groups"] }
```

API TUI plugin của v2 không có slot cho timeline hội thoại nên trải nghiệm fold-inline của v1 không tái lập được bên v2. Bản v2 giữ phần giá trị đọc: lệnh slash `/runs` (có trong palette Ctrl+P, nhóm *Run groups*) liệt kê mọi run của session hiện tại — calls, turns, thời lượng, tokens, cache, chi phí — và xem chi tiết tool của từng run. Run được tính từ message v2 (câu hỏi `user` → các lượt `assistant` → tool calls).

Nếu `cli.json` còn entry cũ `file://…/index.js` từ thời pre-2.0, thay bằng dạng thư mục ở trên; v2 bỏ qua entry cũ một cách âm thầm.

## Cách dùng

- Click **Run**: mở/thu gọn toàn bộ quá trình xử lý.
- Click **tool bên trong**: xem output/diff.
- **Ctrl+O**: mở/thu gọn tất cả nhóm; không tự bung mọi output.
- Lệnh plugin **Xem tất cả tool** là đường dự phòng khi một tool không khớp được hàng trong giao diện.

`calls` là số tool; `turns` là số message assistant của lượt, gồm cả kết quả cuối. ↑/↓ là token input/output; R/W là cache read/write; think là reasoning riêng. Model và token/chi phí lấy từ lượt chính; không cộng usage session con. Subagents đếm tool `task` và session con có ID, không suy đoán agent chạy qua shell.

Plugin không đổi model, nội dung session hoặc việc thực thi tool.

## Giới hạn và kiểm tra

Plugin phụ thuộc cấu trúc giao diện nội bộ OpenCode. Chưa cam kết các phiên bản/terminal khác.

11 test tự động pass; đã kiểm thao tác TUI bằng dữ liệu giả và bản sao riêng của một session. Khi đóng/mở/đóng, cả 8 khối kết quả đã tải đều giữ hiển thị; vẫn còn một dòng thinking ở đầu phần lịch sử chưa tải đủ/thiếu vị trí neo. Trong lúc chờ khối kết quả xuất hiện, phần tiến trình đã thu gọn giữ nguyên, nội dung mới chưa nhận diện vẫn hiện. Khi assistant có lỗi, plugin khôi phục nội dung gốc để kiểm tra. Không chứa transcript cá nhân trong repo.

Bản 0.3.1 xử lý thu gọn trước khi tính bố cục, gom sự kiện trong cùng frame và không bật/tắt lại text đã ẩn. Phép thử PTY trên OpenCode 1.18.29 chèn 40 đoạn text mô phỏng streaming: bản 0.3.0 đẩy cả 40 đoạn ra terminal trước khi thu gọn; bản 0.3.1 không đẩy đoạn nào ra khi đang đóng nhóm. Đây là kiểm tra render, không phải phép đo tốc độ model.

Chưa đo bộ nhớ dài hạn hoặc công bố số tăng tốc cho bản gom cả lượt. Output đã bị OpenCode compact/cắt bớt không thể khôi phục.

Kiểm tra: `npm run check`. Test dùng dữ liệu giả, không gọi API model.

## Gỡ

```sh
npm run uninstall:plugin
```

Khởi động lại OpenCode. Có thể quay về bản gốc bằng `opencode plugin opencode-fold-tools@0.1.1 -g`. Nếu đã di chuyển/xoá checkout, xoá file URL cũ trong mảng plugin của TUI.

MIT; giữ đầy đủ credit ningzimu và Tanner Bruhn trong [LICENSE](LICENSE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
