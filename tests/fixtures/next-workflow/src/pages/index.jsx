import React from "react";
import Head from "next/head";
export default function App() {
  const [open, setOpen] = React.useState(false);
  return (
    <main>
      <Head>
        <link rel="icon" href="data:," />
      </Head>
      <h1>Reading list</h1>
      <button
        aria-controls="books"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Books
      </button>
      <section id="books" hidden={!open}>
        Performance engineering
      </section>
      <script async src="/widget.js"></script>
    </main>
  );
}
