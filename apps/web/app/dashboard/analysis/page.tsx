import { Workflows } from "../../../components/workflows";
import { Heading, Panel, Empty } from "../../../components/panels";
import { BrainCircuit } from "lucide-react";
import { Investigator } from "../../../components/investigator";
export const metadata = { title: "AI analysis" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ findingId?: string }>;
}) {
  const { findingId } = await searchParams;
  return (
    <>
      <Heading
        title="AI analysis"
        description="Root causes, issue severity and affected files."
      />
      {!findingId && <Workflows />}
      <Panel title="AI analysis">
        {findingId ? (
          <Investigator key={findingId} id={findingId} />
        ) : (
          <Empty
            icon={BrainCircuit}
            title="Select a finding to analyze"
            href="/dashboard/audit"
            label="View audit"
          >
            An audit report and source evidence are needed before AI can explain
            a bottleneck.
          </Empty>
        )}
      </Panel>
    </>
  );
}
