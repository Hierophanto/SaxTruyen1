import { useState } from 'react';
import { api } from '../lib/api.js';
import StarRating from './StarRating.jsx';

export default function CommentSection({ titleId, user, comments, onPosted }) {
  const [rating, setRating] = useState(5);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setSending(true);
    setError('');
    try {
      await api(`/api/titles/${titleId}/comments`, {
        method: 'POST',
        body: { name: f.get('name'), email: f.get('email'), content: f.get('content'), rating },
      });
      form.content.value = '';
      setRating(5);
      onPosted();
    } catch (err) {
      setError(err.status === 401 ? 'Phiên đăng nhập đã hết, hãy đăng nhập lại' : err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="comments">
      {user ? (
        <form className="form comment-form" onSubmit={submit}>
          <div className="form-row">
            <label>Tên<input name="name" required maxLength={100} defaultValue={user.username} /></label>
            <label>Email<input name="email" type="email" required maxLength={100} defaultValue={user.email} /></label>
          </div>
          <label>Bình luận<textarea name="content" required maxLength={2000} placeholder="Bạn nghĩ gì về truyện này?" /></label>
          <div className="form-actions">
            <StarRating value={rating} onChange={setRating} />
            <button className="btn btn-primary" disabled={sending}>Gửi bình luận</button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      ) : (
        <p className="login-hint"><a href="#/login" className="btn btn-primary">Đăng nhập để bình luận</a></p>
      )}

      {comments.length === 0 && <p className="muted">Chưa có bình luận nào.</p>}
      {comments.map((c) => (
        <article key={c.id} className="comment">
          <span className="avatar">{c.name[0].toUpperCase()}</span>
          <div>
            <p className="comment-meta">
              <b>{c.name}</b> <StarRating value={c.rating} />
              <time className="muted" dateTime={c.created_at}>{new Date(c.created_at).toLocaleString('vi-VN')}</time>
            </p>
            <p className="comment-body">{c.content}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
