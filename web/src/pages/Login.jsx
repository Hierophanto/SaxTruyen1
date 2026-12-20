import { useState } from 'react';
import { api } from '../lib/api.js';

export default function Login({ setUser }) {
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const { user } = await api('/api/auth/login', {
        method: 'POST',
        body: { username: f.get('username'), password: f.get('password') },
      });
      setUser(user);
      location.hash = '#/';
    } catch (err) {
      setError(err.status === 401 ? 'Sai tên đăng nhập hoặc mật khẩu' : err.message);
    }
  }

  return (
    <section className="auth">
      <h1>Đăng nhập</h1>
      <form className="form" onSubmit={submit}>
        <label>Tên đăng nhập<input name="username" required autoComplete="username" /></label>
        <label>Mật khẩu<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary">Đăng nhập</button>
        <p className="muted">Chưa có tài khoản? <a href="#/register">Đăng ký</a></p>
      </form>
    </section>
  );
}
