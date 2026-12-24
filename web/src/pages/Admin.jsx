import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import AdminTitles from './AdminTitles.jsx';

const date = (s) => new Date(s).toLocaleString('vi-VN');

export default function Admin({ user }) {
  if (user === undefined) return <p className="muted">Đang tải...</p>;
  if (user?.role !== 'admin') {
    return (
      <section className="empty-page">
        <h1>Bạn không có quyền truy cập</h1>
        <p className="muted">Trang này chỉ dành cho quản trị viên.</p>
        <a href="#/login" className="btn btn-primary">Đăng nhập</a>
      </section>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [comments, setComments] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [error, setError] = useState('');

  const load = () =>
    Promise.all([api('/api/admin/stats'), api('/api/admin/comments'), api('/api/admin/contacts')])
      .then(([s, c, m]) => { setStats(s); setComments(c); setContacts(m); })
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  async function removeComment(id) {
    if (!confirm('Xoá bình luận này?')) return;
    await api(`/api/comments/${id}`, { method: 'DELETE' }).catch((e) => alert(e.message));
    load();
  }

  if (error) return <p className="error">{error}</p>;
  if (!stats) return <p className="muted">Đang tải...</p>;

  return (
    <div className="admin">
      <h1>Quản trị</h1>
      <nav className="admin-nav" aria-label="Mục quản trị">
        <a href="#stats" onClick={jump}>Thống kê</a>
        <a href="#titles" onClick={jump}>Truyện</a>
        <a href="#comments" onClick={jump}>Bình luận</a>
        <a href="#contacts" onClick={jump}>Liên hệ</a>
      </nav>

      <section id="stats">
        <div className="stat-cards">
          <Stat label="Lượt xem website" value={stats.views} />
          <Stat label="Truyện" value={stats.titles} />
          <Stat label="Người dùng" value={stats.users} />
          <Stat label="Bình luận" value={stats.comments} />
        </div>
        <h2 className="section-title">Xem nhiều nhất</h2>
        <ol className="top-list">
          {stats.top.map((t) => (
            <li key={t.id}><a href={`#/title/${t.id}`}>{t.name}</a><span className="muted">{t.views.toLocaleString('vi-VN')} lượt xem</span></li>
          ))}
        </ol>
      </section>

      <section id="titles">
        <AdminTitles onChange={load} />
      </section>

      <section id="comments">
        <h2 className="section-title">Bình luận ({comments.length})</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Truyện</th><th>Người gửi</th><th>Nội dung</th><th>Sao</th><th>Thời gian</th><th /></tr></thead>
            <tbody>
              {comments.map((c) => (
                <tr key={c.id}>
                  <td><a href={`#/title/${c.title_id}`}>{c.title_name}</a></td>
                  <td>{c.name}<br /><span className="muted">{c.email}</span></td>
                  <td className="cell-text">{c.content}</td>
                  <td>{c.rating}★</td>
                  <td className="nowrap">{date(c.created_at)}</td>
                  <td><button className="btn btn-danger btn-sm" onClick={() => removeComment(c.id)}>Xoá</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="contacts">
        <h2 className="section-title">Ý kiến liên hệ ({contacts.length})</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Họ tên</th><th>Email</th><th>Nội dung</th><th>Thời gian</th></tr></thead>
            <tbody>
              {contacts.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td><a href={`mailto:${m.email}`}>{m.email}</a></td>
                  <td className="cell-text">{m.message}</td>
                  <td className="nowrap">{date(m.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const Stat = ({ label, value }) => (
  <div className="stat"><span className="muted">{label}</span><b>{value.toLocaleString('vi-VN')}</b></div>
);

// In-page jump links must not change the hash (the hash is the router).
function jump(e) {
  e.preventDefault();
  document.getElementById(e.currentTarget.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth' });
}
