import { readFileSync } from "node:fs";
import { createPrivateKey } from "node:crypto";
import { z } from "zod";

export interface AppConfig {
  appId: number;
  clientId: string;
  clientSecret: string;
  privateKey: string;
  tokenKey: Buffer;
  webhookSecret: string;
  slug: string;
  web: string;
  callback: string;
}
export function githubConfig(env = process.env): AppConfig | undefined {
  const keys = [
    "GITHUB_APP_ID",
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
    "GITHUB_PRIVATE_KEY_PATH",
    "GITHUB_WEBHOOK_SECRET",
    "GITHUB_APP_SLUG",
    "GITHUB_TOKEN_KEY",
  ];
  if (!keys.some((key) => env[key])) return;
  try {
    const web = new URL(env.WEB_ORIGIN ?? "http://localhost:3000");
    const callback = new URL(
      env.GITHUB_CALLBACK_URL ?? "http://localhost:4000/api/github/callback",
    );
    if (
      !["http:", "https:"].includes(web.protocol) ||
      web.href !== web.origin + "/" ||
      callback.hostname !== web.hostname ||
      callback.protocol !== web.protocol ||
      callback.href !== callback.origin + "/api/github/callback" ||
      (web.protocol === "http:" &&
        !["localhost", "127.0.0.1"].includes(web.hostname))
    )
      throw new Error();
    const privateKey = readFileSync(
      z.string().min(1).parse(env.GITHUB_PRIVATE_KEY_PATH),
      "utf8",
    );
    if (createPrivateKey(privateKey).asymmetricKeyType !== "rsa")
      throw new Error();
    return {
      tokenKey: Buffer.from(
        z
          .string()
          .regex(/^[0-9a-f]{64}$/i)
          .parse(env.GITHUB_TOKEN_KEY),
        "hex",
      ),
      appId: z.coerce.number().int().positive().parse(env.GITHUB_APP_ID),
      clientId: z.string().min(1).parse(env.GITHUB_CLIENT_ID),
      clientSecret: z.string().min(1).parse(env.GITHUB_CLIENT_SECRET),
      privateKey,
      webhookSecret: z.string().min(32).parse(env.GITHUB_WEBHOOK_SECRET),
      slug: z
        .string()
        .regex(/^[a-z0-9-]+$/)
        .parse(env.GITHUB_APP_SLUG),
      web: web.origin,
      callback: callback.href,
    };
  } catch {
    throw new Error("Invalid GitHub App configuration");
  }
}
