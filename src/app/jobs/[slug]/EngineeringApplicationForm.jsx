"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconBriefcase,
  IconCheck,
  IconFileText,
  IconLoader2,
  IconSend,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import {
  ALLOWED_CV_EXTENSIONS,
  MAX_CV_SIZE_BYTES,
  MAX_CV_SIZE_LABEL,
  formatUkPostcode,
  isAllowedCvFilename,
  isValidEmail,
  isValidPhoneNumber,
  isValidUkPostcode,
} from "@/lib/job-utils";

const INITIAL_VALUES = {
  fullName: "",
  contactNumber: "",
  email: "",
  postcode: "",
  jobTitleLookingFor: "",
  salaryExpectation: "",
  noticePeriod: "",
  interviewAvailability: "",
  _gotcha: "",
};

const FIELD_ORDER = [
  "fullName",
  "contactNumber",
  "email",
  "postcode",
  "cv",
];

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EngineeringApplicationForm({ job, canonicalUrl }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [cvFile, setCvFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isDragging, setIsDragging] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [status, setStatus] = useState("idle"); // "idle" | "submitting" | "success" | "error"
  const [serverError, setServerError] = useState("");

  const fieldRefs = useRef({});
  const fileInputRef = useRef(null);
  const successRef = useRef(null);

  const validateField = (name, val, file = cvFile) => {
    switch (name) {
      case "fullName":
        if (!val || val.trim().length < 2) {
          return "Please enter your full name.";
        }
        return "";
      case "contactNumber":
        if (!val || !val.trim()) {
          return "Please enter your contact number.";
        }
        if (!isValidPhoneNumber(val)) {
          return "Please enter a valid UK or international phone number (e.g. 07123 456789).";
        }
        return "";
      case "email":
        if (!val || !val.trim()) {
          return "Please enter your email address.";
        }
        if (!isValidEmail(val)) {
          return "Please enter a valid email address (e.g. name@example.com).";
        }
        return "";
      case "postcode":
        if (!val || !val.trim()) {
          return "Please enter your postcode.";
        }
        if (!isValidUkPostcode(val)) {
          return "Please enter a valid UK postcode (e.g. LE1 5XY).";
        }
        return "";
      case "cv":
        if (!file) {
          return "Please attach your CV.";
        }
        if (file.size === 0) {
          return "The selected CV file is empty. Please attach a valid file.";
        }
        if (!isAllowedCvFilename(file.name)) {
          return `Please upload a ${ALLOWED_CV_EXTENSIONS.join(", ")} file.`;
        }
        if (file.size > MAX_CV_SIZE_BYTES) {
          return `Your CV file must be ${MAX_CV_SIZE_LABEL} or smaller.`;
        }
        return "";
      default:
        return "";
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setServerError("");

    // Clear existing error once resolved (never prematurely yell while typing)
    if (errors[name]) {
      const nextErr = validateField(name, value);
      if (!nextErr) {
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy[name];
          return copy;
        });
      }
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    if (!value && !touched[name]) return;

    setTouched((prev) => ({ ...prev, [name]: true }));

    // Normalize valid UK postcode spacing/casing on blur
    let checkValue = value;
    if (name === "postcode" && isValidUkPostcode(value)) {
      const formatted = formatUkPostcode(value);
      checkValue = formatted;
      setValues((prev) => ({ ...prev, postcode: formatted }));
    }

    const err = validateField(name, checkValue);
    setErrors((prev) => {
      const copy = { ...prev };
      if (err) copy[name] = err;
      else delete copy[name];
      return copy;
    });
  };

  const applySelectedFile = (file) => {
    if (!file) return;
    setCvFile(file);
    setServerError("");
    const err = validateField("cv", "", file);
    setErrors((prev) => {
      const copy = { ...prev };
      if (err) copy.cv = err;
      else delete copy.cv;
      return copy;
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
  };

  const handleRemoveFile = () => {
    setCvFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      applySelectedFile(file);
    }
  };

  const focusFirstInvalid = (errorMap) => {
    for (const key of FIELD_ORDER) {
      if (errorMap[key]) {
        const node = key === "cv" ? fileInputRef.current : fieldRefs.current[key];
        node?.focus();
        break;
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    const nextErrors = {};
    for (const field of FIELD_ORDER) {
      const err = validateField(
        field,
        field === "cv" ? "" : values[field],
        cvFile
      );
      if (err) nextErrors[field] = err;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setTouched({
        fullName: true,
        contactNumber: true,
        email: true,
        postcode: true,
        cv: true,
      });
      focusFirstInvalid(nextErrors);
      return;
    }

    setStatus("submitting");

    try {
      const payload = new FormData();
      payload.append("fullName", values.fullName.trim());
      payload.append("contactNumber", values.contactNumber.trim());
      payload.append("email", values.email.trim());
      payload.append("postcode", formatUkPostcode(values.postcode));
      payload.append("cv", cvFile);
      payload.append("jobTitleLookingFor", values.jobTitleLookingFor.trim());
      payload.append("salaryExpectation", values.salaryExpectation.trim());
      payload.append("noticePeriod", values.noticePeriod.trim());
      payload.append(
        "interviewAvailability",
        values.interviewAvailability.trim()
      );
      payload.append("_gotcha", values._gotcha);
      payload.append("turnstileToken", turnstileToken);

      // Automatic job reference metadata
      payload.append("jobId", String(job.id || ""));
      payload.append("jobTitle", job.title || "");
      payload.append("jobRef", job.ref || "");
      payload.append("jobLocation", job.location || "");
      payload.append("jobPay", job.pay || "");
      payload.append(
        "jobUrl",
        typeof window !== "undefined" ? window.location.href.split("#")[0] : canonicalUrl
      );

      const response = await fetch("/api/jobs/engineering-apply", {
        method: "POST",
        body: payload,
      });

      const rawBody = await response.text();
      let data = null;
      if (rawBody) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          data = null;
        }
      }

      if (!response.ok) {
        // Turnstile tokens are single-use; refresh the widget so the user can retry cleanly
        setTurnstileToken("");
        setTurnstileKey((k) => k + 1);

        if (response.status === 413) {
          const sizeError = `Your CV file is too large to upload. Please attach a file that is ${MAX_CV_SIZE_LABEL} or smaller.`;
          setErrors((prev) => ({ ...prev, cv: sizeError }));
          focusFirstInvalid({ cv: sizeError });
          setServerError(sizeError);
          setStatus("error");
          return;
        }

        if (data?.fieldErrors) {
          setErrors(data.fieldErrors);
          focusFirstInvalid(data.fieldErrors);
        }

        setServerError(
          data?.error ||
            "We couldn't submit your application right now. Please check your details and try again."
        );
        setStatus("error");
        return;
      }

      setStatus("success");
      setValues(INITIAL_VALUES);
      setCvFile(null);
      setTurnstileToken("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      requestAnimationFrame(() => {
        successRef.current?.focus();
      });
    } catch (err) {
      console.error("Engineering application submission failed:", err);
      setTurnstileToken("");
      setTurnstileKey((k) => k + 1);
      setServerError(
        "Network error while submitting your application. Please check your connection and try again."
      );
      setStatus("error");
    }
  };

  const inputBaseClass = (hasError) =>
    `w-full min-h-[48px] rounded-xl border px-4 py-3 text-base bg-white dark:bg-navy-800/80 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-4 transition-colors ${
      hasError
        ? "border-red-500/70 focus-visible:border-red-400"
        : "border-slate-300 dark:border-white/15 focus-visible:border-teal-4"
    }`;

  if (status === "success") {
    return (
      <div
        id="apply"
        className="scroll-mt-28 glass-card rounded-2xl p-8 sm:p-10 border border-teal-5/35 teal-glow-sm text-center"
      >
        <div
          ref={successRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className="focus:outline-none"
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-5/15 border border-teal-5/30 text-teal-4">
            <IconCheck size={28} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-4 mb-2">
            Application Submitted
          </p>
          <h2
            id="engineering-apply-success-heading"
            className="text-2xl sm:text-3xl font-semibold text-white tracking-tight mb-3"
          >
            Thank you for applying
          </h2>
          <p className="text-white/75 text-sm sm:text-base max-w-lg mx-auto leading-relaxed mb-2">
            Your application and CV for{" "}
            <strong className="text-white font-semibold">{job.title}</strong>
            {job.ref ? ` (${job.ref})` : ""} have been sent directly to our
            Engineering recruitment team.
          </p>
          <p className="text-white/55 text-sm max-w-md mx-auto leading-relaxed mb-8">
            A specialist consultant will review your CV and be in touch shortly.
          </p>
          <Link
            href="/jobs"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-5 px-7 py-3.5 text-xs font-semibold uppercase tracking-widest text-black hover:bg-white transition-colors"
          >
            <IconArrowLeft size={15} aria-hidden="true" />
            <span>Back to All Vacancies</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      id="apply"
      className="scroll-mt-28 glass-card rounded-2xl p-6 sm:p-8 border border-teal-5/25"
    >
      <div className="mb-6 pb-6 border-b border-white/10">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-4 mb-2">
          Apply for This Engineering Role
        </p>
        <h2
          id="engineering-apply-heading"
          className="text-2xl sm:text-3xl font-semibold tracking-tight text-white mb-2"
        >
          Submit Your Application
        </h2>
        <p className="text-sm text-white/65 leading-relaxed">
          Complete the form below and attach your CV. Your application will go
          directly to our Engineering team. Fields marked with{" "}
          <span className="text-teal-4 font-semibold" aria-hidden="true">
            *
          </span>{" "}
          are required.
        </p>

        {/* Job Reference Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-teal-5/25 bg-teal-5/10 px-4 py-3 text-sm">
          <IconBriefcase
            size={18}
            className="text-teal-4 shrink-0"
            aria-hidden="true"
          />
          <span className="text-white/70">Applying for:</span>
          <strong className="text-white font-semibold">{job.title}</strong>
          {job.ref && (
            <span className="px-2 py-0.5 rounded-full border border-white/15 bg-navy-800/60 text-white/75 text-xs font-mono font-semibold">
              {job.ref}
            </span>
          )}
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3.5 text-sm text-red-400"
        >
          <IconAlertCircle
            size={19}
            className="shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{serverError}</span>
        </div>
      )}

        <form
        action="/api/jobs/engineering-apply"
        method="POST"
        encType="multipart/form-data"
        onSubmit={handleSubmit}
        aria-labelledby="engineering-apply-heading"
        noValidate
        className="space-y-6"
      >
        {/* Honeypot anti-spam field */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-px w-px overflow-hidden"
        >
          <label htmlFor="eng-website">Leave this field empty</label>
          <input
            id="eng-website"
            name="_gotcha"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values._gotcha}
            onChange={handleChange}
          />
        </div>

        {/* Required Contact Details */}
        <fieldset className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-widest text-white/50 mb-4">
            Your Details
          </legend>

          {/* Full Name */}
          <div>
            <label
              htmlFor="eng-full-name"
              className="block text-sm font-semibold text-white mb-1.5"
            >
              Full Name{" "}
              <span className="text-teal-4" aria-hidden="true">
                *
              </span>
            </label>
            <input
              ref={(el) => {
                fieldRefs.current.fullName = el;
              }}
              id="eng-full-name"
              name="fullName"
              type="text"
              required
              autoComplete="name"
              enterKeyHint="next"
              value={values.fullName}
              onChange={handleChange}
              onBlur={handleBlur}
              aria-invalid={errors.fullName ? "true" : undefined}
              aria-describedby={errors.fullName ? "eng-full-name-error" : undefined}
              placeholder="e.g. Alex Taylor"
              className={inputBaseClass(Boolean(errors.fullName))}
            />
            {errors.fullName && (
              <p
                id="eng-full-name-error"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-400"
              >
                <IconAlertCircle size={14} aria-hidden="true" />
                <span>{errors.fullName}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Contact Number */}
            <div>
              <label
                htmlFor="eng-contact-number"
                className="block text-sm font-semibold text-white mb-1.5"
              >
                Contact Number{" "}
                <span className="text-teal-4" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.contactNumber = el;
                }}
                id="eng-contact-number"
                name="contactNumber"
                type="tel"
                inputMode="tel"
                required
                autoComplete="tel"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={values.contactNumber}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={errors.contactNumber ? "true" : undefined}
                aria-describedby={
                  errors.contactNumber
                    ? "eng-contact-number-error"
                    : "eng-contact-number-hint"
                }
                placeholder="e.g. 07123 456789"
                className={inputBaseClass(Boolean(errors.contactNumber))}
              />
              {errors.contactNumber ? (
                <p
                  id="eng-contact-number-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-400"
                >
                  <IconAlertCircle size={14} aria-hidden="true" />
                  <span>{errors.contactNumber}</span>
                </p>
              ) : (
                <p
                  id="eng-contact-number-hint"
                  className="mt-1.5 text-xs text-white/45"
                >
                  Valid UK or international phone number.
                </p>
              )}
            </div>

            {/* Email Address */}
            <div>
              <label
                htmlFor="eng-email"
                className="block text-sm font-semibold text-white mb-1.5"
              >
                Email Address{" "}
                <span className="text-teal-4" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.email = el;
                }}
                id="eng-email"
                name="email"
                type="email"
                inputMode="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                aria-invalid={errors.email ? "true" : undefined}
                aria-describedby={errors.email ? "eng-email-error" : undefined}
                placeholder="e.g. alex.taylor@example.com"
                className={inputBaseClass(Boolean(errors.email))}
              />
              {errors.email && (
                <p
                  id="eng-email-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-400"
                >
                  <IconAlertCircle size={14} aria-hidden="true" />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>
          </div>

          {/* Postcode */}
          <div>
            <label
              htmlFor="eng-postcode"
              className="block text-sm font-semibold text-white mb-1.5"
            >
              Postcode{" "}
              <span className="text-teal-4" aria-hidden="true">
                *
              </span>
            </label>
            <input
              ref={(el) => {
                fieldRefs.current.postcode = el;
              }}
              id="eng-postcode"
              name="postcode"
              type="text"
              required
              autoComplete="postal-code"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="next"
              maxLength={10}
              value={values.postcode}
              onChange={handleChange}
              onBlur={handleBlur}
              aria-invalid={errors.postcode ? "true" : undefined}
              aria-describedby={
                errors.postcode ? "eng-postcode-error" : "eng-postcode-hint"
              }
              placeholder="e.g. LE1 5XY"
              className={inputBaseClass(Boolean(errors.postcode))}
            />
            {errors.postcode ? (
              <p
                id="eng-postcode-error"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-400"
              >
                <IconAlertCircle size={14} aria-hidden="true" />
                <span>{errors.postcode}</span>
              </p>
            ) : (
              <p
                id="eng-postcode-hint"
                className="mt-1.5 text-xs text-white/45"
              >
                Full UK postcode (e.g. LE1 5XY or CV1 2AB).
              </p>
            )}
          </div>

          {/* CV Attach */}
          <div>
            <span className="block text-sm font-semibold text-white mb-1.5">
              CV Attach{" "}
              <span className="text-teal-4" aria-hidden="true">
                *
              </span>
            </span>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className="relative"
            >
              <input
                ref={fileInputRef}
                id="eng-cv"
                name="cv"
                type="file"
                required
                accept=".pdf,.doc,.docx,.rtf,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                aria-invalid={errors.cv ? "true" : undefined}
                aria-describedby={errors.cv ? "eng-cv-error" : "eng-cv-hint"}
                className="sr-only peer"
              />

              {cvFile ? (
                <div
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 bg-white dark:bg-navy-800/80 ${
                    errors.cv
                      ? "border-red-500/70"
                      : "border-teal-5/40"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-5/15 text-teal-4 shrink-0">
                      <IconFileText size={20} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {cvFile.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-white/50">
                        {formatFileSize(cvFile.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label
                      htmlFor="eng-cv"
                      className="px-3 py-1.5 rounded-lg border border-teal-5/30 text-xs font-semibold text-teal-5 dark:text-teal-4 hover:bg-teal-5/10 transition-colors cursor-pointer"
                    >
                      Change
                    </label>
                    <button
                      type="button"
                      onClick={handleRemoveFile}
                      aria-label="Remove attached CV"
                      className="p-2 rounded-lg text-slate-500 dark:text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <IconX size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="eng-cv"
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-7 text-center cursor-pointer transition-colors bg-white dark:bg-navy-800/50 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-4 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-navy-900 ${
                    errors.cv
                      ? "border-red-500/60"
                      : isDragging
                        ? "border-teal-4 bg-teal-5/10"
                        : "border-slate-300 dark:border-white/20 hover:border-teal-5/60"
                  }`}
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-5/15 text-teal-5 dark:text-teal-4">
                    <IconUpload size={22} aria-hidden="true" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Click to attach your CV{" "}
                    <span className="font-normal text-slate-500 dark:text-white/60">
                      or drag and drop
                    </span>
                  </div>
                  <div
                    id="eng-cv-hint"
                    className="text-xs text-slate-500 dark:text-white/45"
                  >
                    Accepted formats: PDF, DOC, DOCX, RTF, TXT (max {MAX_CV_SIZE_LABEL})
                  </div>
                </label>
              )}
            </div>

            {errors.cv && (
              <p
                id="eng-cv-error"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-400"
              >
                <IconAlertCircle size={14} aria-hidden="true" />
                <span>{errors.cv}</span>
              </p>
            )}
          </div>
        </fieldset>

        {/* Optional Role Preferences (All Free Text) */}
        <fieldset className="space-y-5 pt-4 border-t border-white/10">
          <legend className="text-xs font-semibold uppercase tracking-widest text-white/50 mb-4">
            Additional Preferences (Optional)
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Job Title Looking For */}
            <div>
              <label
                htmlFor="eng-job-title-looking"
                className="block text-sm font-semibold text-white mb-1.5"
              >
                Job Title Looking For
              </label>
              <input
                id="eng-job-title-looking"
                name="jobTitleLookingFor"
                type="text"
                enterKeyHint="next"
                value={values.jobTitleLookingFor}
                onChange={handleChange}
                placeholder={`e.g. ${job.title}`}
                className={inputBaseClass(false)}
              />
            </div>

            {/* Annual Salary Expectation */}
            <div>
              <label
                htmlFor="eng-salary"
                className="block text-sm font-semibold text-white mb-1.5"
              >
                Annual Salary Expectation
              </label>
              <input
                id="eng-salary"
                name="salaryExpectation"
                type="text"
                enterKeyHint="next"
                value={values.salaryExpectation}
                onChange={handleChange}
                placeholder="e.g. £38,000 – £42,000 per annum"
                className={inputBaseClass(false)}
              />
            </div>
          </div>

          {/* Notice Period */}
          <div>
            <label
              htmlFor="eng-notice"
              className="block text-sm font-semibold text-white mb-1.5"
            >
              Notice Period
            </label>
            <input
              id="eng-notice"
              name="noticePeriod"
              type="text"
              enterKeyHint="next"
              value={values.noticePeriod}
              onChange={handleChange}
              placeholder="e.g. Immediate, 2 weeks, 1 month"
              className={inputBaseClass(false)}
            />
          </div>

          {/* Availability for Interview */}
          <div>
            <label
              htmlFor="eng-interview"
              className="block text-sm font-semibold text-white mb-1.5"
            >
              Availability for Interview
            </label>
            <textarea
              id="eng-interview"
              name="interviewAvailability"
              rows={3}
              enterKeyHint="done"
              value={values.interviewAvailability}
              onChange={handleChange}
              placeholder="e.g. Weekdays after 4pm or Friday mornings"
              className={`${inputBaseClass(false)} resize-y`}
            />
          </div>
        </fieldset>

        {/* Cloudflare Turnstile */}
        <TurnstileWidget
          key={turnstileKey}
          onSuccess={(token) => setTurnstileToken(token)}
          onExpire={() => setTurnstileToken("")}
          onError={() => setTurnstileToken("")}
        />

        {/* Privacy note & Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <p className="text-xs text-white/55 leading-relaxed max-w-md">
            By applying, you agree that Accept Recruitment may process your
            details and CV in accordance with our{" "}
            <Link
              href="/privacy-policy"
              className="text-teal-4 underline hover:text-teal-3 transition-colors"
            >
              privacy policy
            </Link>
            .
          </p>

          <button
            type="submit"
            disabled={status === "submitting"}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-full bg-teal-5 px-8 py-3.5 text-xs font-semibold uppercase tracking-widest text-black hover:bg-white transition-all shadow-lg shadow-teal-5/15 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {status === "submitting" ? (
              <>
                <IconLoader2
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <IconSend size={16} aria-hidden="true" />
                <span>Submit Application</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
