import { useState } from 'react';
import { api } from '../lib/api.js';

// Hand-drawn outline icons (24x24 grid, stroke = text color). No icon library.
const ICONS = {
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  home: <path d="M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5" />,
  comic: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="M21 15l-5-5-9 10" /></>,
  book: <path d="M12 6C10 4.5 7 4 3 4v15c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v15" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  admin: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
  register: <><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6" /></>,
  library: <path d="M6 3h12v18l-6-4-6 4z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5" /></>,
  logout: <path d="M9 4H5v16h4M15 8l4 4-4 4M19 12H9" />,
  random: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01" /></>,
  history: <><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" /><path d="M3.5 3.5v5h5M12 7.5V12l3 2" /></>,
};

const Icon = ({ name, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

export default function Header({ user, setUser, search, setSearch }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  async function logout() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    location.hash = '#/';
  }

  async function randomTitle() {
    try {
      const open = location.hash.match(/^#\/title\/(\d+)/)?.[1]; // never "random" back to the title already open
      const { id } = await api(`/api/titles/random${open ? `?not=${open}` : ''}`);
      location.hash = `#/title/${id}`;
    } catch {
      // no titles yet: nothing to open
    }
  }

  function onSearch(e) {
    setSearch(e.target.value);
    if (!['', '#', '#/'].includes(location.hash.split('?')[0])) location.hash = '#/';
  }

  return (
    <>
      <header className="topbar">
        <button className="icon-btn menu-btn" aria-label="Mở menu" aria-expanded={open} aria-controls="sidemenu" onClick={() => setOpen(!open)}>
          ☰
        </button>
        <a href="#/" className="logo">Sax<span>Truyen</span></a>
        <label className="search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="Tìm truyện..." aria-label="Tìm truyện" value={search} onChange={onSearch} />
        </label>
        {/* Native popover: outside click and Esc close it, no JS state needed. */}
        <button className="account-btn" popoverTarget="account-menu" aria-label="Tài khoản">
          {user ? <span className="avatar">{user.username[0].toUpperCase()}</span> : <Icon name="user" size={22} />}
        </button>
        <div id="account-menu" popover="auto" className="account-menu" onClick={(e) => e.target.closest('a, button') && e.currentTarget.hidePopover()}>
          {user ? (
            <>
              <div className="account-head">
                <span className="avatar">{user.username[0].toUpperCase()}</span>
                <span><b>{user.username}</b><span className="muted">{user.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}</span></span>
              </div>
              <a href="#/library"><Icon name="library" />Thư viện</a>
              <a href="#/history"><Icon name="history" />Lịch sử đọc</a>
              {user.role === 'admin' && <a href="#/admin"><Icon name="admin" />Quản trị</a>}
              <button onClick={logout}><Icon name="logout" />Đăng xuất</button>
            </>
          ) : (
            <>
              <a href="#/login" className="btn btn-primary">Đăng nhập</a>
              <a href="#/register" className="btn btn-ghost">Đăng ký</a>
            </>
          )}
        </div>
      </header>

      <div className={`backdrop${open ? ' open' : ''}`} onClick={close} />
      <nav id="sidemenu" className={`sidemenu${open ? ' open' : ''}`} onClick={(e) => e.target.closest('a, button') && close()}>
        <p className="side-label">Khám phá</p>
        <a href="#/"><Icon name="home" />Trang chủ</a>
        <a href="#/?type=comic"><Icon name="comic" />Truyện tranh</a>
        <a href="#/?type=book"><Icon name="book" />Truyện chữ</a>
        <a href="#/library"><Icon name="library" />Thư viện</a>
        <a href="#/history"><Icon name="history" />Lịch sử</a>
        <button onClick={randomTitle}><Icon name="random" />Ngẫu nhiên</button>
        <p className="side-label">SaxTruyen</p>
        <a href="#/about"><Icon name="info" />Giới thiệu</a>
        {user?.role === 'admin' && <a href="#/admin"><Icon name="admin" />Quản trị</a>}
        {!user && <a href="#/register"><Icon name="register" />Đăng ký</a>}
      </nav>
    </>
  );
}
