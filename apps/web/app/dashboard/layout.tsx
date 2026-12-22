import { Navigation } from "../../components/navigation";
export default function Workspace({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:pl-60">
      <Navigation />
      <main
        id="main"
        className="mx-auto max-w-[1370px] space-y-6 px-4 py-7 sm:p-8 lg:p-10"
      >
        {children}
      </main>
    </div>
  );
}
