import "server-only";

import { supabase, supabaseAdmin } from "@/lib/supabase";
import type {
  WineCheckBottlePublic,
  WineCheckDossierSummary,
  WineCheckSessionPublic,
  WineCheckVerdict,
} from "@/lib/wineCheckTypes";

type DossierRow = {
  id: string;
  blend_composition: string | null;
  flavor_profile: string | null;
  producer_background: string | null;
  dossier_status: string;
};

function firstSentence(text: string | null | undefined): string | null {
  const trimmed = text?.trim();
  if (!trimmed) return null;
  const first = trimmed.split(/(?<=[.!?])\s+/)[0]?.trim();
  if (!first) return trimmed.length > 160 ? `${trimmed.slice(0, 157)}…` : trimmed;
  return first.length > 160 ? `${first.slice(0, 157)}…` : first;
}

function dossierSummaryFromRow(row: DossierRow | null): WineCheckDossierSummary | null {
  if (!row || row.dossier_status !== "complete") return null;
  const styleLine = row.blend_composition?.trim() || null;
  const oneLiner =
    firstSentence(row.flavor_profile) || firstSentence(row.producer_background) || null;
  if (!styleLine && !oneLiner) return null;
  return { styleLine, oneLiner };
}

function ownerFirstName(
  profile: { display_name: string | null; username: string | null; full_name: string | null } | null,
): string {
  if (!profile) return "A friend";
  const display = profile.display_name?.trim();
  if (display) {
    return display.split(/\s+/)[0] ?? display;
  }
  const user = profile.username?.trim();
  if (user) return user.split(/\s+/)[0] ?? user;
  const full = profile.full_name?.trim();
  if (full) return full.split(/\s+/)[0] ?? full;
  return "A friend";
}

/** Fetches a session with bottles, responses, dossier blurbs, and owner first name. Uses anon RLS for session data. */
export async function fetchWineCheckSession(id: string): Promise<WineCheckSessionPublic | null> {
  const { data, error } = await supabase
    .from("wine_check_sessions")
    .select("*, wine_check_bottles(*, wine_check_responses(*))")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;

  const expiresAt = String(data.expires_at);
  if (new Date(expiresAt).getTime() <= Date.now()) return null;

  const ownerId = data.owner_id as string;

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("display_name, username, full_name")
    .eq("id", ownerId)
    .maybeSingle();

  const nested = (data.wine_check_bottles ?? []) as Array<{
    id: string;
    position: number;
    producer: string;
    wine_name: string;
    vintage: number | null;
    label_image_url: string | null;
    dossier_id: string | null;
    wine_check_responses?: Array<{
      id: string;
      responder_name: string;
      verdict: WineCheckVerdict;
      note: string | null;
    }>;
  }>;

  const dossierIds = Array.from(
    new Set(nested.map((b) => b.dossier_id).filter((x): x is string => Boolean(x))),
  );
  const dossierMap = new Map<string, WineCheckDossierSummary | null>();

  if (dossierIds.length > 0) {
    const { data: dossierRows } = await supabase
      .from("wine_dossier")
      .select("id, blend_composition, flavor_profile, producer_background, dossier_status")
      .in("id", dossierIds);

    for (const row of (dossierRows ?? []) as DossierRow[]) {
      dossierMap.set(row.id, dossierSummaryFromRow(row));
    }
  }

  const bottles: WineCheckBottlePublic[] = nested
    .sort((a, b) => a.position - b.position)
    .map((b) => ({
      id: b.id,
      position: b.position,
      producer: b.producer,
      wineName: b.wine_name,
      vintage: b.vintage,
      labelImageUrl: b.label_image_url,
      dossier: b.dossier_id ? dossierMap.get(b.dossier_id) ?? null : null,
      responses: (b.wine_check_responses ?? [])
        .sort((a, c) => a.responder_name.localeCompare(c.responder_name))
        .map((r) => ({
          id: r.id,
          responderName: r.responder_name,
          verdict: r.verdict,
          note: r.note,
        })),
    }));

  return {
    id: data.id as string,
    title: (data.title as string | null) ?? null,
    expiresAt,
    ownerFirstName: ownerFirstName(profile),
    bottles,
  };
}