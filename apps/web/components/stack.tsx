export function Stack() {
  return (
    <svg aria-hidden viewBox="0 0 560 460" className="w-full">
      <defs>
        <pattern id="grid" width="68" height="34" patternUnits="userSpaceOnUse">
          <path
            d="M0 17 34 0 68 17 34 34Z"
            fill="none"
            stroke="#9472fe"
            opacity=".26"
          />
        </pattern>
        <radialGradient id="fog">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="fade">
          <rect width="560" height="460" fill="url(#fog)" />
        </mask>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#bdabff" />
          <stop offset=".38" stopColor="#8264fa" />
          <stop offset="1" stopColor="#3d22aa" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#897bff" />
          <stop offset=".45" stopColor="#4824cb" />
          <stop offset=".5" stopColor="#beaaff" />
          <stop offset=".55" stopColor="#7352ff" />
          <stop offset="1" stopColor="#301595" />
        </linearGradient>
        <filter id="glow" x="-60%" y="-80%" width="220%" height="260%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <path
          id="tile"
          d="M113 162Q96 153 113 144L262 66Q280 57 298 66L447 144Q464 153 447 162L298 241Q280 250 262 241Z"
        />
      </defs>
      <rect width="560" height="460" fill="url(#grid)" mask="url(#fade)" />
      <g stroke="#9672ff" fill="none" opacity=".7">
        <path
          strokeDasharray="4 6"
          d="M280 25V430M24 182 505 423M536 182 55 423M28 266 490 35M532 266 70 35"
        />
        <path d="M39 228 147 282M415 278 521 225M372 117 453 77H511M186 116 103 74H56" />
      </g>
      {[
        [39, 228],
        [521, 225],
        [511, 77],
        [56, 74],
        [280, 25],
        [280, 430],
        [123, 389],
        [437, 389],
      ].map(([x, y], i) => (
        <g key={i} fill="#ab90ff">
          <circle cx={x} cy={y} r="9" opacity=".16" />
          <circle cx={x} cy={y} r="3" />
        </g>
      ))}
      {[146, 73, 0].map((y, i) => (
        <g key={y} transform={"translate(0 " + y + ")"}>
          <use
            href="#tile"
            fill={i === 0 ? "#4634d4" : "#8750ff"}
            filter="url(#glow)"
            transform="translate(0 20)"
          />
          <path
            d="M104 153V171Q104 177 113 181L262 260Q280 269 298 260L447 181Q456 176 456 171V153"
            fill="url(#edge)"
            stroke="#a898ff"
          />
          <use
            href="#tile"
            fill={i === 2 ? "url(#glass)" : "#211956"}
            stroke="#d1c3ff"
            strokeWidth="1.6"
          />
          <use
            href="#tile"
            transform="translate(28 15) scale(.9)"
            fill="none"
            stroke="#dacfff"
            opacity=".45"
          />
          {[0, 1, 2].map((n) => (
            <circle
              key={n}
              cx={392 + n * 10}
              cy={199 - n * 5}
              r="2"
              fill="#d9faff"
            />
          ))}
        </g>
      ))}
      <g
        transform="matrix(1 .52 -1 .52 280 152)"
        fill="none"
        stroke="white"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M-34-27 -63 0 -34 27M34-27 63 0 34 27M12-41 -12 41" />
      </g>
    </svg>
  );
}
