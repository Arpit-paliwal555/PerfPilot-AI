import { Heading, Review } from "../../../components/panels";

export const metadata = { title: "Optimization review" };
export default function Page() {
  return (
    <>
      <Heading
        title="Optimization review"
        description="Inspect proposed changes and verification evidence."
      />
      <Review />
    </>
  );
}
