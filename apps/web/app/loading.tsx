export default function Loading() {
  return (
    <main id="main" role="status" className="mx-auto max-w-5xl p-10">
      <p>Loading workspace…</p>
      <div className="panel mt-6 h-52 animate-pulse" />
    </main>
  );
}
