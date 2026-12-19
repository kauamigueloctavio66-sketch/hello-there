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

export async function loadAdminData() {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [participants, draws, cards, participations] = await Promise.all([
    supabaseAdmin.from("inappi_participants").select("*").order("created_at"),
    supabaseAdmin.from("inappi_draws").select("*").order("created_at", { ascending: false }),
    supabaseAdmin.from("cards").select("*").order("created_at"),
    supabaseAdmin.from("inappi_participations").select("*").order("created_at"),
  ]);

  const error = participants.error ?? draws.error ?? cards.error ?? participations.error;
  if (error) throw new Error("Não foi possível carregar os dados do painel.");

  return {
    participants: participants.data ?? [],
    draws: draws.data ?? [],
    cards: cards.data ?? [],
    participations: participations.data ?? [],
  };
}
