"use client";

import { useEffect } from "react";

// Stops casual copying of the site's pictures and videos: no right-click
// save on images and videos, no dragging images out, no Inspect shortcuts,
// and the page blanks itself while DevTools is open. This cannot stop a
// determined person: the browser must receive the files to show them, so
// they can still be retrieved by other means.
export default function ProtectContent() {
  useEffect(() => {
    const isMedia = (target) => !!target?.closest?.("img, video");

    const onContextMenu = (event) => {
      if (isMedia(event.target)) event.preventDefault();
    };

    const onDragStart = (event) => {
      if (isMedia(event.target)) event.preventDefault();
    };

    const onKeyDown = (event) => {
      const key = typeof event.key === "string" ? event.key.toLowerCase() : "";
      const mod = event.ctrlKey || event.metaKey;
      const blocked =
        event.key === "F12" ||
        (mod && event.shiftKey && (key === "i" || key === "j" || key === "c")) ||
        (event.metaKey &&
          event.altKey &&
          (key === "i" || key === "j" || key === "c" || key === "u")) ||
        (mod && key === "u");
      if (blocked) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    // Keep every video play-only, including videos added later by
    // client-side navigation.
    const lockVideos = () => {
      document.querySelectorAll("video").forEach((video) => {
        video.setAttribute("controlslist", "nodownload");
        video.setAttribute("disablepictureinpicture", "");
      });
    };

    // Blank the page while DevTools is open, restore it when closed.
    // Detects a docked DevTools panel by the gap it leaves between the
    // outer and inner window size. An undocked (separate window)
    // DevTools panel is not caught by this check.
    let overlay = null;
    const getOverlay = () => {
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.setAttribute("aria-hidden", "true");
        overlay.style.cssText =
          "position:fixed;inset:0;background:#ffffff;z-index:2147483647;display:none;";
        document.body.appendChild(overlay);
      }
      return overlay;
    };

    const checkDevTools = () => {
      const threshold = 160;
      const open =
        window.outerWidth - window.innerWidth > threshold ||
        window.outerHeight - window.innerHeight > threshold;
      getOverlay().style.display = open ? "block" : "none";
    };

    const devToolsTimer = window.setInterval(checkDevTools, 500);
    window.addEventListener("resize", checkDevTools);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("keydown", onKeyDown, true);
    lockVideos();
    const observer = new MutationObserver(lockVideos);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearInterval(devToolsTimer);
      window.removeEventListener("resize", checkDevTools);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("dragstart", onDragStart);
      document.removeEventListener("keydown", onKeyDown, true);
      observer.disconnect();
      if (overlay) overlay.remove();
    };
  }, []);

  return null;
}
