// "3 giờ trước"-style relative time in Vietnamese. Future dates (clock skew) count as "vừa xong".
const STEPS = [
  [365 * 86400, 'năm'],
  [30 * 86400, 'tháng'],
  [86400, 'ngày'],
  [3600, 'giờ'],
  [60, 'phút'],
];

export function timeAgo(date, now = Date.now()) {
  const seconds = (now - new Date(date).getTime()) / 1000;
  for (const [size, unit] of STEPS) if (seconds >= size) return `${Math.floor(seconds / size)} ${unit} trước`;
  return 'vừa xong';
}
