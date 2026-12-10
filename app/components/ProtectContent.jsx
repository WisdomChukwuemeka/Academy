"use client";

import { useEffect } from "react";

// Stops casual copying of the site's pictures and videos: no right-click
// save on images and videos, no dragging images out, no Inspect shortcuts.
// This cannot stop a determined person: the browser must receive the files
// to show them, so they can still be retrieved by other means.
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

    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("dragstart", onDragStart);
    document.addEventListener("keydown", onKeyDown, true);
    lockVideos();
    const observer = new MutationObserver(lockVideos);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("dragstart", onDragStart);
      document.removeEventListener("keydown", onKeyDown, true);
      observer.disconnect();
    };
  }, []);

  return null;
}
