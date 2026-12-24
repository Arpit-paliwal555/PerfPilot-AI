import Link from "next/link";
import { Heading } from "../../../../components/panels";
import { ComparisonPanel } from "../../../../components/comparison-panel";
import { measurement } from "./measurement";

export const metadata = { title: "Measured React comparison" };
export default function Page() {
  return (
    <>
      <Heading
        title="React sample experiment"
        description="A recorded local experiment using the controlled reading list app. No connected repository data is shown."
      />
      <p>
        The change added <code>fetchPriority=&quot;low&quot;</code> to the
        asynchronous widget script. Both builds passed functional verification.
        Compare the median changes with the variation across runs.
      </p>
      <p className="muted text-sm">
        First measurement {measurement.createdAt} / Controlled patch
      </p>
      <ComparisonPanel data={{ eligible: false, experiments: [measurement] }} />
      <Link href="/dashboard/tests" className="accent underline">
        Return to test results
      </Link>
    </>
  );
}
