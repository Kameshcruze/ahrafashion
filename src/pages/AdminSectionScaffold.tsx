interface AdminSectionScaffoldProps {
  title: string;
  subtitle: string;
}

export function AdminSectionScaffold({ title, subtitle }: AdminSectionScaffoldProps) {
  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-[6px] p-6 sm:p-8 shadow-[var(--shadow-card)]">
        <h2 className="font-serif text-3xl font-semibold text-espresso">{title}</h2>
        <p className="mt-2 text-sm text-muted max-w-2xl leading-relaxed">{subtitle}</p>

        {/* Status Token Preview matching design1.4 */}
        <div className="mt-6 pt-6 border-t border-border flex flex-wrap items-center gap-3 text-xs">
          <span className="text-muted font-bold mr-1">Order Status Tokens:</span>
          <span className="px-3 py-1 rounded-[4px] bg-status-processing-bg text-status-processing-text font-bold">
            Processing
          </span>
          <span className="px-3 py-1 rounded-[4px] bg-status-shipped-bg text-status-shipped-text font-bold">
            Shipped
          </span>
          <span className="px-3 py-1 rounded-[4px] bg-success/15 text-success font-bold">
            Delivered
          </span>
          <span className="px-3 py-1 rounded-[4px] bg-error/15 text-error font-bold">
            Low Stock Alert
          </span>
        </div>
      </div>
    </div>
  );
}
