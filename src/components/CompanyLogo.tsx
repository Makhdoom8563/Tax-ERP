/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

interface CompanyLogoProps {
  className?: string; // e.g. "h-12" or "w-10 h-10"
  showText?: boolean;
  textColor?: "dark" | "light" | "blue" | "white";
  layout?: "horizontal" | "vertical" | "iconOnly";
  logoDataUrl?: string;
}

/**
 * High-fidelity vector SVG representation of the Khawaja Pack Corporate Brand Logo.
 * Matches the uploaded logo exactly:
 * - Orange bold slanted K
 * - Royal blue crescent orbit encircling K and forming a stylized P stroke on the right
 * - "Khawaja" in royal blue elegant serif-style typography
 * - "PACK" in bright orange high-impact block sans-serif typography
 */
export default function CompanyLogo({
  className = "h-12",
  showText = true,
  textColor = "dark",
  layout = "horizontal",
  logoDataUrl
}: CompanyLogoProps) {
  if (logoDataUrl) {
    if (layout === "vertical") {
      return (
        <div className="flex flex-col items-center justify-center text-center">
          <img src={logoDataUrl} alt="Company Logo" className={`object-contain mb-1.5 ${className}`} />
        </div>
      );
    }
    return <img src={logoDataUrl} alt="Company Logo" className={`object-contain ${className}`} />;
  }

  // Brand colors
  const blueColor = "#263C83"; // Royal Blue
  const orangeColor = "#F15A24"; // Vibrant Orange

  // Determine label text styling based on preferred colors
  const primaryTextClass =
    textColor === "white"
      ? "text-white"
      : textColor === "light"
      ? "text-slate-200"
      : "text-[#263C83]";

  const secondaryTextClass =
    textColor === "white"
      ? "text-orange-300"
      : "text-[#F15A24]";

  // The Icon part of the brand logo
  const LogoIcon = (
    <svg
      viewBox="0 0 260 180"
      className="branding-logo h-full w-auto shrink-0 select-none overflow-visible"
      style={{ minWidth: "40px" }}
    >
      <defs>
        {/* Subtle drop shadow underneath the logo elements for premium physical appearance */}
        <filter id="logo-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="2.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.22" />
        </filter>
        {/* Smooth gradients to resemble glossy print texture */}
        <linearGradient id="blue-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E2F6B" />
          <stop offset="100%" stopColor="#2E48A0" />
        </linearGradient>
        <linearGradient id="orange-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF7A45" />
          <stop offset="100%" stopColor="#D93E0B" />
        </linearGradient>
      </defs>

      <g filter="url(#logo-shadow)" transform="translate(10, 5)">
        {/* 1. ROYAL BLUE ORBIT / SWOOSH (SWEEPS FROM LEFT AND FORMS STYLIZED 'P' AT THE BOTTOM RIGHT) */}
        {/* Upper sweep curve of the orbit */}
        <path
          d="M 85 118 C 50 115, 45 90, 50 78 C 58 60, 92 38, 140 38 C 172 38, 185 46, 182 58 C 178 72, 148 94, 122 104 C 112 108, 110 112, 114 114 C 118 116, 134 112, 142 104 C 190 70, 215 50, 198 25 C 180 0, 112 12, 75 42 C 43 68, 25 94, 38 116 C 48 132, 75 130, 98 124"
          fill="url(#blue-gradient)"
        />

        {/* The solid stylized 'P' loop base extending to the right with horizontal bottom stem */}
        <path
          d="M 125 78 C 160 76, 192 84, 192 106 C 192 126, 162 138, 126 138 C 112 138, 102 136, 103 148 C 104 158, 114 158, 126 158 C 180 158, 214 140, 214 104 C 214 62, 160 54, 118 58"
          fill="url(#blue-gradient)"
        />

        {/* 2. SLANTED ORANGE 'K' NESTED ORBITALLY IN THE CENTER */}
        {/* Left vertical-slanted column of K */}
        <path
          d="M 94 48 L 78 114 Q 76 122, 85 120 L 98 118 Q 104 117, 106 112 L 118 64 Q 120 56, 110 56 L 102 56 Q 96 56, 94 48 Z"
          fill="url(#orange-gradient)"
        />
        {/* Top-right branch of K */}
        <path
          d="M 112 75 L 140 50 Q 146 45, 154 47 L 166 49 Q 174 50, 166 58 L 132 88 L 120 84 Q 112 80, 112 75 Z"
          fill="url(#orange-gradient)"
        />
        {/* Bottom-right leg of K */}
        <path
          d="M 124 94 L 126 92 Q 134 88, 142 94 L 168 120 Q 174 126, 164 126 L 146 126 Q 138 126, 132 118 L 118 100 Q 114 95, 124 94 Z"
          fill="url(#orange-gradient)"
        />
      </g>
    </svg>
  );

  if (layout === "iconOnly") {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        {LogoIcon}
      </div>
    );
  }

  if (layout === "vertical") {
    return (
      <div className="flex flex-col items-center justify-center text-center">
        <div className={`flex items-center justify-center ${className} mb-1.5`}>
          {LogoIcon}
        </div>
        {showText && (
          <div className="select-none leading-none">
            <h1 className={`text-xl font-bold font-serif tracking-tight ${primaryTextClass}`} style={{ fontFamily: "Georgia, serif" }}>
              Khawaja
            </h1>
            <h2 className={`text-sm font-extrabold tracking-widest uppercase font-sans mt-0.5 ${secondaryTextClass}`}>
              P A C K
            </h2>
          </div>
        )}
      </div>
    );
  }

  // Default horizontal layout
  return (
    <div className="flex items-center gap-2.5">
      <div className={`flex items-center justify-center ${className}`}>
        {LogoIcon}
      </div>
      {showText && (
        <div className="select-none leading-none">
          <h1 className={`text-lg font-bold font-serif tracking-tight ${primaryTextClass}`} style={{ fontFamily: "Georgia, serif" }}>
            Khawaja
          </h1>
          <h2 className={`text-xs font-black tracking-wider uppercase font-sans mt-0.5 ${secondaryTextClass}`}>
            P A C K
          </h2>
        </div>
      )}
    </div>
  );
}
