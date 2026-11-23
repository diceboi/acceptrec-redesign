import Link from "next/link";
import { IconArrowLeft, IconBriefcaseOff, IconArrowRight } from "@tabler/icons-react";
import { Navbar } from "@/components/sections/Navbar";
import { Footer } from "@/components/sections/Footer";

export default function JobNotFound() {
  return (
    <div className="bg-navy-900 min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-6 pt-32 pb-24">
        <div className="glass-card rounded-3xl p-8 sm:p-12 max-w-xl w-full text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-5/10 border border-teal-5/20 text-teal-4">
            <IconBriefcaseOff size={32} aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight mb-3">
            This vacancy is no longer available
          </h1>
          <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-8">
            The role you&apos;re looking for may have already been filled or
            closed. We post new opportunities every week — check out our live
            vacancies or register to hear about similar roles first.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/jobs"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-teal-5 px-7 py-3.5 text-xs font-semibold uppercase tracking-widest text-black hover:bg-white transition-colors"
            >
              <IconArrowLeft size={16} aria-hidden="true" />
              <span>Browse All Vacancies</span>
            </Link>
            <Link
              href="/registration"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-teal-5/35 bg-teal-5/10 px-7 py-3.5 text-xs font-semibold uppercase tracking-widest text-teal-4 hover:bg-teal-5/20 transition-colors"
            >
              <span>Register With Us</span>
              <IconArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
