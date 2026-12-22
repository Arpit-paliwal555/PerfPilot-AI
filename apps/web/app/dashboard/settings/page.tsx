import { Heading, Panel } from "../../../components/panels";
import { Theme } from "../../../components/theme";
import { Status } from "../../../components/status";
export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";
export default function Settings() {
  return (
    <>
      <Heading
        title="Settings"
        description="Preferences and service availability."
      />
      <Panel title="Appearance">
        <div className="space-y-4 p-5">
          <p>Choose dark or light mode for this browser.</p>
          <Theme settings />
        </div>
      </Panel>
      <Status />
    </>
  );
}
