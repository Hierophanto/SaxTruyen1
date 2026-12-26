import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Avatar } from '../components/Header.jsx';

const STATS = [
  ['chapters_read', 'Chương đã đọc'],
  ['titles_read', 'Truyện đã đọc'],
  ['comic_chapters', 'Chương truyện tranh'],
  ['book_chapters', 'Chương truyện chữ'],
  ['reading', 'Đang đọc'],
  ['plan', 'Dự định đọc'],
  ['completed', 'Đã đọc xong'],
  ['dropped', 'Bỏ dở'],
  ['ratings', 'Đánh giá'],
  ['comments', 'Bình luận'],
];

const Stat = ({ label, value }) => <div className="stat"><span className="muted">{label}</span><b>{value}</b></div>;

// The logged-in user's page: picture, reading numbers, password.
export default function Profile({ user, setUser }) {
  const [stats, setStats] = useState(null);
  const [avatarMsg, setAvatarMsg] = useState('');
  const [pwMsg, setPwMsg] = useState(null); // [className, text]

  useEffect(() => {
    if (user) api('/api/stats').then(setStats).catch(() => {});
  }, [user?.id]);

  if (user === undefined) return <p className="muted">Đang tải...</p>;
  if (!user) {
    return (
      <section className="empty-page">
        <h1>Hồ sơ</h1>
        <p className="muted">Đăng nhập để xem hồ sơ và thống kê đọc truyện.</p>
        <a href="#/login" className="btn btn-primary">Đăng nhập</a>
      </section>
    );
  }

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = ''; // the same file can be picked again
    if (!file) return;
    setAvatarMsg('Đang tải ảnh lên...');
    try {
      const res = await fetch('/api/auth/avatar', { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(res.status === 413 ? 'Ảnh quá lớn (tối đa 10 MB)' : 'Chỉ nhận ảnh JPEG, PNG, WebP hoặc GIF');
      setUser({ ...user, avatar_url: data.avatar_url });
      setAvatarMsg('');
    } catch (err) {
      setAvatarMsg(err instanceof TypeError ? 'Không kết nối được máy chủ' : err.message);
    }
  }

  async function removeAvatar() {
    try {
      await api('/api/auth/avatar', { method: 'DELETE' });
      setUser({ ...user, avatar_url: '' });
    } catch (err) {
      setAvatarMsg(err.message);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    if (f.get('password') !== f.get('confirm')) return setPwMsg(['error', 'Mật khẩu nhập lại không khớp']);
    try {
      await api('/api/auth/password', { method: 'PUT', body: { current: f.get('current'), password: f.get('password') } });
      form.reset();
      setPwMsg(['success', 'Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.']);
    } catch (err) {
      setPwMsg(['error', err.message === 'Wrong current password' ? 'Mật khẩu hiện tại không đúng' : err.message]);
    }
  }

  return (
    <section className="profile">
      <div className="profile-head">
        <Avatar user={user} />
        <div>
          <h1>{user.username}</h1>
          <p className="muted">
            {user.role === 'admin' ? 'Quản trị viên' : 'Thành viên'}
            {stats && ` · tham gia ${new Date(stats.joined).toLocaleDateString('vi-VN')}`}
          </p>
          <div className="detail-actions">
            <label className="btn btn-ghost btn-sm">
              Đổi ảnh đại diện
              <input id="avatar-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={upload} />
            </label>
            {user.avatar_url && <button className="btn btn-ghost btn-sm" onClick={removeAvatar}>Xóa ảnh</button>}
          </div>
          {avatarMsg && <p className="muted">{avatarMsg}</p>}
        </div>
      </div>

      <h2 className="section-title">Thống kê đọc truyện</h2>
      {stats ? (
        <>
          <div className="stat-cards">
            {STATS.map(([key, label]) => <Stat key={key} label={label} value={stats[key]} />)}
          </div>
          {stats.avg_stars !== null && <p className="muted">Điểm trung bình bạn chấm: <b>{stats.avg_stars}</b> / 5 ★</p>}
        </>
      ) : <p className="muted">Đang tải...</p>}

      <h2 className="section-title">Đổi mật khẩu</h2>
      <form className="form password-form" onSubmit={changePassword}>
        <label>Mật khẩu hiện tại<input name="current" type="password" required autoComplete="current-password" /></label>
        <label>Mật khẩu mới<input name="password" type="password" required minLength={6} autoComplete="new-password" /></label>
        <label>Nhập lại mật khẩu mới<input name="confirm" type="password" required minLength={6} autoComplete="new-password" /></label>
        {pwMsg && <p className={pwMsg[0]}>{pwMsg[1]}</p>}
        <button className="btn btn-primary">Đổi mật khẩu</button>
      </form>
    </section>
  );
}
