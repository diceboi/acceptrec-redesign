"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// ─── Helpers ────────────────────────────────────────────────────────────────

function mapPublicJob(job) {
  const isPermanent = job.contract_type?.toLowerCase() === "permanent";
  const suffix = isPermanent ? "/annum" : "/hour";
  const formatSal = (num) =>
    isPermanent ? Number(num).toLocaleString("en-GB") : num.toString();

  return {
    id: job.id,
    ref: job.ref || "",
    title: job.title,
    slug: job.slug,
    location: job.location || "",
    category: job.category || "",
    jobType: job.job_type || "",
    contractType: job.contract_type || "",
    salaryFrom: job.salary_from,
    salaryTo: job.salary_to,
    salaryFix: job.salary_fix,
    shortDescription: job.short_description || "",
    longDescription: job.long_description || "",
    requiredSkills: job.required_skills || "",
    dailyDuties: job.daily_duties || "",
    benefits: job.benefits || "",
    shift: job.shift || "",
    whatsappNumber: job.whatsapp_number || "447495995406",
    positions: job.positions || 1,
    createdAt: job.created_at || null,
    updatedAt: job.updated_at || null,
    // Derived pay label for display
    pay: job.salary_fix
      ? `£${formatSal(job.salary_fix)}${suffix}`
      : job.salary_from && job.salary_to
      ? `£${formatSal(job.salary_from)}–£${formatSal(job.salary_to)}${suffix}`
      : job.salary_from
      ? `£${formatSal(job.salary_from)}${suffix}`
      : "",
    // Numeric rate for filter slider (use fix or from)
    payRate: isPermanent
      ? (job.salary_fix ?? job.salary_from ?? 0) / 2080
      : (job.salary_fix ?? job.salary_from ?? 0),
  };
}

// ─── Public Queries ─────────────────────────────────────────────────────────

export async function getPublicJobs() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching public jobs:", error.message, error.code, error.details);
    return [];
  }

  return data.map(mapPublicJob);
}

export async function getPublicJobBySlug(slug) {
  if (!slug) return null;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();

  if (error) {
    console.error("Error fetching public job by slug:", error.message, error.code);
    return null;
  }

  if (data) {
    return mapPublicJob(data);
  }

  // Fallback for numeric ID URLs (e.g. if a job was created without a slug)
  if (/^\d+$/.test(slug)) {
    const { data: byId, error: idError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", Number(slug))
      .eq("published", true)
      .maybeSingle();

    if (!idError && byId) {
      return mapPublicJob(byId);
    }
  }

  return null;
}

export async function getRelatedPublicJobs(currentJob, limit = 3) {
  const allJobs = await getPublicJobs();
  const others = allJobs.filter((j) => j.id !== currentJob.id);

  const currentCategories = new Set(
    (currentJob.category || "")
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean)
  );
  const currentLocation = (currentJob.location || "").toLowerCase();

  const scored = others.map((job) => {
    let score = 0;
    const jobCats = (job.category || "")
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    if (jobCats.some((c) => currentCategories.has(c))) score += 2;
    if (currentLocation && (job.location || "").toLowerCase() === currentLocation) score += 1;
    return { job, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((item) => item.job);
}

// ─── Admin Queries ────────────────────────────────────────────────────────────

export async function getJobs() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching jobs:", error.message, "|", error.code);
    return [];
  }

  return data.map((job) => ({
    id: job.id,
    ref: job.ref || "",
    title: job.title,
    slug: job.slug,
    location: job.location,
    category: job.category,
    jobType: job.job_type,
    contractType: job.contract_type,
    salaryFrom: job.salary_from,
    salaryTo: job.salary_to,
    salaryFix: job.salary_fix,
    shortDescription: job.short_description,
    longDescription: job.long_description,
    requiredSkills: job.required_skills,
    dailyDuties: job.daily_duties,
    benefits: job.benefits,
    shift: job.shift,
    whatsappNumber: job.whatsapp_number,
    positions: job.positions,
    published: job.published,
    createdAt: job.created_at,
    updatedAt: job.updated_at,
    wpId: job.wp_id,
    internalTitle: job.internal_title,
    clientName: job.client_name,
    clientId: job.client_id,
  }));
}

export async function getNextJobSequence(roleCode, locationCode) {
  const supabase = await createClient();
  const pattern = `JOB-${roleCode}-${locationCode}-%`;
  
  const { data, error } = await supabase
    .from("jobs")
    .select("ref")
    .ilike("ref", pattern)
    .order("ref", { ascending: false })
    .limit(1);

  if (error) {
    console.error("Error fetching next sequence:", error);
    return "001";
  }

  if (!data || data.length === 0) {
    return "001";
  }

  // Extract sequence number from e.g. "JOB-WH-LEI-005"
  const lastRef = data[0].ref;
  const parts = lastRef.split("-");
  const lastSeq = parseInt(parts[parts.length - 1]);
  
  if (isNaN(lastSeq)) return "001";
  
  const nextSeq = lastSeq + 1;
  return nextSeq.toString().padStart(3, "0");
}

export async function getJob(id) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", Number(id))
    .single();

  if (error || !data) {
    console.error("Error fetching job:", error?.message, "|", error?.code);
    return null;
  }

  return {
    id: data.id,
    ref: data.ref || "",
    title: data.title,
    slug: data.slug,
    location: data.location,
    category: data.category,
    jobType: data.job_type,
    contractType: data.contract_type,
    salaryFrom: data.salary_from,
    salaryTo: data.salary_to,
    salaryFix: data.salary_fix,
    shortDescription: data.short_description,
    longDescription: data.long_description,
    requiredSkills: data.required_skills,
    dailyDuties: data.daily_duties,
    benefits: data.benefits,
    shift: data.shift,
    whatsappNumber: data.whatsapp_number,
    positions: data.positions,
    published: data.published,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    wpId: data.wp_id,
    internalTitle: data.internal_title,
    clientName: data.client_name,
    clientId: data.client_id,
  };
}

export async function createJob(job) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .insert({
      ref: job.ref || `AR-${Math.floor(Date.now() / 1000)}`,
      title: job.title,
      slug: job.slug,
      location: job.location,
      category: job.category,
      job_type: job.jobType,
      contract_type: job.contractType,
      salary_from: job.salaryFrom ? Number(job.salaryFrom) : null,
      salary_to: job.salaryTo ? Number(job.salaryTo) : null,
      salary_fix: job.salaryFix ? Number(job.salaryFix) : null,
      short_description: job.shortDescription,
      long_description: job.longDescription,
      required_skills: job.requiredSkills,
      daily_duties: job.dailyDuties,
      benefits: job.benefits,
      shift: job.shift,
      whatsapp_number: job.whatsappNumber,
      positions: job.positions ? Number(job.positions) : 1,
      published: job.published,
      internal_title: job.internalTitle || "",
      client_name: job.clientName || "",
      client_id: job.clientId || "",
    })
    .select()
    .single();

  if (error) return { error: error.message };
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[slug]", "page");
  revalidatePath("/sitemap.xml");
  return { success: true, data };
}

export async function updateJob(id, updates) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("jobs")
    .update({
      ref: updates.ref || `AR-${Math.floor(Date.now() / 1000)}`,
      title: updates.title,
      slug: updates.slug,
      location: updates.location,
      category: updates.category,
      job_type: updates.jobType,
      contract_type: updates.contractType,
      salary_from: updates.salaryFrom ? Number(updates.salaryFrom) : null,
      salary_to: updates.salaryTo ? Number(updates.salaryTo) : null,
      salary_fix: updates.salaryFix ? Number(updates.salaryFix) : null,
      short_description: updates.shortDescription,
      long_description: updates.longDescription,
      required_skills: updates.requiredSkills,
      daily_duties: updates.dailyDuties,
      benefits: updates.benefits,
      shift: updates.shift,
      whatsapp_number: updates.whatsappNumber,
      positions: updates.positions ? Number(updates.positions) : 1,
      published: updates.published,
      internal_title: updates.internalTitle || "",
      client_name: updates.clientName || "",
      client_id: updates.clientId || "",
      updated_at: new Date().toISOString(),
    })
    .eq("id", Number(id));

  if (error) return { error: error.message };
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[slug]", "page");
  revalidatePath("/sitemap.xml");
  return { success: true };
}

export async function deleteJob(id) {
  const supabase = await createClient();
  const { error } = await supabase.from("jobs").delete().eq("id", Number(id));

  if (error) throw new Error(error.message);
  revalidatePath("/admin/jobs");
  revalidatePath("/jobs");
  revalidatePath("/jobs/[slug]", "page");
  revalidatePath("/sitemap.xml");
  return { success: true };
}
