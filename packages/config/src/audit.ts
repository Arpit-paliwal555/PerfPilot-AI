import { isIP } from "node:net";
import { Resolver } from "node:dns/promises";
import { createHmac } from "node:crypto";

export const sampleUrl = "http://sample.test/";
export const repositoryTarget = "urn:perfpilot:repository";
export const isolatedPage = "http://repository.test/";
export function approved(
  repositoryId: string,
  raw: string,
  policy = process.env.AUDIT_TARGETS,
) {
  if (
    !policy ||
    raw.length > 1024 ||
    !policy.split(",").includes(repositoryId + "=" + raw)
  )
    return false;
  if (raw === sampleUrl) return true;
  const u = URL.parse(raw);
  if (
    !u ||
    u.href !== raw ||
    u.protocol !== "https:" ||
    u.port ||
    u.username ||
    u.password ||
    isIP(u.hostname) ||
    !/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(u.hostname) ||
    /[?#\\\s]/.test(raw)
  )
    return false;
  return !/(^|\.)(localhost|internal|local|test|invalid|arpa|onion)$/.test(
    u.hostname,
  );
}

export function publicAddress(ip: string) {
  if (isIP(ip) !== 4) return false;
  const [a, b, c] = ip.split(".").map(Number) as [
    number,
    number,
    number,
    number,
  ];
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 &&
      (b === 168 ||
        b === 0 ||
        (b === 88 && c === 99) ||
        (b === 31 && c === 196) ||
        (b === 52 && c === 193) ||
        (b === 175 && c === 48))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113) ||
    ip === "168.63.129.16"
  );
}
export async function pin(target: string) {
  if (target === sampleUrl) return null;
  const records = await new Resolver({ timeout: 2500, tries: 1 }).resolve4(
    new URL(target).hostname + ".",
  );
  if (!records.length || !records.every(publicAddress))
    throw new Error("Unsafe target");
  return records[0]!;
}
export function auditKey() {
  const key = process.env.AUDIT_KEY;
  if (!key || !/^[a-f\d]{64}$/i.test(key)) throw new Error("Missing audit key");
  return Buffer.from(key, "hex");
}
export function proof(id: string) {
  return createHmac("sha256", auditKey())
    .update("authorize:" + id)
    .digest("hex");
}
