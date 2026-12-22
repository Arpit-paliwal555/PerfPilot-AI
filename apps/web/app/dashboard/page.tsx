import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Heading, Panel } from "../../components/panels";
import { Projects } from "../../components/projects";
import { Performance } from "../../components/performance";
import { Stack } from "../../components/stack";
import { Button } from "../../components/ui/button";
import { Status } from "../../components/status";
export const metadata = { title: "Overview" };
export const dynamic = "force-dynamic";
export default function Dashboard() {
  return (
    <>
      <Heading
        title="Overview"
        description="Performance across your connected repositories."
      />
      <section className="panel relative isolate overflow-hidden">
        <div className="hero p-6 sm:p-8">
          <div className="relative z-10 sm:w-2/3">
            <span className="eyebrow accent">Getting started</span>
            <h2 className="mt-3 text-2xl">Explore the repository workflow</h2>
            <p className="my-3 max-w-md text-sm">
              Select an authorized React or Next.js project and pin its current
              revision.
            </p>
            <Button asChild>
              <Link href="/dashboard/repositories">
                View repositories <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="absolute top-1/2 right-0 hidden w-1/3 -translate-y-1/2 sm:block max-w-[320px]">
            <Stack />
          </div>
        </div>
      </section>
      <Performance />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Connected repositories">
          <Projects />
        </Panel>
        <Status />
      </div>
    </>
  );
}
