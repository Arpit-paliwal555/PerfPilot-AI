import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Revocation } from "./store";
export function validSignature(raw: Buffer, header: string, secret: string) {
  if (!/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(header.slice(7), "hex"));
}
const ref = z.object({ id: z.number().int().positive().transform(String) });
export function revocation(event: string, body: unknown): Revocation {
  const data = z
    .object({
      action: z.string().optional(),
      installation: ref.optional(),
      sender: ref.optional(),
      repository: ref.optional(),
      repositories_removed: z.array(ref).optional(),
    })
    .parse(body);
  if (
    event === "github_app_authorization" &&
    data.action === "revoked" &&
    data.sender
  )
    return { userId: data.sender.id };
  if (
    event === "repository" &&
    ["deleted", "transferred"].includes(data.action ?? "") &&
    data.repository
  )
    return { repositoryId: data.repository.id };
  if (
    event === "installation" &&
    ["deleted", "suspend"].includes(data.action ?? "") &&
    data.installation
  )
    return { installationId: data.installation.id };
  if (
    event === "installation_repositories" &&
    data.action === "removed" &&
    data.installation &&
    data.repositories_removed
  )
    return {
      installationId: data.installation.id,
      removed: data.repositories_removed.map((r) => r.id),
    };
  return {};
}
