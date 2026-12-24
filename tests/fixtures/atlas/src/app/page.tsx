"use client";
import React from "react";
declare global {
  interface Window {
    regions: Record<string, Record<string, string>>;
  }
}
export default function Page() {
  const [open, setOpen] = React.useState(false);
  const [code, setCode] = React.useState("IN");
  return (
    <main>
      <h1>Atlas</h1>
      <p>Look up a two-letter region code across languages.</p>
      <button
        aria-expanded={open}
        aria-controls="translations"
        onClick={() => setOpen(!open)}
      >
        Translations
      </button>
      <section hidden={!open} id="translations">
        <label>
          Region code{" "}
          <input
            maxLength={2}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
        {open && (
          <dl>
            {Object.entries(window.regions[code] || {}).map(([lang, name]) => (
              <div key={lang}>
                <dt>{lang}</dt>
                <dd lang={lang}>{name}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </main>
  );
}
