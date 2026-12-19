import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
  prizeTitle: z.string().trim().min(2).max(160),
  rule: z.enum(["horizontal", "vertical", "full"]),
  status: z.enum(["active", "inactive"]),
  multipleWinners: z.boolean(),
  winnerLimit: z.number().int().min(1).max(100),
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

export const getAdminData = createServerFn({ method: "GET" }).handler(async () => loadAdminData());

export const saveAdminDraw = createServerFn({ method: "POST" })
  .inputValidator(saveDrawSchema)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: drawId, error } = await supabaseAdmin.rpc("inappi_save_draw", {
      ...(data.id ? { p_draw_id: data.id } : {}),
      p_title: data.title,
      p_prize_title: data.prizeTitle,
      p_winning_rule: data.rule,
      p_status: data.status,
      p_allow_multiple_winners: data.multipleWinners,
      p_winner_limit: data.winnerLimit,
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
