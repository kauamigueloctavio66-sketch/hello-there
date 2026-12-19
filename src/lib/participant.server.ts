import { createHmac, createHash, randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { useSession, setResponseHeader } from "@tanstack/react-start/server";
import { passwordMatches } from "./admin.server";

function config() {
  const password = process.env["INAPPI_PARTICIPANT_SECRET"];
  if (!password) throw new Error("A proteção do cadastro não está configurada.");
  setResponseHeader("Cache-Control", "private, no-store");
  return { password, name: "inappi-participant", maxAge: 60 * 60 * 24 * 90, cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" } };
}
export async function participantSession() { return useSession<{ participantId?: string }>(config()); }
export async function requireParticipant() {
  const session = await participantSession();
  if (!session.data.participantId) throw new Error("Faça seu cadastro ou recupere seu acesso.");
  return session.data.participantId;
}
function key() {
  const secret = process.env["INAPPI_CPF_SECRET"];
  if (!secret) throw new Error("A proteção do CPF não está configurada.");
  return createHash("sha256").update(secret).digest();
}
export function cpfHash(cpf: string) { return createHmac("sha256", key()).update(cpf.replace(/\D/g, "")).digest("hex"); }
export function recoveryHash(code: string) { return createHmac("sha256", key()).update(`recovery:${code}`).digest("hex"); }
export function protectCpf(cpf: string) {
  const iv = randomBytes(12); const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(cpf, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}
export function revealCpf(value: string) {
  const buffer = Buffer.from(value, "base64"); const cipher = createDecipheriv("aes-256-gcm", key(), buffer.subarray(0, 12));
  cipher.setAuthTag(buffer.subarray(12, 28));
  return Buffer.concat([cipher.update(buffer.subarray(28)), cipher.final()]).toString("utf8");
}
export function newRecoveryCode() { return randomBytes(16).toString("hex"); }
export function matchesRecovery(input: string, stored: string) { return passwordMatches(recoveryHash(input), stored); }
