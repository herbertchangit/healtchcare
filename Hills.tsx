export function Hills({ full = false }: { full?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="hills"
      viewBox={full ? "0 -90 600 310" : "0 0 600 220"}
      preserveAspectRatio={full ? "xMidYMid slice" : "none"}
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#c5e6dd" />
          <stop offset="1" stopColor="#fff2ca" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#def1e9" />
          <stop offset="1" stopColor="#def1e9" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#ffefba" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff1bf" stopOpacity="0" />
        </radialGradient>
        <path
          id="pine"
          d="M0 0l-6 20 3-1-7 16 5-2-9 18 8-3-11 19 15-3v9h4v-9l15 3-11-19 8 3-9-18 5 2-7-16 3 1Z"
        />
      </defs>
      <path
        fill="url(#sky)"
        d={full ? "M0 -90h600v260H0z" : "M0 0h600v220H0z"}
      />
      {full ? (
        <g className="sunrise">
          <circle cx="406" cy="51" r="151" fill="url(#glow)" />
          <circle cx="406" cy="51" r="40" fill="#fff9d9" />
        </g>
      ) : (
        <circle cx="406" cy="78" r="43" fill="#fff5ce" />
      )}
      {full && (
        <path
          fill="#c0dace"
          d="M0 82 55 76 128 38 168 58 210 46 275 84 306 64 318 65 356 40 378 55 391 56 425 79 446 68 472 73 544 32 600 66V220H0Z"
        />
      )}
      <path
        fill="#a2cec1"
        d="M0 175L160 87Q177 79 205 93L255 112 321 75Q339 64 353 74L413 105 511 64 600 95V220H0Z"
      />
      <path
        fill="#7db4a9"
        d="M0 170Q110 149 193 113T347 118Q388 140 477 95T600 54V220H0Z"
      />
      <path
        fill="#53978b"
        d="M90 220Q180 120 306 135T474 125Q545 92 600 95V220Z"
      />
      <path fill="#31796e" d="M0 210Q112 116 240 156T480 180L600 123V220H0Z" />
      {Array.from({ length: 57 }, (_, i) => {
        // Anchor the trunks to the two quadratic segments of the ridge below.
        const t = (i % 29) / 29;
        const x =
          i < 29 ? 160 + 250 * t - 30 * t * t : 380 + 190 * t + 30 * t * t;
        const y =
          i < 29 ? 220 - 116 * t + 60 * t * t : 164 + 4 * t - 60 * t * t;
        const scale = 0.17 + 0.07 * Math.sin(i * 0.61) + 0.055 * ((i * 7) % 5);
        return (
          <use
            key={i}
            href="#pine"
            fill="#24695f"
            transform={`translate(${x} ${y - 68 * scale}) scale(${scale})`}
          />
        );
      })}
      <path fill="#185c53" d="M160 220Q285 162 380 164T600 108V220Z" />
      {[394, 423, 451, 504, 521, 555, 592].map((x, i) => (
        <use
          key={i}
          href="#pine"
          fill="#124f49"
          transform={
            "translate(" +
            x +
            " " +
            [155, 130, 143, 100, 124, 60, 82][i] +
            ") scale(" +
            [0.6, 0.9, 0.65, 1.25, 0.8, 1.8, 1.6][i] +
            ")"
          }
        />
      ))}
      <path fill="#104d48" d="M315 220Q407 180 483 175T600 134V220Z" />
      <path
        className="birds"
        fill="none"
        stroke="#356c61"
        strokeWidth="2"
        strokeLinecap="round"
        d="M262 49q6-2 11 4 2-7 10-8m14-14q4-1 8 3 3-5 8-6m-12 30q4-1 7 3 2-5 7-6"
      />
      {!full && <path fill="url(#mist)" d="M0 0h320v220H0z" />}
    </svg>
  );
}
