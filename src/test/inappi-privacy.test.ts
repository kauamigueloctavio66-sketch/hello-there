import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cpfHash, protectCpf, revealCpf, recoveryHash } from "@/lib/participant.server";

describe("proteção de dados do participante", () => {
  beforeEach(() => vi.stubEnv("INAPPI_CPF_SECRET", "test-only-encryption-key-not-a-production-secret"));
  afterEach(() => vi.unstubAllEnvs());
  it("não guarda CPF legível e permite leitura autorizada no servidor", () => {
    const encrypted = protectCpf("52998224725");
    expect(encrypted).not.toContain("52998224725");
    expect(revealCpf(encrypted)).toBe("52998224725");
    expect(protectCpf("52998224725")).not.toBe(encrypted);
  });
  it("normaliza CPF sem perder a unicidade entre formatos", () => {
    expect(cpfHash("529.982.247-25")).toBe(cpfHash("52998224725"));
    expect(cpfHash("52998224725")).not.toBe(cpfHash("52998224726"));
  });
  it("rejeita alterações no CPF protegido", () => {
    const value = Buffer.from(protectCpf("52998224725"), "base64");
    value[28] = (value[28] ?? 0) ^ 1;
    expect(() => revealCpf(value.toString("base64"))).toThrow();
  });
  it("CPF não é uma autorização de recuperação", () => {
    expect(recoveryHash("52998224725")).not.toBe(cpfHash("52998224725"));
  });
});
