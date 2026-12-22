import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";

export function sessionDigest(cookie: string) {
  return createHash("sha256").update(cookie).digest("hex");
}
export type Binding = { id: string; userId: string; expiresAt: Date };
function context({ id, userId, expiresAt }: Binding) {
  return Buffer.from(
    JSON.stringify(["github-v1", id, userId, expiresAt.getTime()]),
  );
}
export function sealToken(token: string, key: Buffer, binding: Binding) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(context(binding));
  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}
export function openToken(value: Uint8Array, key: Buffer, binding: Binding) {
  if (value.byteLength <= 28) throw new Error("Invalid session envelope");
  const decipher = createDecipheriv("aes-256-gcm", key, value.subarray(0, 12));
  decipher.setAAD(context(binding));
  decipher.setAuthTag(value.subarray(12, 28));
  return Buffer.concat([
    decipher.update(value.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
