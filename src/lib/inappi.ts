import { z } from "zod";
import type { WinningRule } from "./bingo";
export const categories = ["horizontal", "vertical", "full"] as const;
export const categoryNames = { horizontal: "Linha horizontal", vertical: "Coluna vertical", full: "Cartela cheia" };
export function validCpf(value: string) {
  const cpf = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const length of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const digit = (sum * 10) % 11 % 10;
    if (digit !== Number(cpf[length])) return false;
  }
  return true;
}
export const registrationSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  cpf: z.string().max(18).refine(validCpf, "Informe um CPF válido."),
  phone: z.string().trim().min(8).max(25).regex(/^[\d\s()+.-]+$/),
  address: z.string().trim().min(5).max(250),
  isMinor: z.boolean(), guardianName: z.string().trim().max(120), guardianPhone: z.string().trim().max(25),
  privacyConsent: z.literal(true, { error: "Aceite o aviso de privacidade." }), guardianConsent: z.boolean(),
}).superRefine((data, ctx) => {
  if (data.isMinor && (data.guardianName.length < 3 || data.guardianPhone.length < 8 || !data.guardianConsent)) ctx.addIssue({ code: "custom", message: "Informe os dados e a autorização do responsável." });
});
export const prizeSchema = z.object({ title: z.string().trim().min(2).max(160), multiple: z.boolean(), limit: z.number().int().min(1).max(100) });
export const prizesSchema = z.object({ horizontal: prizeSchema, vertical: prizeSchema, full: prizeSchema });
export type Prizes = z.infer<typeof prizesSchema>;
export function defaultPrizes(): Prizes { return { horizontal: { title: "", multiple: false, limit: 1 }, vertical: { title: "", multiple: false, limit: 1 }, full: { title: "", multiple: false, limit: 1 } }; }
export function readPrizes(value: unknown, fallback: string = "Prêmio a definir"): Prizes {
  const result = prizesSchema.safeParse(value);
  return result.success ? result.data : { horizontal: { title: fallback, multiple: false, limit: 1 }, vertical: { title: fallback, multiple: false, limit: 1 }, full: { title: fallback, multiple: false, limit: 1 } };
}
export function categoryLimit(prizes: Prizes, category: WinningRule) { return prizes[category].multiple ? prizes[category].limit : 1; }
export function canConfirmAward(awards: { draw_id: string; round: number; category: string; card_id: string; drawn_numbers?: number[] }[], drawId: string, round: number, category: WinningRule, cardId: string, limit: number, calledNumbers?: number[]) {
  const sameCategory = awards.filter(award => award.draw_id === drawId && award.round === round && award.category === category);
  const blocked = calledNumbers !== undefined && awards.some(award => award.draw_id === drawId && award.round === round && award.card_id === cardId && JSON.stringify(award.drawn_numbers) !== JSON.stringify(calledNumbers));
  return !blocked && sameCategory.length < limit && !sameCategory.some(award => award.card_id === cardId);
}
