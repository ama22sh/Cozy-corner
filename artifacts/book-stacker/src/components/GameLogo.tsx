/**
 * The Cozy Corner emblem for the main menu: one golden book — a polished
 * gold cover with bronze engraving, a ruby medallion, gilded page edges and
 * a red satin ribbon. It floats softly with a gentle
 * tilt above a breathing shadow; light sweeps across the cover, the ribbon
 * sways, a warm halo pulses and tiny sparkles drift up around it.
 * All motion is CSS (index.css, `logo-*`) and stops for reduced motion.
 */
export function GameLogo({ size = 128 }: { size?: number }) {
  // Cover outline (front face, slightly in perspective).
  const cover = "M46 26 Q46 20 52 20 L118 24 Q124 24.5 124 31 L124 141 Q124 147.5 118 148 L52 152 Q46 152 46 146 Z";
  return (
    <svg
      viewBox="0 0 170 190"
      width={size}
      height={(size * 190) / 170}
      className="overflow-visible"
      role="img"
      aria-label="Cozy Corner"
      data-testid="game-logo"
    >
      <defs>
        <radialGradient id="lg-halo" cx="0.5" cy="0.45" r="0.5">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#ffb85c" stopOpacity="0.15" />
          <stop offset="1" stopColor="#ffb85c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lg-leather" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1bd" />
          <stop offset="0.25" stopColor="#f0c862" />
          <stop offset="0.55" stopColor="#c99432" />
          <stop offset="0.8" stopColor="#e7b94e" />
          <stop offset="1" stopColor="#8a5d12" />
        </linearGradient>
        {/* Bronze engraving on the gold cover */}
        <linearGradient id="lg-bronze" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a5d12" />
          <stop offset="1" stopColor="#5a3a07" />
        </linearGradient>
        <radialGradient id="lg-sheen" cx="0.3" cy="0.2" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lg-spine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5e3d08" />
          <stop offset="0.5" stopColor="#b8862a" />
          <stop offset="1" stopColor="#6b470b" />
        </linearGradient>
        <linearGradient id="lg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.35" stopColor="#e8bd5a" />
          <stop offset="0.65" stopColor="#b5832a" />
          <stop offset="1" stopColor="#f6d888" />
        </linearGradient>
        <linearGradient id="lg-pages" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="1" stopColor="#e7d3a6" />
        </linearGradient>
        <linearGradient id="lg-ribbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7a1f2a" />
          <stop offset="0.5" stopColor="#c0393f" />
          <stop offset="1" stopColor="#5e1420" />
        </linearGradient>
        <linearGradient id="lg-streak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="lg-cover">
          <path d={cover} />
        </clipPath>
      </defs>

      {/* Warm halo */}
      <ellipse className="logo-glow" cx="85" cy="88" rx="82" ry="84" fill="url(#lg-halo)" />

      {/* Soft shadow that breathes with the float */}
      <ellipse className="logo-shadow" cx="85" cy="176" rx="42" ry="6" fill="#000" opacity="0.35" />

      {/* The book: floats and tilts as one */}
      <g className="logo-book">
        {/* page block, seen past the cover's right and bottom edges */}
        <path d="M118 26 L130 32 L130 144 L118 150 Z" fill="url(#lg-pages)" stroke="#c9a868" strokeWidth="0.6" />
        {[36, 46, 56, 66, 76, 86, 96, 106, 116, 126, 136].map((y) => (
          <line key={y} x1="119" y1={y} x2="129.5" y2={y + 1.8} stroke="#d8bf8a" strokeWidth="0.5" />
        ))}
        {/* gilded page edge */}
        <path d="M118 150 L130 144 L130 146.5 L119 152.5 Z" fill="url(#lg-gold)" />
        <path d="M130 32 L130 144" stroke="url(#lg-gold)" strokeWidth="1.6" />

        {/* back cover peeking behind */}
        <path d="M121 28 L133 34 L133 147 L121 154 Z" fill="#6b470b" opacity="0.9" />

        {/* spine on the left */}
        <path d="M38 30 Q38 22 46 20 L46 152 Q38 150 38 142 Z" fill="url(#lg-spine)" />
        <path d="M38.5 48 L46 47" stroke="url(#lg-gold)" strokeWidth="2" />
        <path d="M38.5 126 L46 127" stroke="url(#lg-gold)" strokeWidth="2" />

        {/* front cover */}
        <path d={cover} fill="url(#lg-leather)" stroke="#5a3a07" strokeWidth="1" />
        <path d={cover} fill="url(#lg-sheen)" />

        {/* gold foil frame */}
        <path
          d="M55 33 L115 36 L115 136 L55 139 Z"
          fill="none"
          stroke="url(#lg-bronze)"
          strokeWidth="1.6"
        />
        <path d="M59 37.5 L111 40 L111 132 L59 134.5 Z" fill="none" stroke="url(#lg-bronze)" strokeWidth="0.7" opacity="0.8" />
        {/* corner flourishes */}
        {[
          [55, 33, 1, 1],
          [115, 36, -1, 1],
          [115, 136, -1, -1],
          [55, 139, 1, -1],
        ].map(([x, y, sx, sy], i) => (
          <path
            key={i}
            d={`M${x} ${y} q${8 * sx} ${1 * sy} ${10 * sx} ${10 * sy} q${-6 * sx} ${-1 * sy} ${-10 * sx} ${-10 * sy} Z`}
            fill="url(#lg-bronze)"
          />
        ))}

        {/* central emblem: crescent moon and star in a gold medallion */}
        <circle cx="85" cy="82" r="20" fill="#6e1a26" stroke="url(#lg-bronze)" strokeWidth="2.4" />
        <circle cx="85" cy="82" r="16.5" fill="none" stroke="url(#lg-gold)" strokeWidth="0.6" strokeDasharray="1.5 2.2" />
        <path d="M80 70 a12 12 0 1 0 10 21 a9.5 9.5 0 1 1 -10 -21 Z" fill="url(#lg-gold)" />
        <path
          className="logo-twinkle"
          d="M93 73 L94.3 76.7 L98 78 L94.3 79.3 L93 83 L91.7 79.3 L88 78 L91.7 76.7 Z"
          fill="#fff3c4"
        />

        {/* title plate lines */}
        <path d="M66 112 L104 113" stroke="url(#lg-bronze)" strokeWidth="1.4" />
        <path d="M71 119 L99 120" stroke="url(#lg-bronze)" strokeWidth="0.9" opacity="0.8" />

        {/* light sweeping across the cover */}
        <g clipPath="url(#lg-cover)">
          <rect className="logo-shine" x="-40" y="0" width="34" height="190" fill="url(#lg-streak)" />
        </g>

        {/* satin ribbon bookmark hanging from the pages */}
        <g className="logo-ribbon">
          <path d="M104 150 L104 172 L108 167 L112 172 L112 149 Z" fill="url(#lg-ribbon)" stroke="#3f0d18" strokeWidth="0.5" />
        </g>
      </g>

      {/* Tiny sparkles drifting up around the book */}
      {[
        [26, 120, 4, 1],
        [146, 96, 3.5, 2],
        [32, 52, 3, 3],
        [142, 150, 3, 4],
        [150, 40, 2.6, 5],
      ].map(([x, y, r, d]) => (
        <path
          key={d}
          className={`logo-sparkle logo-d${d}`}
          d={`M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`}
          fill="#ffe7a0"
        />
      ))}
    </svg>
  );
}
