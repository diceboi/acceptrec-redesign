import Link from "next/link";
import { notFound } from "next/navigation";
import {
  IconArrowLeft,
  IconArrowRight,
  IconBrandWhatsapp,
  IconBriefcase,
  IconCalendar,
  IconCheck,
  IconChecklist,
  IconClipboardList,
  IconClock,
  IconCurrencyPound,
  IconFileText,
  IconHash,
  IconMapPin,
  IconSparkles,
  IconUsers,
} from "@tabler/icons-react";
import { Navbar } from "@/components/sections/Navbar";
import { Footer } from "@/components/sections/Footer";
import { CtaBanner } from "@/components/sections/CtaBanner";
import { getPublicJobBySlug, getRelatedPublicJobs } from "@/lib/jobs-data";
import {
  buildWhatsAppApplyUrl,
  formatLabel,
  getJobPath,
  hasVisibleHtmlContent,
  isEngineeringJob,
  mapSchemaEmploymentTypes,
  parseCategories,
  parseRichList,
  sanitizeJobHtml,
  stripHtml,
} from "@/lib/job-utils";
import { JobShareButton } from "./JobShareButton";
import { EngineeringApplicationForm } from "./EngineeringApplicationForm";

export const revalidate = 60;

const SITE_URL = "https://www.acceptrec.co.uk";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const job = await getPublicJobBySlug(slug);

  if (!job) {
    return {
      title: "Vacancy Not Found | Accept Recruitment",
      description:
        "This job vacancy is no longer available. Browse our current vacancies across the Midlands.",
    };
  }

  const cleanLocation = stripHtml(job.location);
  const title = cleanLocation
    ? `${job.title} – ${cleanLocation} | Accept Recruitment`
    : `${job.title} | Accept Recruitment`;

  const rawDesc =
    stripHtml(job.shortDescription) ||
    stripHtml(job.longDescription) ||
    `Apply for ${job.title}${cleanLocation ? ` in ${cleanLocation}` : ""}${job.pay ? ` (${job.pay})` : ""} with Accept Recruitment.`;
  const description =
    rawDesc.length > 160 ? `${rawDesc.slice(0, 157).trimEnd()}...` : rawDesc;

  const canonicalUrl = `${SITE_URL}${getJobPath(job)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: canonicalUrl,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

function buildJobPostingJsonLd(job, canonicalUrl) {
  const cleanLocation = stripHtml(job.location);
  const cleanShift = stripHtml(job.shift);
  const isPermanent = job.contractType?.toLowerCase() === "permanent";

  const descriptionParts = [
    stripHtml(job.shortDescription),
    stripHtml(job.dailyDuties),
    stripHtml(job.requiredSkills),
    stripHtml(job.benefits),
    stripHtml(job.longDescription),
  ].filter(Boolean);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: descriptionParts.join("\n\n") || job.title,
    datePosted: job.createdAt || new Date().toISOString(),
    employmentType: mapSchemaEmploymentTypes(job),
    hiringOrganization: {
      "@type": "Organization",
      name: "Accept Recruitment",
      sameAs: SITE_URL,
    },
    url: canonicalUrl,
    directApply: true,
  };

  if (job.ref) {
    jsonLd.identifier = {
      "@type": "PropertyValue",
      name: "Accept Recruitment",
      value: job.ref,
    };
  }

  if (cleanLocation) {
    jsonLd.jobLocation = {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: cleanLocation,
        addressCountry: "GB",
      },
    };
  }

  if (cleanShift) {
    jsonLd.workHours = cleanShift;
  }

  if (job.salaryFix || job.salaryFrom) {
    const valueSpec = {
      "@type": "QuantitativeValue",
      unitText: isPermanent ? "YEAR" : "HOUR",
    };

    if (job.salaryFix) {
      valueSpec.value = Number(job.salaryFix);
    } else if (job.salaryFrom && job.salaryTo) {
      valueSpec.minValue = Number(job.salaryFrom);
      valueSpec.maxValue = Number(job.salaryTo);
    } else if (job.salaryFrom) {
      valueSpec.minValue = Number(job.salaryFrom);
    }

    jsonLd.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "GBP",
      value: valueSpec,
    };
  }

  return jsonLd;
}

export default async function JobDetailPage({ params }) {
  const { slug } = await params;
  const job = await getPublicJobBySlug(slug);

  if (!job) {
    notFound();
  }

  const relatedJobs = await getRelatedPublicJobs(job, 3);

  const cleanLocation = stripHtml(job.location);
  const cleanShift = stripHtml(job.shift);
  const cleanJobType = formatLabel(job.jobType);
  const cleanContractType = formatLabel(job.contractType);
  const categories = parseCategories(job.category);
  const cleanShortDescription = stripHtml(job.shortDescription);

  const duties = parseRichList(job.dailyDuties);
  const requirements = parseRichList(job.requiredSkills);
  const benefits = parseRichList(job.benefits);
  const sanitizedLongDescription = sanitizeJobHtml(job.longDescription);
  const showLongDescription = hasVisibleHtmlContent(sanitizedLongDescription);

  const canonicalUrl = `${SITE_URL}${getJobPath(job)}`;
  const isEngineering = isEngineeringJob(job);
  const whatsappUrl = isEngineering
    ? ""
    : buildWhatsAppApplyUrl(job, canonicalUrl);

  const postedDate = job.createdAt
    ? new Date(job.createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const summaryItems = [
    job.pay && { label: "Pay Rate", value: job.pay, icon: IconCurrencyPound },
    cleanLocation && { label: "Location", value: cleanLocation, icon: IconMapPin },
    cleanShift && { label: "Shift Pattern", value: cleanShift, icon: IconClock },
    cleanJobType && { label: "Job Type", value: cleanJobType, icon: IconBriefcase },
    cleanContractType && {
      label: "Contract",
      value: cleanContractType,
      icon: IconFileText,
    },
    categories.length > 0 && {
      label: "Sector",
      value: categories.join(", "),
      icon: IconSparkles,
    },
    job.positions && {
      label: "Openings",
      value: `${job.positions} ${job.positions === 1 ? "position" : "positions"}`,
      icon: IconUsers,
    },
    job.ref && { label: "Reference", value: job.ref, icon: IconHash, mono: true },
    postedDate && { label: "Posted", value: postedDate, icon: IconCalendar },
  ].filter(Boolean);

  const jsonLd = buildJobPostingJsonLd(job, canonicalUrl);

  return (
    <div className="bg-navy-900 min-h-screen">
      <Navbar />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <main>
        {/* Hero Header */}
        <section className="relative w-full overflow-hidden bg-navy-900 pt-32 pb-14 md:pt-36 md:pb-16">
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <div
              className="absolute rounded-full animate-pulse"
              style={{
                height: "75%",
                width: "55%",
                left: "-10%",
                top: "-15%",
                background: "var(--color-teal-5)",
                opacity: 0.12,
                filter: "blur(90px)",
              }}
            />
            <div
              className="absolute rounded-full animate-pulse"
              style={{
                height: "65%",
                width: "50%",
                right: "-10%",
                top: "-5%",
                background: "var(--color-purple-5)",
                opacity: 0.16,
                filter: "blur(100px)",
                animationDelay: "1s",
              }}
            />
          </div>
          <div className="pointer-events-none absolute inset-0 dot-pattern opacity-20" />

          <div className="relative z-10 mx-auto max-w-[1140px] px-6">
            {/* Breadcrumb / Back */}
            <nav aria-label="Breadcrumb" className="mb-8">
              <ol className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/50">
                <li>
                  <Link
                    href="/jobs"
                    className="inline-flex items-center gap-2 text-teal-4 hover:text-teal-3 transition-colors"
                  >
                    <IconArrowLeft size={15} aria-hidden="true" />
                    <span>All Vacancies</span>
                  </Link>
                </li>
                <li aria-hidden="true" className="text-white/25">
                  /
                </li>
                <li
                  aria-current="page"
                  className="text-white/60 truncate max-w-[260px] sm:max-w-md"
                >
                  {job.title}
                </li>
              </ol>
            </nav>

            {/* Category & Type Badges */}
            <div className="flex flex-wrap items-center gap-2.5 mb-6">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center px-3 py-1 rounded-full border border-teal-5/30 bg-teal-5/10 text-teal-4 text-xs font-semibold uppercase tracking-wider"
                >
                  {cat}
                </span>
              ))}
              {cleanContractType && (
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-white/10 bg-white/5 text-white/70 text-xs font-semibold uppercase tracking-wider">
                  {cleanContractType}
                </span>
              )}
              {cleanJobType && (
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-white/10 bg-white/5 text-white/70 text-xs font-semibold uppercase tracking-wider">
                  {cleanJobType}
                </span>
              )}
              {job.ref && (
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-white/10 bg-white/5 text-white/60 text-xs font-mono font-semibold tracking-wider">
                  {job.ref}
                </span>
              )}
            </div>

            {/* Title & Pay */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl">
                <h1 className="font-sans text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] tracking-tight text-white mb-6">
                  {job.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-semibold text-[#8B98AB]">
                  {cleanLocation && (
                    <span className="inline-flex items-center gap-2">
                      <IconMapPin
                        size={17}
                        className="text-teal-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{cleanLocation}</span>
                    </span>
                  )}
                  {cleanShift && (
                    <span className="inline-flex items-center gap-2">
                      <IconClock
                        size={17}
                        className="text-teal-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{cleanShift}</span>
                    </span>
                  )}
                  {job.positions > 0 && (
                    <span className="inline-flex items-center gap-2">
                      <IconUsers
                        size={17}
                        className="text-teal-5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {job.positions}{" "}
                        {job.positions === 1 ? "position" : "positions"}{" "}
                        available
                      </span>
                    </span>
                  )}
                  {postedDate && (
                    <span className="inline-flex items-center gap-2">
                      <IconCalendar
                        size={17}
                        className="text-teal-5 shrink-0"
                        aria-hidden="true"
                      />
                      <time dateTime={job.createdAt}>Posted {postedDate}</time>
                    </span>
                  )}
                </div>
              </div>

              {job.pay && (
                <div className="glass-card rounded-2xl px-6 py-4 border border-teal-5/25 shrink-0 self-start lg:self-end">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-white/50 mb-1">
                    Pay Rate
                  </div>
                  <div className="flex items-center gap-1.5 text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    <IconCurrencyPound
                      size={24}
                      className="text-teal-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{job.pay.replace(/^£/, "")}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-0 left-0 h-24 w-full bg-gradient-to-t from-navy-700 to-transparent" />
        </section>

        {/* Main Details + Sticky Sidebar */}
        <section className="bg-navy-700 pt-8 pb-24">
          <div className="mx-auto max-w-[1140px] px-6">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
              {/* Left Column: Full Job Details */}
              <article className="space-y-6">
                {/* Role Overview (Short Description) */}
                {cleanShortDescription && (
                  <div className="glass-card rounded-2xl p-6 sm:p-8">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-5/10 border border-teal-5/20 text-teal-4 shrink-0">
                        <IconBriefcase size={20} aria-hidden="true" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                        About the Role
                      </h2>
                    </div>
                    <p className="text-white/80 text-base sm:text-lg leading-relaxed whitespace-pre-line">
                      {cleanShortDescription}
                    </p>
                  </div>
                )}

                {/* Daily Duties */}
                {duties.items.length > 0 && (
                  <div className="glass-card rounded-2xl p-6 sm:p-8">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-5/10 border border-teal-5/20 text-teal-4 shrink-0">
                        <IconClipboardList size={20} aria-hidden="true" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                        Daily Duties &amp; Responsibilities
                      </h2>
                    </div>
                    {duties.intro && (
                      <p className="text-white/70 text-sm sm:text-base mb-4">
                        {duties.intro}
                      </p>
                    )}
                    <ul className="space-y-3.5">
                      {duties.items.map((duty, i) => (
                        <li key={i} className="flex items-start gap-3.5">
                          <span
                            className="mt-2 h-2 w-2 rounded-full bg-teal-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-white/80 text-sm sm:text-base leading-relaxed">
                            {duty}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Required Skills / Requirements */}
                {requirements.items.length > 0 && (
                  <div className="glass-card rounded-2xl p-6 sm:p-8">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-5/10 border border-teal-5/20 text-teal-4 shrink-0">
                        <IconChecklist size={20} aria-hidden="true" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                        Requirements &amp; Skills
                      </h2>
                    </div>
                    {requirements.intro && (
                      <p className="text-white/70 text-sm sm:text-base mb-4">
                        {requirements.intro}
                      </p>
                    )}
                    <ul className="space-y-3.5">
                      {requirements.items.map((req, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <IconCheck
                            size={18}
                            className="text-teal-5 shrink-0 mt-0.5"
                            strokeWidth={2.75}
                            aria-hidden="true"
                          />
                          <span className="text-white/80 text-sm sm:text-base leading-relaxed">
                            {req}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Benefits */}
                {benefits.items.length > 0 && (
                  <div className="glass-card rounded-2xl p-6 sm:p-8 border border-teal-5/20">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-5/15 border border-teal-5/30 text-teal-4 shrink-0">
                        <IconSparkles size={20} aria-hidden="true" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                        Benefits &amp; Perks
                      </h2>
                    </div>
                    {benefits.intro && (
                      <p className="text-white/70 text-sm sm:text-base mb-4">
                        {benefits.intro}
                      </p>
                    )}
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {benefits.items.map((benefit, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5"
                        >
                          <IconCheck
                            size={17}
                            className="text-teal-4 shrink-0 mt-0.5"
                            strokeWidth={2.75}
                            aria-hidden="true"
                          />
                          <span className="text-white/80 text-sm leading-relaxed">
                            {benefit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Full / Additional Description */}
                {showLongDescription && (
                  <div className="glass-card rounded-2xl p-6 sm:p-8">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-5/10 border border-teal-5/20 text-teal-4 shrink-0">
                        <IconFileText size={20} aria-hidden="true" />
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
                        {cleanShortDescription
                          ? "Additional Information"
                          : "Full Job Description"}
                      </h2>
                    </div>
                    <div
                      className="prose dark:prose-invert prose-teal max-w-none
                                 prose-headings:font-semibold prose-headings:text-navy-900 dark:prose-headings:text-white
                                 prose-p:text-slate-600 dark:prose-p:text-white/75 prose-p:leading-relaxed
                                 prose-li:text-slate-600 dark:prose-li:text-white/75
                                 prose-strong:text-navy-900 dark:prose-strong:text-white
                                 prose-a:text-teal-6 dark:prose-a:text-teal-4 prose-a:no-underline hover:prose-a:underline"
                      dangerouslySetInnerHTML={{
                        __html: sanitizedLongDescription,
                      }}
                    />
                  </div>
                )}

                {/* Engineering Application Form (replaces WhatsApp for Engineering jobs) */}
                {isEngineering && (
                  <EngineeringApplicationForm
                    job={{
                      id: job.id,
                      title: job.title,
                      ref: job.ref,
                      location: cleanLocation,
                      pay: job.pay,
                    }}
                    canonicalUrl={canonicalUrl}
                  />
                )}
              </article>

              {/* Right Column: Sticky Apply & Summary Sidebar */}
              <aside
                aria-label="Job summary and application"
                className="lg:sticky lg:top-28 space-y-6"
              >
                {/* Apply Card */}
                <div className="glass-card rounded-2xl p-6 sm:p-7 border border-teal-5/30 teal-glow-sm">
                  <div className="mb-6">
                    <p className="text-xs font-semibold uppercase tracking-widest text-teal-4 mb-1.5">
                      {isEngineering ? "Engineering Desk" : "Quick Application"}
                    </p>
                    <h2 className="text-xl font-semibold text-white tracking-tight">
                      Interested in this role?
                    </h2>
                    <p className="text-sm text-white/60 mt-1.5 leading-relaxed">
                      {isEngineering
                        ? "Apply directly using the form below with your CV. Our Engineering consultants will review your application."
                        : "Message our team directly on WhatsApp or complete our 2-minute online registration form."}
                    </p>
                  </div>

                  <div className="space-y-3">
                    {isEngineering ? (
                      <a
                        href="#apply"
                        className="w-full flex items-center justify-center gap-2.5 bg-teal-5 text-black font-semibold uppercase tracking-widest text-xs py-4 px-5 rounded-full hover:bg-white transition-all shadow-lg shadow-teal-5/15"
                      >
                        <span>Apply Now</span>
                        <IconArrowRight size={16} aria-hidden="true" />
                      </a>
                    ) : (
                      <>
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-3 bg-teal-5 text-black font-semibold uppercase tracking-widest text-xs py-4 px-5 rounded-full hover:bg-white transition-all shadow-lg shadow-teal-5/15"
                        >
                          <IconBrandWhatsapp size={19} aria-hidden="true" />
                          <span>Apply via WhatsApp</span>
                        </a>

                        <Link
                          href="/registration"
                          className="w-full flex items-center justify-center gap-2 rounded-full border border-teal-5/35 bg-teal-5/10 text-teal-4 font-semibold uppercase tracking-widest text-xs py-4 px-5 hover:bg-teal-5/20 transition-colors"
                        >
                          <span>Register Online</span>
                          <IconArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </>
                    )}

                    <JobShareButton title={job.title} url={canonicalUrl} />
                  </div>
                </div>

                {/* Job Overview Metadata List */}
                {summaryItems.length > 0 && (
                  <div className="glass-card rounded-2xl p-6 sm:p-7">
                    <h2 className="text-base font-semibold uppercase tracking-widest text-white/60 mb-5">
                      Job Overview
                    </h2>
                    <dl className="divide-y divide-white/5">
                      {summaryItems.map(({ label, value, icon: Icon, mono }) => (
                        <div
                          key={label}
                          className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                        >
                          <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/50 shrink-0 pt-0.5">
                            <Icon
                              size={15}
                              className="text-teal-5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{label}</span>
                          </dt>
                          <dd
                            className={`text-sm font-semibold text-white text-right ${
                              mono ? "font-mono text-xs pt-0.5" : ""
                            }`}
                          >
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {/* Questions card */}
                <div className="glass-card rounded-2xl p-6">
                  <h2 className="text-base font-semibold text-white mb-2">
                    Have questions about this role?
                  </h2>
                  <p className="text-sm text-white/60 leading-relaxed mb-4">
                    Our local recruitment consultants in Leicester, Coventry,
                    and Tamworth are ready to help.
                  </p>
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-4 hover:text-teal-3 transition-colors"
                  >
                    <span>Contact our team</span>
                    <IconArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </aside>
            </div>

            {/* Related Vacancies */}
            {relatedJobs.length > 0 && (
              <div className="mt-20 pt-14 border-t border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-teal-4 mb-2">
                      Explore More
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                      Similar Vacancies
                    </h2>
                  </div>
                  <Link
                    href="/jobs"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-teal-4 hover:text-teal-3 transition-colors"
                  >
                    <span>View all vacancies</span>
                    <IconArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {relatedJobs.map((rel) => {
                    const relLocation = stripHtml(rel.location);
                    const relShift = stripHtml(rel.shift);
                    return (
                      <article
                        key={rel.id}
                        className="relative glass-card rounded-2xl p-6 hover:border-teal-5/35 transition-all duration-300 hover:teal-glow-sm group flex flex-col"
                      >
                        <h3 className="text-lg font-semibold text-white tracking-tight mb-3 group-hover:text-teal-4 transition-colors">
                          <Link
                            href={getJobPath(rel)}
                            className="after:absolute after:inset-0 focus:outline-none focus-visible:underline"
                          >
                            {rel.title}
                          </Link>
                        </h3>

                        <div className="flex flex-wrap gap-x-4 gap-y-2 mb-5 text-xs font-semibold uppercase tracking-widest text-[#8B98AB]">
                          {relLocation && (
                            <span className="inline-flex items-center gap-1.5">
                              <IconMapPin
                                size={14}
                                className="text-teal-5 shrink-0"
                                aria-hidden="true"
                              />
                              {relLocation}
                            </span>
                          )}
                          {relShift && (
                            <span className="inline-flex items-center gap-1.5">
                              <IconClock
                                size={14}
                                className="text-teal-5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate max-w-[180px]">
                                {relShift}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between gap-3">
                          {rel.pay ? (
                            <span className="text-white font-semibold text-lg">
                              {rel.pay}
                            </span>
                          ) : (
                            <span className="text-white/50 text-sm">
                              Competitive
                            </span>
                          )}
                          <span
                            aria-hidden="true"
                            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-teal-4 group-hover:translate-x-0.5 transition-transform"
                          >
                            View role
                            <IconArrowRight size={14} />
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        <CtaBanner
          badge="CAN'T FIND WHAT YOU'RE LOOKING FOR?"
          title="Register and we'll find"
          titleHighlight="the right role."
          subtitle="Register with us and we'll contact you when the right role comes in. Jobs get filled fast — don't miss out."
          primaryButtonText="Register Now"
          secondaryButtonText="All Vacancies"
          primaryButtonHref="/registration"
          secondaryButtonHref="/jobs"
        />
      </main>

      <Footer />
    </div>
  );
}
