"use client";

// Download button for the Vela scholarships page (Wisdom 2026-12-07).
// Tapping it counts one APK download for the Vela Admin dashboard,
// then the download starts exactly as before. The ping is
// fire-and-forget with keepalive: the browser follows the link at
// once, and if the count fails the download still works. One tap
// is one count, so the same person downloading twice counts twice.
// This is a client component because the page itself is a server
// component (it exports metadata) and cannot carry an onClick.
const COUNTER_URL =
  "https://jbwxsnozsfletudmwvdr.supabase.co/functions/v1/vela-counters";

function countApkDownload() {
  try {
    const opts = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ counter: "apk_downloads" }),
      keepalive: true,
    };
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(2000);
    }
    fetch(COUNTER_URL, opts).catch(function () {});
  } catch (e) {}
}

export default function DownloadButton({ href, className, children }) {
  return (
    <a href={href} onClick={countApkDownload} className={className}>
      {children}
    </a>
  );
}
