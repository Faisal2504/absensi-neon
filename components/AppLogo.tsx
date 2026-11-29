"use client";

import React from "react";

interface AppLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

export default function AppLogo({
  size = 40,
  className = "",
  alt = "Fast Absensi Pro MFR",
}: AppLogoProps) {
  const safeSize = Number.isFinite(size) && size > 0 ? size : 40;

  return (
    <img
      src="/logo-mfr.png?v=2"
      alt={alt}
      width={safeSize}
      height={safeSize}
      loading="eager"
      decoding="async"
      className={`object-contain select-none ${className}`}
      style={{
        width: `${safeSize}px`,
        height: `${safeSize}px`,
      }}
    />
  );
}
