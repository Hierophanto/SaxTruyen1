// An average as star counts, rounded to the nearest half: 4.3 -> 4 full + 1 half. null = no ratings yet.
export function starParts(value) {
  if (value === null || value === undefined) return null;
  const halves = Math.round(value * 2);
  return { full: Math.floor(halves / 2), half: halves % 2, empty: 5 - Math.ceil(halves / 2) };
}
