import { describe, expect, it } from "vitest";

import { passwordMatches } from "@/lib/admin.server";

describe("acesso do administrador", () => {
  it("aceita somente a senha esperada, inclusive quando o tamanho difere", () => {
    expect(passwordMatches("senha-correta", "senha-correta")).toBe(true);
    expect(passwordMatches("senha-incorreta", "senha-correta")).toBe(false);
    expect(passwordMatches("curta", "senha-correta")).toBe(false);
  });
});
