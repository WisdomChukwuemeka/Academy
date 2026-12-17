"use client";
import { useState } from "react";

// Download button for the Vela scholarships page (Wisdom 2026-12-17).
// Serves Scippra own copy at /downloads/vela.apk. On tap it shows a
// downloading state so people know the download has started, then
// restores itself after a few seconds.
export default function DownloadButton({ variant = "hero" }) {
  const [downloading, setDownloading] = useState(false);

  function handleClick() {
    if (downloading) return;
    setDownloading(true);
    window.setTimeout(() => setDownloading(false), 6000);
  }

  const base =
    "flex h-[76px] w-72 max-w-full flex-col items-center justify-center rounded-full px-8 py-4 text-center text-base font-bold shadow-xl transition";
  const colours =
    variant === "closing"
      ? "bg-[#14532D] text-white hover:bg-[#0B3D22]"
      : "bg-white text-[#14532D] hover:bg-green-50";

  return (
    <a
      href="/downloads/vela.apk"
      download="Vela.apk"
      onClick={handleClick}
      aria-disabled={downloading}
      className={`${base} ${colours} ${downloading ? "pointer-events-none opacity-80" : ""}`}
    >
      {downloading ? "Downloading Vela... please wait" : "Download Vela App"}
      <span className="block text-xs font-semibold opacity-80 mt-1">
        {downloading ? "Your download has started" : "Android app, about 5.2 MB"}
      </span>
    </a>
  );
}
