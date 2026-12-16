import Image from "next/image";
import { GraduationCap, CalendarDays, Mail } from "lucide-react";
import DownloadButton from "./download-button";

export const metadata = {
  title: "Scholarships to Study Abroad | Vela by Scippra Tech Academy",
  description:
    "Vela helps you find masters scholarships to study abroad, track your documents and never miss a deadline. Download the Vela app free on Android.",
  keywords: [
    "scholarships to study abroad",
    "fully funded masters scholarships",
    "masters scholarships for Nigerians",
    "Vela app",
    "Scippra Tech Academy",
    "study abroad scholarships",
  ],
  alternates: {
    canonical: "https://www.scippra.com/scholarships",
  },
  openGraph: {
    title: "Study abroad on a scholarship | Vela by Scippra Tech Academy",
    description:
      "Vela helps you find masters scholarships to study abroad, track your documents and never miss a deadline. Download the Vela app free on Android.",
    url: "https://www.scippra.com/scholarships",
    siteName: "Scippra Tech Academy",
    type: "website",
    images: [
      {
        url: "/scholarships/vela-hero.webp",
        width: 2736,
        height: 912,
        alt: "Graduate in a green gown celebrating at sunset",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Study abroad on a scholarship | Vela by Scippra Tech Academy",
    description:
      "Vela helps you find masters scholarships to study abroad, track your documents and never miss a deadline.",
    images: ["/scholarships/vela-hero.webp"],
  },
};

const APK_URL = "/downloads/vela.apk";

const WEB_APP_URL =
  "https://www.scippra.com/vela-app/index.html";

const BENEFITS = [
  {
    icon: GraduationCap,
    title: "Find scholarships made for you",
    text: "See the scholarships you are eligible for, from universities around the world.",
  },
  {
    icon: CalendarDays,
    title: "Track deadlines and documents",
    text: "Keep every document in one checklist and watch every deadline in one place.",
  },
  {
    icon: Mail,
    title: "Get alerts when new ones open",
    text: "Premium members get an email the moment a new scholarship opens or changes.",
  },
];

const STEPS = [
  {
    num: "1",
    title: "Download Vela",
    text: "Free on Android. One tap and the app is on your phone. On iPhone, open Vela in your browser and add it to your Home Screen.",
  },
  {
    num: "2",
    title: "Register",
    text: "Tell Vela your country and what you want to study.",
  },
  {
    num: "3",
    title: "Find your scholarship",
    text: "See your matches, start your timer and apply on the official page.",
  },
];

export default function ScholarshipsPage() {
  return (
    <div className="w-full bg-white">
      {/* ── HERO ── */}
      <section className="relative overflow-hidden text-center text-white">
        <Image
          src="/scholarships/vela-hero.webp"
          alt="Graduate in a green gown celebrating at sunset"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/55 to-black/75" />
        <div className="relative max-w-3xl mx-auto px-6 py-16 md:py-24">
          <Image
            src="/scholarships/vela-logo.webp"
            alt="Vela logo"
            width={120}
            height={120}
            className="mx-auto mb-4 h-28 w-28 object-contain"
          />
          <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-4">
            Study abroad on a scholarship
          </h1>
          <p className="text-lg text-white/90 max-w-xl mx-auto mb-8">
            Vela finds fully funded and partly funded masters scholarships for
            you, tracks your documents and never lets you miss a deadline.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <DownloadButton
              href={APK_URL}
              className="flex h-[76px] w-72 max-w-full flex-col items-center justify-center rounded-full bg-[#E40014] px-8 py-4 text-center text-base font-bold text-white shadow-xl transition hover:bg-red-700"
            >
              Download the Vela App
              <span className="block text-xs font-semibold text-white/85 mt-1">
                Free to download · Android · 2.9 MB
              </span>
            </DownloadButton>
            <a
              href={WEB_APP_URL}
              className="flex h-[76px] w-72 max-w-full flex-col items-center justify-center rounded-full bg-white px-8 py-4 text-center text-base font-bold text-slate-900 shadow-xl transition hover:bg-slate-100"
            >
              Use Vela on the Web
              <span className="block text-xs font-semibold text-slate-500 mt-1">
                No download needed
              </span>
            </a>
          </div>
          <p className="mt-4 text-sm text-white/85">
            If your phone asks, tap Allow, then Install anyway.
          </p>
        </div>
      </section>

      {/* ── BENEFITS ── */}
      <section className="max-w-6xl mx-auto px-6 py-16 md:py-20">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 text-center mb-3">
          Everything you need in one app
        </h2>
        <p className="text-center text-slate-500 max-w-xl mx-auto mb-10">
          Vela was built for students who want to study abroad but do not know
          where to start.
        </p>
        <div className="grid gap-6 md:grid-cols-3">
          {BENEFITS.map((b) => (
            <div
              key={b.title}
              className="rounded-2xl border border-slate-100 bg-[#F7F6F2] p-7 text-center"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#E40014] text-white">
                <b.icon className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {b.title}
              </h3>
              <p className="text-sm text-slate-600">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="max-w-6xl mx-auto px-6 pb-16 md:pb-20">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 text-center mb-3">
          How it works
        </h2>
        <p className="text-center text-slate-500 max-w-xl mx-auto mb-10">
          Three simple steps between you and your scholarship.
        </p>
        <div className="grid gap-8 md:grid-cols-3 text-center">
          {STEPS.map((s) => (
            <div key={s.num}>
              <div className="text-5xl font-extrabold text-red-600 leading-none">
                {s.num}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-3 mb-2">
                {s.title}
              </h3>
              <p className="text-sm text-slate-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── WATCH HOW VELA WORKS ── */}
      <section className="max-w-6xl mx-auto px-6 pb-16 md:pb-20">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 text-center mb-3">
          Watch how Vela works
        </h2>
        <p className="text-center text-slate-500 max-w-xl mx-auto mb-10">
          See the app in action before you download it.
        </p>
        <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-3xl shadow-2xl border border-slate-100 bg-slate-900">
          <video
            src="/scholarships/vela-tutorial.mp4"
            controls
            playsInline
            preload="metadata"
            className="block w-full aspect-[9/16] object-cover"
          />
        </div>
      </section>

      {/* ── CLOSING CALL TO ACTION ── */}
      <section className="bg-[#E40014] text-white text-center px-6 py-16">
        <h2 className="text-3xl md:text-4xl font-bold mb-3">
          Your future starts with one download
        </h2>
        <p className="text-white/90 mb-8">
          Join the students already finding scholarships with Vela.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <DownloadButton
            href={APK_URL}
            className="flex h-[76px] w-72 max-w-full flex-col items-center justify-center rounded-full bg-white px-8 py-4 text-center text-base font-bold text-[#E40014] shadow-xl transition hover:bg-red-50"
          >
            Download the Vela App
            <span className="block text-xs font-semibold text-[#E40014]/80 mt-1">
              Free to download · Android · 2.9 MB
            </span>
          </DownloadButton>
          <a
            href={WEB_APP_URL}
            className="flex h-[76px] w-72 max-w-full flex-col items-center justify-center rounded-full border-2 border-white px-8 py-4 text-center text-base font-bold text-white shadow-xl transition hover:bg-white/10"
          >
            Use Vela on the Web
            <span className="block text-xs font-semibold text-white/85 mt-1">
              No download needed
            </span>
          </a>
        </div>
        <p className="mt-4 text-sm text-white/90">
          If your phone asks, tap Allow, then Install anyway.
        </p>
      </section>

      {/* ── FOOTER LINE ── */}
      <p className="text-center text-sm text-slate-400 py-6">
        Vela by Scippra Tech Academy · scippra@gmail.com
      </p>
    </div>
  );
}
