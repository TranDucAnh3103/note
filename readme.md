# 📓 MemoStack — Không gian ghi chú, mã nguồn, tri thức & AI

> **MemoStack** là ứng dụng web / PWA ghi chú cá nhân và làm việc nhóm gọn nhẹ, tối ưu cho cả **Mobile, Tablet và Desktop**. Không chỉ dừng ở văn bản thuần túy, MemoStack giúp bạn viết Markdown, lưu mã nguồn có highlight, vẽ sơ đồ, chèn công thức toán học, liên kết tri thức hai chiều, nhờ AI tự động sắp xếp, chia sẻ ghi chú tương tác không cần đăng nhập và làm việc cả khi ngoại tuyến.

---

## ✨ Bạn có thể làm gì với MemoStack? (Từ A tới Z)

### 1. 📝 Soạn thảo đa định dạng: Markdown, Code, Công thức & Sơ đồ
- **3 chế độ nội dung linh hoạt:** Chuyển đổi mượt giữa **Markdown**, **Mã nguồn (Code)** và **Văn bản thuần** ngay trên tiêu đề cửa sổ soạn thảo.
- **Khung soạn 3 góc nhìn:** Chọn chế độ **Soạn**, **Xem trước** hoặc **Chia đôi** để vừa gõ vừa kiểm tra kết quả hiển thị tức thì.
- **Hiển thị Code Block chuyên sâu:** Tự động tô màu cú pháp đa ngôn ngữ (`TypeScript`, `Python`, `Go`, `Rust`, `SQL`, `Bash`, `HTML/CSS`, `Docker`, `YAML`...), hỗ trợ phím `Tab` / `Shift+Tab` thụt lề, bật/tắt **số dòng**, bật/tắt **xuống dòng tự động (Wrap)** và sao chép nhanh 1 chạm.
- **Công thức Toán học & Sơ đồ Mermaid:**
  - Viết công thức LaTeX inline (`$E=mc^2$`) hoặc dạng khối (`$$...$$`) hiển thị sắc nét bằng KaTeX.
  - Vẽ flowchart, sequence diagram, state diagram... bằng khối ```` ```mermaid ````, hỗ trợ chuyển giữa sơ đồ / mã nguồn, **phóng to toàn màn hình** và tải xuống file **`.svg`**.
- **Callout & Checklist:** Hỗ trợ các khung nhấn mạnh (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`), bảng biểu GFM và danh sách việc cần làm.
- **Vòng tròn Donut chọn màu 360° & Tự động lưu:** Chọn màu nền pastel dịu mắt cho từng ghi chú qua vòng xoay màu 360°, tự động lưu nháp khi đang chỉnh sửa (tuỳ chỉnh thời gian từ 30 giây trở lên).

### 2. 🎯 Giao diện Mobile gọn sạch & Vòng chọn Donut (Radial Donut Menu)
- **Mọi thanh nút luôn gọn 1 hàng:** Dù trên điện thoại màn hình nhỏ, máy tính bảng hay máy tính bàn, các thanh công cụ luôn giữ đúng **1 hàng ngay ngắn**, không bị vỡ dòng hay chen chúc icon.
- **Thao tác Donut mượt mà (`Hover` hoặc `Ấn đè & Kéo`):**
  - Trên **Desktop**: Rê chuột (`hover`) qua icon để mở vòng chọn Donut.
  - Trên **Mobile / Cảm ứng**: **Ấn giữ & trượt ngón tay** tới lát chức năng rồi thả ra để chọn ngay, hoặc chạm để mở chọn từng mục.
  - **Các cụm chức năng được gom gọn vào Donut:**
    - **Kiểu xem (1 icon):** Chuyển đổi nhanh giữa `Lưới`, `Chi tiết`, `Nhỏ gọn` và `Bảng`.
    - **Sắp xếp (1 icon):** `Mới nhất`, `Cũ nhất`, `Cập nhật gần đây`, `Tên A → Z`, `Tên Z → A`.
    - **Nút `+` ở thanh dưới Mobile:** Chạm nhanh để tạo ghi chú mới; nhấn giữ để mở Donut chọn `Tạo mới`, `Từ mẫu`, `Dán nhanh AI` hoặc `Nhập file`.
    - **Header & Thanh thao tác:** Gom `Bảng lệnh (Ctrl+K)`, `Mẫu`, `Nhập file`, `Đổi Sáng/Tối` (trên Mobile Header); gom `Chọn nhiều`, `AI`, `Đổi tên/Xóa thẻ`, `Chia sẻ & Góp ý`, `Hiển thị đọc sách` và `Thanh thao tác hàng loạt`.

### 3. 📖 Chế độ đọc chuyên sâu (Reader Pro) & Liên kết Tri thức
- **Mục lục tự động (TOC):** Tự động trích xuất tiêu đề `H1`–`H3` thành thanh mục lục bám theo trang đọc giúp nhảy nhanh tới đúng phần cần xem.
- **Tick Checklist trực tiếp:** Đánh dấu hoàn thành các ô `- [ ]` ngay trong màn hình xem chi tiết mà không cần mở trình chỉnh sửa.
- **Chế độ đọc tập trung (Zen Mode):** Ẩn toàn bộ thanh điều hướng để tập trung đọc nội dung trên khổ giấy thoáng đãng (nhấn `Esc` để thoát).
- **Liên kết hai chiều `[[Wiki-links]]` & `Backlinks`:**
  - Gõ `[[` khi đang viết để hiện gợi ý tên các ghi chú khác và chèn nhanh `[[Tên ghi chú]]`.
  - Bấm trực tiếp vào thẻ `[[...]]` khi đọc để nhảy sang ghi chú liên quan (hoặc mở sẵn khung tạo ghi chú mới nếu chưa tồn tại).
  - Xem danh sách các ghi chú đang trỏ về ghi chú hiện tại ngay ở mục **Liên kết trỏ tới đây**.
- **Thư viện Mẫu ghi chú (Templates):** Có sẵn 6 mẫu thông dụng (Biên bản họp, Báo cáo lỗi, Tài liệu kiến trúc kèm Mermaid, Checklist triển khai, Nhật ký tuần...) và cho phép **Lưu ghi chú hiện tại thành mẫu cá nhân**.
- **Lịch sử phiên bản (Revision History):** Tự động lưu tối đa 15 phiên bản gần nhất khi bạn sửa nội dung/tiêu đề, hỗ trợ **xem so sánh từng dòng (diff)** và **khôi phục lại bản cũ** bất cứ lúc nào.

### 4. 📂 Tổ chức khoa học, Tìm kiếm & Bảng lệnh nhanh `Ctrl+K`
- **Thư mục & Thẻ thông minh:** Tạo thư mục với màu sắc và icon riêng; gắn nhiều thẻ `#tag`, gợi ý thẻ có sẵn, đổi tên hoặc xóa thẻ đồng loạt.
- **4 chế độ hiển thị & Chọn nhiều hàng loạt:** Chuyển giữa dạng thẻ lưới, danh sách chi tiết, danh sách nhỏ gọn hoặc bảng dữ liệu; bật **Chọn nhiều** để chuyển thư mục, gắn thẻ, lưu trữ hoặc đưa nhiều ghi chú vào thùng rác cùng lúc.
- **Ghim & Lưu trữ:** Ghim ghi chú quan trọng lên đầu danh sách hoặc đưa vào mục Lưu trữ để giữ không gian chính luôn gọn.
- **Tìm kiếm nổi bật & Bảng lệnh nhanh (`Ctrl+K` / `Cmd+K`):** Tìm nhanh tiêu đề/nội dung có tô sáng từ khóa, hoặc mở Command Palette (`Ctrl+K`) từ bất kỳ đâu để nhảy tới ghi chú, thư mục, thẻ và chạy nhanh mọi thao tác bằng bàn phím.
- **Thống kê trực quan:** Theo dõi tổng số ghi chú, phân bố theo tháng, phân loại định dạng (`Markdown`, `Code`, `Thuần`), số thư mục và thẻ phổ biến.

### 5. 🤖 Trợ lý AI tích hợp sâu (Hỗ trợ 9Router tự host & Cloud)
- **Tùy chọn nguồn AI theo từng tài khoản:** Trong **Cài đặt → Cấu hình AI**, bạn có thể dùng **9Router mặc định của Server**, kết nối tới **9Router cá nhân tự host trên máy** hoặc **9Router Cloud** với danh sách model tự khám phá.
- **Chat hỏi đáp theo kho ghi chú:** Chatbot nổi trả lời câu hỏi dựa trên ngữ cảnh toàn bộ ghi chú và thư mục của chính bạn.
- **Dán nhanh AI (Smart Capture):** Dán một đoạn văn bản lộn xộn bất kỳ để AI tự đặt tiêu đề, chuẩn hóa Markdown/Code/Sơ đồ, chọn thư mục và gắn thẻ phù hợp chỉ trong 1 bước.
- **Gợi ý & Format ngay lúc soạn:** Bấm **AI Gợi ý** để điền tiêu đề, thẻ và đề xuất thư mục (kể cả đề xuất tạo thư mục mới), hoặc **AI Format** để trình bày lại nội dung sạch đẹp.
- **AI Tự sắp xếp toàn bộ kho ghi chú:** Phân tích các ghi chú chưa gọn để đề xuất phân loại thư mục, gắn thẻ hoặc gộp nhóm chủ đề tương đồng — kèm nút **Hoàn tác (Undo)** nếu muốn quay lại.
- **Trợ lý AI trong trang đọc:** Tóm tắt ghi chú, giải thích code, tối ưu & review code, chuyển đoạn mô tả thành sơ đồ Mermaid, trích xuất danh sách checklist công việc, hoặc tóm tắt toàn bộ góp ý trên ghi chú đang chia sẻ.

### 6. 🔗 Chia sẻ công khai, Góp ý theo vị trí & Thông báo
- **Chia sẻ bằng đường dẫn (`/s/:token`) không cần đăng nhập:**
  - Bật/tắt chia sẻ bất cứ lúc nào, tùy chọn quyền **Chỉ xem** hoặc **Xem & Góp ý/Đánh giá**.
  - Bảo vệ liên kết bằng **mật khẩu riêng** và đặt **thời hạn tự hết hiệu lực**.
- **Góp ý neo đúng vị trí:**
  - Người xem có thể **bôi đen đoạn văn bản** để bình luận gắn kèm trích dẫn (`text-quote`) hoặc bật **Ghim vị trí** để cắm ghim (Pin) tại đúng tọa độ hoặc dòng code trên ghi chú, đồng thời **đánh giá sao (1–5⭐)** và thả **cảm xúc**.
  - Chủ sở hữu ghi chú có thể trả lời dạng luồng (reply), đánh dấu **Đã giải quyết** hoặc xóa góp ý.
- **Trung tâm Thông báo (Notification Bell):** Nhận thông báo ngay trên thanh Header mỗi khi có người bình luận, trả lời, đánh giá hoặc thả cảm xúc ở liên kết chia sẻ — bấm vào để mở thẳng ghi chú và cuộn tới đúng bình luận đó.

### 7. 🗑️ Thùng rác an toàn 30 ngày, Xuất dữ liệu & Offline PWA
- **Thùng rác có thời hạn 30 ngày & Undo/Redo:** Ghi chú bị xóa nằm trong Thùng rác và tự dọn sạch sau 30 ngày; hỗ trợ khôi phục hàng loạt và **Hoàn tác (`Ctrl+Z`) / Làm lại (`Ctrl+Y`)** ngay cả sau khi bấm xóa vĩnh viễn hoặc dọn sạch thùng rác.
- **Nhập & Xuất đa định dạng + Sao lưu `.zip`:**
  - Nhập trực tiếp file `.txt`, `.md` (giữ frontmatter) hoặc file mã nguồn (`.ts`, `.py`, `.sql`, `Dockerfile`...).
  - Xuất từng ghi chú sang **TXT**, **Markdown (`.md`)**, **HTML độc lập**, hoặc **In / Xuất PDF**.
  - Tải về **toàn bộ kho dữ liệu dạng file nén `.zip`** giữ nguyên cấu trúc thư mục và tên tiếng Việt UTF-8 trong **Cài đặt**.
- **Offline-First PWA:** Cài đặt MemoStack lên màn hình chính điện thoại/máy tính; xem danh sách ghi chú đã lưu bộ nhớ đệm và tiếp tục tạo/sửa ngay cả khi mất mạng — mọi thay đổi được xếp hàng và tự động đồng bộ lại ngay khi có Internet.

### 8. 🔐 Tài khoản, Song ngữ, Theme & Phím tắt
- **Đăng nhập linh hoạt:** Tài khoản Email/Mật khẩu (duy trì phiên đến 30 ngày) hoặc đăng nhập/liên kết nhanh bằng **Google**, đi kèm trang quản trị người dùng cho Admin.
- **Cá nhân hóa trọn vẹn:** Giao diện Sáng / Tối, song ngữ **Tiếng Việt / English**, bật/tắt các tính năng hiển thị và **tùy biến từng phím tắt** trong Cài đặt.

---

## 🛠️ Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Zustand, TanStack Query, React Markdown (`remark-gfm`, `remark-math`, `rehype-highlight`, `rehype-katex`), Mermaid, IndexedDB Offline Queue.
- **Backend:** Node.js, Express.js, Mongoose (MongoDB), Supabase PostgreSQL (`pgvector` cho tìm kiếm ngữ nghĩa), JWT + Google Auth, PKZIP thuần Node (`zlib`), Helmet / Rate Limit / Sanitize.
- **AI Engine:** `NineRouterProvider` (hỗ trợ self-hosted server, 9Router local, 9Router Cloud, Grok / OpenRouter embeddings).

---

## 📦 Cài đặt & Chạy nhanh

### Yêu cầu
- Node.js 18+ (khuyên dùng Node 20/22)
- MongoDB (Atlas hoặc local)
- *(Tuỳ chọn cho Vector Search & AI)* PostgreSQL + `pgvector` (Supabase) và API 9Router / OpenRouter

### 1. Chạy Local
```bash
git clone https://github.com/TranDucAnh3103/note.git
cd note
```

**Backend (`server/`):**
```bash
cd server
npm install
# Tạo file .env (tham khảo .env.example hoặc .env.homeserver.example)
npm test
npm run dev
```

**Frontend (`client/`):**
```bash
cd ../client
npm install
# Tạo file .env với VITE_API_URL=http://localhost:5000/api
npm run build
npm run dev
```

Mở trình duyệt tại `http://localhost:5173` (hoặc chạy `start.bat` ở thư mục gốc trên Windows).

### 2. Chạy bằng Docker Compose (Homeserver / VPS)
Tham khảo cấu hình sẵn trong [docker-compose.yml](./docker-compose.yml) và mẫu biến môi trường [.env.homeserver.example](./.env.homeserver.example) (bao gồm `NINEROUTER_BASE_URL`, `NINEROUTER_API_KEY`, `NINEROUTER_MODEL`, `NINEROUTER_FAST_MODEL`).

---

## 🔐 Backup & Khôi phục Dữ liệu (Homeserver)
Xem hướng dẫn khôi phục MongoDB (`noteapp`) từ Windows (`--key-stdin`, không lưu Private Key lên VPS) và khôi phục nhanh qua Discord OTP tại [docs/encrypted-gdrive-mongo-backup.md](./docs/encrypted-gdrive-mongo-backup.md).

## 📄 License
MIT License — Tự do sử dụng cho học tập và phát triển cá nhân.

## 👨‍💻 Author
Developed with ❤️ by **TranDucAnh3103**
