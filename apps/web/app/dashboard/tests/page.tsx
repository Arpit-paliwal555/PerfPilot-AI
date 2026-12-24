import { Workflows } from "../../../components/workflows";
import Link from "next/link";
import { RegressionPanel } from "../../../components/regression-panel";
import { Heading, Panel, Empty } from "../../../components/panels";
import { FlaskConical } from "lucide-react";
export const metadata = { title: "Test results" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ findingId?: string }>;
}) {
  const { findingId } = await searchParams;
  return (
    <>
      <Heading
        title="Test results"
        description="Baseline and candidate checks for the selected patch."
      />
      {!findingId && <Workflows />}
      <Link className="accent underline" href="/dashboard/tests/sample">
        View a measured React comparison
      </Link>
      <Panel title="Test results">
        {findingId ? (
          <RegressionPanel key={findingId} findingId={findingId} />
        ) : (
          <Empty
            icon={FlaskConical}
            title="Select an applied patch"
            href="/dashboard/optimization"
            label="Review optimization"
          >
            Test output, duration and failures will appear after a proposed
            patch is tested.
          </Empty>
        )}
      </Panel>
    </>
  );
}
