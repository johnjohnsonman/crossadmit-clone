import { NextResponse } from "next/server";
import { getAdmissionRecords, saveAdmissionRecords } from "@/lib/dataStore";
import { upsertAdmissionToSupabase } from "@/lib/supabase";
import type { AdmissionRecord } from "@/lib/types";

function isAuthorized(request: Request): boolean {
  const token = process.env.ADMIN_API_TOKEN || process.env.ADMIN_SECRET;
  if (!token || token.length < 8 || token === "[SENSITIVE]") return false;
  const authHeader = request.headers.get("authorization") || "";
  const secretHeader = request.headers.get("x-admin-secret") || "";
  return authHeader === `Bearer ${token}` || secretHeader === token;
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin token required." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const records: AdmissionRecord[] = Array.isArray(body.records) ? body.records : [];
    if (records.length === 0) {
      return NextResponse.json({ success: false, error: "No records provided" }, { status: 400 });
    }

    const existing = getAdmissionRecords();
    const merged = [...records, ...existing];
    saveAdmissionRecords(merged);

    let syncedToSupabase = 0;
    for (const rec of records) {
      const res = await upsertAdmissionToSupabase(rec);
      if (res.ok) syncedToSupabase++;
    }

    return NextResponse.json({
      success: true,
      totalRecords: merged.length,
      newRecords: records.length,
      syncedToSupabase,
    });
  } catch (error) {
    console.error("[API /admissions/upload] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to upload records" }, { status: 500 });
  }
}
