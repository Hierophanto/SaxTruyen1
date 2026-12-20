export default function NotFound() {
  return (
    <section className="empty-page">
      <h1>Không tìm thấy trang</h1>
      <p className="muted">Trang bạn tìm không tồn tại hoặc đã bị xoá.</p>
      <a href="#/" className="btn btn-primary">Về trang chủ</a>
    </section>
  );
}
