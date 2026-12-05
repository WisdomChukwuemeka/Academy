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
    default: "Scippra | Digital IT Training Academy, Data & AI Skill Development",
    template: "%s | Scippra",
  },

  description:
    "Scippra is a modern learning platform delivering industry focused IT training in data analytics, graphic design, machine learning, artificial intelligence, Power BI, and software engineering. Gain practical, career ready tech expertise.",

  keywords: [
  // Brand-focused
  "scippra",
  "Scippra online courses",
  "Scippra IT training",
  "Scippra tech academy",
  "Scippra learning platform",

  // Core search intent
  "online IT courses",
  "learn IT skills online",
  "technology training platform",
  "professional tech courses",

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
  "career-focused IT training",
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
      { url: "/logo.png", type: "image/png" },
    ],
    apple: "/logo.png",
  },

  openGraph: {
    title: "Scippra | Build High-Demand Technology Skills",
    description:
      "Advance your tech career through professionally curated courses in data science, AI, and software development.",
    url: "https://www.scippra.com",
    siteName: "Scippra",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Scippra Digital Learning Platform",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Scippra | Build High-Demand Technology Skills",
    description:
      "Professionally guided IT training crafted to equip learners with practical, real-world technology skills.",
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
