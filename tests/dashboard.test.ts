import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  RepositoryCard,
  Review,
  Repositories,
} from "../apps/web/components/panels";
import { Performance } from "../apps/web/components/performance";

test("empty workspace renders no invented metrics or connected projects", () => {
  const html = render(h(Performance, {}));
  assert.match(html, /No performance history/);
  assert.equal(html.match(/No data/g)?.length, 4);
  assert.match(render(h(Repositories, {})), /No connected repositories/);
});
test("fixture measurements preserve zero and distinguish missing INP", () => {
  const html = render(
    h(Performance, {
      history: [
        { date: "fixture", score: 0, lcpMs: 1010, cls: 0, inpMs: null },
      ],
    }),
  );
  assert.match(html, /1010/);
  assert.equal(html.match(/<dd[^>]*>0</g)?.length, 2);
  assert.match(html, /<td>0<\/td>/);
  assert.match(html, /Unavailable/);
});
test("repository fixture distinguishes zero score from no audit", () => {
  const html = render(
    h(RepositoryCard, {
      repo: {
        name: "fixture/repo",
        framework: "React",
        status: "Completed",
        lastAudit: "fixture date",
        score: 0,
      },
    }),
  );
  for (const field of [
    "fixture/repo",
    "React",
    "Completed",
    "fixture date",
    ">0<",
  ])
    assert.ok(html.includes(field));
});
test("review escapes untrusted fixture code and shows verification", () => {
  const html = render(
    h(Review, {
      issue: {
        summary: "fixture",
        files: ["app.ts"],
        severity: "High",
        explanation: "fixture reason",
        improvement: "fixture suggestion",
        diff: "+<script>alert(1)</script>",
        verification: "Pending",
      },
    }),
  );
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Pending/);
});
