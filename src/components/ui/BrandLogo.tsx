interface BrandLogoProps {
  variant?: 'header' | 'mobile' | 'footer' | 'admin';
  className?: string;
}

function LotusOrnament({ className = 'w-6 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 22"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 2C16.2 6.8 15.2 11.4 18 16.5C20.8 11.4 19.8 6.8 18 2Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 16.5C13.5 14.8 10.6 10.6 10 6C13.6 7.4 16 11.2 18 16.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 16.5C22.5 14.8 25.4 10.6 26 6C22.4 7.4 20 11.2 18 16.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 16.5C12.2 17.4 7.2 15.2 4.5 11.2C8.8 11.4 13.6 13.2 18 16.5Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M18 16.5C23.8 17.4 28.8 15.2 31.5 11.2C27.2 11.4 22.4 13.2 18 16.5Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="19.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function DiamondOrnament({ className = 'w-2.5 h-2.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 0.5L7.6 4.4L11.5 6L7.6 7.6L6 11.5L4.4 7.6L0.5 6L4.4 4.4L6 0.5Z" fill="currentColor" />
    </svg>
  );
}

export function BrandLogo({ variant = 'header', className = '' }: BrandLogoProps) {
  if (variant === 'admin') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <LotusOrnament className="w-8 h-5 text-gold-light mb-1" />
        <span className="font-serif text-[26px] font-medium tracking-[0.22em] leading-none text-gold-light pl-[0.22em]">
          AHRA
        </span>
        <span className="mt-1 font-sans text-[9px] tracking-[0.34em] uppercase text-gold-light/85 pl-[0.34em]">
          FASHION
        </span>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <LotusOrnament className="w-6 h-3.5 text-gold-light/90 mb-0.5" />
        <span className="font-serif text-[30px] font-medium tracking-[0.18em] leading-none text-cream pl-[0.18em]">
          AHRA
        </span>
        <div className="mt-1 flex items-center gap-1.5 text-gold-light/90">
          <span className="w-3.5 h-px bg-gold/60" aria-hidden="true" />
          <span className="font-sans text-[8.5px] font-normal tracking-[0.26em] uppercase whitespace-nowrap">
            FASHION | JEWELS
          </span>
          <span className="w-3.5 h-px bg-gold/60" aria-hidden="true" />
        </div>
        <DiamondOrnament className="w-2 h-2 text-gold/80 mt-0.5" />
      </div>
    );
  }

  if (variant === 'mobile') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <span className="font-serif text-[24px] font-semibold tracking-[0.16em] leading-none text-espresso pl-[0.16em]">
          AHRA
        </span>
        <span className="mt-0.5 font-sans text-[7.5px] font-bold tracking-[0.22em] uppercase text-espresso/80 whitespace-nowrap">
          FASHION | JEWELS
        </span>
        <DiamondOrnament className="w-2 h-2 text-gold mt-0.5" />
      </div>
    );
  }

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <span className="font-serif text-[34px] font-semibold tracking-[0.16em] leading-none text-espresso pl-[0.16em]">
        AHRA
      </span>
      <span className="mt-0.5 font-sans text-[9px] font-bold tracking-[0.26em] uppercase text-espresso/85 whitespace-nowrap pl-[0.26em]">
        FASHION | JEWELS
      </span>
      <DiamondOrnament className="w-2.5 h-2.5 text-gold mt-0.5" />
    </div>
  );
}
