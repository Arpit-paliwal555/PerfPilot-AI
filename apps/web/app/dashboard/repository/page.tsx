import { Heading, Panel } from "../../../components/panels";
import { Projects } from "../../../components/projects";
export const metadata = { title: "Repository details" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return (
    <>
      <Heading
        title="Repository details"
        description="Framework, audit status and latest performance score."
      />
      <Panel title="Repository details">
        <Projects mode="details" id={id} />
      </Panel>
    </>
  );
}
