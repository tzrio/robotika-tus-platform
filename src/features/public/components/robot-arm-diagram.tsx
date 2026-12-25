/** Decorative technical schematic of a 3-DOF arm. Purely illustrative (aria-hidden). */
export function RobotArmDiagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 400" className={className} aria-hidden fill="none" fontFamily="var(--font-mono)">
      {/* ground + base */}
      <line x1="30" y1="352" x2="450" y2="352" stroke="rgb(255 255 255 / .35)" strokeWidth="1.5" />
      {Array.from({ length: 22 }).map((_, i) => (
        <line key={i} x1={36 + i * 19} y1="352" x2={26 + i * 19} y2="364" stroke="rgb(255 255 255 / .18)" />
      ))}
      <rect x="150" y="326" width="120" height="26" stroke="rgb(255 255 255 / .55)" strokeWidth="1.5" />
      <rect x="182" y="304" width="56" height="22" stroke="rgb(255 255 255 / .55)" strokeWidth="1.5" />

      {/* links */}
      <g strokeLinecap="round">
        <line x1="210" y1="296" x2="168" y2="196" stroke="rgb(255 255 255 / .6)" strokeWidth="22" />
        <line x1="210" y1="296" x2="168" y2="196" stroke="#0f1113" strokeWidth="19" />
        <line x1="168" y1="196" x2="296" y2="118" stroke="rgb(255 255 255 / .6)" strokeWidth="18" />
        <line x1="168" y1="196" x2="296" y2="118" stroke="#0f1113" strokeWidth="15" />
        <line x1="296" y1="118" x2="392" y2="150" stroke="rgb(255 255 255 / .6)" strokeWidth="14" />
        <line x1="296" y1="118" x2="392" y2="150" stroke="#0f1113" strokeWidth="11" />
      </g>

      {/* gripper */}
      <path d="M392 150l22-6m-22 6 18 14" stroke="rgb(255 255 255 / .8)" strokeWidth="2" strokeLinecap="round" />

      {/* joints */}
      <circle cx="210" cy="296" r="13" fill="#0f1113" stroke="#fff" strokeWidth="2" />
      <circle cx="168" cy="196" r="12" fill="#0f1113" stroke="#fff" strokeWidth="2" />
      <circle cx="296" cy="118" r="11" fill="#c8281e" stroke="#fff" strokeWidth="2" />
      <circle cx="392" cy="150" r="7" fill="#0f1113" stroke="#fff" strokeWidth="2" />

      {/* angle arc at J2 */}
      <path d="M168 150a46 46 0 0 1 36 12" stroke="#dc3b30" strokeWidth="1.5" strokeDasharray="3 3" />

      {/* target crosshair */}
      <g stroke="#dc3b30" strokeWidth="1.5">
        <circle cx="428" cy="214" r="12" strokeDasharray="3 3" />
        <line x1="428" y1="194" x2="428" y2="234" />
        <line x1="408" y1="214" x2="448" y2="214" />
      </g>
      <path d="M396 158Q420 180 428 202" stroke="#dc3b30" strokeWidth="1" strokeDasharray="2 4" />

      {/* dimension lines */}
      <g stroke="rgb(255 255 255 / .35)" strokeWidth="1">
        <line x1="96" y1="196" x2="96" y2="296" />
        <line x1="90" y1="196" x2="102" y2="196" />
        <line x1="90" y1="296" x2="102" y2="296" />
        <line x1="296" y1="86" x2="168" y2="164" strokeDasharray="4 3" />
      </g>

      {/* labels */}
      <g fill="rgb(255 255 255 / .6)" fontSize="10" letterSpacing="1">
        <text x="40" y="250">
          L1 = 120
        </text>
        <text x="206" y="318" dy="22" textAnchor="middle" fill="rgb(255 255 255 / .35)">
          J1 BASE
        </text>
        <text x="110" y="180">
          J2 SHOULDER
        </text>
        <text x="262" y="96">
          J3 ELBOW
        </text>
        <text x="372" y="262">
          TARGET
        </text>
        <text x="30" y="30" fill="rgb(255 255 255 / .35)">
          FIG. 01 — 3-DOF MANIPULATOR
        </text>
        <text x="30" y="46" fill="rgb(255 255 255 / .35)">
          SCALE 1:4 · ALL DIMS IN MM
        </text>
        <text x="226" y="172" fill="#dc3b30">
          θ₂
        </text>
      </g>
    </svg>
  );
}
