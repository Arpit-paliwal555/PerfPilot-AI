import { test } from "node:test";
import assert from "node:assert/strict";
import OpenAI from "openai";
import { apply, options, decide } from "../apps/api/src/ai/patch";
import { change } from "../apps/api/src/ai/optimization";
import { optimize } from "../apps/api/src/ai/agent";

const cases = [
  [
    "image-delivery-insight",
    "largest-contentful-paint",
    "banner.jpg",
    '<Image alt="An unoptimized banner" src="/banner.jpg" width={300} height={200} unoptimized />',
    '<Image alt="An unoptimized banner" src="/banner.jpg" width={300} height={200} />',
  ],
  [
    "unused-javascript",
    "total-blocking-time",
    "widget.js",
    '<script async src="/widget.js"></script>',
    '<script async fetchPriority="low" src="/widget.js"></script>',
  ],
  [
    "render-blocking-insight",
    "first-contentful-paint",
    "widget.js",
    '<script src="/widget.js"></script>',
    '<script defer src="/widget.js"></script>',
  ],
] as const;
const decision = {
  choice: "E0",
  explanation: "The resource competes with critical loading.",
  impact: "The page may paint earlier.",
};
function fixture(
  [rule, metric, name, before, after]: (typeof cases)[number],
  path = "src/app/layout.tsx",
  url = "https://example.test/" + name,
  line = 3,
  tag: string = before,
  item: unknown = { url, wastedBytes: 1024, wastedMs: 50 },
) {
  const source = [
    'import Image from "next/image";',
    "export default function Layout(){return <head>",
    tag,
    "</head>}",
  ].join("\r\n");
  const tree = { path, source };
  const raw = {
    finalUrl: "https://example.test/",
    audits: {
      [rule]: { id: rule, score: 0, details: { items: [item] } },
      [metric]: { id: metric, numericValue: 500 },
    },
  };
  const report = {
    rule,
    findingId: "test",
    commit: "revision",
    references: [{ path, start: line, end: line }],
  };
  return {
    tree,
    after,
    ...options(raw, rule, [tree], report, "revision", "test", true),
  };
}
for (const c of cases)
  test("isolated patch and byte-exact rollback for " + c[0], () => {
    const { tree, edits, after } = fixture(c);
    const { edit } = decide(decision, edits);
    const candidate = apply(tree, edit, edits);
    assert.equal(candidate.source, tree.source.replace(c[3], after));
    assert.deepEqual(apply(candidate, edit, edits, true), tree);
    assert.throws(() => apply(candidate, edit, edits));
    assert.throws(() =>
      apply({ ...tree, source: tree.source + "\n" }, edit, edits),
    );
    assert.throws(() =>
      apply(tree, { ...edit, after: "throw Error()" }, edits),
    );
    assert.throws(() =>
      apply(
        { ...candidate, source: candidate.source + " " },
        edit,
        edits,
        true,
      ),
    );
  });
test("reject unsafe paths, weak matches, commented tags and arbitrary model edits", () => {
  const c = cases[0];
  assert.throws(() => fixture(c, "../src/App.tsx"));
  assert.equal(
    fixture(c, undefined, "https://example.test/other/banner.jpg").edits.length,
    0,
  );
  assert.equal(fixture(c, undefined, undefined, 2).edits.length, 0);
  assert.equal(
    fixture(c, undefined, undefined, 3, "{/* " + c[3] + " */}").edits.length,
    0,
  );
  const { edits } = fixture(c);
  for (const invalid of [
    { choice: "skip" },
    { choice: "E8" },
    { impact: "Guaranteed gains" },
    { path: "other" },
    { explanation: "<script>" },
  ])
    assert.throws(() => decide({ ...decision, ...invalid }, edits));
  assert.equal(
    change.safeParse({
      findingId: "c" + "a".repeat(24),
      action: "generate",
      consent: false,
    }).success,
    false,
  );
  assert.equal(
    change.safeParse({
      findingId: "c" + "a".repeat(24),
      action: "publish",
      consent: true,
    }).success,
    false,
  );
});
test("optimizer SDK transport fixture uses redacted choices and records tokens", async () => {
  const { observed, edits } = fixture(cases[1]);
  const client = new OpenAI({
    apiKey: "fixture",
    maxRetries: 0,
    fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.store, false);
      assert.equal(body.reasoning.effort, "high");
      assert.doesNotMatch(
        JSON.stringify(body.input),
        /widget\.js|layout\.tsx|example\.test/,
      );
      return Response.json({
        id: "resp_fixture",
        object: "response",
        created_at: 1,
        status: "completed",
        model: body.model,
        output: [
          {
            id: "msg_fixture",
            type: "message",
            role: "assistant",
            status: "completed",
            content: [
              {
                type: "output_text",
                text: JSON.stringify(decision),
                annotations: [],
              },
            ],
          },
        ],
        usage: { input_tokens: 32, output_tokens: 22, total_tokens: 54 },
      });
    },
  });
  const result = await optimize(observed, edits, client);
  assert.equal(decide(result.output, edits).edit.recipe, "priority");
  assert.equal(result.inputTokens, 32);
});

test("optimizer requires the matching resource itself in a diagnostic row", () => {
  const url = "https://example.test/widget.js";
  for (const item of [
    { url: "https://example.test/other.js", initiator: { url } },
    { url, wastedBytes: 0 },
    { url, wastedBytes: -1 },
    { url },
  ]) {
    assert.equal(
      fixture(cases[1], undefined, undefined, 3, undefined, item).edits.length,
      0,
    );
  }
  assert.equal(
    fixture(cases[1], undefined, undefined, 3, undefined, {
      url,
      wastedBytes: 1024,
    }).edits.length,
    1,
  );
});
