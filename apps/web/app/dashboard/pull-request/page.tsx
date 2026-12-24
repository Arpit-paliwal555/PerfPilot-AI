import { Workflows } from "../../../components/workflows";
import { RegressionPanel } from "../../../components/regression-panel";
import { Heading, Panel, Empty } from "../../../components/panels";
import { GitPullRequest } from "lucide-react";
export const metadata = { title: "Pull request details" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ findingId?: string }>;
}) {
  const { findingId } = await searchParams;
  return (
    <>
      <Heading
        title="Pull request details"
        description="Review the proposed branch, patch and evidence before approval."
      />
      {!findingId && <Workflows />}
      <Panel title="Pull request details">
        {findingId ? (
          <RegressionPanel key={findingId} findingId={findingId} />
        ) : (
          <Empty
            icon={GitPullRequest}
            title="Select a tested patch"
            href="/dashboard/tests"
            label="View test results"
          >
            Open the selected patch and its test results to review the draft and
            publish it. A verified improvement and your explicit approval are
            required before a draft can be opened.
          </Empty>
        )}
      </Panel>
    </>
  );
}
