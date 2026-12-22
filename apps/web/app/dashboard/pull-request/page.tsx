import { Heading, Panel, Empty } from "../../../components/panels";
import { GitPullRequest } from "lucide-react";
export const metadata = { title: "Pull request details" };
export default function Page() {
  return (
    <>
      <Heading
        title="Pull request details"
        description="Review the proposed branch, patch and evidence before approval."
      />
      <Panel title="Pull request details">
        <Empty
          icon={GitPullRequest}
          title="No draft pull request"
          href="/dashboard/tests"
          label="View test results"
        >
          A verified improvement and your explicit approval are required before
          a draft can be opened.
        </Empty>
      </Panel>
    </>
  );
}
