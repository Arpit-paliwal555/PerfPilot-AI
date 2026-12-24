import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
type Files = Record<string, string>;
const digest = (data: Buffer) =>
  createHash("sha256").update(data).digest("hex");
const originals: Files = {
  "package.json":
    "a6bc699caddc7d644a7e1c7800d0729fedbc8912c6e5bdcfee4746cbb6c8a22a",
  "package-lock.json":
    "39e3d9070bb9876243cac997b3a0e15a3bf761e381dec36dde9141e8b39472aa",
  "tsconfig.json":
    "9afad8d72b636a0ebd4b24084fae1b9dff5c0fb44685b3558fb014ec0e438780",
  "eslint.config.mjs":
    "744487769c8dc38985e8dc096fd9b97830f336fde3c8058ba66acb373a36bcb0",
  "next.config.mjs":
    "4c78258e8dd95d77ac6b9ed10eed1f71521b52596fe91dc62d210b8c844cad24",
  "src/app/page.tsx":
    "71f720c91a70908aef159891b164717fa1f912150a1d294a6c7284ab480bab70",
  "src/app/layout.tsx":
    "3163d1ac010bf89c2aeedc73685007d0790dc6965eda6a784e976950a0ef85fc",
  "tests/atlas.test.mjs":
    "9516507d81317feb80a0b5556d0ae101195ef67fdf81288c7d9953fad60efe27",
};
const templates: Files = {
  "next.config.mjs": "config.mjs",
  "src/app/page.tsx": "page.tsx",
  "tests/atlas.test.mjs": "test.mjs",
  "src/app/layout.tsx": "layout.tsx",
};
const outputs: Files = {
  "next.config.mjs":
    "a24889360558b0f9593b2aacca800146b8dc1ae9e2da70c37ba7a6b3f9c9fb32",
  "src/app/page.tsx":
    "62d73287ec03843b98d068e934e1106f0fdafda56337039fa6f739744a8f3436",
  "src/app/layout.tsx":
    "7156ad7a9c59c9caa4fa72180cba8ce45d5feb17325788ce7352552c94b9a94d",
  "tests/atlas.test.mjs":
    "fe37b12b2503a37cd7ddf9f42ee9140407b8f6920db2a493e83d3175ec7d8ece",
};
export const atlasPaths = Object.freeze(Object.keys(templates));
export function atlasPatch(files: Files, authorized: readonly string[]) {
  assert.deepEqual(
    [...authorized].sort(),
    [...atlasPaths].sort(),
    "Atlas authorization mismatch",
  );
  assert.deepEqual(
    Object.keys(files).sort(),
    Object.keys(originals).sort(),
    "Unexpected snapshot",
  );
  const base = { ...files };
  const staged = { ...base };
  for (const [path, hash] of Object.entries(originals)) {
    assert.equal(
      digest(Buffer.from(base[path]!, "base64")),
      hash,
      "Original digest mismatch: " + path,
    );
  }
  const log = atlasPaths.map((path) => {
    const bytes = Buffer.from(
      readFileSync(
        join(__dirname, "../../../infra/atlas", templates[path] + ".txt"),
        "utf8",
      ).replaceAll("\r\n", "\n"),
    );
    const after = digest(bytes);
    assert.equal(after, outputs[path], "Recipe digest mismatch: " + path);
    staged[path] = bytes.toString("base64");
    return { path, before: originals[path], after };
  });
  return { files: Object.freeze(staged), log, rollback: () => ({ ...base }) };
}
