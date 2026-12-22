import {
  ArrowRight,
  FolderGit2,
  GitCompare,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { Optimization, RepositorySummary } from "@perfpilot/shared";
import { Button } from "./ui/button";
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-1 text-sm">{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Empty({
  icon: Icon,
  title,
  children,
  href,
  label,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
  href?: string;
  label?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
      <span className="iconbox">
        <Icon size={22} />
      </span>
      <h3 className="mt-4">{title}</h3>
      <p className="mt-1 max-w-sm text-sm">{children}</p>
      {href && (
        <Button className="mt-5" variant="outline" asChild>
          <Link href={href}>
            {label}
            <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}
export function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
      <h2 className="border-b px-5 py-4">{title}</h2>
      {children}
    </section>
  );
}
export function RepositoryCard({ repo }: { repo: RepositorySummary }) {
  return (
    <article className="panel p-5">
      <h3 className="flex items-center gap-3 break-all">
        <FolderGit2 className="accent" />
        {repo.name}
      </h3>
      <dl className="mt-4 space-y-2 text-sm">
        {Object.entries({
          Framework: repo.framework,
          "Last audit": repo.lastAudit ?? "Never",
          "Audit status": repo.status,
          "Latest performance score": repo.score ?? "—",
        }).map(([key, value]) => (
          <div className="flex flex-wrap justify-between gap-2" key={key}>
            <dt className="muted">{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
export function Repositories({ items = [] }: { items?: RepositorySummary[] }) {
  return items.length ? (
    <div className="grid gap-4 p-4 xl:grid-cols-2">
      {items.map((repo) => (
        <RepositoryCard key={repo.name} repo={repo} />
      ))}
    </div>
  ) : (
    <Empty
      icon={FolderGit2}
      title="No connected repositories"
      href="/auth"
      label="GitHub access"
    >
      Repository discovery requires GitHub App authentication, which is still in
      development.
    </Empty>
  );
}
export function Review({ issue }: { issue?: Optimization }) {
  return issue ? (
    <>
      <Panel title={issue.summary}>
        <div className="space-y-3 p-5">
          <strong>Severity · {issue.severity}</strong>
          <h3>Affected files</h3>
          <ul>
            {issue.files.map((file) => (
              <li className="break-all font-mono text-sm" key={file}>
                {file}
              </li>
            ))}
          </ul>
          <h3>AI explanation</h3>
          <p>{issue.explanation}</p>
          <h3>Proposed improvement</h3>
          <p>{issue.improvement}</p>
          <h3>Verification · {issue.verification}</h3>
        </div>
      </Panel>
      <Panel title="Code diff">
        <pre tabIndex={0} className="overflow-x-auto p-5 text-sm">
          {(issue.diff ?? "No patch available").split("\n").map((line, i) => (
            <span
              className={
                line.startsWith("+")
                  ? "text-[var(--ok)]"
                  : line.startsWith("-")
                    ? "text-[var(--warn)]"
                    : ""
              }
              key={i}
            >
              {line}
              {"\n"}
            </span>
          ))}
        </pre>
      </Panel>
    </>
  ) : (
    <Panel title="Proposed changes">
      <Empty
        icon={GitCompare}
        title="No patch to review"
        href="/dashboard/analysis"
        label="View AI analysis"
      >
        A diagnosis is required before a code diff, affected files and
        verification status can appear.
      </Empty>
    </Panel>
  );
}
