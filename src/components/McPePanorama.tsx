export function McPePanorama() {
  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden bg-[#5d923a] select-none pointer-events-none"
      aria-hidden="true"
    >
      {/* Slowly panning pre-blurred voxel landscape matching classic PE title screen */}
      <div className="absolute inset-y-0 left-0 w-[142%] h-full animate-mc-panorama">
        <svg
          viewBox="0 0 1440 720"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full block"
        >
          <defs>
            <linearGradient id="mcSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9ec2ff" />
              <stop offset="55%" stopColor="#c4dcff" />
              <stop offset="100%" stopColor="#d8e7ff" />
            </linearGradient>
            <linearGradient id="mcLakeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4856ce" />
              <stop offset="45%" stopColor="#3c44b8" />
              <stop offset="100%" stopColor="#2e3199" />
            </linearGradient>
            <linearGradient id="mcGrassGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#72894a" />
              <stop offset="35%" stopColor="#587e2d" />
              <stop offset="100%" stopColor="#3f631c" />
            </linearGradient>
            <linearGradient id="mcSandGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cfc59a" />
              <stop offset="55%" stopColor="#9e956d" />
              <stop offset="100%" stopColor="#787250" />
            </linearGradient>
            <filter id="mcSoftBlur" x="-6%" y="-6%" width="112%" height="112%">
              <feGaussianBlur stdDeviation="5.5" />
            </filter>
          </defs>

          <g filter="url(#mcSoftBlur)">
            {/* Bright sky */}
            <rect x="-20" y="-20" width="1480" height="330" fill="url(#mcSkyGrad)" />

            {/* Soft distant clouds */}
            <g fill="#eff4ff" opacity="0.72">
              <ellipse cx="140" cy="110" rx="150" ry="38" />
              <ellipse cx="620" cy="90" rx="190" ry="42" />
              <ellipse cx="1090" cy="105" rx="180" ry="48" />
              <ellipse cx="1320" cy="155" rx="130" ry="34" />
            </g>

            {/* Far horizon mountains */}
            <path
              d="M-20,305 L80,255 L210,248 L360,262 L520,258 L690,275 L860,262 L1060,235 L1250,244 L1460,255 L1460,380 L-20,380 Z"
              fill="#6f6e59"
            />
            <path
              d="M-20,290 L130,242 L265,244 L415,274 L580,278 L720,296 L940,268 L1130,242 L1340,258 L1460,280 L1460,360 L-20,360 Z"
              fill="#5d6346"
              opacity="0.82"
            />

            {/* Main green voxel valley base */}
            <rect x="-20" y="310" width="1480" height="430" fill="url(#mcGrassGrad)" />

            {/* Left voxel hills & grass plateau */}
            <path
              d="M-20,335 L120,310 L290,320 L380,355 L190,415 L-20,425 Z"
              fill="#6e7648"
            />
            <path
              d="M-20,490 L125,455 L265,485 L370,560 L210,645 L-20,660 Z"
              fill="#5d8c2f"
            />

            {/* Classic diagonal blue lake cutting across the landscape */}
            <path
              d="M-20,335 L290,335 L420,375 L255,445 L145,515 L25,585 L-20,565 Z"
              fill="url(#mcLakeGrad)"
            />
            <path
              d="M720,340 L900,325 L1030,365 L1230,455 L1460,520 L1460,600 L1180,525 L940,420 L740,390 Z"
              fill="url(#mcLakeGrad)"
              opacity="0.92"
            />
            {/* Secondary river bend in center-left foreground */}
            <path
              d="M-20,420 L160,380 L300,415 L235,510 L75,620 L-20,645 Z"
              fill="#3d49c2"
              opacity="0.88"
            />

            {/* Lush grassy islands / foreground hills */}
            <path
              d="M120,520 Q350,435 580,475 Q800,465 980,555 L1240,680 L1240,740 L-20,740 L-20,610 Z"
              fill="#4e7a24"
            />
            <path
              d="M210,595 Q440,515 690,545 Q890,565 1120,670 L1460,740 L-20,740 L-20,660 Z"
              fill="#5b8b2e"
              opacity="0.8"
            />
            <path
              d="M42,462 L185,432 L255,456 L220,498 L90,535 L22,505 Z"
              fill="#628c33"
            />

            {/* Terraced sandy shoreline on right side (matching MCPE right hill) */}
            <path
              d="M840,295 L1120,255 L1460,275 L1460,525 L1210,495 L980,410 L820,340 Z"
              fill="url(#mcSandGrad)"
            />
            {/* Subtle dark voxel ledge bands on right hill */}
            <g fill="#5b5740" opacity="0.52">
              <rect x="860" y="325" width="160" height="14" rx="4" />
              <rect x="920" y="362" width="190" height="16" rx="4" />
              <rect x="980" y="400" width="210" height="14" rx="4" />
              <rect x="1150" y="310" width="180" height="14" rx="4" />
              <rect x="1220" y="352" width="200" height="16" rx="4" />
            </g>

            {/* Distant green tree silhouettes */}
            <g fill="#3a5920" opacity="0.72">
              <rect x="145" y="292" width="26" height="22" rx="4" />
              <rect x="275" y="298" width="28" height="24" rx="4" />
              <rect x="985" y="248" width="32" height="28" rx="4" />
              <rect x="1032" y="256" width="24" height="22" rx="4" />
              <rect x="468" y="308" width="26" height="20" rx="4" />
            </g>

            {/* Subtle warm grass highlight patches */}
            <g fill="#7fa83d" opacity="0.34">
              <ellipse cx="520" cy="610" rx="140" ry="42" />
              <ellipse cx="890" cy="640" rx="170" ry="46" />
              <ellipse cx="260" cy="670" rx="120" ry="38" />
            </g>

            {/* Atmospheric mist band at horizon */}
            <rect x="-20" y="245" width="1480" height="72" fill="#d8e7ff" opacity="0.22" />
          </g>
        </svg>
      </div>
      {/* Subtle dark vignette at bottom edges for crisp copyright/version contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(16,24,40,0.08) 0%, rgba(16,24,40,0) 35%, rgba(0,0,0,0.14) 78%, rgba(0,0,0,0.42) 100%)',
        }}
      />
    </div>
  );
}
