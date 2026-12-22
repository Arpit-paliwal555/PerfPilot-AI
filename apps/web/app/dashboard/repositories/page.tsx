import { Heading, Panel, Repositories } from "../../../components/panels";

export const metadata = { title: "Connected repositories" };
export default function Page() {
  return (
    <>
      <Heading
        title="Connected repositories"
        description="Authorized GitHub projects in your workspace."
      />
      <Panel title="Repository access">
        <Repositories />
      </Panel>
    </>
  );
}
