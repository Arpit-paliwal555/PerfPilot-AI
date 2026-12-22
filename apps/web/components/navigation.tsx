"use client";
import {
  LayoutDashboard,
  FolderGit2,
  BookOpen,
  Gauge,
  BrainCircuit,
  CodeXml,
  FlaskConical,
  GitPullRequest,
  Settings2,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useRef } from "react";
import { Brand } from "./brand";
import { Theme } from "./theme";
import { Button } from "./ui/button";
const entries = [
  ["", "Overview", LayoutDashboard],
  ["/repositories", "Repositories", FolderGit2],
  ["/repository", "Repository details", BookOpen],
  ["/audit", "Performance audit", Gauge],
  ["/analysis", "AI analysis", BrainCircuit],
  ["/optimization", "Optimization", CodeXml],
  ["/tests", "Test results", FlaskConical],
  ["/pull-request", "Pull request", GitPullRequest],
  ["/settings", "Settings", Settings2],
] as const;
export function Navigation() {
  const path = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const links = (
    <nav
      aria-label="Dashboard"
      className="flex flex-1 flex-col gap-1 px-4 pb-6"
    >
      {entries.map(([suffix, label, Icon], i) => (
        <div key={label} className={i === 8 ? "mt-auto border-t pt-4" : ""}>
          {(i === 0 || i === 3) && (
            <div className="eyebrow muted mb-2 mt-6 px-3">
              {i === 0 ? "Workspace" : "Workflow"}
            </div>
          )}
          <Link
            onClick={close}
            className="navitem"
            aria-current={path === "/dashboard" + suffix ? "page" : undefined}
            href={"/dashboard" + suffix}
          >
            <Icon size={18} />
            {label}
          </Link>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col overflow-y-auto border-r bg-[var(--card)] lg:flex">
        <div className="px-7 pt-6">
          <Brand />
        </div>
        {links}
      </aside>
      <dialog ref={dialog} aria-label="Dashboard menu">
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between px-5 pt-4">
            <Brand />
            <Button
              variant="ghost"
              size="icon"
              onClick={close}
              aria-label="Close navigation"
            >
              <X />
            </Button>
          </div>
          {links}
        </div>
      </dialog>
      <header className="flex h-17 items-center gap-2 border-b px-4 sm:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Open navigation"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <Menu />
        </Button>
        <span className="hidden sm:inline muted text-sm">Workspace</span>
        <ChevronRight size={15} className="hidden sm:block muted" />
        <span className="truncate text-sm">
          {entries.find(([s]) => path === "/dashboard" + s)?.[1]}
        </span>
        <div className="ml-auto flex gap-2">
          <Theme />
          <Button variant="outline" asChild>
            <Link href="/auth">Sign in</Link>
          </Button>
        </div>
      </header>
    </>
  );
}
