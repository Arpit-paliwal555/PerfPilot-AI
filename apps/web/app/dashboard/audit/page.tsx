import { Workflows } from "../../../components/workflows";
import { Heading } from "../../../components/panels";
import { AuditPanel } from "../../../components/audit-panel";
export const metadata = { title: "Performance audit" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; mode?: string; auditId?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      <Heading
        title="Performance audit"
        description="Lighthouse lab measurements. Field INP requires real user data and is unavailable here."
      />
      {!params.id && <Workflows />}
      <AuditPanel
        key={params.auditId}
        id={params.id}
        mode={params.mode === "url" ? "url" : "repository"}
        auditId={params.auditId}
      />
    </>
  );
}
