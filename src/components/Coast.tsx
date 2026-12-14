/** A cut-paper view across Table Bay. All the detail is static except for the boat. */
export function Coast() {
  return (
    <div className="coast" aria-hidden>
      <svg viewBox="0 0 1440 300" preserveAspectRatio="none" width="100%" height="100%">
        <defs>
          <linearGradient id="water" x2="0" y2="1">
            <stop stopColor="#bedfff" />
            <stop offset="1" stopColor="#729feb" />
          </linearGradient>
          <linearGradient id="cliffs" x2=".2" y2="1">
            <stop stopColor="#88adee" />
            <stop offset="1" stopColor="#416ec0" />
          </linearGradient>
          <linearGradient id="light" x2="0" y2="1">
            <stop stopColor="#ffac62" />
            <stop offset="1" stopColor="#ffdb99" />
          </linearGradient>
        </defs>
        <circle cx="481" cy="178" r="42" fill="url(#light)" />
        <path
          fill="#c5dcf8"
          d="M0 140L180 170 220 163 260 178 323 162 359 172 427 188 518 207 600 201 649 204 777 186 820 190 918 160 945 170 1043 124 1440 155V244H0Z"
        />
        <path
          fill="#99baf1"
          d="M0 76L45 96 78 102 138 141 191 146 258 184 310 190 379 213 531 224H0M676 227L893 190 965 153 990 147 1032 116 1054 120 1080 104 1110 113 1282 56 1400 108 1440 94V235Z"
        />
        <path
          fill="url(#cliffs)"
          d="M733 224L895 201 939 179 984 169 1045 145 1083 103 1095 75 1108 74 1114 71 1181 72 1193 68 1259 68 1268 74 1284 75 1295 101 1320 121 1336 114 1370 67 1382 52 1395 62 1416 95 1440 112V232Z"
        />
        <path
          fill="#335fb3"
          opacity=".56"
          d="M850 223L1036 163 1095 95 1075 142 1115 109 1126 78 1125 118 1168 93 1154 128 1204 94 1210 75 1214 102 1240 81 1231 135 1268 117 1305 144 1342 137 1382 67 1369 133 1440 114V232Z"
        />
        <path
          fill="#4576c9"
          d="M0 89L51 119 84 151 98 153 136 179 179 180 211 193 300 213 339 224H0Z"
        />
        <path
          fill="#2854a1"
          d="M940 225L1100 193 1180 171 1250 166 1324 132 1350 127 1440 93V228Z"
        />
        <path fill="url(#water)" d="M0 222H1440V300H0Z" />
        <path
          fill="#fff"
          opacity=".62"
          d="M130 231l305 -3 -61 3zm205 15 81 -2 28 2zm215 -12 239 -2 -145 3zm289 17 298 -4 -75 4zm-260 21 172 -3 -34 3zm260 10 84 -2 50 2z"
        />
        <path
          fill="#ffefd4"
          d="M435 224h97l-26 3h-54zm22 6h48l-5 3h-40zm-17 8h67l-23 3zm25 8h57l-59 3zm9 11h25l-39 2z"
        />
        <g className="skiff">
          <path fill="#fff" d="M809 190v46h-24zm4 12 15 34h-15z" />
          <path fill="#193e88" d="M781 239h52l-10 6h-35z" />
        </g>
        <path
          fill="#204992"
          d="M0 155L41 176 61 201 106 204 155 224 211 234H0ZM1440 136L1331 188 1257 206 1160 233H1440Z"
        />
        <path
          fill="#102e69"
          d="M0 199L68 230 137 246 213 254 295 276 367 300H0ZM1440 187L1392 215 1362 214 1287 249 1193 266 1117 300H1440Z"
        />
        <path
          fill="#081c46"
          d="M0 226L68 241 91 257 175 268 265 300H0ZM1440 231L1372 254 1332 257 1222 300H1440Z"
        />
        <path
          fill="none"
          stroke="#275097"
          strokeWidth="2.6"
          strokeLinecap="round"
          d="M232 94q9 -2 14 6 2 -9 12 -11m20 -16q7 -1 11 4 2 -6 8 -7m-9 46q5 -1 8 3 1 -5 7 -6"
        />
      </svg>
    </div>
  );
}
