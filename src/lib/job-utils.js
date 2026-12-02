/**
 * Shared formatting, sanitization, and URL helpers for public job listings.
 */

const NAMED_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&pound;": "£",
  "&ndash;": "–",
  "&mdash;": "—",
  "&lsquo;": "'",
  "&rsquo;": "'",
  "&ldquo;": '"',
  "&rdquo;": '"',
  "&bull;": "•",
};

/** Decode common named and numeric HTML entities */
export function decodeHtmlEntities(text) {
  if (!text) return "";
  return text.replace(/&[a-z]+;|&#\d+;|&#x[0-9a-f]+;/gi, (entity) => {
    const lower = entity.toLowerCase();
    if (NAMED_ENTITIES[lower]) return NAMED_ENTITIES[lower];
    if (lower.startsWith("&#x")) {
      const code = parseInt(lower.slice(3, -1), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
    }
    if (lower.startsWith("&#")) {
      const code = parseInt(lower.slice(2, -1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : entity;
    }
    return entity;
  });
}

/** Strip HTML tags and decode entities */
export function stripHtml(html) {
  if (!html) return "";
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract bullet-point text items from HTML list content.
 * Optionally also captures any lead-in paragraph before the list.
 */
export function parseRichList(html, limit = null) {
  if (!html) return { intro: "", items: [] };

  const liMatches = html.match(/<li[^>]*>([\s\S]*?)<\/li>/gi) || [];
  let items = [];
  let intro = "";

  if (liMatches.length > 0) {
    // Capture any text before the first <ul> or <ol> as an intro line
    const listStartIdx = html.search(/<(?:ul|ol)\b/i);
    if (listStartIdx > 0) {
      intro = stripHtml(html.slice(0, listStartIdx));
    }

    items = liMatches.map((li) => stripHtml(li)).filter(Boolean);
  } else {
    items = stripHtml(html)
      .split(/[•\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 1);
  }

  if (typeof limit === "number" && limit > 0) {
    items = items.slice(0, limit);
  }

  return { intro, items };
}

/** Convenience wrapper returning only the extracted list items */
export function extractListItems(html, limit = null) {
  return parseRichList(html, limit).items;
}

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
  "hr",
]);

/**
 * Server-safe allowlist HTML sanitizer for job descriptions authored in TipTap/WordPress.
 * Strips dangerous elements/content (script, style, iframe, object, embed, form, svg)
 * and removes all attributes except safe href/rel/target on <a> tags.
 */
export function sanitizeJobHtml(html) {
  if (!html) return "";

  // Remove dangerous elements along with their content
  let cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|iframe|object|embed|applet|form|input|button|textarea|select|svg|math|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(
      /<(script|style|iframe|object|embed|applet|form|input|button|textarea|select|svg|math|meta|link|base)\b[^>]*\/?>/gi,
      "",
    );

  // Filter remaining tags against allowlist
  cleaned = cleaned.replace(
    /<\/?([a-z0-9]+)\b([^>]*)>/gi,
    (match, rawTag, rawAttrs) => {
      const tag = rawTag.toLowerCase();
      const isClosing = match.startsWith("</");

      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }

      if (isClosing) {
        return tag === "br" || tag === "hr" ? "" : `</${tag}>`;
      }

      if (tag === "br" || tag === "hr") {
        return `<${tag} />`;
      }

      if (tag === "a") {
        const hrefMatch = rawAttrs.match(
          /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
        );
        const rawHref = (
          hrefMatch?.[1] ||
          hrefMatch?.[2] ||
          hrefMatch?.[3] ||
          ""
        ).trim();
        const decodedHref = decodeHtmlEntities(rawHref).replace(
          /[\u0000-\u001F\s]+/g,
          "",
        );
        const isSafeHref = /^(https?:\/\/|mailto:|tel:|\/)/i.test(decodedHref);

        if (!isSafeHref) {
          return "<a>";
        }

        const safeHref = rawHref.replace(/"/g, "&quot;");
        const isExternal = /^https?:\/\//i.test(decodedHref);
        return isExternal
          ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">`
          : `<a href="${safeHref}">`;
      }

      return `<${tag}>`;
    },
  );

  // Remove empty paragraphs like <p></p> or <p>&nbsp;</p>
  cleaned = cleaned
    .replace(/<p>\s*(?:&nbsp;|<br\s*\/?>|\s)*<\/p>/gi, "")
    .trim();

  return cleaned;
}

/** Check whether HTML has meaningful visible text */
export function hasVisibleHtmlContent(html) {
  return stripHtml(html).length > 0;
}

/** Title-case strings like "full time" -> "Full Time" */
export function formatLabel(value) {
  if (!value) return "";
  const clean = stripHtml(value);
  if (!clean) return "";
  // Only normalize if completely lowercase
  if (clean === clean.toLowerCase()) {
    return clean.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return clean;
}

/** Split comma-separated categories into clean array */
export function parseCategories(category) {
  if (!category) return [];
  return category
    .split(",")
    .map((c) => stripHtml(c))
    .filter(Boolean);
}

/** Build the public URL path for a job advert */
export function getJobPath(job) {
  const segment = job?.slug
    ? encodeURIComponent(job.slug)
    : String(job?.id ?? "");
  return `/jobs/${segment}`;
}

/** Build the WhatsApp application URL with prefilled job details */
export function buildWhatsAppApplyUrl(job, jobUrl = "") {
  const cleanLocation = stripHtml(job.location);
  const cleanShift = stripHtml(job.shift);
  const phone = (job.whatsappNumber || "447495995406").replace(/[^\d]/g, "");

  const lines = [
    `Hi Accept Recruitment${cleanLocation ? ` ${cleanLocation}` : ""}! I'm interested in applying for:`,
    "",
    `Job: ${job.title}`,
    `Ref: ${job.ref || "N/A"}`,
    cleanLocation ? `Location: ${cleanLocation}` : null,
    job.pay ? `Pay: ${job.pay}` : null,
    cleanShift ? `Shift: ${cleanShift}` : null,
    jobUrl ? `Link: ${jobUrl}` : null,
    "",
    "Can you tell me more about this role?",
  ].filter((line) => line !== null);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/** Map job_type / contract_type into schema.org JobPosting employmentType values */
export function mapSchemaEmploymentTypes(job) {
  const types = new Set();
  const jt = (job.jobType || "").toLowerCase();
  const ct = (job.contractType || "").toLowerCase();

  if (jt.includes("full")) types.add("FULL_TIME");
  if (jt.includes("part")) types.add("PART_TIME");
  if (jt.includes("temp") || ct.includes("temp")) types.add("TEMPORARY");
  if (ct.includes("contract")) types.add("CONTRACTOR");
  if (ct.includes("perm") && types.size === 0) types.add("FULL_TIME");

  return types.size > 0 ? Array.from(types) : ["FULL_TIME"];
}

/** Check whether a job belongs to the Engineering sector/category */
export function isEngineeringJob(job) {
  if (!job) return false;
  const categories = parseCategories(job.category);
  return categories.some((cat) => /\bengineer(?:ing)?\b/i.test(cat));
}

// ─── Application Form Validators ───────────────────────────────────────────

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UK_POSTCODE_REGEX = /^([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}|GIR\s*0AA)$/i;

export function isValidEmail(value) {
  if (!value || typeof value !== "string") return false;
  return EMAIL_REGEX.test(value.trim());
}

/**
 * Validates UK phone numbers (0..., +44..., 0044...) and valid international
 * numbers (10–15 digits) while rejecting letters or invalid characters.
 */
export function isValidPhoneNumber(value) {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  // Only allow digits, spaces, hyphens, parentheses, and an optional leading +
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) return false;

  const digits = trimmed.replace(/\D/g, "");

  // UK numbers starting with 0 should be 10 or 11 digits (e.g. 07xxx xxxxxx, 0116 xxx xxxx)
  if (trimmed.startsWith("0") && !trimmed.startsWith("00")) {
    return digits.length === 10 || digits.length === 11;
  }

  // UK international format (+44 or 0044)
  if (trimmed.startsWith("+44")) {
    return digits.length === 11 || digits.length === 12;
  }
  if (trimmed.startsWith("0044")) {
    return digits.length === 13 || digits.length === 14;
  }

  // General international E.164 range (10–15 digits)
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidUkPostcode(value) {
  if (!value || typeof value !== "string") return false;
  return UK_POSTCODE_REGEX.test(value.trim());
}

export function formatUkPostcode(value) {
  if (!value || typeof value !== "string") return "";
  const compact = value.replace(/\s+/g, "").toUpperCase();
  if (compact.length < 5) return compact;
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

export const ALLOWED_CV_EXTENSIONS = [".pdf", ".doc", ".docx", ".rtf", ".txt"];
// Vercel serverless functions enforce a 4.5 MB request body limit (4,500,000 bytes),
// so cap CV uploads at 4 MB to leave safe headroom for multipart boundaries and form fields.
export const MAX_CV_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_CV_SIZE_LABEL = "4 MB";

export function isAllowedCvFilename(filename) {
  if (!filename || typeof filename !== "string") return false;
  const lower = filename.toLowerCase();
  return ALLOWED_CV_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** Escape plain text for safe interpolation into HTML emails */
export function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
