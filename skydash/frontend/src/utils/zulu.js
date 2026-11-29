// Zulu (UTC) time formatting. Anything labelled "Z" must be rendered in UTC,
// not in the viewer's local zone, so mission reports and timelines agree.
const p2 = (n) => String(n).padStart(2, '0');

function toDate(value) {
  if (value == null || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function zuluDate(value) {
  const d = toDate(value);
  return d ? `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}` : '----------';
}
export function zuluHM(value) {
  const d = toDate(value);
  return d ? `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}` : '--:--';
}
export function zuluHMS(value) {
  const d = toDate(value);
  return d ? `${zuluHM(d)}:${p2(d.getUTCSeconds())}` : '--:--:--';
}
export function zuluDateTime(value) {
  return `${zuluDate(value)} ${zuluHM(value)}`;
}
export function zuluIso(value) {
  return `${zuluDate(value)}T${zuluHMS(value)}`;
}
