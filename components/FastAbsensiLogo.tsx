"use client";

import React from "react";

export function FastAbsensiLogo({ className = "w-10 h-10" }: { className?: string }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 p-2 shadow-lg shadow-orange-500/30 border border-white/25 ${className}`}
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow"
        >
          <circle cx="18" cy="18" r="15" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
          <path
            d="M20.5 5L9.5 19.5H17.5L15.5 31L26.5 16.5H18.5L20.5 5Z"
            fill="white"
            stroke="white"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-tight text-left">
        <span className="text-[11px] font-extrabold tracking-widest uppercase text-amber-300">
          FAST ABSENSI PRO
        </span>
        <span className="text-xs font-black tracking-wider text-white bg-white/15 px-1.5 py-0.5 rounded w-fit border border-white/20">
          MFR EDITION
        </span>
      </div>
    </div>
  );
}

export default FastAbsensiLogo;
