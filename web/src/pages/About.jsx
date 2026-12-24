import { useState } from 'react';
import { api } from '../lib/api.js';

export default function About() {
  const [status, setStatus] = useState({ ok: false, error: '' });

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await api('/api/contact', {
        method: 'POST',
        body: { name: f.get('name'), email: f.get('email'), message: f.get('message') },
      });
      form.reset();
      setStatus({ ok: true, error: '' });
    } catch (err) {
      setStatus({ ok: false, error: err.message });
    }
  }

  return (
    <div className="about">
      <section className="about-intro">
        <p className="kicker">Giới thiệu</p>
        <h1>Về SaxTruyen</h1>
        <p>
          SaxTruyen là nơi đọc truyện tranh và truyện chữ trực tuyến miễn phí. Bạn có thể đọc từng chương,
          đánh giá và bình luận về những bộ truyện mình yêu thích, cùng chia sẻ cảm nhận với cộng đồng.
        </p>
        <p className="muted">Dự án bài tập lớn môn Lập trình Web.</p>

        <h2 className="section-title">Thông tin liên hệ</h2>
        <ul className="contact-info">
          <li>Email: <a href="mailto:lienhe@saxtruyen.local">lienhe@saxtruyen.local</a></li>
          <li>Điện thoại: 0123 456 789</li>
          <li>Địa chỉ: Hà Nội, Việt Nam</li>
        </ul>
      </section>

      <section className="about-form">
        <h2>Gửi ý kiến</h2>
        <form className="form" onSubmit={submit}>
          <label>Họ tên<input name="name" required maxLength={100} autoComplete="name" /></label>
          <label>Email<input name="email" type="email" required maxLength={100} autoComplete="email" /></label>
          <label>Nội dung<textarea name="message" required maxLength={2000} placeholder="Góp ý, báo lỗi, đề xuất truyện..." /></label>
          {status.ok && <p className="success">Cảm ơn bạn đã góp ý!</p>}
          {status.error && <p className="error">{status.error}</p>}
          <button className="btn btn-primary">Gửi</button>
        </form>
      </section>
    </div>
  );
}
