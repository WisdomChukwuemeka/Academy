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
