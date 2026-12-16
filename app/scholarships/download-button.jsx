"use client";

import { useEffect, useRef, useState } from "react";

// Download button for the Vela scholarships page (Wisdom 2026-12-07).
// Tapping it counts one APK download for the Vela Admin dashboard,
// then the download starts exactly as before. The ping is
// fire-and-forget with keepalive: the browser follows the link at
// once, and if the count fails the download still works. One tap
// is one count, so the same person downloading twice counts twice.
// This is a client component because the page itself is a server
// component (it exports metadata) and cannot carry an onClick.
//
// Wisdom 2026-12-13: some people tapped and thought nothing
// happened, because a 7.5 MB APK download often starts silently
// in the background, especially inside in app browsers. So on tap
// the button immediately shows a spinner and a preparing message,
// then a download started message, then resets so they can retry.
// The link itself is never blocked or delayed: native download
// behaviour is kept exactly as before.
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
  // idle -> preparing -> started -> idle
  const [state, setState] = useState("idle");
  const timers = useRef([]);

  useEffect(function () {
    const pending = timers.current;
    return function () {
      pending.forEach(clearTimeout);
    };
  }, []);

  function handleClick(event) {
    if (state !== "idle") {
      // Already preparing or just started: stop double taps so one
      // tap stays one download and one count.
      event.preventDefault();
      return;
    }
    countApkDownload();
    setState("preparing");
    timers.current.push(
      setTimeout(function () {
        setState("started");
      }, 3500),
      setTimeout(function () {
        setState("idle");
      }, 9000)
    );
    // No preventDefault: the browser starts the download natively.
  }

  const busy = state !== "idle";

  return (
    <a
      href={href}
      download="vela.apk"
      onClick={handleClick}
      className={
        className + (busy ? " pointer-events-none opacity-90" : "")
      }
      aria-busy={state === "preparing"}
      aria-disabled={busy}
    >
      {state === "idle" ? (
        children
      ) : (
        <span className="inline-flex items-center justify-center gap-3">
          {state === "preparing" ? (
            <span
              aria-hidden="true"
              className="inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-current border-t-transparent"
            />
          ) : null}
          <span>
            {state === "preparing"
              ? "Preparing your download..."
              : "Check your downloads folder."}
            <span className="block text-xs font-semibold opacity-85 mt-1">
              {state === "preparing"
                ? "Please wait a moment"
                : "Nothing there? Open in Chrome and tap again"}
            </span>
          </span>
        </span>
      )}
    </a>
  );
}
