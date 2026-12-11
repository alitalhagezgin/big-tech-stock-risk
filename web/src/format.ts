export const pct = (v: number | null | undefined, digits = 1) =>
  v == null ? "–" : `${(v * 100).toFixed(digits)}%`;

export const num = (v: number | null | undefined, digits = 2) =>
  v == null ? "–" : v.toFixed(digits);

export const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`);

const dateFmt = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
export const longDate = (v: string | number) =>
  dateFmt.format(typeof v === "number" ? v : toTime(v.slice(0, 10)));

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
export const shortMonth = (t: number) => monthFmt.format(t);

/** Jan 1st of every year strictly inside [min, max], for clean time-axis ticks. */
export function yearTicks(min: number, max: number): number[] {
  const ticks: number[] = [];
  for (let y = new Date(min).getUTCFullYear() + 1; y <= new Date(max).getUTCFullYear(); y++) {
    ticks.push(Date.UTC(y, 0, 1));
  }
  return ticks;
}

export const yearLabel = (t: number) => String(new Date(t).getUTCFullYear());
