import { useState } from 'react';

interface MediaFrameProps {
  src?: string;
  alt: string;
  title?: string;
  variant?: 'aurora' | 'prism' | 'constellation' | 'waveform';
  className?: string;
  imgClassName?: string;
}

const VARIANT_GRADIENTS = {
  aurora: 'from-[#161233] via-[#0F1B3A] to-[#081A2B]',
  prism: 'from-[#1B1238] via-[#13183A] to-[#0A2233]',
  constellation: 'from-[#0D142E] via-[#17163B] to-[#0B1C32]',
  waveform: 'from-[#121632] via-[#101E38] to-[#151232]',
};

export function MediaFrame({
  src,
  alt,
  title,
  variant = 'aurora',
  className = '',
  imgClassName = '',
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${VARIANT_GRADIENTS[variant]} flex items-center justify-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-55"
          viewBox="0 0 400 260"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`glow-${variant}`} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#7C5CFF" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#22D3EE" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#06070D" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="260" fill={`url(#glow-${variant})`} />
          <circle cx="200" cy="130" r="68" stroke="#7C5CFF" strokeOpacity="0.35" strokeWidth="1" />
          <circle cx="200" cy="130" r="108" stroke="#22D3EE" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="4 6" />
          <path d="M90 190L200 72L310 190H90Z" stroke="#3B82F6" strokeOpacity="0.3" strokeWidth="1.2" />
        </svg>
        <div className="relative z-10 text-center px-6">
          <p className="font-display text-sm font-medium text-[#E5EAFA]">
            {title || alt}
          </p>
          <p className="mt-1 text-xs text-[#8F9AB8]">Zynora Visual Blueprint</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0A0D1C] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${imgClassName}`}
      />
    </div>
  );
}
