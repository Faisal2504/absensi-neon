"use client";

import React, { useState } from "react";

export interface AppLogoProps {
  size?: number;
  className?: string;
  alt?: string;
  src?: string;
}

export default function AppLogo({
  size = 40,
  className = "",
  alt = "Fast Absensi Pro MFR",
  src = "/logo-mfr.png?v=2",
}: AppLogoProps) {
  const [hasError, setHasError] = useState(false);

  const safeSize =
    typeof size === "number" && Number.isFinite(size) && size > 0
      ? Math.round(size)
      : 40;

  const boxStyle: React.CSSProperties = {
    width: `${safeSize}px`,
    height: `${safeSize}px`,
    minWidth: `${safeSize}px`,
    minHeight: `${safeSize}px`,
  };

  if (hasError) {
    return (
      <span
        role="img"
        aria-label={alt}
        style={boxStyle}
        className={`inline-flex items-center justify-center rounded-lg bg-pink-600 text-white font-bold select-none shrink-0 ${className}`}
      >
        MFR
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={safeSize}
      height={safeSize}
      loading="eager"
      decoding="async"
      onError={() => setHasError(true)}
      style={boxStyle}
      className={`object-contain select-none shrink-0 ${className}`}
    />
  );
}
