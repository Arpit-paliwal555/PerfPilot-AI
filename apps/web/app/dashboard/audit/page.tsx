import { Heading } from "../../../components/panels";
import { AuditPanel } from "../../../components/audit-panel";
export const metadata = { title: "Performance audit" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  return (
    <>
      <Heading
        title="Performance audit"
        description="Lighthouse lab measurements. Field INP requires real user data and is unavailable here."
      />
      <AuditPanel id={(await searchParams).id} />
    </>
  );
}
