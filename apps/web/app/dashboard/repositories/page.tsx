import { Heading, Panel } from "../../../components/panels";
import { Projects } from "../../../components/projects";

export const metadata = { title: "Connected repositories" };
export default function Page() {
  return (
    <>
      <Heading
        title="Connected repositories"
        description="Authorized GitHub projects in your workspace."
      />
      <Panel title="Repository access">
        <Projects mode="manage" />
      </Panel>
    </>
  );
}
