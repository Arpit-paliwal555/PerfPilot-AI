import { Heading, Panel, Empty } from "../../../components/panels";
import { FlaskConical } from "lucide-react";
export const metadata = { title: "Test results" };
export default function Page() {
  return (
    <>
      <Heading
        title="Test results"
        description="Baseline and candidate checks for the selected patch."
      />
      <Panel title="Test results">
        <Empty
          icon={FlaskConical}
          title="No test runs"
          href="/dashboard/optimization"
          label="Review optimization"
        >
          Test output, duration and failures will appear after a proposed patch
          is tested.
        </Empty>
      </Panel>
    </>
  );
}
