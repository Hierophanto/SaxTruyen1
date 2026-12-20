import { useState } from 'react';
import { api } from '../lib/api.js';

export default function Register({ setUser }) {
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { username: f.get('username'), email: f.get('email'), password: f.get('password') };
    try {
      await api('/api/auth/register', { method: 'POST', body });
      const { user } = await api('/api/auth/login', { method: 'POST', body });
      setUser(user);
      location.hash = '#/';
    } catch (err) {
      setError(err.status === 409 ? 'Tên đăng nhập đã tồn tại' : err.message);
    }
  }

  return (
    <section className="auth">
      <h1>Đăng ký</h1>
      <form className="form" onSubmit={submit}>
        <label>Tên đăng nhập<input name="username" required minLength={3} maxLength={50} autoComplete="username" /></label>
        <label>Email<input name="email" type="email" required maxLength={100} autoComplete="email" /></label>
        <label>Mật khẩu<input name="password" type="password" required minLength={6} autoComplete="new-password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary">Tạo tài khoản</button>
        <p className="muted">Đã có tài khoản? <a href="#/login">Đăng nhập</a></p>
      </form>
    </section>
  );
}
