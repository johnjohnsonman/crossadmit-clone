import { NextResponse } from "next/server";
import { getAdmissionRecords, saveAdmissionRecords } from "@/lib/dataStore";
import type { AdmissionRecord } from "@/lib/types";

function isAuthorized(request: Request): boolean {
  const token = process.env.ADMIN_API_TOKEN;
  if (!token || token.length < 16) return false;
  const authHeader = request.headers.get("authorization") || "";
  return authHeader === `Bearer ${token}`;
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

    return NextResponse.json({
      success: true,
      totalRecords: merged.length,
      newRecords: records.length,
    });
  } catch (error) {
    console.error("[API /admissions/upload] Error:", error);
    return NextResponse.json({ success: false, error: "Failed to upload records" }, { status: 500 });
  }
}
