import Link from "next/link";
import {
  ArrowRight,
  ScanLine,
  BrainCircuit,
  GitPullRequest,
  FlaskConical,
} from "lucide-react";
import { Header } from "../components/brand";
import { Button } from "../components/ui/button";
import { Stack } from "../components/stack";
const steps = [
  {
    icon: ScanLine,
    title: "Performance audit",
    copy: "Measure page speed and layout stability with Lighthouse.",
  },
  {
    icon: BrainCircuit,
    title: "AI analysis",
    copy: "Trace slowdowns to the files and components behind them.",
  },
  {
    icon: FlaskConical,
    title: "Fix verification",
    copy: "Compare test results and performance before and after a change.",
  },
  {
    icon: GitPullRequest,
    title: "Draft pull request",
    copy: "Review the patch and evidence before sharing it on GitHub.",
  },
];
export default function Landing() {
  return (
    <>
      <Header />
      <main id="main">
        <section className="hero border-y">
          <div className="mx-auto grid max-w-7xl items-center px-5 pt-14 sm:px-10 lg:grid-cols-2 lg:px-12 lg:py-16">
            <div>
              <p className="eyebrow accent flex items-center gap-3">
                <span className="h-px w-7 bg-current" />
                Web performance engineering
              </p>
              <h1 className="mt-6 text-[clamp(2.65rem,5.35vw,4.8rem)] leading-[1.06] tracking-[-.055em]">
                Faster apps.
                <br />
                <span className="gradient">From code to PR.</span>
              </h1>
              <p className="mt-6 max-w-md text-lg">
                A workspace for React and Next.js teams to investigate slow
                pages, review AI fixes and verify performance gains.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/dashboard">
                    Open dashboard <ArrowRight />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href="#workflow">How it works</Link>
                </Button>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[550px]">
              <Stack />
            </div>
          </div>
        </section>
        <section
          id="workflow"
          className="mx-auto max-w-7xl px-5 py-12 lg:px-12"
        >
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-2xl">Engineering workflow</h2>
            <span className="rounded-full border px-3 py-1 text-xs muted">
              In development
            </span>
          </div>
          <ol className="mt-7 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ icon: Icon, title, copy }, i) => (
              <li key={title} className="border-t pt-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="iconbox">
                    <Icon size={21} />
                  </span>
                  <span className="eyebrow muted">0{i + 1}</span>
                </div>
                <h3 className="text-lg">{title}</h3>
                <p className="mt-2 text-sm">{copy}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
