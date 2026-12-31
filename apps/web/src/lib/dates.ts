/** "hoy", "ayer", "hace 5 días"… and a plain date from a month back. */
export function formatRelativeDay(iso: string) {
  const date = new Date(iso);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days < 30) {
    return new Intl.RelativeTimeFormat("es", { numeric: "auto" }).format(-Math.max(days, 0), "day");
  }
  return `el ${date.toLocaleDateString("es", { year: "numeric", month: "short", day: "numeric" })}`;
}
