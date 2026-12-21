import { useMemo } from 'react';

const SPLASH_TEXTS = [
  'Agora em tela deitada!',
  'Online super rápido!',
  'Dia 30 tem salário!',
  'Tente o chuveiro!',
  'Chame seus amigos!',
  'Construa sua cidade!',
  'Prateleiras cheias!',
  'Hora sincronizada!',
  'Bora dormir junto?',
  'Carregamento suave!',
];

interface McPeLogoProps {
  compact?: boolean;
  splashIndex?: number;
}

export function McPeLogo({ compact = false, splashIndex }: McPeLogoProps) {
  const splash = useMemo(() => {
    const idx =
      typeof splashIndex === 'number'
        ? Math.abs(splashIndex) % SPLASH_TEXTS.length
        : Math.floor(Math.random() * SPLASH_TEXTS.length);
    return SPLASH_TEXTS[idx];
  }, [splashIndex]);

  return (
    <div
      className={`relative flex flex-col items-center select-none pointer-events-none ${
        compact ? 'scale-90 sm:scale-95' : 'scale-100'
      }`}
    >
      {/* 3D cracked-stone block logo */}
      <svg
        viewBox="0 0 760 156"
        className={compact ? 'w-[300px] sm:w-[400px] h-auto drop-shadow-[0_6px_0_rgba(0,0,0,0.65)]' : 'w-[320px] sm:w-[460px] md:w-[540px] lg:w-[600px] h-auto drop-shadow-[0_7px_0_rgba(0,0,0,0.7)]'}
        role="img"
        aria-label="BlocoCraft Pocket Edition"
      >
        <defs>
          <linearGradient id="mcStoneFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d2d2d2" />
            <stop offset="48%" stopColor="#b0b0b0" />
            <stop offset="100%" stopColor="#8b8b8b" />
          </linearGradient>
          <linearGradient id="mcPlaqueFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9f9f9f" />
            <stop offset="100%" stopColor="#6c6c6c" />
          </linearGradient>
          <filter id="mcBevelShadow" x="-4%" y="-4%" width="108%" height="125%">
            <feOffset dx="0" dy="4" result="off" />
            <feFlood floodColor="#181818" floodOpacity="1" />
            <feComposite in2="off" operator="in" />
            <feMerge>
              <feMergeNode />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Extruded dark block shadow */}
        <g transform="translate(0, 12)">
          <text
            x="380"
            y="84"
            textAnchor="middle"
            fontFamily="'Silkscreen', 'Chakra Petch', monospace"
            fontWeight="700"
            fontSize="74"
            letterSpacing="2"
            fill="#242424"
            stroke="#0d0d0d"
            strokeWidth="12"
            strokeLinejoin="miter"
          >
            BLOCOCRAFT
          </text>
        </g>
        <g transform="translate(0, 7)">
          <text
            x="380"
            y="84"
            textAnchor="middle"
            fontFamily="'Silkscreen', 'Chakra Petch', monospace"
            fontWeight="700"
            fontSize="74"
            letterSpacing="2"
            fill="#3b3b3b"
            stroke="#111111"
            strokeWidth="10"
            strokeLinejoin="miter"
          >
            BLOCOCRAFT
          </text>
        </g>

        {/* Main cracked-stone face */}
        <text
          x="380"
          y="84"
          textAnchor="middle"
          fontFamily="'Silkscreen', 'Chakra Petch', monospace"
          fontWeight="700"
          fontSize="74"
          letterSpacing="2"
          fill="url(#mcStoneFace)"
          stroke="#151515"
          strokeWidth="6"
          strokeLinejoin="miter"
          paintOrder="stroke fill"
        >
          BLOCOCRAFT
        </text>

        {/* Subtle stone highlight line & cracks */}
        <g stroke="#2a2a2a" strokeWidth="2.2" fill="none" opacity="0.62">
          <path d="M126 30 L132 45 L125 56" />
          <path d="M222 50 L230 62 L226 76" />
          <path d="M352 28 L358 41 L349 52" />
          <path d="M472 34 L466 49 L474 63" />
          <path d="M588 46 L595 58 L589 72" />
          <path d="M640 28 L633 44" />
        </g>
        <g stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.38">
          <path d="M88 31 H120" />
          <path d="M250 31 H284" />
          <path d="M398 31 H434" />
          <path d="M530 31 H566" />
          <path d="M648 31 H680" />
        </g>

        {/* Pocket Edition Plaque */}
        <g transform="translate(216, 102)">
          <rect x="0" y="9" width="328" height="36" fill="#181818" />
          <rect x="0" y="0" width="328" height="37" fill="url(#mcPlaqueFace)" stroke="#0e0e0e" strokeWidth="4" />
          <line x1="4" y1="4" x2="324" y2="4" stroke="#d9d9d9" strokeWidth="2" opacity="0.65" />
          <line x1="4" y1="33" x2="324" y2="33" stroke="#363636" strokeWidth="2" opacity="0.8" />
          <path d="M52 2 L57 14 L51 22" stroke="#2f2f2f" strokeWidth="1.8" fill="none" opacity="0.55" />
          <path d="M276 15 L281 26 L274 34" stroke="#2f2f2f" strokeWidth="1.8" fill="none" opacity="0.55" />
          <text
            x="164"
            y="25"
            textAnchor="middle"
            fontFamily="'Silkscreen', monospace"
            fontWeight="700"
            fontSize="19"
            letterSpacing="1.6"
            fill="#1f1f1f"
            stroke="#d4d4d4"
            strokeWidth="0.6"
          >
            POCKET EDITION
          </text>
        </g>
      </svg>

      {/* Tilted yellow bouncing splash text */}
      <div
        className="animate-mc-splash font-pixel text-[#ffff00] font-bold tracking-tight whitespace-nowrap absolute -bottom-1 right-0 sm:right-2 text-[11px] sm:text-[13px] md:text-[15px]"
        style={{
          textShadow: '2px 2px 0px #3f3f00, 1px 1px 0px #000000',
        }}
      >
        {splash}
      </div>
    </div>
  );
}
