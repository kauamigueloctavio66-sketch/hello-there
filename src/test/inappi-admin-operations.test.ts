import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), rpc: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/lib/admin.server", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
import { clearPublicAwards, deleteAdminParticipant } from "@/lib/admin.functions";
// The server-fn mock exposes only the handler, bypassing transport, not authorization.
const clear = clearPublicAwards as unknown as () => Promise<{ ok: boolean }>;
const remove = deleteAdminParticipant as unknown as (input: { data: { participantId: string } }) => Promise<{ ok: boolean }>;
describe("operações administrativas de ganhadores e cadastro", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.requireAdmin.mockResolvedValue(undefined); mocks.rpc.mockResolvedValue({ error: null }); });
  it("impede visitante de limpar a lista pública", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("Acesso negado"));
    await expect(clear()).rejects.toThrow("Acesso negado");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("impede visitante de excluir cadastro", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("Acesso negado"));
    await expect(remove({ data: { participantId: "pessoa" } })).rejects.toThrow("Acesso negado");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("limpa somente pelo procedimento autorizado de ocultação", async () => {
    await expect(clear()).resolves.toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("inappi_clear_public_awards");
  });
  it("exclui pelo procedimento transacional do servidor", async () => {
    await expect(remove({ data: { participantId: "pessoa" } })).resolves.toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("inappi_delete_participant", { p_participant_id: "pessoa" });
  });
});
