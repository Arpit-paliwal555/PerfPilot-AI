import { Workflows } from "../../../components/workflows";
import { PatchPanel } from "../../../components/patch-panel";
import { Heading, Review } from "../../../components/panels";

export const metadata = { title: "Optimization review" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ findingId?: string }>;
}) {
  const { findingId } = await searchParams;
  return (
    <>
      <Heading
        title="Optimization review"
        description="Inspect proposed changes and verification evidence."
      />
      {!findingId && <Workflows />}
      {findingId ? (
        <PatchPanel key={findingId} findingId={findingId} />
      ) : (
        <Review />
      )}
    </>
  );
}
