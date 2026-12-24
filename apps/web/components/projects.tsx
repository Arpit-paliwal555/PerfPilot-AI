"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderGit2, RefreshCw, Plus, Check } from "lucide-react";
import type {
  RepositoryAccess,
  GitHubRepository,
  SelectedRepository,
} from "@perfpilot/shared";
import { useAccount } from "./account";
import { Button } from "./ui/button";
import { Empty, RepositoryCard, Repositories } from "./panels";

function failure(code: number) {
  if (code === 401) return "Your session expired. Sign in again.";
  if (code === 403)
    return "Access was denied or the installation changed. Refresh your repositories.";
  if (code === 422)
    return "Unsupported project. Choose a React or Next.js web app with a root package.json.";
  if (code === 429) return "GitHub request limit reached. Try again later.";
  return "GitHub access could not be verified. Retry or sign in again.";
}
export function Projects({
  mode = "overview",
  id,
}: {
  mode?: "overview" | "manage" | "details";
  id?: string;
}) {
  const account = useAccount();
  const [access, setAccess] = useState<RepositoryAccess>();
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const user = typeof account === "object" ? account.user : null;
  async function disconnect(repo: SelectedRepository) {
    if (
      !window.confirm(
        "Disconnect " + repo.name + " from your PerfPilot workspace?",
      )
    )
      return;
    setBusy(repo.id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/github/disconnect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repositoryId: repo.id }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 401) window.location.replace("/auth?expired=1");
      if (!res.ok) throw res.status;
      setAccess(
        (prev) =>
          prev && {
            ...prev,
            selected: prev.selected.filter((item) => item.id !== repo.id),
          },
      );
      setNotice("Disconnected " + repo.name);
    } catch (code) {
      setAccess(undefined);
      setError(failure(Number(code)));
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetch("/api/github/repositories", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    })
      .then(async (res) => {
        if (res.status === 401) window.location.replace("/auth?expired=1");
        if (!res.ok) throw res.status;
        const data = await res.json();
        if (!controller.signal.aborted) setAccess(data);
      })
      .catch((code) => {
        if (!controller.signal.aborted) setError(failure(code));
      });
    return () => controller.abort();
  }, [refresh, user]);
  async function connect(repo: GitHubRepository) {
    setBusy(repo.id);
    setNotice("");
    setError("");
    try {
      const { id, installationId, ownerId } = repo;
      const res = await fetch("/api/github/repositories", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, installationId, ownerId }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 401) window.location.replace("/auth?expired=1");
      if (!res.ok) throw res.status;
      const saved: SelectedRepository = await res.json();
      setAccess(
        (prev) =>
          prev && {
            ...prev,
            selected: [
              saved,
              ...prev.selected.filter((item) => item.id !== id),
            ],
          },
      );
      setNotice("Connected " + saved.name + " at " + saved.commit.slice(0, 10));
    } catch (code) {
      if (code !== 422) setAccess(undefined);
      setError(failure(Number(code)));
    } finally {
      setBusy("");
    }
  }
  if (account === "loading")
    return (
      <p className="p-5" role="status">
        Checking session…
      </p>
    );
  if (!user || typeof account !== "object")
    return mode === "details" ? (
      <Empty
        icon={FolderGit2}
        title="No repository selected"
        href="/dashboard/repositories"
        label="View repositories"
      >
        Select a connected project to inspect its revision.
      </Empty>
    ) : (
      <Repositories />
    );
  const selected = access?.selected ?? [];
  const matching =
    mode === "details"
      ? selected.filter((item) => !id || item.id === id).slice(0, 1)
      : selected;
  const available =
    access?.repositories.filter((repo) =>
      repo.name.toLowerCase().includes(query.toLowerCase()),
    ) ?? [];
  return (
    <div className="space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={!!busy || (!access && !error)}
          onClick={() => {
            setAccess(undefined);
            setNotice("");
            setError("");
            setRefresh((n) => n + 1);
          }}
        >
          <RefreshCw />
          Refresh
        </Button>
        {mode === "manage" && account.installUrl ? (
          <Button asChild>
            <a
              href={account.installUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Plus />
              Manage GitHub access
            </a>
          </Button>
        ) : (
          <Button asChild>
            <Link href="/dashboard/repositories">Manage access</Link>
          </Button>
        )}
      </div>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <Link className="accent underline" href="/auth">
            GitHub account
          </Link>
        </div>
      )}
      {notice && (
        <p role="status" className="break-all">
          {notice}
        </p>
      )}
      {!access && !error && <p role="status">Verifying GitHub access…</p>}
      {access?.revoked && (
        <p role="alert">A previous selection is no longer accessible.</p>
      )}
      {access && !matching.length && (
        <p>
          {mode === "details"
            ? "No accessible repository selected."
            : "No connected repositories"}
        </p>
      )}
      {matching.map((repo) => (
        <div key={repo.id} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-[var(--ok)]">
              Connected
            </span>
            {mode !== "overview" && (
              <Button
                variant="outline"
                disabled={!!busy}
                aria-label={"Disconnect " + repo.name}
                onClick={() => disconnect(repo)}
              >
                Disconnect
              </Button>
            )}
          </div>
          <RepositoryCard
            repo={{
              name: repo.name,
              framework: repo.framework,
              lastAudit: repo.latestAudit
                ? new Date(repo.latestAudit.createdAt).toLocaleString()
                : null,
              status: repo.latestAudit
                ? (
                    {
                      PENDING: "Queued",
                      RUNNING: "Running",
                      FAILED: "Failed",
                      SUCCEEDED: "Completed",
                      CANCELLED: "Cancelled",
                    } as const
                  )[repo.latestAudit.status]
                : "Not audited",
              score: repo.latestAudit?.score ?? null,
            }}
          />
          <Link
            className="accent block text-sm underline"
            href={"/dashboard/audit?id=" + repo.id}
          >
            Audit performance
          </Link>
          {mode === "details" ? (
            <div className="space-y-2 break-all text-sm">
              <p className="font-mono">Commit {repo.commit}</p>
              <p>
                Installation {repo.installationId} ·{" "}
                {repo.accountType ?? "GitHub"} ·{" "}
                {repo.repositorySelection ?? "Scope unknown"}
              </p>
              <p>
                Branch {repo.defaultBranch ?? "Unknown"} ·{" "}
                {repo.isPrivate === undefined
                  ? "Visibility unknown"
                  : repo.isPrivate
                    ? "Private"
                    : "Public"}
              </p>
              <p>Entry files read at connection</p>
              {repo.sourcePaths?.length ? (
                <ul>
                  {repo.sourcePaths.map((file) => (
                    <li key={file} className="font-mono">
                      {file}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No supported entry files recorded.</p>
              )}
            </div>
          ) : (
            <Link
              className="accent text-sm underline"
              href={"/dashboard/repository?id=" + repo.id}
            >
              View revision {repo.commit.slice(0, 10)}
            </Link>
          )}
        </div>
      ))}
      {mode === "manage" && access && (
        <>
          <h3>Available repositories</h3>
          <p className="text-sm">
            Grant read access on GitHub, then refresh. Only repositories you own
            or administer are listed. Connecting reads the root manifest and up
            to three entry files at the default branch revision.
          </p>
          <label className="block text-sm">
            Filter repositories
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mt-2 block w-full rounded-lg border p-3"
            />
          </label>
          {!available.length && (
            <p>
              {query
                ? "No matches."
                : "No accessible repositories. Check your app installation."}
            </p>
          )}
          <ul className="divide-y">
            {available.map((repo) => (
              <li
                key={repo.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <span className="break-all">{repo.name}</span>
                {selected.some((item) => item.id === repo.id) ? (
                  <span className="flex items-center gap-2 text-sm">
                    <Check size={16} />
                    Connected
                  </span>
                ) : (
                  <Button disabled={!!busy} onClick={() => connect(repo)}>
                    {busy === repo.id ? "Checking…" : "Connect"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
