# Lumina Photobooth Studio

Ứng dụng web **Photobooth trực tuyến** thuần client (Static SPA), xử lý ảnh 100% trên trình duyệt bằng HTML5 Canvas & Web Audio API, tối ưu hóa cho **GitHub Pages**, hoạt động mượt mà trên cả **iOS Safari**, **Android Chrome** và **Laptop/Desktop**.

## Tính năng chính
- **6 Bố cục chuẩn tiệm Photobooth:** `1x4` Photo Strip (2×6 in), `2x2` Studio Grid (4×6 in), `2x3` & `2x4` Postcard, `1x1` Polaroid/Instax, `1x3` Cinema Strip.
- **19+ Mẫu khung thiết kế sẵn + Custom Frame:** Minimalist, Pastel Hàn Quốc, Y2K/Cyber, Retro Film (Kodak Gold, Fuji Superia, Ilford HP5 kèm lỗ đục phim), Kawaii, Lễ hội (Giáng Sinh, Sinh Nhật, Valentine) và chế độ tự chọn màu nền/gradient hoặc tải khung PNG trong suốt.
- **Studio Camera đa thiết bị:** Đổi Camera trước/sau & Webcam rời, lật gương, lưới bố cục 1/3, đèn Flash màn hình (Trắng/Ấm), đếm ngược (3s/5s/10s) kèm âm thanh màn trập tổng hợp bằng Web Audio API, chụp liên hoàn hoặc chụp lại từng ô, và chế độ **Tải ảnh lên** nếu không có camera.
- **12 Bộ lọc màu tương thích Safari iOS:** Xử lý trực tiếp trên `ImageData` pixel buffer (không phụ thuộc `ctx.filter`), kèm thanh trượt Cường độ, Độ mịn da, Độ sáng, Độ tương phản.
- **Trang trí hậu kỳ:** Sticker đa chủ đề (kéo thả, phóng to, xoay trên cả chuột và cảm ứng `PointerEvents`), Bút vẽ tay & Neon Glow, Chữ & Dấu thời gian kiểu máy film (`'26 12 04`).
- **Xuất ảnh 1 chạm:** Lưu file PNG độ phân giải cao (an toàn trong giới hạn bộ nhớ Canvas iOS Safari), hỗ trợ Web Share API (`Lưu vào Ảnh`), lưu từng ảnh gốc, và xuất **Live GIF** động từ khoảnh khắc trước khi bấm máy.

## Phát triển cục bộ (Local Development)

```bash
npm install
npm run dev
```

## Build & Deploy tự động lên GitHub Pages

1. Đẩy toàn bộ mã nguồn lên nhánh `main` của repository GitHub.
2. Vào **Settings → Pages** trên GitHub repository.
3. Ở mục **Build and deployment → Source**, chọn **GitHub Actions**.
4. Mỗi lần `git push` lên nhánh `main`, workflow `.github/workflows/deploy.yml` sẽ tự động chạy `npm ci && npm run build` và xuất bản thư mục `./dist` lên `https://<username>.github.io/<repo-name>/`.
