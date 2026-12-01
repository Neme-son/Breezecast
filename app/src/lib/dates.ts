/** The coming Saturday (today if it is Saturday), as a local YYYY-MM-DD date (not UTC, so late evenings don't slip a day). */
export function nextSabbath(from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
