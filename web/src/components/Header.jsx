import { useState } from 'react';
import { api } from '../lib/api.js';

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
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
          <SearchIcon />
          <input type="search" placeholder="Tìm truyện..." aria-label="Tìm truyện" value={search} onChange={onSearch} />
        </label>
        <div className="user-area">
          {user ? (
            <>
              <span className="avatar" title={user.username}>{user.username[0].toUpperCase()}</span>
              <span className="username">{user.username}</span>
              <button className="btn btn-ghost" onClick={logout}>Đăng xuất</button>
            </>
          ) : (
            <>
              <a href="#/login" className="btn btn-primary">Đăng nhập</a>
              <a href="#/register" className="btn btn-ghost hide-mobile">Đăng ký</a>
            </>
          )}
        </div>
      </header>

      <div className={`backdrop${open ? ' open' : ''}`} onClick={close} />
      <nav id="sidemenu" className={`sidemenu${open ? ' open' : ''}`} onClick={(e) => e.target.closest('a') && close()}>
        <p className="side-label">Khám phá</p>
        <a href="#/">🏠 Trang chủ</a>
        <a href="#/?type=comic">🖼️ Truyện tranh</a>
        <a href="#/?type=book">📖 Truyện chữ</a>
        <p className="side-label">SaxTruyen</p>
        <a href="#/about">ℹ️ Giới thiệu</a>
        {user?.role === 'admin' && <a href="#/admin">⚙️ Quản trị</a>}
        {!user && <a href="#/register">✍️ Đăng ký</a>}
      </nav>
    </>
  );
}
