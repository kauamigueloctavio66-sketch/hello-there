export const BINGO_COLUMNS = [
  { letter: "B", min: 1, max: 15 },
  { letter: "I", min: 16, max: 30 },
  { letter: "N", min: 31, max: 45 },
  { letter: "G", min: 46, max: 60 },
  { letter: "O", min: 61, max: 75 },
] as const;

export type WinningRule = "horizontal" | "vertical" | "full";

export function hasWon(cardNumbers: number[], rule: WinningRule, drawnNumbers: number[]) {
  const called = new Set(drawnNumbers);
  const lines: number[][] = [];

  if (rule === "horizontal") {
    for (let row = 0; row < 5; row += 1) lines.push(cardNumbers.slice(row * 5, row * 5 + 5));
  }
  if (rule === "vertical") {
    for (let column = 0; column < 5; column += 1) {
      lines.push(Array.from({ length: 5 }, (_, row) => cardNumbers[row * 5 + column] ?? -1));
    }
  }
  if (rule === "full") lines.push(cardNumbers);

  return lines.some((line) => line.every((number) => number === 0 || called.has(number)));
}

export function numberLabel(number: number) {
  return `${BINGO_COLUMNS[Math.floor((number - 1) / 15)]?.letter ?? ""}-${String(number).padStart(2, "0")}`;
}

export function ruleLabel(rule: WinningRule) {
  if (rule === "horizontal") return "Complete uma linha horizontal";
  if (rule === "vertical") return "Complete uma coluna vertical";
  return "Complete a cartela inteira";
}
