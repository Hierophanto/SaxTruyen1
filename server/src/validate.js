// Returns the trimmed string if it's a string of 1..max chars, else null.
export function checkText(value, max) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  return s.length >= 1 && s.length <= max ? s : null;
}

export function isEmail(value) {
  return typeof value === 'string' && value.length <= 100 && /^[^\s@]+@[^\s@]+$/.test(value.trim());
}

// Positive integer id from a route param, else null.
export function parseId(value) {
  return /^[1-9]\d{0,9}$/.test(String(value)) ? Number(value) : null;
}
