import { NextResponse } from "next/server";

import { checkRespondRateLimit } from "@/lib/checkRespondRateLimit";
import { supabaseAdmin } from "@/lib/supabase";
import type { WineCheckVerdict } from "@/lib/wineCheckTypes";

type Body = {
  sessionId?: string;
  bottleId?: string;
  responderName?: string;
  verdict?: string;
  note?: string;
};

const VALID_VERDICTS = new Set<WineCheckVerdict>(["buy", "skip", "maybe"]);

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip")?.trim() ?? "unknown";
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const sessionId = body.sessionId?.trim();
  const bottleId = body.bottleId?.trim();
  const responderName = body.responderName?.trim();
  const verdict = body.verdict?.trim() as WineCheckVerdict | undefined;
  const note = body.note?.trim() || null;

  if (!sessionId || !bottleId || !responderName || !verdict) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }
  if (!VALID_VERDICTS.has(verdict)) {
    return NextResponse.json({ error: "Invalid verdict." }, { status: 400 });
  }
  if (responderName.length > 80) {
    return NextResponse.json({ error: "Name is too long." }, { status: 400 });
  }
  if (note && note.length > 500) {
    return NextResponse.json({ error: "Note is too long." }, { status: 400 });
  }

  const ip = clientIp(request);
  if (!checkRespondRateLimit(ip)) {
    return NextResponse.json({ error: "Too many responses. Try again later." }, { status: 429 });
  }

  const { data: session, error: sessionErr } = await supabaseAdmin
    .from("wine_check_sessions")
    .select("id, expires_at")
    .eq("id", sessionId)
    .maybeSingle();

  if (sessionErr || !session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }
  if (new Date(String(session.expires_at)).getTime() <= Date.now()) {
    return NextResponse.json({ error: "This Wine Check has expired." }, { status: 404 });
  }

  const { data: bottle, error: bottleErr } = await supabaseAdmin
    .from("wine_check_bottles")
    .select("id, session_id")
    .eq("id", bottleId)
    .maybeSingle();

  if (bottleErr || !bottle || bottle.session_id !== sessionId) {
    return NextResponse.json({ error: "Bottle not found for this session." }, { status: 404 });
  }

  const { error: insertErr } = await supabaseAdmin.from("wine_check_responses").insert({
    session_id: sessionId,
    bottle_id: bottleId,
    responder_id: null,
    responder_name: responderName,
    verdict,
    note,
  });

  if (insertErr) {
    return NextResponse.json({ error: "Could not save response." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}