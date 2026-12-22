"use client";
import { Button } from "../components/ui/button";
export default function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="mx-auto max-w-xl p-10">
      <h1 role="alert" className="mb-5 text-2xl">
        This view couldn’t load.
      </h1>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
