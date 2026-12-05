import HomePage from "./components/home";

export const metadata = {
  title: {
    absolute:
      "Learn AI Prompt Engineering and Tech Skills in Port Harcourt | Scippra Tech Academy",
  },
  description:
    "Learn AI Prompt Engineering for ₦50,000, Full Stack Web Development, Data Analysis, Video Editing, Graphic Design and UI/UX at Scippra Tech Academy in Port Harcourt. Practical tech courses, physical or online.",
  keywords: [
    "AI prompt engineering",
    "AI prompt engineering in Port Harcourt",
    "Scippra Tech Academy",
    "tech academy Port Harcourt",
    "web development course Port Harcourt",
    "data analysis course Port Harcourt",
    "video editing course Port Harcourt",
    "graphic design course Port Harcourt",
    "UI UX design course Port Harcourt",
    "learn tech skills Nigeria",
  ],
  alternates: {
    canonical: "https://www.scippra.com",
  },
  openGraph: {
    title: "Scippra Tech Academy | Learn AI Prompt Engineering and Tech Skills in Port Harcourt",
    description:
      "Learn AI Prompt Engineering for ₦50,000, Full Stack Web Development, Data Analysis, Video Editing, Graphic Design and UI/UX at Scippra Tech Academy in Port Harcourt. Practical tech courses, physical or online.",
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
};

export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans">
      <HomePage />
    </div>
  );
}
