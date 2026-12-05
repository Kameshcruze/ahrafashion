interface SectionHeadingProps {
  title: string;
  italic?: boolean;
  subtitle?: string;
  className?: string;
}

export function SectionHeading({
  title,
  italic = true,
  subtitle,
  className = '',
}: SectionHeadingProps) {
  return (
    <div className={`text-center ${className}`}>
      <div className="flex items-center justify-center gap-4 md:gap-6">
        <span className="h-px w-12 sm:w-20 md:w-28 bg-gradient-to-r from-transparent to-muted-light" aria-hidden="true" />
        <h2
          className={`font-serif text-[28px] md:text-[34px] font-medium text-espresso tracking-wide leading-tight ${
            italic ? 'italic' : ''
          }`}
        >
          {title}
        </h2>
        <span className="h-px w-12 sm:w-20 md:w-28 bg-gradient-to-l from-transparent to-muted-light" aria-hidden="true" />
      </div>
      {subtitle && (
        <p className="mt-2 text-sm text-muted max-w-xl mx-auto leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
}
