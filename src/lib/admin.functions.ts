import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { prizesSchema, validCpf } from "./inappi";

import {
  isAdminUnlocked,
  loadAdminData,
  lockAdminSession,
  requireAdmin,
  unlockAdminSession,
} from "./admin.server";

const drawIdSchema = z.object({ drawId: z.string().uuid() });
const saveDrawSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(120),
  status: z.enum(["active", "inactive"]),
  prizes: prizesSchema,
});

export const getAdminAccess = createServerFn({ method: "GET" }).handler(async () => ({
  unlocked: await isAdminUnlocked(),
}));

export const unlockAdmin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => ({ ok: await unlockAdminSession(data.password) }));

export const lockAdmin = createServerFn({ method: "POST" }).handler(async () => {
  await lockAdminSession();
  return { ok: true as const };
});

export const getAdminData = createServerFn({ method: "GET" })
  .inputValidator(z.object({ search: z.string().trim().max(120), page: z.number().int().min(0).max(100000) }))
  .handler(async ({ data }) => loadAdminData(data.search, data.page));

export const saveAdminDraw = createServerFn({ method: "POST" })
  .inputValidator(saveDrawSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: drawId, error } = await supabaseAdmin.rpc("inappi_save_category_draw", {
      p_draw_id: data.id ?? "00000000-0000-0000-0000-000000000000",
      p_title: data.title, p_status: data.status, p_prizes: data.prizes,
    });
    if (error) throw error;
    return drawId;
  });

export const drawAdminNumber = createServerFn({ method: "POST" })
  .inputValidator(drawIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: number, error } = await supabaseAdmin.rpc("inappi_draw_number", { p_draw_id: data.drawId });
    if (error) throw error;
    return number;
  });

export const publishAdminNumber = createServerFn({ method: "POST" })
  .inputValidator(drawIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: number, error } = await supabaseAdmin.rpc("inappi_publish_number", { p_draw_id: data.drawId });
    if (error) throw error;
    return number;
  });

export const undoAdminNumber = createServerFn({ method: "POST" })
  .inputValidator(drawIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("inappi_undo_number", { p_draw_id: data.drawId });
    if (error) throw error;
  });

export const resetAdminDraw = createServerFn({ method: "POST" })
  .inputValidator(drawIdSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("inappi_reset_draw", { p_draw_id: data.drawId });
    if (error) throw error;
  });

export const confirmAdminAward = createServerFn({ method: "POST" })
  .inputValidator(z.object({ drawId: z.string().uuid(), cardId: z.string().uuid(), category: z.enum(["horizontal", "vertical", "full"]), round: z.number().int().min(1) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id, error } = await supabaseAdmin.rpc("inappi_confirm_award", { p_draw_id: data.drawId, p_card_id: data.cardId, p_category: data.category, p_round: data.round });
    if (error) throw new Error(error.message);
    return id;
  });

export const clearPublicAwards = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("inappi_clear_public_awards");
  if (error) throw new Error("Não foi possível limpar a lista pública.");
  return { ok: true };
});

export const deleteAdminParticipant = createServerFn({ method: "POST" })
  .inputValidator(z.object({ participantId: z.string().uuid() }))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("inappi_delete_participant", { p_participant_id: data.participantId });
    if (error) throw new Error("Não foi possível excluir o cadastro. Atualize o painel e tente novamente.");
    return { ok: true };
  });

export const authorizeParticipantAccess = createServerFn({ method: "POST" })
  .inputValidator(z.object({ participantId: z.string().uuid(), cpf: z.string().trim().min(11).max(18) }))
  .handler(async ({ data }) => {
    await requireAdmin();
        const cpf = data.cpf.replace(/\D/g, "");
    if (!validCpf(cpf)) throw new Error("Informe um CPF válido para liberar o acesso.");
    const { cpfHash, newRecoveryCode, protectCpf, recoveryHash } = await import("./participant.server");
    const code = newRecoveryCode();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("inappi_participant_credentials").upsert({
      participant_id: data.participantId,
      cpf_hash: cpfHash(cpf),
      cpf_encrypted: protectCpf(cpf),
      cpf_last4: cpf.slice(-4),
      recovery_hash: recoveryHash(code),
    }, { onConflict: "participant_id" });
    if (error) {
      if (error.code === "23505") throw new Error("Este CPF já está vinculado a outro cadastro. Confira os dados antes de liberar.");
      throw new Error("Não foi possível liberar o acesso. Verifique a conexão com o Supabase e tente novamente.");
    }
    return { code };
  });
