import type { ReactNode } from "react";

export interface TipRow {
  label: string;
  value: string;
  color?: string;
}

/** Small presentational tooltip shared by every chart. */
export function Tip({ title, rows }: { title: ReactNode; rows: TipRow[] }) {
  return (
    <div className="tooltip" role="status">
      <div className="t-title">{title}</div>
      {rows.map((r) => (
        <div className="t-row" key={r.label}>
          <span>
            {r.color && <i className="swatch" style={{ background: r.color }} />}
            {r.label}
          </span>
          <strong>{r.value}</strong>
        </div>
      ))}
    </div>
  );
}
