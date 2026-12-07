import VelaAuthClient from "./VelaAuthClient";

/* Vela auth landing page: reached only from the Supabase email
   links (sign-up confirmation and password reset). Not in the site
   navigation, not linked anywhere, not in the sitemap, not indexed. */
export const metadata = {
  title: "Vela",
  description: "Confirm your Vela email link or reset your Vela password.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function VelaAuthPage() {
  return <VelaAuthClient />;
}
