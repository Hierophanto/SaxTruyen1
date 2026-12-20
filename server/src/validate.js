// Checks string fields against [min, max] length; trims them in place (missing = '').
// Returns an error message, or null when all fields are fine.
export function textError(body, rules) {
  for (const [field, [min, max]] of Object.entries(rules)) {
    const value = body[field] ?? '';
    if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
      return `${field} must be ${min}-${max} characters`;
    }
    body[field] = value.trim();
  }
  return null;
}

export const isEmail = (value) => /^[^\s@]+@[^\s@]+$/.test(value);

// Positive integer id from a route param, else null.
export const parseId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);
