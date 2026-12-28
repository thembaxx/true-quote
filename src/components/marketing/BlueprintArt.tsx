import type { SVGProps } from "react";

/**
 * Architectural line study for the QuoteDesk hero: a Cape mountain horizon,
 * a modern gable house and survey marks. Drawn in one stroke weight so it
 * sits into the blue like a blueprint, never like an illustration.
 */
export function BlueprintArt({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 1200 820" fill="none" aria-hidden className={className} {...props}>
      <g className="bp-grid" stroke="currentColor" strokeWidth="1" opacity="0.2">
        {Array.from({ length: 15 }, (_, i) => (
          <line key={"v" + i} x1={80 + i * 80} y1="20" x2={80 + i * 80} y2="800" />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <line key={"h" + i} x1="20" y1={60 + i * 80} x2="1190" y2={60 + i * 80} />
        ))}
      </g>

      <g className="bp-far" stroke="currentColor" strokeWidth="1.4" opacity="0.42">
        {/* Table Mountain horizon */}
        <path d="M-20 430 L92 372 L206 362 L330 330 L470 314 L604 332 L690 372 L764 384 L858 428" />
        <path d="M-20 452 L92 398 L208 388 L332 356 L470 340 L600 358 L694 398 L770 410 L862 450" />
        <path d="M42 430 L54 388 M86 410 L94 368 M140 396 L148 366 M196 388 L204 360 M264 372 L274 342 M328 356 L338 330 M398 346 L408 320 M468 340 L476 314 M540 342 L548 320 M612 362 L620 338 M668 382 L678 362" />
        <path d="M-10 488 C130 462 248 486 362 474 C482 460 556 484 668 478 C774 472 866 494 960 480" />
        <path d="M28 522 C172 498 280 520 402 508 C548 492 640 518 768 510" opacity="0.6" />
        <path d="M520 338 L546 292 L570 330 M540 338 L546 312" />
        {/* sun / axis mark */}
        <circle cx="930" cy="170" r="52" strokeDasharray="3 7" opacity="0.5" />
        <path d="M930 100 V70 M930 240 V270 M860 170 H820 M1000 170 H1040" opacity="0.55" />
        <path d="M930 118 V222 M878 170 H982" opacity="0.25" />
      </g>

      {/* trees, drawn loosely as the sketchbook plan-trees */}
      <g className="bp-trees" stroke="currentColor" strokeWidth="1.7" opacity="0.5">
        <g transform="translate(772 500)">
          <path d="M0 58 C-4 30 -2 18 2 4" />
          <path d="M2 12 C-26 8 -34 -16 -18 -26 C-22 -46 4 -52 16 -38 C36 -44 48 -20 34 -8 C44 8 24 24 8 14" />
          <path d="M2 4 C8 -8 18 -14 26 -18 M0 22 C-10 12 -18 4 -22 -4 M2 32 C12 22 22 16 30 12" />
          <path d="M-22 58 H24" opacity="0.45" />
        </g>
        <g transform="translate(430 522) scale(0.72)">
          <path d="M0 58 C-4 30 -2 18 2 4" />
          <path d="M2 12 C-26 8 -34 -16 -18 -26 C-22 -46 4 -52 16 -38 C36 -44 48 -20 34 -8 C44 8 24 24 8 14" />
          <path d="M2 4 C8 -8 18 -14 26 -18 M0 22 C-10 12 -18 4 -22 -4" />
        </g>
        <g transform="translate(168 510) scale(0.58)">
          <path d="M0 58 C-4 30 -2 18 2 4" />
          <path d="M2 12 C-26 8 -34 -16 -18 -26 C-22 -46 4 -52 16 -38 C36 -44 48 -20 34 -8 C44 8 24 24 8 14" />
        </g>
      </g>

      {/* main gable house */}
      <g
        className="bp-house"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.78"
      >
        {/* roof */}
        <path d="M560 452 L664 286 L770 452" />
        <path d="M542 460 L662 266 L788 460" opacity="0.55" />
        <path d="M586 460 L664 322 L746 460" opacity="0.35" />
        {/* front gable wall */}
        <path d="M598 460 V664 H762 V460" />
        <path d="M590 664 H770" opacity="0.45" />
        {/* side wall */}
        <path d="M762 460 L1006 404 V566 L762 664" />
        <path d="M762 460 L1006 404 L1006 432 L762 492" opacity="0.35" />
        {/* roof side plane */}
        <path d="M788 460 L1006 404" />
        <path d="M668 268 L1112 344 L1006 404" opacity="0.5" />
        <path d="M788 460 L1112 344" opacity="0.35" />
        {/* roof ribs */}
        <path d="M742 312 L1048 368 M816 344 L1080 356" opacity="0.22" />
        {/* front upper window */}
        <path d="M668 408 H696 V470 H668 Z M674 414 H690 V464 H674 Z" />
        <path d="M668 440 H696 M682 408 V470" opacity="0.55" />
        {/* front glass doors */}
        <path d="M620 508 H742 V664 H620 Z" />
        <path
          d="M620 556 H742 M620 604 H742 M652 508 V664 M684 508 V604 M684 556 V664 M710 508 V664"
          opacity="0.55"
        />
        <path
          d="M626 514 H642 V550 H626 Z M690 512 H704 V550 H690 Z M690 560 H704 V598 H690 Z"
          opacity="0.25"
        />
        {/* side windows */}
        <path d="M798 482 L842 472 V536 L798 548 Z M858 469 L902 459 V520 L858 532 Z M920 455 L966 444 V504 L920 516 Z" />
        <path d="M820 477 V542 M880 464 V526 M943 450 V510" opacity="0.45" />
        <path d="M798 516 L842 506 M858 502 L902 492 M920 488 L966 477" opacity="0.3" />
        {/* side lower windows */}
        <path d="M790 574 L842 556 V620 L790 640 Z M858 550 L918 530 V592 L858 614 Z M932 526 L990 508 V568 L932 588 Z" />
        <path d="M816 565 V630 M888 540 V603 M961 517 V578" opacity="0.4" />
        {/* flat link wing */}
        <path d="M466 548 H598 V664 H466 Z" />
        <path d="M446 548 H606 L634 506 H486 Z" opacity="0.65" />
        <path d="M480 580 H560 V664 H480 Z M510 580 V664 M480 622 H560" opacity="0.55" />
        {/* steps / terrace */}
        <path d="M452 682 H1020 L1068 724 H494 Z" opacity="0.38" />
        <path d="M478 696 H1038 M508 712 H1052" opacity="0.28" />
        <path
          d="M548 696 L570 724 M640 696 L662 724 M736 696 L758 724 M832 696 L854 724 M928 696 L950 724"
          opacity="0.22"
        />
        {/* ground plane hatch */}
        <path d="M300 692 H452 M1068 724 L1120 760 H510" opacity="0.35" />
        <path
          d="M540 748 L568 770 M596 748 L624 770 M652 748 L680 770 M708 748 L736 770 M764 748 L792 770 M820 748 L848 770 M876 748 L904 770 M932 748 L960 770 M988 748 L1016 770"
          opacity="0.18"
        />
      </g>

      {/* survey marks and dimension lines */}
      <g className="bp-marks" stroke="currentColor" strokeWidth="1.3" opacity="0.55">
        <path d="M664 236 V190 H748 V214" />
        <path d="M896 480 H1056 M896 474 V486 M1056 474 V486" />
        <path d="M1094 392 V540 M1088 392 H1100 M1088 540 H1100" />
        <circle cx="664" cy="236" r="5" fill="currentColor" />
        <circle cx="436" cy="590" r="7" />
        <path d="M436 580 V600 M426 590 H446" />
        <path d="M102 334 H226 M102 328 V340 M226 328 V340" />
        <path d="M120 260 L156 224 L192 260 L156 296 Z" />
        <path d="M156 224 V208 M156 296 V312 M120 260 H96 M192 260 H204" />
        <path d="M1120 132 H1152 M1120 144 H1140 M1120 156 H1152 M1120 168 H1132" />
      </g>

      {/* tiny people and birds for scale */}
      <g
        className="bp-people"
        stroke="currentColor"
        strokeWidth="1.8"
        opacity="0.55"
        strokeLinecap="round"
      >
        <g transform="translate(396 626)">
          <circle cx="0" cy="-60" r="6" />
          <path d="M0 -52 V-22 M0 -22 L-12 4 M0 -22 L12 4 M0 -44 L-14 -30 M0 -44 L14 -30" />
        </g>
        <g transform="translate(420 636) scale(0.86)">
          <circle cx="0" cy="-60" r="6" />
          <path d="M0 -52 V-22 M0 -22 L-12 4 M0 -22 L12 4 M0 -44 L-14 -30 M0 -44 L14 -30" />
        </g>
        <g transform="translate(350 560) scale(0.72)">
          <circle cx="0" cy="-60" r="6" />
          <path d="M0 -52 V-22 M0 -22 L-12 4 M0 -22 L12 4 M0 -44 L-14 -30 M0 -44 L14 -30" />
        </g>
        <path
          d="M700 194 C708 184 716 184 724 194 M732 178 C738 171 744 171 750 178"
          opacity="0.7"
        />
      </g>
    </svg>
  );
}
