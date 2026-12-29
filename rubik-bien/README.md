# Rubik Biển Xanh

Game giả lập khối Rubik 3x3 dạng 3D trên nền biển, có hải đồ bảy chặng dạy cách lắp.

Mở `index.html` bằng trình duyệt là chơi được, không cần cài đặt. Cần mạng để tải Three.js và phông chữ.

- **Hải đồ:** bảy đảo ứng với bảy chặng của cách giải theo tầng. Mỗi chặng có hướng dẫn, công thức, nút xem mẫu trên khối 3D và nút luyện riêng.
- **Thử thách:** Thuỷ triều, Vừa đủ lượt, Bịt mắt, Bão biển, Hải đăng, Kraken. Mỗi chế độ có ba mức Thường, Khó, Siêu khó.
- **Trợ giúp:** gợi ý từng bước, tự giải, nhập màu khối thật ở thẻ Mặt trải.

| Tệp | Nội dung |
| --- | --- |
| `js/cube.js` | Trạng thái khối, phép xoay, nhận diện chặng, bộ giải, kiểm tra khối nhập tay |
| `js/scene.js` | Cảnh biển và khối 3D (Three.js), thao tác kéo |
| `js/map.js` | Hải đồ, lời hướng dẫn, công thức |
| `js/app.js` | Luật chơi, giao diện, lưu trữ. Thông số từng thử thách nằm ở `MODES` đầu tệp |
| `js/audio.js` | Âm thanh |

Kiểm tra bộ giải: `node test/cube.test.js`
