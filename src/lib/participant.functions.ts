import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { registrationSchema, validCpf } from "./inappi";
import { participantSession, requireParticipant, cpfHash, recoveryHash, protectCpf, newRecoveryCode } from "./participant.server";
export const getParticipantData = createServerFn({ method: "GET" }).handler(async () => {
  const session = await participantSession();
  if (!session.data.participantId) return null;
  const id = session.data.participantId;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [person, cards, participations, draws, awards] = await Promise.all([
    supabaseAdmin.from("inappi_participants").select("*").eq("id", id).single(),
    supabaseAdmin.from("cards").select("*").eq("participant_id", id),
    supabaseAdmin.from("inappi_participations").select("*").eq("participant_id", id),
    supabaseAdmin.from("inappi_draws").select("*").eq("status", "active").order("created_at", { ascending: false }),
    supabaseAdmin.from("inappi_awards").select("*").eq("participant_id", id).order("created_at", { ascending: true }),
  ]);
  if (person.error?.code === "PGRST116") { await session.clear(); return null; }
  if (person.error || cards.error || participations.error || draws.error || awards.error) throw new Error("Não foi possível carregar seu cadastro.");
  return { participant: person.data, cards: cards.data, participations: participations.data, draws: draws.data, awards: awards.data };
});
export const registerParticipant = createServerFn({ method: "POST" }).inputValidator(registrationSchema).handler(async ({ data }) => {
  const session = await participantSession();
  if (session.data.participantId) throw new Error("Seu cadastro já está reconhecido.");
  const cpf = data.cpf.replace(/\D/g, ""); const code = newRecoveryCode();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { cpf: _cpf, ...profile } = data;
  const { data: id, error } = await supabaseAdmin.rpc("inappi_register_cpf", { p_profile: profile, p_cpf_hash: cpfHash(cpf), p_cpf_encrypted: protectCpf(cpf), p_cpf_last4: cpf.slice(-4), p_recovery_hash: recoveryHash(code) });
  if (error) throw new Error(error.code === "23505" ? "Não foi possível cadastrar este CPF. Se já possui cadastro, recupere seu acesso ou procure a administração." : "Não foi possível salvar o cadastro.");
  await session.update({ participantId: id });
  return { ok: true };
});
export const recoverParticipant = createServerFn({ method: "POST" }).inputValidator(z.object({ cpf: z.string().max(18).refine(validCpf), code: z.string().trim().regex(/^[a-f0-9]{32}$/) })).handler(async ({ data }) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: id, error } = await supabaseAdmin.rpc("inappi_redeem_access", { p_cpf_hash: cpfHash(data.cpf), p_access_hash: recoveryHash(data.code), p_replacement_hash: recoveryHash(newRecoveryCode()) });
  if (error) throw new Error("CPF ou autorização incorreto, ou autorização já utilizada. Procure a administração.");
  const session = await participantSession(); await session.update({ participantId: id });
  return { ok: true };
});
export const joinParticipantDraw = createServerFn({ method: "POST" }).inputValidator(z.object({ drawId: z.string().uuid() })).handler(async ({ data }) => {
  const id = await requireParticipant();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: cardId, error } = await supabaseAdmin.rpc("inappi_join_registered_draw", { p_participant_id: id, p_draw_id: data.drawId });
  if (error) throw new Error(error.message.includes("contemplado") ? "Você já foi contemplado. Sua participação nesta rodada foi encerrada." : "Não foi possível gerar a cartela. Confira se o sorteio está ativo."); return cardId;
});
export const logoutParticipant = createServerFn({ method: "POST" }).handler(async () => { const session = await participantSession(); await session.clear(); return { ok: true }; });


/** Public-safe winner announcements: only confirmed award details, no CPF, address or contact data. */
export const getPublicAwards = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: awards, error } = await supabaseAdmin
    .from("inappi_awards")
    .select("id, draw_id, round, category, prize_title, participant_name, created_at")
    .is("public_hidden_at", null)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(30);
  if (error) throw new Error("Não foi possível carregar os ganhadores.");
  if (!awards?.length) return [];
  const drawIds = [...new Set(awards.map((award) => award.draw_id))];
  const { data: draws, error: drawsError } = await supabaseAdmin
    .from("inappi_draws")
    .select("id, title")
    .in("id", drawIds);
  if (drawsError) throw new Error("Não foi possível carregar os nomes dos sorteios.");
  const titles = new Map((draws ?? []).map((draw) => [draw.id, draw.title]));
  return awards.map((award) => ({
    ...award,
    draw_title: titles.get(award.draw_id) ?? "Bingo INAPPI",
  }));
});
