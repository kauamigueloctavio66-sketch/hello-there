import { describe, expect, it } from "vitest";
import { validCpf, registrationSchema, categoryLimit, readPrizes } from "@/lib/inappi";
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
