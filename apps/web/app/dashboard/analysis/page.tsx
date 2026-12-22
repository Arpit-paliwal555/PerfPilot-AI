import { Heading, Panel, Empty } from "../../../components/panels";
import { BrainCircuit } from "lucide-react";
export const metadata = { title: "AI analysis" };
export default function Page() {
  return (
    <>
      <Heading
        title="AI analysis"
        description="Root causes, issue severity and affected files."
      />
      <Panel title="AI analysis">
        <Empty
          icon={BrainCircuit}
          title="No audit to analyze"
          href="/dashboard/audit"
          label="View audit"
        >
          An audit report and source evidence are needed before AI can explain a
          bottleneck.
        </Empty>
      </Panel>
    </>
  );
}
