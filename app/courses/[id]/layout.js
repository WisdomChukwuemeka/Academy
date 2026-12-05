import { courses } from "@/app/lib/courses";

// Metadata shows in search results, so it follows the site rule of no hyphens.
const clean = (text) => text.replace(/-/g, " ");

export async function generateMetadata({ params }) {
  const { id } = await params;
  const course = courses.find((c) => c.id === parseInt(id, 10));

  if (!course) {
    return {
      title: "Course Not Found",
    };
  }

  const price = `₦${course.price.toLocaleString("en-NG")}`;
  const url = `https://www.scippra.com/courses/${course.id}`;

  // AI Prompt Engineering targets the exact phrases people search for.
  if (course.id === 6) {
    return {
      title: {
        absolute: "AI Prompt Engineering in Port Harcourt | Scippra Tech Academy",
      },
      description:
        "Learn AI prompt engineering in Port Harcourt at Scippra Tech Academy. A one month practical course for ₦50,000, physical or online, that teaches you how to write prompts for ChatGPT and other AI tools to create content, automate tasks and boost productivity.",
      keywords: [
        "AI prompt engineering",
        "AI prompt engineering in Port Harcourt",
        "AI prompt engineering Port Harcourt",
        "learn AI prompt engineering",
        "ChatGPT course Port Harcourt",
        "AI course Nigeria",
        "Scippra Tech Academy",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: "AI Prompt Engineering in Port Harcourt | Scippra Tech Academy",
        description:
          "Learn AI prompt engineering in Port Harcourt at Scippra Tech Academy. A one month practical course for ₦50,000, physical or online.",
        url,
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
        title: "AI Prompt Engineering in Port Harcourt | Scippra Tech Academy",
        description:
          "Learn AI prompt engineering in Port Harcourt at Scippra Tech Academy. A one month practical course for ₦50,000, physical or online.",
        images: ["/og-image.png"],
      },
    };
  }

  const title = `${clean(course.title)} in Port Harcourt`;
  const duration = clean(course.duration).replace("1 months", "1 month");
  const description = `${clean(course.desc)} A ${duration} course at Scippra Tech Academy in Port Harcourt for ${price}.`;

  return {
    title: {
      absolute: `${title} | Scippra Tech Academy`,
    },
    description,
    keywords: [
      clean(course.title.toLowerCase()),
      `${clean(course.title.toLowerCase())} Port Harcourt`,
      `${clean(course.title.toLowerCase())} course Nigeria`,
      "Scippra Tech Academy",
      "tech courses Port Harcourt",
    ],
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${title} | Scippra Tech Academy`,
      description,
      url,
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
      title: `${title} | Scippra Tech Academy`,
      description,
      images: ["/og-image.png"],
    },
  };
}

export default function CourseDetailLayout({ children }) {
  return children;
}
