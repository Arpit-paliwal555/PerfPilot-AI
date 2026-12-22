"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { GitHubSession } from "@perfpilot/shared";
import { Button } from "./ui/button";
import Link from "next/link";

type State = GitHubSession | "offline" | "loading";
const Account = createContext<State>("loading");
export const useAccount = () => useContext(Account);
export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>("loading");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/github/session", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || typeof data.configured !== "boolean") throw new Error();
        if (!controller.signal.aborted) setState(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("offline");
      });
    return () => controller.abort();
  }, []);
  return <Account.Provider value={state}>{children}</Account.Provider>;
}
export function AccountLink() {
  const state = useAccount();
  return (
    <Button asChild variant="outline">
      <Link className="max-w-32" href="/auth">
        <span className="truncate">
          {typeof state === "object" && state.user
            ? "@" + state.user.login
            : "Sign in"}
        </span>
      </Link>
    </Button>
  );
}
export function SignIn() {
  const state = useAccount();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function logout(disconnect = false) {
    if (
      disconnect &&
      !window.confirm(
        "Disconnect GitHub from PerfPilot? This removes all your connected repositories and signs you out on every device. The GitHub App stays installed.",
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch(
        disconnect ? "/api/github/disconnect" : "/api/github/logout",
        {
          method: "POST",
          ...(disconnect
            ? {
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ account: true }),
              }
            : {}),
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!res.ok) throw new Error();
      window.location.replace("/auth");
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  if (typeof state === "object" && state.user)
    return (
      <>
        <h1 className="my-5 text-3xl">GitHub account</h1>
        <p className="break-all">Signed in as @{state.user.login}</p>
        <Button className="my-5 w-full" asChild>
          <Link href="/dashboard/repositories">Manage repositories</Link>
        </Button>
        <Button
          disabled={busy}
          variant="outline"
          className="w-full"
          onClick={() => logout()}
        >
          Sign out
        </Button>
        <Button
          disabled={busy}
          variant="ghost"
          className="my-2 w-full"
          onClick={() => logout(true)}
        >
          Disconnect GitHub
        </Button>
        {failed && (
          <p role="alert">
            Couldn’t update the connection. Check your connection and retry.
          </p>
        )}
      </>
    );
  return (
    <>
      <h1 className="my-5 text-3xl">Sign in with GitHub</h1>
      <p id="availability">
        {state === "loading"
          ? "Checking availability…"
          : state === "offline"
            ? "The API is unreachable. Check your connection and reload."
            : state.configured
              ? "Choose which repositories the GitHub App can read. PerfPilot checks your access before connecting a project."
              : "GitHub App credentials haven’t been configured. You can explore the dashboard without signing in."}
      </p>
      {typeof state === "object" && state.configured ? (
        <form action="/api/github/start" method="get">
          <Button className="my-6 w-full" type="submit">
            Connect GitHub
          </Button>
        </form>
      ) : (
        <Button
          disabled
          aria-describedby="availability"
          className="my-6 w-full"
        >
          Continue with GitHub
        </Button>
      )}
    </>
  );
}
