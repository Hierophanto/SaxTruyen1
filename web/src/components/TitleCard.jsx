import StarRating from './StarRating.jsx';
import { timeAgo } from '../lib/time.js';

export const TYPE_LABEL = { comic: 'Truyện tranh', book: 'Truyện chữ' };
export const STATUS_LABEL = { reading: 'Đang đọc', plan: 'Dự định đọc', completed: 'Đã đọc xong', dropped: 'Bỏ dở' };

export function Cover({ title, className = 'cover' }) {
  return (
    <div className={className}>
      {title.cover_url
        ? <img src={title.cover_url} alt={`Bìa ${title.name}`} loading="lazy" />
        : <div className="no-cover" aria-label={`Chưa có bìa: ${title.name}`} />}
    </div>
  );
}

export default function TitleCard({ title }) {
  return (
    <article className="card">
      <a href={`#/title/${title.id}`}>
        <div className="card-cover">
          <Cover title={title} />
          <span className={`badge badge-${title.type}`}>{TYPE_LABEL[title.type]}</span>
        </div>
        <h3 className="card-title">{title.name}</h3>
        {title.latest_chapter != null && <p className="card-meta">Chương {title.latest_chapter} · {timeAgo(title.updated_at)}</p>}
        <StarRating value={title.avg_rating} />
      </a>
    </article>
  );
}
