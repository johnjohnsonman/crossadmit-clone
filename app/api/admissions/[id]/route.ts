import { NextResponse } from "next/server";
import { AdmissionRecord, Comment } from "@/lib/types";
import { getAdmissionRecords, saveAdmissionRecords } from "@/lib/dataStore";
import { resolveAdmissionById } from "@/lib/admissionLookup";

function loadAdmissionData(): AdmissionRecord[] {
  return getAdmissionRecords().map((record) => ({
    ...record,
    createdAt: new Date(record.createdAt),
    comments:
      record.comments?.map((c) => ({
        ...c,
        createdAt: new Date(c.createdAt),
      })) || [],
  }));
}

function saveAdmissionData(records: AdmissionRecord[]): void {
  saveAdmissionRecords(records);
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const resolved = await resolveAdmissionById(id);

  if (!resolved) {
    return NextResponse.json(
      { error: "Record not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(resolved.record);
}

// 좋아요 추가
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action, comment } = body;

    const records = loadAdmissionData();
    let recordIndex = records.findIndex((r) => r.id === id);

    // If this ID lives in crossadmit.json (not yet materialized in all-admissions), resolve and attach cleanly
    if (recordIndex === -1) {
      const resolved = await resolveAdmissionById(id);
      if (!resolved) {
        return NextResponse.json(
          { error: "Record not found" },
          { status: 404 }
        );
      }
      records.push(resolved.record);
      recordIndex = records.length - 1;
    }

    if (action === "like") {
      // 좋아요 추가
      records[recordIndex].likes = (records[recordIndex].likes || 0) + 1;
      saveAdmissionData(records);
      return NextResponse.json({ 
        success: true, 
        likes: records[recordIndex].likes 
      });
    } else if (action === "comment" && comment) {
      // 댓글 추가
      const newComment: Comment = {
        id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        author: comment.author || "익명",
        content: comment.content,
        createdAt: new Date(),
        isAnonymous: comment.isAnonymous || false,
      };

      if (!records[recordIndex].comments) {
        records[recordIndex].comments = [];
      }
      records[recordIndex].comments!.push(newComment);
      saveAdmissionData(records);
      
      return NextResponse.json({ 
        success: true, 
        comment: newComment,
        comments: records[recordIndex].comments 
      });
    }

    return NextResponse.json(
      { error: "Invalid action" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error updating admission:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}


