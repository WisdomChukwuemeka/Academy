import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import  Header  from "./components/header";
import Footer from "./components/footer";
import CookiesBanner from "./components/CookiesBanner";
// import PageLoaderWrapper from "./components/pageloaderwrapper";
import { ClerkProvider } from "@clerk/nextjs";
import "bootstrap-icons/font/bootstrap-icons.css";
import FlierModal from "./components/FlierModel";
import ProtectContent from "./components/ProtectContent";

// Vela auth link handler: a small inline script that runs immediately when
// the page loads with a Supabase auth hash (for example
// #access_token=...&type=signup or &type=recovery, or
// #error=access_denied). It replaces the page with a Vela green and gold
// message screen so the user is never left on a blank page. It is rendered
// from the root layout, so it is served on both the homepage and
// /scholarships. The site chrome colour (Scippra red #E40014) is unchanged.
// The screen is reapplied briefly after load because the site hydrates
// client side, which can otherwise restore the homepage over the screen.
// It also listens for hash changes, so a new auth hash on the same page
// updates the screen instead of leaving the previous one in place.
const VELA_AUTH_SCRIPT = `(function(){function show(){try{var h=window.location.hash||"";if(!h||h.length<2)return;var p=new URLSearchParams(h.slice(1));var t=p.get("type")||"";var e=p.get("error")||"";var has=p.has("access_token")||p.has("refresh_token");if(!e&&!t&&!has)return;if(!document.body)return;if(document.getElementById("vela-auth-screen"))return;var title,msg,btn;if(e==="access_denied"){title="This link has already been used or has expired";msg="Open the Vela app and ask for a new link.";btn="Open Vela and sign in";}else if(t==="recovery"){title="Your reset link is confirmed";msg="Open the Vela app and set your new password.";btn="Open Vela and set a new password";}else{title="Your email is confirmed";msg="Open the Vela app and sign in to continue.";btn="Open Vela and sign in";}document.title=title;document.body.innerHTML='<div id="vela-auth-screen" style="min-height:100vh;background:#ffffff;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Arial,sans-serif;box-sizing:border-box;"><div style="max-width:520px;width:100%;text-align:center;border-top:6px solid #C9A227;padding:40px 28px;"><div style="font-size:56px;color:#0B4D2E;">&#10003;</div><h1 style="color:#0B4D2E;font-size:32px;line-height:1.25;margin:16px 0;">'+title+'</h1><p style="color:#333333;font-size:18px;line-height:1.5;margin:0 0 28px;">'+msg+'</p><a href="intent://#Intent;package=com.scippra.vela;end" style="display:block;background:#0B4D2E;color:#ffffff;border:3px solid #C9A227;border-radius:12px;padding:18px 24px;font-size:20px;font-weight:bold;text-decoration:none;">'+btn+'</a><p style="color:#555555;font-size:15px;line-height:1.5;margin:20px 0 0;">If the app does not open, open Vela yourself and sign in.</p></div></div>';document.body.style.margin="0";document.body.style.background="#ffffff";}catch(err){}}function start(){show();var n=setInterval(show,400);setTimeout(function(){clearInterval(n);},15000);}if(document.body){start();}else{document.addEventListener("DOMContentLoaded",start);}window.addEventListener("load",show);window.addEventListener("hashchange",function(){var s=document.getElementById("vela-auth-screen");if(s){s.remove();}show();});})();`;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  metadataBase: new URL("https://www.scippra.com"),

  title: {
    default: "Scippra Tech Academy | Learn AI Prompt Engineering and Tech Skills in Port Harcourt",
    template: "%s | Scippra Tech Academy",
  },

  description:
    "Learn AI prompt engineering, web development, data analysis, video editing, graphic design and UI/UX at Scippra Tech Academy in Port Harcourt, Nigeria. Practical tech courses, physical or online.",

  keywords: [
  // Brand-focused
  "scippra",
  "Scippra Tech Academy",
  "Scippra online courses",
  "Scippra IT training",
  "Scippra tech academy Port Harcourt",
  "scippra.com",

  // Core search intent: AI prompt engineering
  "AI prompt engineering",
  "AI prompt engineering in Port Harcourt",
  "AI prompt engineering Port Harcourt",
  "learn AI prompt engineering",
  "AI prompt engineering course Nigeria",
  "ChatGPT course Port Harcourt",
  "learn AI in Nigeria",

  // Location
  "tech academy Port Harcourt",
  "tech training Port Harcourt",
  "IT training Port Harcourt Nigeria",
  "learn tech skills Port Harcourt",

  // Courses
  "web development training Port Harcourt",
  "data analysis course Port Harcourt",
  "video editing course Port Harcourt",
  "graphic design course Port Harcourt",
  "UI UX design course Port Harcourt",
  "online IT courses Nigeria",

  // Data & AI
  "data analysis courses online",
  "data analytics training",
  "machine learning courses",
  "artificial intelligence courses",
  "AI training online",

  // Software & tools
  "software development courses",
  "web development training",
  "Python programming courses",
  "Power BI training online",

  // Career-focused
  "tech skills for jobs",
  "career focused IT training",
  "digital skills learning platform",
  "learn tech skills online",
],


  authors: [{ name: "Scippra", url: "https://www.scippra.com" }],
  creator: "Scippra",
  publisher: "Scippra",

  alternates: {
    canonical: "https://www.scippra.com",
  },

  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo/logo.png", type: "image/png" },
    ],
    apple: "/logo/logo.png",
  },

  openGraph: {
    title: "Scippra Tech Academy | Learn AI Prompt Engineering and Tech Skills in Port Harcourt",
    description:
      "Learn AI prompt engineering, web development, data analysis, video editing, graphic design and UI/UX at Scippra Tech Academy in Port Harcourt, Nigeria. Practical tech courses, physical or online.",
    url: "https://www.scippra.com",
    siteName: "Scippra Tech Academy",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Scippra Tech Academy in Port Harcourt",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Scippra Tech Academy | Learn AI Prompt Engineering and Tech Skills in Port Harcourt",
    description:
      "Practical tech courses in Port Harcourt and online: AI prompt engineering, web development, data analysis, video editing, graphic design and UI/UX.",
    images: ["/og-image.png"],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  other: {
    "geo.region": "NG-RI",
    "geo.placename": "Port Harcourt, Rivers State, Nigeria",
  },
};


export default function RootLayout({ children }) {
  return (
    <ClerkProvider publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
        >
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col`}
      >
        {/* <PageLoaderWrapper> */}
        <script dangerouslySetInnerHTML={{ __html: VELA_AUTH_SCRIPT }} />

        <Header />
        <ProtectContent />
        <FlierModal />
            <main className="grow w-full bg-zinc-50">
            <div className="max-w-7xl mx-auto">
              {children}
            </div>
          </main>
          <CookiesBanner />
        <Footer />
        {/* </PageLoaderWrapper> */}
 
      </body>
    </html>
    </ClerkProvider>
  );
}
