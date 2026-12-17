import { NextResponse } from "next/server";
import { DatabaseConfigError } from "@/db/client";
import { StorageConfigError, UploadValidationError } from "@/lib/storage";

export function jsonError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>
) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof DatabaseConfigError || err instanceof StorageConfigError) {
    return jsonError(err.message, 503, { code: "SERVICE_UNCONFIGURED" });
  }
  if (err instanceof UploadValidationError) {
    return jsonError(err.message, 400, { code: "INVALID_UPLOAD" });
  }
  console.error("Unhandled API error:", err);
  return jsonError("An unexpected server error occurred.", 500);
}
