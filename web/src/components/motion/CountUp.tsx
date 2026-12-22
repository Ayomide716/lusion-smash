/** A figure in the site's display type. Always shows its real value. */
export function CountUp({ value, className }: { value: string; className?: string }) {
  return <span className={`tabular-nums ${className ?? ""}`}>{value}</span>;
}
