import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getGeminiConfig } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  const { apiKey, model } = getGeminiConfig();
  const storageConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());

  try {
    const db = await getDb();
    await db.query("SELECT 1 AS ok");
    return NextResponse.json({
      ok: true,
      database: "connected",
      aiConfigured: Boolean(apiKey),
      aiModel: model,
      storageConfigured,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        database: "error",
        message: err instanceof Error ? err.message : "Database unavailable",
        aiConfigured: Boolean(apiKey),
        storageConfigured,
      },
      { status: 503 }
    );
  }
}
