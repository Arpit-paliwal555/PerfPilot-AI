import type { NextRequest } from "next/server";
import { apiOrigin } from "../../../../api-origin";

type Context = { params: Promise<{ action: string }> };
async function forward(req: NextRequest, context: Context) {
  const { action } = await context.params;
  const allowed =
    req.method === "GET"
      ? [
          "workflows",
          "session",
          "start",
          "repositories",
          "audits",
          "analysis",
          "report",
          "tests",
          "optimization",
        ]
      : [
          "cancel",
          "logout",
          "draft",
          "repositories",
          "disconnect",
          "audits",
          "analysis",
          "tests",
          "optimization",
        ];
  if (!allowed.includes(action)) return new Response(null, { status: 404 });
  const headers = new Headers();
  const session = req.cookies.get("pp_session")?.value;
  if (session && /^[\w-]{43}$/.test(session))
    headers.set("cookie", "pp_session=" + session);
  let body: string | undefined;
  if (req.method === "POST") {
    const origin = req.headers.get("origin");
    if (!origin) return new Response(null, { status: 403 });
    headers.set("origin", origin);
    if (
      action === "draft" ||
      action === "cancel" ||
      action === "repositories" ||
      action === "disconnect" ||
      action === "audits" ||
      action === "analysis" ||
      action === "optimization" ||
      action === "tests"
    ) {
      if (
        !req.headers.get("content-type")?.startsWith("application/json") ||
        Number(req.headers.get("content-length") ?? Infinity) > 2048
      )
        return new Response(null, { status: 400 });
      body = await req.text();
      headers.set("content-type", "application/json");
    }
  }
  const out = new Headers({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  });
  try {
    const url = new URL("/api/github/" + action, apiOrigin());
    if (action === "report")
      url.searchParams.set("id", req.nextUrl.searchParams.get("id") ?? "");
    if (
      (action === "analysis" ||
        action === "optimization" ||
        action === "tests") &&
      req.method === "GET"
    )
      url.searchParams.set(
        "findingId",
        req.nextUrl.searchParams.get("findingId") ?? "",
      );
    if (action === "audits" && req.method === "GET")
      url.searchParams.set(
        "repositoryId",
        req.nextUrl.searchParams.get("repositoryId") ?? "",
      );
    if (action === "audits" && req.nextUrl.searchParams.has("auditId"))
      url.searchParams.set("auditId", req.nextUrl.searchParams.get("auditId")!);
    const res = await fetch(url, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(
        action === "draft" || action === "analysis" || action === "optimization"
          ? 180000
          : 28000,
      ),
    });
    for (const cookie of res.headers.getSetCookie())
      out.append("set-cookie", cookie);
    if (action === "start") {
      const location = URL.parse(res.headers.get("location") ?? "");
      if (
        location?.origin === "https://github.com" &&
        location.pathname === "/login/oauth/authorize"
      ) {
        out.set("location", location.href);
        return new Response(null, { status: 302, headers: out });
      }
      return new Response(null, {
        status: 302,
        headers: { location: "/auth?failed=1" },
      });
    }
    if (res.status === 204)
      return new Response(null, { status: 204, headers: out });
    if (!res.headers.get("content-type")?.includes("application/json"))
      throw new Error();
    return Response.json(await res.json(), {
      status: res.status,
      headers: out,
    });
  } catch {
    if (action === "session")
      return Response.json({ unreachable: true }, { headers: out });
    return Response.json({ error: 503 }, { status: 503, headers: out });
  }
}
export { forward as GET, forward as POST };
