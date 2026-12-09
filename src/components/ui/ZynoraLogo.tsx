interface ZynoraLogoProps {
  compact?: boolean;
  className?: string;
}

export function ZynoraLogo({ compact = false, className = '' }: ZynoraLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="zynoraFacetA" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C5CFF" />
            <stop offset="52%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <linearGradient id="zynoraFacetB" x1="28" y1="6" x2="6" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#7C5CFF" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M16 2.5L28 9.4V22.6L16 29.5L4 22.6V9.4L16 2.5Z"
          stroke="url(#zynoraFacetA)"
          strokeWidth="1.6"
          fill="#0C1022"
        />
        <path
          d="M10.5 11.2H21.5L11.2 20.8H21.5"
          stroke="url(#zynoraFacetA)"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="21.5" cy="11.2" r="1.7" fill="#22D3EE" />
        <path d="M16 2.5V8.2M16 23.8V29.5" stroke="url(#zynoraFacetB)" strokeWidth="1.1" />
      </svg>
      {!compact && (
        <span className="font-display text-[1.15rem] font-semibold tracking-tight text-white">
          Zynora
        </span>
      )}
    </span>
  );
}
