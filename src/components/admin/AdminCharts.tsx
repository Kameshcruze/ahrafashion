import { formatINR } from '../../utils/cart';

interface SalesPoint {
  label: string;
  revenue: number;
  orders: number;
}

export function SalesOverviewChart({ data }: { data: SalesPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-muted bg-cream/40 rounded-[6px] border border-border/60">
        No paid sales data recorded in this period yet.
      </div>
    );
  }

  const width = 620;
  const height = 220;
  const padX = 48;
  const padY = 24;
  const plotW = width - padX * 1.4;
  const plotH = height - padY * 2;
  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1000);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padX + plotW / 2
        : padX + (idx / (data.length - 1)) * plotW;
    const y = padY + plotH - (d.revenue / maxRevenue) * plotH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padY + plotH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 min-w-[320px]"
        role="img"
        aria-label="Sales Overview Line Chart"
      >
        <defs>
          <linearGradient id="ahraSalesArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-gold)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--color-gold)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {gridTicks.map((ratio) => {
          const y = padY + plotH - ratio * plotH;
          const val = Math.round(maxRevenue * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={padX + plotW}
                y2={y}
                stroke="var(--color-border)"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="var(--color-muted)"
              >
                {val >= 1000 ? `₹${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k` : `₹${val}`}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#ahraSalesArea)" />
        <path d={linePath} fill="none" stroke="var(--color-gold-dark)" strokeWidth="2.5" strokeLinejoin="round" />

        {points.map((p, idx) => (
          <g key={`${p.label}-${idx}`}>
            <circle cx={p.x} cy={p.y} r="4.2" fill="var(--color-card)" stroke="var(--color-primary)" strokeWidth="2">
              <title>
                {p.label}: {formatINR(p.revenue)} ({p.orders} orders)
              </title>
            </circle>
            {(data.length <= 8 || idx === 0 || idx === data.length - 1 || idx % Math.ceil(data.length / 6) === 0) && (
              <text
                x={p.x}
                y={height - 4}
                textAnchor="middle"
                fontSize="10"
                fill="var(--color-muted)"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

const DONUT_COLORS = [
  'var(--color-primary)',
  'var(--color-gold)',
  'var(--color-plum)',
  'var(--color-gold-dark)',
  'var(--color-muted)',
];

export function TopCategoriesDonutChart({
  data,
}: {
  data: Array<{ category: string; revenue: number }>;
}) {
  const total = data.reduce((sum, item) => sum + Number(item.revenue || 0), 0);

  if (data.length === 0 || total <= 0) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-muted bg-cream/40 rounded-[6px] border border-border/60">
        No category revenue yet.
      </div>
    );
  }

  const radius = 56;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label="Top Categories Donut Chart">
          {data.map((slice, idx) => {
            const fraction = slice.revenue / total;
            const dashLength = fraction * circumference;
            const dashOffset = -cumulative * circumference;
            cumulative += fraction;
            return (
              <circle
                key={slice.category}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
              >
                <title>
                  {slice.category}: {formatINR(slice.revenue)} ({Math.round(fraction * 100)}%)
                </title>
              </circle>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] uppercase tracking-wider text-muted font-bold">Total</span>
          <span className="text-xs font-bold text-espresso tabular-nums">{formatINR(total)}</span>
        </div>
      </div>

      <ul className="w-full space-y-2.5 text-xs">
        {data.map((slice, idx) => {
          const pct = Math.round((slice.revenue / total) * 100);
          return (
            <li key={slice.category} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-[3px] shrink-0"
                  style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  aria-hidden="true"
                />
                <span className="font-bold text-espresso truncate">{slice.category}</span>
              </span>
              <span className="text-muted tabular-nums shrink-0">
                {pct}% · <strong className="text-espresso">{formatINR(slice.revenue)}</strong>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
