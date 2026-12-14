import { redirect } from "next/navigation";

/* Vela share link landing (2026-12-14): marketers and referrers
   share www.scippra.com/vela?code=XXXX. This sends the visitor
   straight to Vela Register with the code attached, where the
   code box is prefilled. Nothing else lives at this route. */
export const metadata = {
  title: "Vela",
  description: "Join Vela, the scholarship tracker for fully funded scholarships.",
  robots: { index: false, follow: false },
};

export default async function VelaSharePage({ searchParams }) {
  const params = await searchParams;
  const raw = params && params.code ? String(params.code) : "";
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);
  redirect(code ? "/vela-app/index.html?code=" + encodeURIComponent(code) : "/vela-app/index.html");
}
