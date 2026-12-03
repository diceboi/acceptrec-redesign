"use server";

import { Resend } from "resend";
import { escapeHtml, isValidEmail } from "@/lib/job-utils";

const FROM_EMAIL = "Accept Recruitment <website@acceptrec.co.uk>";

const SALES_EMAIL =
  process.env.SALES_NOTIFICATION_EMAIL || "sales@acceptrec.co.uk";
const PAYROLL_EMAIL =
  process.env.PAYROLL_NOTIFICATION_EMAIL || "payroll@acceptrec.co.uk";
const ADMIN_EMAIL =
process.env.ADMIN_NOTIFICATION_EMAIL || "peter@acceptrec.co.uk";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.acceptrec.co.uk";

function buildNotificationEmailHtml({
  badge = "Website Notification",
  title,
  subtitle = "",
  rows = [],
  cta = null,
  footerNote = "",
}) {
  const renderedRows = rows
    .filter((item) => item && item.label)
    .map(({ label, value, rawHtml = false }) => {
      const displayValue = rawHtml
        ? value
        : escapeHtml(value || "Not specified").replace(/\n/g, "<br />");
      return `
    <tr>
      <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-weight: 600; width: 38%; vertical-align: top;">${escapeHtml(label)}</td>
      <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-weight: 500; vertical-align: top;">${displayValue}</td>
    </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f6f8; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
    <div style="background: #060810; padding: 28px 32px; border-bottom: 3px solid #00a5a5;">
      <div style="font-size: 19px; font-weight: 800; letter-spacing: 0.05em; color: #ffffff; text-transform: uppercase;">
        ACCEPT <span style="color: #33c1bf;">RECRUITMENT</span>
      </div>
      <div style="color: #94a3b8; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 6px;">
        ${escapeHtml(badge)}
      </div>
    </div>

    <div style="padding: 32px;">
      <div style="background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;">
        <div style="font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: ${subtitle ? "6px" : "0"};">
          ${escapeHtml(title)}
        </div>
        ${
          subtitle
            ? `<div style="font-size: 13px; color: #334155; line-height: 1.6;">${escapeHtml(subtitle)}</div>`
            : ""
        }
      </div>

      <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 24px;">
        <tbody>
          ${renderedRows}
        </tbody>
      </table>

      ${
        cta
          ? `<div style="margin: 24px 0 12px;">
              <a href="${escapeHtml(cta.href)}" style="display: inline-block; background: #00a5a5; color: #ffffff; padding: 12px 22px; border-radius: 10px; font-size: 13px; font-weight: 700; text-decoration: none;">${escapeHtml(cta.label)} &rarr;</a>
            </div>`
          : ""
      }

      ${
        footerNote
          ? `<p style="font-size: 12px; color: #64748b; margin: 16px 0 0; line-height: 1.5;">${escapeHtml(footerNote)}</p>`
          : ""
      }
    </div>

    <div style="background: #f8fafc; padding: 18px 32px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
      Accept Recruitment Ltd &middot; Automated Website Notification
    </div>
  </div>
</body>
</html>`;
}

function formatMailLink(email) {
  if (!email) return "Not specified";
  const safe = escapeHtml(email);
  return `<a href="mailto:${encodeURIComponent(email)}" style="color: #008888; text-decoration: none; font-weight: 600;">${safe}</a>`;
}

function formatTelLink(phone) {
  if (!phone) return "Not specified";
  const href = `tel:${String(phone).replace(/[^\d+]/g, "")}`;
  return `<a href="${escapeHtml(href)}" style="color: #008888; text-decoration: none; font-weight: 600;">${escapeHtml(phone)}</a>`;
}

async function sendNotificationEmail({ to, subject, html, replyTo = null }) {
  if (!process.env.RESEND_API_KEY) {
    console.error(
      "RESEND_API_KEY is missing — cannot send notification email.",
    );
    return { success: false, error: "Email service is not configured" };
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const payload = {
      from: FROM_EMAIL,
      to: Array.isArray(to) ? to : [to],
      subject,
      html,
    };

    if (replyTo && isValidEmail(replyTo)) {
      payload.replyTo = replyTo.trim();
    }

    const result = await resend.emails.send(payload);

    if (result.error) {
      console.error("Resend notification error:", result.error);
      return {
        success: false,
        error: result.error.message || "Failed to send email notification",
      };
    }

    return { success: true, id: result.data?.id };
  } catch (error) {
    console.error("Error sending notification email:", error);
    return { success: false, error: error.message };
  }
}

// 1. /get-started -> sales@acceptrec.co.uk
export async function notifyGetStarted(formData) {
  const {
    challenge,
    workersCount,
    industry,
    companyName,
    department,
    seniority,
    firstName,
    lastName,
    email,
    phone,
  } = formData || {};

  const fullName = `${firstName || ""} ${lastName || ""}`.trim();
  const label = companyName || fullName || "Website Lead";

  const html = buildNotificationEmailHtml({
    badge: "Website · Get Started Enquiry",
    title: `New Staffing Inquiry — ${label}`,
    subtitle: industry
      ? `Sector: ${industry}${workersCount ? ` · Workers needed: ${workersCount}` : ""}`
      : "",
    rows: [
      { label: "Company", value: companyName },
      { label: "Contact Name", value: fullName },
      {
        label: "Email Address",
        value: formatMailLink(email),
        rawHtml: Boolean(email),
      },
      {
        label: "Phone Number",
        value: formatTelLink(phone),
        rawHtml: Boolean(phone),
      },
      { label: "Industry", value: industry },
      { label: "Workers Needed", value: workersCount },
      { label: "Department", value: department },
      { label: "Seniority", value: seniority },
      { label: "Current Challenge", value: challenge },
    ],
    footerNote: email
      ? "You can reply directly to this email to respond to the enquiry."
      : "",
  });

  return sendNotificationEmail({
    to: SALES_EMAIL,
    subject: `New Staffing Inquiry: ${label}`,
    html,
    replyTo: email,
  });
}

// 2. /innovation-partners -> sales@acceptrec.co.uk
export async function notifyInnovation(formData) {
  const { fullName, email, companyName, sector, message } = formData || {};
  const label = companyName || fullName || "New Applicant";

  const html = buildNotificationEmailHtml({
    badge: "Website · Innovation Partners",
    title: `New Innovation Partner Application — ${label}`,
    subtitle: sector ? `Sector: ${sector}` : "",
    rows: [
      { label: "Full Name", value: fullName },
      {
        label: "Email Address",
        value: formatMailLink(email),
        rawHtml: Boolean(email),
      },
      { label: "Company", value: companyName },
      { label: "Sector", value: sector },
      { label: "Message / Reason", value: message },
    ],
    footerNote: email
      ? "You can reply directly to this email to contact the applicant."
      : "",
  });

  return sendNotificationEmail({
    to: SALES_EMAIL,
    subject: `New Innovation Partner Application: ${label}`,
    html,
    replyTo: email,
  });
}

// 3. /pay-query -> payroll@acceptrec.co.uk
export async function notifyPayQuery(formData) {
  const {
    fullName,
    phone,
    niNumber,
    weekCommencing,
    workPlace,
    hoursPaid,
    hoursMissing,
  } = formData || {};

  const html = buildNotificationEmailHtml({
    badge: "Website · Pay Query",
    title: `New Pay Query — ${fullName || "Candidate"}`,
    subtitle: weekCommencing ? `Week commencing: ${weekCommencing}` : "",
    rows: [
      { label: "Full Name", value: fullName },
      {
        label: "Phone Number",
        value: formatTelLink(phone),
        rawHtml: Boolean(phone),
      },
      { label: "NI Number", value: niNumber },
      { label: "Week Commencing", value: weekCommencing },
      { label: "Workplace & Hours Worked", value: workPlace },
      { label: "Hours Paid", value: hoursPaid },
      { label: "Hours Missing", value: hoursMissing },
    ],
  });

  return sendNotificationEmail({
    to: PAYROLL_EMAIL,
    subject: `New Pay Query: ${fullName || "Worker"}${weekCommencing ? ` (W/C ${weekCommencing})` : ""}`,
    html,
  });
}

// 4. /employers/changing-recruitment-supplier -> sales@acceptrec.co.uk
export async function notifyChangingSupplierEnquiry(formData) {
  const { name, company, telephone, siteLocation, requirements } =
    formData || {};
  const label = company || name || "Urgent Enquiry";

  const html = buildNotificationEmailHtml({
    badge: "Website · Urgent Staffing / Supplier Change",
    title: `Urgent Staffing / Supplier Change Enquiry — ${label}`,
    subtitle: siteLocation ? `Site / Postcode: ${siteLocation}` : "",
    rows: [
      { label: "Contact Name", value: name },
      { label: "Company", value: company },
      {
        label: "Telephone",
        value: formatTelLink(telephone),
        rawHtml: Boolean(telephone),
      },
      { label: "Site / Postcode", value: siteLocation },
      { label: "What is needed and when", value: requirements },
    ],
  });

  return sendNotificationEmail({
    to: SALES_EMAIL,
    subject: `Urgent Staffing / Supplier Change Enquiry: ${label}`,
    html,
  });
}

// 5. /workforce-cost-calculator -> sales@acceptrec.co.uk
export async function notifyWorkforceCalculatorLead({
  contact = {},
  calculation = {},
  attribution = {},
}) {
  const isReview = contact.form_intent === "workforce_cost_review";
  const fullName =
    `${contact.firstName || ""} ${contact.lastName || ""}`.trim();
  const label =
    contact.company || fullName || contact.email || "Calculator Lead";

  const formatMoney = (val) =>
    val !== undefined && val !== null
      ? `£${Number(val).toLocaleString("en-GB")}`
      : "N/A";

  const formatSignedMoney = (val) => {
    if (val === undefined || val === null) return "N/A";
    const num = Number(val);
    if (num > 0) return `+£${num.toLocaleString("en-GB")}`;
    if (num < 0) return `-£${Math.abs(num).toLocaleString("en-GB")}`;
    return "£0";
  };

  const utmDetails = [
    attribution.campaign_id ? `ID: ${attribution.campaign_id}` : null,
    attribution.utm_source ? `Source: ${attribution.utm_source}` : null,
    attribution.utm_medium ? `Medium: ${attribution.utm_medium}` : null,
    attribution.utm_campaign ? `Campaign: ${attribution.utm_campaign}` : null,
    attribution.utm_content ? `Content: ${attribution.utm_content}` : null,
    attribution.landing_url ? `URL: ${attribution.landing_url}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const rows = [
    {
      label: "Intent",
      value: isReview
        ? "Workforce Cost Review Request"
        : "Calculator Result Email Request",
    },
    { label: "Name", value: fullName },
    { label: "Company", value: contact.company },
    {
      label: "Email Address",
      value: formatMailLink(contact.email),
      rawHtml: Boolean(contact.email),
    },
    {
      label: "Phone",
      value: formatTelLink(contact.phone),
      rawHtml: Boolean(contact.phone),
    },
    { label: "Job Title", value: contact.jobTitle },
    {
      label: "Agency Margin",
      value: formatMoney(calculation.annual_agency_margin),
    },
    {
      label: "Admin / Headcount Value",
      value: formatMoney(calculation.administration_headcount_value),
    },
    {
      label: "Attrition Saving",
      value: `${formatMoney(calculation.attrition_value)} (${calculation.prevented_early_leavers || 0} prevented leavers)`,
    },
    {
      label: "Total Potential Value",
      value: formatMoney(calculation.total_potential_value),
    },
    {
      label: "Net Value After Margin",
      value: formatSignedMoney(calculation.net_potential_value),
    },
    {
      label: "Value Multiple",
      value: calculation.value_multiple
        ? `${calculation.value_multiple}x`
        : "N/A",
    },
    { label: "Admin Scenario", value: calculation.admin_scenario || "N/A" },
    {
      label: "Attrition Known",
      value: calculation.attrition_information_known
        ? "Yes"
        : "No (Information gap)",
    },
  ];

  if (contact.message) {
    rows.push({ label: "Message", value: contact.message });
  }
  if (utmDetails) {
    rows.push({ label: "Campaign Attribution", value: utmDetails });
  }

  const titlePrefix = isReview
    ? "New Workforce Cost Review Request"
    : "Calculator Result Email Request";

  const html = buildNotificationEmailHtml({
    badge: "Website · Workforce Cost Calculator",
    title: `${titlePrefix} — ${label}`,
    subtitle: `Estimated annual potential value: ${formatMoney(calculation.total_potential_value)}`,
    rows,
    footerNote: contact.email
      ? "You can reply directly to this email to follow up with this lead."
      : "",
  });

  return sendNotificationEmail({
    to: SALES_EMAIL,
    subject: `${titlePrefix}: ${label}`,
    html,
    replyTo: contact.email,
  });
}

// 6. /c/[id] (Royal Mail Print Campaign tracker) -> sales@acceptrec.co.uk
export async function notifyPrintCampaignVisit({
  company,
  contact,
  campaignId,
  ukTimeString,
  count = 1,
  isMobile = false,
}) {
  const safeCompany = company || "Unknown Company";
  const safeContact = contact || "Unknown Contact";
  const repeatLabel = count > 1 ? ` (Repeat visitor — ${count}x)` : "";

  const html = buildNotificationEmailHtml({
    badge: "Print Campaign · Royal Mail Direct Mail",
    title: `Print Campaign Link Opened — ${safeCompany}`,
    subtitle: `${safeContact} opened their personalised campaign link${repeatLabel}.`,
    rows: [
      { label: "Company", value: safeCompany },
      { label: "Contact", value: safeContact },
      { label: "Campaign ID", value: campaignId },
      { label: "Time (UK)", value: ukTimeString },
      { label: "Total Visits", value: `${count}x` },
      { label: "Device", value: isMobile ? "Mobile" : "Desktop" },
      { label: "Source", value: "Royal Mail Print Campaign" },
    ],
  });

  return sendNotificationEmail({
    to: SALES_EMAIL,
    subject: `Print Campaign Link Opened: ${safeCompany} (${campaignId})${count > 1 ? ` – ${count}x` : ""}`,
    html,
  });
}

// 7. /auth/register -> peter@acceptrec.co.uk
export async function notifyAccessRequest(email) {
  const html = buildNotificationEmailHtml({
    badge: "Admin Portal · Access Request",
    title: "New Admin Access Request",
    subtitle:
      "A user has registered and is awaiting approval in the admin portal.",
    rows: [
      {
        label: "Email Address",
        value: formatMailLink(email),
        rawHtml: Boolean(email),
      },
    ],
    cta: {
      label: "Review Users in Admin Portal",
      href: `${SITE_URL}/admin/users`,
    },
  });

  return sendNotificationEmail({
    to: ADMIN_EMAIL,
    subject: `New Admin Access Request: ${email}`,
    html,
    replyTo: email,
  });
}
