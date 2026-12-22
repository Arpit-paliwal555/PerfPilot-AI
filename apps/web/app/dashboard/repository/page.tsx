import { Heading, Panel, Empty } from "../../../components/panels";
import { FolderGit2 } from "lucide-react";
export const metadata = { title: "Repository details" };
export default function Page() {
  return (
    <>
      <Heading
        title="Repository details"
        description="Framework, audit status and latest performance score."
      />
      <Panel title="Repository details">
        <Empty
          icon={FolderGit2}
          title="No repository selected"
          href="/dashboard/repositories"
          label="View repositories"
        >
          Select a connected project to see its framework and most recent audit.
        </Empty>
      </Panel>
    </>
  );
}
