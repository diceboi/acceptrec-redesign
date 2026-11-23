"use client";

import { useState } from "react";
import { IconShare, IconCheck } from "@tabler/icons-react";

export function JobShareButton({ title, url }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl =
      typeof window !== "undefined" ? window.location.href : url;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${title} | Accept Recruitment`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        // User cancelled or share failed; fall through to clipboard if not AbortError
        if (err?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older browsers
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-xs font-semibold uppercase tracking-widest text-white/70 hover:border-teal-5/40 hover:text-teal-4 transition-colors cursor-pointer"
    >
      {copied ? (
        <>
          <IconCheck size={16} className="text-teal-4" aria-hidden="true" />
          <span>Link Copied</span>
        </>
      ) : (
        <>
          <IconShare size={16} className="text-teal-5" aria-hidden="true" />
          <span>Share This Vacancy</span>
        </>
      )}
    </button>
  );
}
