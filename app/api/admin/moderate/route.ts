import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  deleteConnectMentorById,
  updateConnectRequestStatus,
} from "@/lib/connectStore";
import {
  deleteCommentFromDbRecord,
  getHiddenRecordIds,
  saveHiddenRecordIds,
} from "@/lib/dbEngageStore";
import {
  deleteAdmissionFromBlob,
  deleteCommunityPostFromBlob,
  deleteCrossAdmitFromBlob,
} from "@/lib/blobStore";
import type { ConnectRequestRecord } from "@/lib/connectTypes";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      id?: string;
      recordId?: string;
      commentId?: string;
      status?: ConnectRequestRecord["status"];
    };

    const action = String(body.action || "");

    if (action === "updateConnectRequest" && body.id && body.status) {
      const updated = await updateConnectRequestStatus(body.id, body.status);
      return NextResponse.json({ success: Boolean(updated), request: updated });
    }

    if (action === "deleteConnectMentor" && body.id) {
      await deleteConnectMentorById(body.id);
      return NextResponse.json({ success: true });
    }

    if (action === "deleteUserSubmission" && body.id) {
      const id = body.id.trim();
      await Promise.all([
        deleteCrossAdmitFromBlob(id),
        deleteAdmissionFromBlob(id),
        deleteAdmissionFromBlob(id.replace("user-ca-", "user-adm-")),
      ]);
      const hidden = await getHiddenRecordIds(true);
      hidden.add(id);
      await saveHiddenRecordIds(Array.from(hidden));
      return NextResponse.json({ success: true });
    }

    if (action === "deleteDbComment" && body.recordId && body.commentId) {
      const res = await deleteCommentFromDbRecord(body.recordId, body.commentId, { isAdmin: true });
      return NextResponse.json(res);
    }

    if (action === "deleteCommunityPost" && body.id) {
      await deleteCommunityPostFromBlob(body.id);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/admin/moderate]", err);
    return NextResponse.json({ success: false, error: "Moderation error" }, { status: 500 });
  }
}
