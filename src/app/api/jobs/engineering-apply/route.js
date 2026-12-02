import { NextResponse } from "next/server";
import { Resend } from "resend";
import {
  ALLOWED_CV_EXTENSIONS,
  MAX_CV_SIZE_BYTES,
  MAX_CV_SIZE_LABEL,
  escapeHtml,
  formatUkPostcode,
  isAllowedCvFilename,
  isValidEmail,
  isValidPhoneNumber,
  isValidUkPostcode,
} from "@/lib/job-utils";

export const runtime = "nodejs";
export const maxDuration = 30;

const ENGINEERING_EMAIL =
  process.env.ENGINEERING_APPLICATION_EMAIL ||
  "technical.engineering@acceptrec.co.uk";

async function verifyTurnstileToken(token) {
  if (process.env.NODE_ENV === "development") {
    return true;
  }
  if (!process.env.TURNSTILE_SECRET_KEY) {
    return true;
  }
  if (!token) return false;

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          secret: process.env.TURNSTILE_SECRET_KEY,
          response: token,
        }).toString(),
      },
    );
    const outcome = await response.json();
    return Boolean(outcome.success);
  } catch (err) {
    console.error("Turnstile verification error (Engineering Apply):", err);
    return false;
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildApplicationEmailHtml(data) {
  const row = (label, value, rawHtml = false) => `
    <tr>
      <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600; width: 38%; vertical-align: top;">${escapeHtml(label)}</td>
      <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 500; vertical-align: top;">${rawHtml ? value : escapeHtml(value || "Not specified")}</td>
    </tr>
  `;

  const telHref = `tel:${data.contactNumber.replace(/[^\d+]/g, "")}`;
  const mailHref = `mailto:${encodeURIComponent(data.email)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>New Engineering Application</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
    <div style="background: #060810; padding: 28px 32px; border-bottom: 3px solid #00a5a5;">
      <div style="font-size: 19px; font-weight: 800; letter-spacing: 0.05em; color: #ffffff; text-transform: uppercase;">
        ACCEPT <span style="color: #33c1bf;">RECRUITMENT</span>
      </div>
      <div style="color: #94a3b8; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 6px;">
        Engineering Division · Website Application
      </div>
    </div>

    <div style="padding: 32px;">
      <div style="background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #0f766e; margin-bottom: 6px;">
          Job Applied For
        </div>
        <div style="font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 6px;">
          ${escapeHtml(data.jobTitle || "Engineering Vacancy")}
        </div>
        <div style="font-size: 13px; color: #334155; line-height: 1.6;">
          ${data.jobRef ? `<strong>Ref:</strong> ${escapeHtml(data.jobRef)} &nbsp;&middot;&nbsp; ` : ""}
          ${data.jobLocation ? `<strong>Location:</strong> ${escapeHtml(data.jobLocation)}` : ""}
          ${data.jobPay ? ` &nbsp;&middot;&nbsp; <strong>Pay:</strong> ${escapeHtml(data.jobPay)}` : ""}
        </div>
        ${
          data.jobUrl
            ? `<div style="margin-top: 10px;"><a href="${escapeHtml(data.jobUrl)}" style="color: #008888; font-size: 13px; font-weight: 600; text-decoration: none;">View Job Advert &rarr;</a></div>`
            : ""
        }
      </div>

      <h2 style="font-size: 15px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #0f172a; margin: 0 0 12px;">
        Applicant Details
      </h2>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 24px;">
        <tbody>
          ${row("Full Name", data.fullName)}
          ${row(
            "Contact Number",
            `<a href="${escapeHtml(telHref)}" style="color: #008888; text-decoration: none; font-weight: 600;">${escapeHtml(data.contactNumber)}</a>`,
            true,
          )}
          ${row(
            "Email Address",
            `<a href="${escapeHtml(mailHref)}" style="color: #008888; text-decoration: none; font-weight: 600;">${escapeHtml(data.email)}</a>`,
            true,
          )}
          ${row("Postcode", data.postcode)}
          ${row("CV Attached", `${data.cvFilename} (${formatFileSize(data.cvSize)})`)}
          ${row("Job Title Looking For", data.jobTitleLookingFor)}
          ${row("Annual Salary Expectation", data.salaryExpectation)}
          ${row("Notice Period", data.noticePeriod)}
          ${row(
            "Availability for Interview",
            escapeHtml(data.interviewAvailability || "Not specified").replace(
              /\n/g,
              "<br />",
            ),
            true,
          )}
        </tbody>
      </table>

      <p style="font-size: 12px; color: #64748b; margin: 0;">
        You can reply directly to this email to contact <strong>${escapeHtml(data.fullName)}</strong>. Their CV is attached to this email.
      </p>
    </div>

    <div style="background: #f8fafc; padding: 18px 32px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
      Accept Recruitment Ltd &middot; Engineering Job Board Application
    </div>
  </div>
</body>
</html>`;
}

export async function POST(request) {
  try {
    const formData = await request.formData();

    // 1. Honeypot check
    const gotcha = String(formData.get("_gotcha") || "").trim();
    if (gotcha) {
      console.warn("Honeypot triggered (Engineering Job Application)");
      return NextResponse.json({ success: true });
    }

    // 2. Turnstile verification
    const turnstileToken = String(formData.get("turnstileToken") || "").trim();
    const isHuman = await verifyTurnstileToken(turnstileToken);
    if (!isHuman) {
      return NextResponse.json(
        {
          error:
            "Spam verification failed. Please complete the check and try again.",
        },
        { status: 400 },
      );
    }

    // 3. Extract & normalize fields
    const fullName = String(formData.get("fullName") || "").trim();
    const contactNumber = String(formData.get("contactNumber") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const rawPostcode = String(formData.get("postcode") || "").trim();
    const jobTitleLookingFor = String(
      formData.get("jobTitleLookingFor") || "",
    ).trim();
    const salaryExpectation = String(
      formData.get("salaryExpectation") || "",
    ).trim();
    const noticePeriod = String(formData.get("noticePeriod") || "").trim();
    const interviewAvailability = String(
      formData.get("interviewAvailability") || "",
    ).trim();

    // Job context fields
    const jobTitle = String(formData.get("jobTitle") || "").trim();
    const jobRef = String(formData.get("jobRef") || "").trim();
    const jobLocation = String(formData.get("jobLocation") || "").trim();
    const jobPay = String(formData.get("jobPay") || "").trim();
    const jobUrl = String(formData.get("jobUrl") || "").trim();

    const cvFile = formData.get("cv");

    // 4. Server-side validation
    const fieldErrors = {};

    if (fullName.length < 2) {
      fieldErrors.fullName = "Please enter your full name.";
    }
    if (!isValidPhoneNumber(contactNumber)) {
      fieldErrors.contactNumber =
        "Please enter a valid UK or international phone number.";
    }
    if (!isValidEmail(email)) {
      fieldErrors.email = "Please enter a valid email address.";
    }
    if (!isValidUkPostcode(rawPostcode)) {
      fieldErrors.postcode = "Please enter a valid UK postcode (e.g. LE1 5XY).";
    }

    const isValidFile =
      cvFile &&
      typeof cvFile === "object" &&
      typeof cvFile.arrayBuffer === "function" &&
      cvFile.size > 0;

    if (!isValidFile) {
      fieldErrors.cv = "Please attach your CV.";
    } else if (!isAllowedCvFilename(cvFile.name)) {
      fieldErrors.cv = `Unsupported file format. Please upload ${ALLOWED_CV_EXTENSIONS.join(", ")}.`;
    } else if (cvFile.size > MAX_CV_SIZE_BYTES) {
      fieldErrors.cv = `CV file must be ${MAX_CV_SIZE_LABEL} or smaller.`;
    }

    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        {
          error: "Please check the highlighted fields and try again.",
          fieldErrors,
        },
        { status: 400 },
      );
    }

    const postcode = formatUkPostcode(rawPostcode);
    const safeFilename = (cvFile.name || "cv.pdf").replace(
      /[^a-zA-Z0-9._ -]/g,
      "_",
    );
    const cvBuffer = Buffer.from(await cvFile.arrayBuffer());

    const applicationData = {
      fullName,
      contactNumber,
      email,
      postcode,
      cvFilename: safeFilename,
      cvSize: cvFile.size,
      jobTitleLookingFor,
      salaryExpectation,
      noticePeriod,
      interviewAvailability,
      jobTitle,
      jobRef,
      jobLocation,
      jobPay,
      jobUrl,
    };

    // 5. Send Email to engineering@acceptrec.co.uk with CV attachment
    if (!process.env.RESEND_API_KEY) {
      console.error(
        "RESEND_API_KEY is missing — cannot send engineering application email.",
      );
      return NextResponse.json(
        {
          error:
            "Application delivery is temporarily unavailable. Please try again later.",
        },
        { status: 500 },
      );
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const subjectParts = [
      "Engineering Application:",
      jobTitle || "Website Vacancy",
      jobRef ? `(${jobRef})` : null,
      `– ${fullName}`,
    ].filter(Boolean);

    const emailResult = await resend.emails.send({
      from: "Accept Recruitment <website@acceptrec.co.uk>",
      to: [ENGINEERING_EMAIL],
      replyTo: email,
      subject: subjectParts.join(" "),
      html: buildApplicationEmailHtml(applicationData),
      attachments: [
        {
          filename: safeFilename,
          content: cvBuffer.toString("base64"),
          ...(cvFile.type ? { contentType: cvFile.type } : {}),
        },
      ],
    });

    if (emailResult.error) {
      console.error(
        "Resend error (Engineering Application):",
        emailResult.error,
      );
      return NextResponse.json(
        {
          error:
            "We couldn't submit your application right now. Please try again shortly.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Your application has been sent to our Engineering recruitment team.",
    });
  } catch (err) {
    console.error("Engineering application route error:", err);
    return NextResponse.json(
      {
        error:
          "An unexpected error occurred while submitting your application.",
      },
      { status: 500 },
    );
  }
}
