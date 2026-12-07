"use client";

import { useEffect, useState } from "react";

const GREEN = "#0B4D2E";
const GOLD = "#C9A227";

/* Dedicated Vela auth landing page (2026-12-07, Wisdom): the old
   overlay on the homepage and /scholarships vanished after about
   two seconds on his phone, so the button was gone before anyone
   could tap it. This is a real route, rendered by React, so it
   stays on screen until the person taps. Same Vela look and same
   wording as the overlay. No auto-redirect, no auto-dismiss, no
   timers: the screen only leaves when the person taps the button
   or leaves the page. It is reached only from the email links; it
   is not in the site navigation and is not linked anywhere. */
function authStateFromLocation() {
  try {
    var params = new URLSearchParams(
      window.location.hash ? window.location.hash.slice(1) : ""
    );
    var t = params.get("type") || "";
    var e = params.get("error") || "";
    var has = params.has("access_token") || params.has("refresh_token");
    if (!e && !t && !has) {
      /* Fall back to the query string: some mail apps rewrite the hash. */
      params = new URLSearchParams(window.location.search || "");
      t = params.get("type") || "";
      e = params.get("error") || "";
      has = params.has("access_token") || params.has("refresh_token");
    }
    if (!e && !t && !has) return null;
    if (e === "access_denied")
      return {
        title: "This link has already been used or has expired",
        msg: "Open the Vela app and ask for a new link.",
        btn: "Open Vela and sign in",
        token: "",
      };
    if (t === "recovery")
      return {
        title: "Your reset link is confirmed",
        msg: "Now go back to the Vela app and set your new password.",
        btn: "Open Vela and set a new password",
        token: params.get("access_token") || "",
      };
    return {
      title: "Your email is confirmed",
      msg: "Now go back to the Vela app and sign in to continue.",
      btn: "Open Vela and sign in",
      token: "",
    };
  } catch (err) {
    return null;
  }
}

export default function VelaAuthClient() {
  const [state, setState] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function refresh() {
      var s = authStateFromLocation();
      setState(s);
      setReady(true);
      if (s) document.title = s.title;
    }
    refresh();
    window.addEventListener("hashchange", refresh);
    return () => window.removeEventListener("hashchange", refresh);
  }, []);

  /* No link details at all (someone opened the page directly):
     still a full green screen with a way back to the app, never blank. */
  var shown = state || {
    title: "Open Vela to continue",
    msg: "This page opens from a link in your email. If you got here by mistake, open the Vela app.",
    btn: "Open Vela and sign in",
    token: "",
  };
  var href = "intent://#Intent;package=com.scippra.vela;end";
  if (state && state.token) {
    href =
      "intent://reset?access_token=" +
      encodeURIComponent(state.token) +
      "#Intent;scheme=vela;package=com.scippra.vela;end";
  }

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483647,
        background: GREEN,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "Arial, sans-serif",
        boxSizing: "border-box",
        overflow: "auto",
      }}
    >
      <div
        style={{
          maxWidth: 520,
          width: "100%",
          textAlign: "center",
          borderTop: "6px solid " + GOLD,
          padding: "40px 28px",
          boxSizing: "border-box",
        }}
      >
        <div style={{ fontSize: 56, lineHeight: 1, color: GOLD }}>
          &#10003;
        </div>
        <h1
          style={{
            color: "#ffffff",
            fontSize: 32,
            lineHeight: 1.25,
            margin: "16px 0",
          }}
        >
          {ready ? shown.title : "Confirming your link…"}
        </h1>
        <p
          style={{
            color: "#D9EADF",
            fontSize: 18,
            lineHeight: 1.5,
            margin: "0 0 28px",
          }}
        >
          {ready ? shown.msg : "Please wait a moment."}
        </p>
        {ready ? (
          <a
            href={href}
            style={{
              display: "block",
              background: GOLD,
              color: GREEN,
              borderRadius: 12,
              padding: "18px 24px",
              fontSize: 20,
              fontWeight: "bold",
              textDecoration: "none",
            }}
          >
            {shown.btn}
          </a>
        ) : null}
        <p
          style={{
            color: "#CFE3D6",
            fontSize: 15,
            lineHeight: 1.5,
            margin: "20px 0 0",
          }}
        >
          If the app does not open, open Vela yourself and sign in.
        </p>
      </div>
    </div>
  );
}
