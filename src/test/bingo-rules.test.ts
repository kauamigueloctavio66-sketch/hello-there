import { describe, expect, it } from "vitest";

import { hasWon } from "@/lib/bingo";

function testCard() {
  const numbers = Array.from({ length: 25 }, (_, index) => index + 1);
  numbers[12] = 0;
  return numbers;
}

describe("Regras de vitória do Bingo INAPPI", () => {
  it("reconhece uma linha horizontal completa", () => {
    expect(hasWon(testCard(), "horizontal", [1, 2, 3, 4, 5])).toBe(true);
    expect(hasWon(testCard(), "horizontal", [1, 2, 3, 4])).toBe(false);
  });

  it("reconhece uma coluna vertical completa", () => {
    expect(hasWon(testCard(), "vertical", [2, 7, 12, 17, 22])).toBe(true);
    expect(hasWon(testCard(), "vertical", [2, 7, 12, 17])).toBe(false);
  });

  it("reconhece a cartela cheia, incluindo o espaço livre central", () => {
    const allNumbers = testCard().filter((number) => number !== 0);
    expect(hasWon(testCard(), "full", allNumbers)).toBe(true);
    expect(hasWon(testCard(), "full", allNumbers.slice(1))).toBe(false);
  });
});
