import { api } from '../lib/api.js';
import Admin from '../pages/Admin.jsx';

const SECTIONS = [
  ['overview', '#/admin', 'Tổng quan'],
  ['titles', '#/admin/titles', 'Truyện'],
  ['upload', '#/admin/upload', 'Đăng truyện'],
  ['comments', '#/admin/comments', 'Bình luận'],
  ['contacts', '#/admin/contacts', 'Liên hệ'],
];

// The admin area has its own layout: no reader header, side menu or footer.
export default function AdminLayout({ user, setUser, section }) {
  const isAdmin = user?.role === 'admin';

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    location.hash = '#/';
  }

  return (
    <div className={`admin-shell${isAdmin ? '' : ' no-side'}`}>
      <header className="admin-top">
        <a href="#/admin" className="logo">Sax<span>Truyen</span> <small>Admin</small></a>
        <div className="admin-user">
          {user && <span className="username">{user.username}</span>}
          <a className="btn btn-ghost btn-sm" href="#/">Về trang đọc</a>
          {user && <button className="btn btn-ghost btn-sm" onClick={logout}>Đăng xuất</button>}
        </div>
      </header>

      {isAdmin && (
        <nav className="admin-side" aria-label="Mục quản trị">
          {SECTIONS.map(([key, href, label]) => (
            <a key={key} href={href} aria-current={section === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
      )}

      <main className="admin-main">
        {user === undefined ? <p className="muted">Đang tải...</p> : isAdmin ? <Admin section={section} /> : (
          <section className="empty-page">
            <h1>Bạn không có quyền truy cập</h1>
            <p className="muted">Trang này chỉ dành cho quản trị viên.</p>
            <a href="#/login" className="btn btn-primary">Đăng nhập</a>
          </section>
        )}
      </main>
    </div>
  );
}
