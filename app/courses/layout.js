export const metadata = {
  title: "Tech Courses in Port Harcourt",
  description:
    "Tech courses at Scippra Tech Academy in Port Harcourt: AI Prompt Engineering ₦50,000, Full Stack Web Development ₦400,000, Data Analysis with Excel ₦100,000, Video Editing ₦200,000, Graphic Design ₦180,000 and UI/UX Design ₦250,000.",
  keywords: [
    "AI prompt engineering",
    "AI prompt engineering in Port Harcourt",
    "tech courses Port Harcourt",
    "web development course Port Harcourt",
    "data analysis course Port Harcourt",
    "video editing course Port Harcourt",
    "graphic design course Port Harcourt",
    "UI UX design course Port Harcourt",
    "Scippra Tech Academy courses",
  ],
  alternates: {
    canonical: "https://www.scippra.com/courses",
  },
  openGraph: {
    title: "Tech Courses in Port Harcourt | Scippra Tech Academy",
    description:
      "Tech courses at Scippra Tech Academy in Port Harcourt: AI Prompt Engineering ₦50,000, Full Stack Web Development ₦400,000, Data Analysis with Excel ₦100,000, Video Editing ₦200,000, Graphic Design ₦180,000 and UI/UX Design ₦250,000.",
    url: "https://www.scippra.com/courses",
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
    title: "Tech Courses in Port Harcourt | Scippra Tech Academy",
    description:
      "AI Prompt Engineering, Full Stack Web Development, Data Analysis, Video Editing, Graphic Design and UI/UX Design at Scippra Tech Academy in Port Harcourt.",
    images: ["/og-image.png"],
  },
};

export default function CoursesLayout({ children }) {
  return children;
}
