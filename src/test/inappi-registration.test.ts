import { describe, expect, it } from "vitest";
import { canConfirmAward, validCpf, registrationSchema, categoryLimit, readPrizes } from "@/lib/inappi";
import { hasWon } from "@/lib/bingo";

describe("cadastro e categorias INAPPI", () => {
  it("valida os dois dígitos do CPF e rejeita repetições", () => {
    expect(validCpf("529.982.247-25")).toBe(true);
    expect(validCpf("529.982.247-26")).toBe(false);
    expect(validCpf("111.111.111-11")).toBe(false);
    expect(validCpf("123")).toBe(false);
  });
  const adult = { fullName: "Pessoa de Teste", cpf: "52998224725", phone: "11999999999", address: "Endereço de teste", isMinor: false, guardianName: "", guardianPhone: "", privacyConsent: true, guardianConsent: false };
  it("não permite cadastro sem consentimento", () => {
    expect(registrationSchema.safeParse(adult).success).toBe(true);
    expect(registrationSchema.safeParse({ ...adult, privacyConsent: false }).success).toBe(false);
  });
  it("exige autorização e dados do responsável para menores", () => {
    expect(registrationSchema.safeParse({ ...adult, isMinor: true }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...adult, isMinor: true, guardianName: "Responsável Teste", guardianPhone: "11988888888", guardianConsent: true }).success).toBe(true);
  });
  it("aplica limites independentes por categoria", () => {
    const prizes = readPrizes({ horizontal: { title: "Cesta básica", multiple: false, limit: 5 }, vertical: { title: "Eletrodoméstico", multiple: true, limit: 2 }, full: { title: "Prêmio especial", multiple: false, limit: 1 } });
    expect(categoryLimit(prizes, "horizontal")).toBe(1);
    expect(categoryLimit(prizes, "vertical")).toBe(2);
    expect(categoryLimit(prizes, "full")).toBe(1);
  });
  it("uma cartela pode vencer as três categorias sem bloqueio global", () => {
    const card = Array.from({ length: 25 }, (_, i) => i === 12 ? 0 : i + 1);
    for (const category of ["horizontal", "vertical", "full"] as const) expect(hasWon(card, category, card.filter(n => n !== 0))).toBe(true);
  });
});

describe("confirmação de premiações", () => {
  const horizontal = { draw_id: "sorteio", round: 1, category: "horizontal", card_id: "cartela1" };
  it("impede premiar duas vezes a mesma cartela na categoria", () => {
    expect(canConfirmAward([horizontal], "sorteio", 1, "horizontal", "cartela1", 2)).toBe(false);
  });
  it("respeita o limite da categoria", () => {
    expect(canConfirmAward([horizontal], "sorteio", 1, "horizontal", "cartela2", 1)).toBe(false);
    expect(canConfirmAward([horizontal], "sorteio", 1, "horizontal", "cartela2", 2)).toBe(true);
  });
  it("permite à mesma pessoa ganhar categorias diferentes", () => {
    expect(canConfirmAward([horizontal], "sorteio", 1, "vertical", "cartela1", 1)).toBe(true);
    expect(canConfirmAward([horizontal], "sorteio", 1, "full", "cartela1", 1)).toBe(true);
  });
  it("prêmios históricos não consomem o limite da nova rodada", () => {
    expect(canConfirmAward([horizontal], "sorteio", 2, "horizontal", "cartela1", 1)).toBe(true);
  });
});
