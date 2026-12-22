import { Heading } from "../../../components/panels";
import { Performance } from "../../../components/performance";
export const metadata = { title: "Performance audit" };
export default function Page() {
  return (
    <>
      <Heading
        title="Performance audit"
        description="Lighthouse metrics and field measurements when available."
      />
      <Performance />
    </>
  );
}
