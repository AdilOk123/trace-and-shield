import { NextResponse } from "next/server";
import { getNarration } from "@/lib/integrations/watcher";



export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Expected an EvalResult object" }, { status: 400 });
  }
  const result = await getNarration(body as Parameters<typeof getNarration>[0]);
  return NextResponse.json(result);
}