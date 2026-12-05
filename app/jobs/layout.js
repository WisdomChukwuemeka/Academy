export const metadata = {
  title: "Tech Jobs in Nigeria",
  description:
    "Find real tech jobs in Nigeria matched to the skills Scippra teaches: video editing, web development, data analysis, graphic design, UI/UX design and AI prompt engineering. Roles in Lagos, Abuja, Oyo and remote.",
  keywords: [
    "tech jobs Nigeria",
    "jobs in Nigeria",
    "video editing jobs Nigeria",
    "web developer jobs Nigeria",
    "data analyst jobs Nigeria",
    "graphic design jobs Nigeria",
    "UI UX jobs Nigeria",
    "AI jobs Nigeria",
    "remote tech jobs Nigeria",
    "Scippra Tech Academy jobs",
  ],
  alternates: {
    canonical: "https://www.scippra.com/jobs",
  },
  openGraph: {
    title: "Tech Jobs in Nigeria | Scippra Tech Academy",
    description:
      "Find real tech jobs in Nigeria matched to the skills Scippra teaches: video editing, web development, data analysis, graphic design, UI/UX design and AI prompt engineering.",
    url: "https://www.scippra.com/jobs",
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
    title: "Tech Jobs in Nigeria | Scippra Tech Academy",
    description:
      "Real tech jobs in Nigeria matched to the skills Scippra teaches: video editing, web development, data analysis, graphic design, UI/UX design and AI prompt engineering.",
    images: ["/og-image.png"],
  },
};

export default function JobsLayout({ children }) {
  return children;
}
