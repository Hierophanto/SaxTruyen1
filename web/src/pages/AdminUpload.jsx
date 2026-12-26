import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const IMAGES = 'image/jpeg,image/png,image/webp,image/gif';

// The file itself is the request body; the server answers with its url.
async function uploadImage(file) {
  let res;
  try {
    res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  } catch {
    throw new Error('Không kết nối được máy chủ');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${file.name}: ${data?.error ?? 'tải ảnh lên thất bại'}`);
  return data.url;
}

// New title in one form: details, cover file, and chapter 1 (page images for a comic, text for a book).
export default function AdminUpload() {
  const [tags, setTags] = useState([]);
  const [type, setType] = useState('comic');
  const [cover, setCover] = useState(null); // preview of the chosen cover
  const [pageCount, setPageCount] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { api('/api/tags').then(setTags).catch((e) => setError(e.message)); }, []);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!f.get('name').trim()) return setError('Nhập tên truyện');
    setError('');
    try {
      // Files first, so a failed upload leaves no half-made title behind.
      const coverFile = f.get('cover');
      setStatus('Đang tải ảnh bìa...');
      const cover_url = coverFile.size ? await uploadImage(coverFile) : '';
      // Pages go in file-name order, numbers counted as numbers: trang-2 before trang-10.
      const pages = f.getAll('pages').filter((p) => p.size).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const urls = [];
      for (const [i, p] of pages.entries()) {
        setStatus(`Đang tải trang ${i + 1}/${pages.length}...`);
        urls.push(await uploadImage(p));
      }
      const content = type === 'comic' ? urls.join('\n') : f.get('text').trim();

      setStatus('Đang lưu...');
      const { id } = await api('/api/titles', { method: 'POST', body: {
        type, name: f.get('name'), author: f.get('author'), description: f.get('description'), cover_url,
        tag_ids: f.getAll('tag_ids').map(Number),
      } });
      // Chapter 1 is optional: more chapters can be added later in "Truyện".
      if (content) {
        await api(`/api/titles/${id}/chapters`, { method: 'POST', body: {
          number: 1, name: f.get('chapter_name').trim() || 'Chương 1', language: f.get('language'), content,
        } });
      }
      location.hash = `#/title/${id}`;
    } catch (err) {
      setError(err.message);
    } finally {
      setStatus('');
    }
  }

  return (
    <>
      <div className="section-head"><h1>Đăng truyện</h1></div>
      <form className="form admin-form upload-form" onSubmit={submit}>
        <div className="form-row">
          <label>Loại
            <select name="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="comic">Truyện tranh</option>
              <option value="book">Truyện chữ</option>
            </select>
          </label>
          <label>Tên truyện<input name="name" required maxLength={200} /></label>
          <label>Tác giả<input name="author" maxLength={255} /></label>
        </div>
        <label>Mô tả<textarea name="description" maxLength={5000} rows={4} /></label>
        <fieldset className="tag-boxes">
          <legend>Thể loại</legend>
          {tags.map((tag) => (
            <label key={tag.id}><input type="checkbox" name="tag_ids" value={tag.id} />{tag.name}</label>
          ))}
        </fieldset>
        <label>Ảnh bìa
          <input type="file" name="cover" accept={IMAGES}
            onChange={(e) => setCover(e.target.files[0] ? URL.createObjectURL(e.target.files[0]) : null)} />
        </label>
        {cover && <img className="cover-preview" src={cover} alt="Ảnh bìa đã chọn" />}

        <h3>Chương 1 <span className="muted">(không bắt buộc)</span></h3>
        <div className="form-row">
          <label>Tên chương<input name="chapter_name" maxLength={200} placeholder="Chương 1" /></label>
          <label>Ngôn ngữ
            <select name="language" defaultValue="vi">
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        {type === 'comic' ? (
          <label>Ảnh các trang <span className="muted">(xếp theo tên tệp{pageCount ? `, đã chọn ${pageCount} ảnh` : ''})</span>
            <input type="file" name="pages" accept={IMAGES} multiple onChange={(e) => setPageCount(e.target.files.length)} />
          </label>
        ) : (
          <label>Nội dung<textarea name="text" rows={10} maxLength={1_000_000} placeholder="Cách đoạn bằng một dòng trống" /></label>
        )}

        {error && <p className="error">{error}</p>}
        <div className="form-actions">
          {status && <span className="muted">{status}</span>}
          <button className="btn btn-primary" disabled={!!status}>Đăng truyện</button>
        </div>
      </form>
    </>
  );
}
