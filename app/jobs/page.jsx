"use client";

import { useEffect, useState } from "react";
import {
  MapPin,
  Search,
  Briefcase,
  Clock,
  Building2,
  SearchX,
  Banknote,
  ArrowUpRight,
} from "lucide-react";

const CATEGORIES = [
  "All",
  "Video Editing",
  "Web Development",
  "Data Analysis",
  "Graphic Design",
  "UI/UX Design",
  "AI & Prompt Engineering",
];

const LOCATIONS = ["All Locations", "Lagos", "Abuja", "Oyo", "Remote", "Nigeria"];

// Real, open jobs in Nigeria, centred on the skills Scippra teaches.
// Every apply link was verified live on 5 December 2026.
// Salaries are shown only where the employer listed one.
const JOBS = [
  {
    id: 1,
    title: "Freelance Video Editor",
    company: "Perry Vista",
    location: "Nigeria",
    locations: ["Nigeria"],
    type: "Contract & Temporary",
    salary: "₦150,000 – ₦200,000+/week",
    category: "Video Editing",
    url: "https://www.jobberman.com/listings/freelance-video-editor-qzggxp",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 2,
    title: "Video Editor & Motion Designer",
    company: "Rebirthed Marketing",
    location: "Remote (Nigeria)",
    locations: ["Remote"],
    type: "Full-time · Remote",
    salary: "₦200,000 – ₦250,000/month",
    category: "Video Editing",
    url: "https://www.jobberman.com/listings/video-editor-motion-designer-8mnkw9",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 3,
    title: "Video Editor (Nigeria)",
    company: "Nysonian Inc.",
    location: "Remote (Nigeria)",
    locations: ["Remote"],
    type: "Full-time · Remote",
    salary: null,
    category: "Video Editing",
    url: "https://www.jobberman.com/listings/video-editor-nigeria-k725pw",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 4,
    title: "Video Content Producer & Editor",
    company: "Bricks and Beyond",
    location: "Chevron, Lekki–Ajah Axis, Lagos",
    locations: ["Lagos"],
    type: "Full-time · Hybrid",
    salary: "₦1,500,000 – ₦2,000,000/year",
    category: "Video Editing",
    url: "https://www.jobberman.com/listings/video-content-producer-editor-qz6j07",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 5,
    title: "Frontend Web Developer VueJs/React",
    company: "Fortran House Technologies",
    location: "Lagos (Remote / Hybrid)",
    locations: ["Lagos"],
    type: "Full Time",
    salary: null,
    category: "Web Development",
    url: "https://www.jobberman.com/listings/frontend-web-developer-vuejsreact-2k5zk2",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 6,
    title: "Full Stack Web Developer Laravel",
    company: "Fortran House Technologies",
    location: "Lagos",
    locations: ["Lagos"],
    type: "Full Time · Hybrid",
    salary: "₦400,000/month",
    category: "Web Development",
    url: "https://www.jobberman.com/listings/full-stack-web-developer-laravel-pg2m9q",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 7,
    title: "Full Stack Engineer (NestJS Backend & Next.js Frontend)",
    company: "Lorgarithm",
    location: "Lagos (Hybrid)",
    locations: ["Lagos"],
    type: "Full Time",
    salary: "₦600,000 – ₦1,000,000",
    category: "Web Development",
    url: "https://www.jobberman.com/listings/full-stack-engineer-nestjs-backend-nextjs-frontend-6qzkp8",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 8,
    title: "Full Stack Developer (MERN)",
    company: "Tezza Business Solutions Ltd",
    location: "Magodo Phase 1, Lagos",
    locations: ["Lagos"],
    type: "Full Time · Hybrid",
    salary: null,
    category: "Web Development",
    url: "https://www.jobberman.com/listings/full-stack-developer-mern-5pvd0n",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 9,
    title: "Data Analyst",
    company: "Transsion Holdings",
    location: "Lagos",
    locations: ["Lagos"],
    type: "Full Time",
    salary: null,
    category: "Data Analysis",
    url: "https://www.myjobmag.com/jobs/data-analyst-at-transsion-holdings-1",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 10,
    title: "Data Analyst Coordinator",
    company: "Ieng Nigeria",
    location: "Lagos",
    locations: ["Lagos"],
    type: "Full Time · Onsite",
    salary: null,
    category: "Data Analysis",
    url: "https://www.myjobmag.com/jobs/data-analyst-coordinator-at-ieng-nigeria",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 11,
    title: "Business & Performance Data Analyst",
    company: "Dangote Industries Limited",
    location: "Lagos",
    locations: ["Lagos"],
    type: "Full Time",
    salary: null,
    category: "Data Analysis",
    url: "https://www.myjobmag.com/job/business-performance-data-analyst-dangote",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 12,
    title: "Senior Systems Engineering Data Analyst",
    company: "Zipline",
    location: "Abuja, Lagos",
    locations: ["Abuja", "Lagos"],
    type: "Full Time",
    salary: null,
    category: "Data Analysis",
    url: "https://www.myjobmag.com/job/senior-systems-engineering-data-analyst-zipline-1",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 13,
    title: "Graphics Designer/ Social Media",
    company: "National Institute of Credit Administration",
    location: "Lagos",
    locations: ["Lagos"],
    type: "Full-time · Onsite",
    salary: "₦150,000 – ₦200,000/month",
    category: "Graphic Design",
    url: "https://www.myjobmag.com/jobs/graphics-designer-social-media-at-national-institute-of-credit-administration-3",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 14,
    title: "Graphics Designer",
    company: "Lenzo Homes Ltd",
    location: "Abuja",
    locations: ["Abuja"],
    type: "Full-time · Hybrid",
    salary: "₦150,000 – ₦200,000/month",
    category: "Graphic Design",
    url: "https://www.myjobmag.com/job/graphics-designer-lenzo-homes-ltd",
    source: "MyJobMag",
    deadline: null,
  },
  {
    id: 16,
    title: "Graphics Designer",
    company: "Edukom HR Solutions Limited",
    location: "Abuja",
    locations: ["Abuja"],
    type: null,
    salary: "₦4,000,000 – ₦6,480,000/year",
    category: "Graphic Design",
    url: "https://www.myjobnigeria.com/jobs/graphics-designer-via-edukom-hr-solutions-limited-abuja/",
    source: "MyJobNigeria",
    deadline: null,
  },
  {
    id: 17,
    title: "AI-Native UI/UX Designer",
    company: "AmorServ",
    location: "Nigeria (Remote)",
    locations: ["Remote"],
    type: "Full Time",
    salary: null,
    category: "UI/UX Design",
    url: "https://www.jobberman.com/listings/ai-native-uiux-designer-8mgqez",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 18,
    title: "UI/UX Designer",
    company: "Qataloog",
    location: "Nigeria (Remote)",
    locations: ["Remote"],
    type: "Remote",
    salary: null,
    category: "UI/UX Design",
    url: "https://www.jobberman.com/listings/uiux-designer-8mnd4z",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 20,
    title: "UI/UX Designer",
    company: "E-Hotels Transit Bnb Limited",
    location: "Nigeria",
    locations: ["Nigeria"],
    type: "Full Time",
    salary: null,
    category: "UI/UX Design",
    url: "https://www.jobberman.com/listings/uiux-designer-45pwz8",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 21,
    title: "Senior Prompt Engineer",
    company: "Agentous Inc.",
    location: "Nigeria",
    locations: ["Nigeria"],
    type: "Full-Time",
    salary: "₦800,000 – ₦1,100,000/month",
    category: "AI & Prompt Engineering",
    url: "https://www.jobberman.com/listings/senior-prompt-engineer-rr52rn",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 22,
    title: "AI Engineer",
    company: "Ardent Universe Consulting",
    location: "Nigeria (Remote)",
    locations: ["Remote"],
    type: "Full Time",
    salary: null,
    category: "AI & Prompt Engineering",
    url: "https://www.jobberman.com/listings/ai-engineer-0kdexd",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 23,
    title: "SENIOR SPECIALIST – AI/ML ENGINEER",
    company: "Alphabeta Consulting LLP",
    location: "Nigeria",
    locations: ["Nigeria"],
    type: null,
    salary: null,
    category: "AI & Prompt Engineering",
    url: "https://www.jobberman.com/listings/senior-specialist-aiml-engineer-pg26q0",
    source: "Jobberman",
    deadline: null,
  },
  {
    id: 24,
    title: "Senior AI Engineer (Internal Tools & Agents)",
    company: "Jobgether",
    location: "Nigeria (Remote)",
    locations: ["Remote"],
    type: null,
    salary: null,
    category: "AI & Prompt Engineering",
    url: "https://www.jobberman.com/listings/senior-ai-engineer-internal-tools-agents-5pvrxp",
    source: "Jobberman",
    deadline: null,
  },
];

export default function JobsPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [location, setLocation] = useState("All Locations");
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 8;

  // Back to page 1 whenever the search or filters change.
  useEffect(() => {
    setPage(1);
  }, [query, category, location]);

  const filteredJobs = JOBS.filter((job) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      q === "" ||
      job.title.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q) ||
      job.location.toLowerCase().includes(q);
    const matchesCategory = category === "All" || job.category === category;
    const matchesLocation =
      location === "All Locations" || job.locations.includes(location);
    return matchesQuery && matchesCategory && matchesLocation;
  });

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedJobs = filteredJobs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* HERO */}
      <div className="bg-linear-to-r from-red-900 via-red-800 to-red-700 pb-20 pt-12 sm:pb-24 sm:pt-16 px-4">
        <div className="max-w-7xl mx-auto text-center space-y-4">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
            Find Your Next <span className="text-orange-200">Tech Role</span>
          </h1>
          <p className="text-red-100 text-base sm:text-lg md:text-xl max-w-2xl mx-auto">
            Real, open tech jobs in Nigeria, matched to the skills we teach at
            Scippra. Tap a job to apply on the employer&apos;s own site.
          </p>
        </div>
      </div>

      {/* SEARCH + FILTERS */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="bg-white rounded-2xl shadow-xl p-3 border border-gray-100">
          <div className="flex items-center gap-3 w-full bg-gray-50 rounded-xl px-4 py-3 border border-transparent focus-within:border-red-500 focus-within:bg-white transition-all">
            <Search size={20} className="text-red-500 shrink-0" />
            <input
              type="text"
              placeholder="Search job title, company or place"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent outline-none text-gray-800 placeholder-gray-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3 sm:flex sm:flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={
                  (category === cat
                    ? "bg-red-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-700") +
                  " flex w-full sm:w-auto min-h-11 sm:min-h-0 items-center justify-center px-4 py-2 rounded-full text-xs font-semibold text-center leading-tight transition-colors" +
                  (cat === "AI & Prompt Engineering"
                    ? " col-span-2 sm:col-span-1"
                    : "")
                }
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-2 sm:flex sm:flex-wrap">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                onClick={() => setLocation(loc)}
                className={
                  (location === loc
                    ? "bg-red-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-red-50 hover:text-red-700") +
                  " flex w-full sm:w-auto min-h-11 sm:min-h-0 items-center justify-center px-4 py-2 rounded-full text-xs font-semibold text-center leading-tight transition-colors"
                }
              >
                {loc}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* JOB LIST */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-gray-900">
            {filteredJobs.length} open{" "}
            {filteredJobs.length === 1 ? "role" : "roles"} in Nigeria
          </h2>
          <span className="text-sm text-gray-500">
            Listings checked 5 Dec 2026
          </span>
        </div>

        {filteredJobs.length > 0 ? (
          <>
          <div className="space-y-4">
            {pagedJobs.map((job) => (
              <div
                key={job.id}
                className="group bg-white rounded-2xl shadow-sm hover:shadow-lg border border-gray-100 hover:border-red-100 transition-all duration-300 p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:gap-6 items-start sm:items-center relative overflow-hidden"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-red-600 scale-y-0 group-hover:scale-y-100 transition-transform origin-bottom"></div>

                <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-100 group-hover:bg-red-600 group-hover:text-white transition-colors duration-300">
                  <Briefcase size={24} />
                </div>

                <div className="flex-1 space-y-2 w-full min-w-0">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-base sm:text-lg font-bold text-gray-900 group-hover:text-red-700 transition-colors line-clamp-2 sm:line-clamp-1 break-words"
                  >
                    {job.title}
                  </a>

                  <p className="text-sm text-gray-700 font-medium flex items-center gap-1.5">
                    <Building2 size={16} className="text-gray-400" />
                    {job.company}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-gray-500 pt-1">
                    <span className="flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
                      <MapPin size={13} className="text-red-500" />
                      {job.location}
                    </span>

                    {job.type && (
                      <span className="flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
                        <Clock size={13} className="text-red-500" />
                        {job.type}
                      </span>
                    )}

                    {job.salary && (
                      <span className="flex items-center gap-1 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
                        <Banknote size={13} className="text-red-500" />
                        {job.salary}
                      </span>
                    )}

                    {job.deadline && (
                      <span className="flex items-center gap-1 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-md border border-amber-100">
                        {job.deadline}
                      </span>
                    )}

                    <span className="bg-red-50 text-red-700 px-2.5 py-1 rounded-md border border-red-100">
                      {job.category}
                    </span>
                  </div>

                  <p className="text-xs text-gray-400">
                    Listed on {job.source}
                  </p>
                </div>

                <div className="w-full sm:w-auto mt-1 sm:mt-0 flex shrink-0">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full text-center bg-red-600 hover:bg-red-700 text-white px-6 py-3 sm:py-2.5 rounded-xl text-sm font-semibold transition-colors duration-200 flex items-center justify-center gap-1.5"
                  >
                    View &amp; Apply <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* PAGINATION */}
          {totalPages > 1 && (
            <nav
              className="mt-8 flex flex-col items-center gap-3"
              aria-label="Job pages"
            >
              <p className="text-sm text-gray-500 text-center">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredJobs.length)} of{" "}
                {filteredJobs.length} roles
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="min-h-11 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:text-red-700 disabled:opacity-40 disabled:pointer-events-none"
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (n) => (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      aria-current={n === currentPage ? "page" : undefined}
                      className={
                        n === currentPage
                          ? "min-h-11 min-w-11 px-3.5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold"
                          : "min-h-11 min-w-11 px-3.5 py-2.5 rounded-xl border bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:text-red-700 text-sm font-semibold transition-colors"
                      }
                    >
                      {n}
                    </button>
                  )
                )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="min-h-11 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors bg-white text-gray-700 border-gray-200 hover:border-red-300 hover:text-red-700 disabled:opacity-40 disabled:pointer-events-none"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
          </>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 flex flex-col items-center justify-center text-center">
            <div className="bg-gray-50 p-6 rounded-full mb-4">
              <SearchX size={48} className="text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">
              No jobs found
            </h3>
            <p className="text-gray-500 max-w-md">
              We couldn&apos;t find any jobs matching your search. Try a
              different title, company, place or filter.
            </p>
            <button
              onClick={() => {
                setQuery("");
                setCategory("All");
                setLocation("All Locations");
              }}
              className="mt-6 text-red-600 font-medium hover:underline"
            >
              Clear search and filters
            </button>
          </div>
        )}

        <p className="text-center text-xs text-gray-400 mt-10">
          Scippra lists real openings from employers across Nigeria. Always
          confirm the details on the employer&apos;s page before applying.
        </p>
      </div>
    </div>
  );
}
