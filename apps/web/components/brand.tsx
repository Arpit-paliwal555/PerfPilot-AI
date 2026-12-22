import Link from "next/link";
import { Theme } from "./theme";
import { Button } from "./ui/button";
export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight"
    >
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="10" fill="#7855ee" />
        <path
          d="M5 18h6l4-10 3 16 4-10h5"
          fill="none"
          stroke="white"
          strokeWidth="2.7"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <span>
        PerfPilot <span className="accent">AI</span>
      </span>
    </Link>
  );
}
export function Header() {
  return (
    <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 lg:px-12">
      <Brand />
      <nav className="flex items-center gap-2 sm:gap-6 text-sm">
        <Link
          className="hidden sm:inline muted hover:underline"
          href="/#workflow"
        >
          Workflow
        </Link>
        <Link
          className="hidden sm:inline muted hover:underline"
          href="/dashboard/settings"
        >
          System status
        </Link>
        <Theme />
        <Button variant="outline" asChild>
          <Link href="/auth">Sign in</Link>
        </Button>
      </nav>
    </header>
  );
}
