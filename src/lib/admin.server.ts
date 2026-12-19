import { createHash, timingSafeEqual } from "node:crypto";
import { useSession } from "@tanstack/react-start/server";

type AdminSession = { unlocked?: boolean };

function sessionConfig() {
  const password = process.env["INAPPI_ADMIN_SESSION_SECRET"];
  if (!password) throw new Error("A proteção da sessão do administrador não está configurada.");

  return {
    password,
    name: "inappi-admin",
    maxAge: 60 * 60 * 12,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  };
}

export function passwordMatches(input: string, expected: string): boolean {
  const inputHash = createHash("sha256").update(input, "utf8").digest();
  const expectedHash = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(inputHash, expectedHash);
}

export async function isAdminUnlocked() {
  const session = await useSession<AdminSession>(sessionConfig());
  return session.data.unlocked === true;
}

export async function requireAdmin() {
  if (!(await isAdminUnlocked())) throw new Error("Entre no painel com a senha do administrador.");
}

export async function unlockAdminSession(input: string) {
  const expected = process.env["INAPPI_ADMIN_PASSWORD"];
  if (!expected) throw new Error("A senha do administrador não está configurada.");
  if (!passwordMatches(input, expected)) return false;

  const session = await useSession<AdminSession>(sessionConfig());
  await session.update({ unlocked: true });
  return true;
}

export async function lockAdminSession() {
  const session = await useSession<AdminSession>(sessionConfig());
  await session.clear();
}

export async function loadAdminData(search = "", page = 0) {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let peopleQuery = supabaseAdmin.from("inappi_participants").select("*", { count: "exact" });
  const term = search.replace(/[^\p{L}\p{N} @+-]/gu, "").trim();
  if (/^\d{11}$/.test(search.replace(/\D/g, ""))) {
    const { cpfHash } = await import("./participant.server");
    const { data: credential, error } = await supabaseAdmin.from("inappi_participant_credentials").select("participant_id").eq("cpf_hash", cpfHash(search)).maybeSingle();
    if (error) throw new Error("Não foi possível pesquisar o CPF.");
    peopleQuery = peopleQuery.eq("id", credential?.participant_id ?? "00000000-0000-0000-0000-000000000000");
  } else if (term) peopleQuery = peopleQuery.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
  const [participants, draws, cards, participations, awards] = await Promise.all([
    peopleQuery.order("created_at").order("id").range(page * 25, page * 25 + 24),
    supabaseAdmin.from("inappi_draws").select("*").order("created_at", { ascending: false }),
    supabaseAdmin.from("cards").select("*").order("created_at"),
    supabaseAdmin.from("inappi_participations").select("*").order("created_at"),
    supabaseAdmin.from("inappi_awards").select("*").order("created_at", { ascending: false }),
  ]);

  const error = participants.error ?? draws.error ?? cards.error ?? participations.error ?? awards.error;
  if (error) throw new Error("Não foi possível carregar os dados do painel.");

  const ids = (participants.data ?? []).map(person => person.id);
  const { data: credentials, error: credentialsError } = await supabaseAdmin.from("inappi_participant_credentials").select("participant_id,cpf_encrypted").in("participant_id", ids);
  if (credentialsError) throw new Error("Não foi possível carregar os CPFs protegidos.");
  const { revealCpf } = await import("./participant.server");
  return {
    participants: (participants.data ?? []).map(person => ({ ...person, cpf: credentials?.find(c => c.participant_id === person.id)?.cpf_encrypted ? revealCpf(credentials.find(c => c.participant_id === person.id)!.cpf_encrypted) : "Não informado (cadastro anterior)" })),
    participantCount: participants.count ?? 0,
    awards: awards.data ?? [],
    draws: draws.data ?? [],
    cards: cards.data ?? [],
    participations: participations.data ?? [],
  };
}
