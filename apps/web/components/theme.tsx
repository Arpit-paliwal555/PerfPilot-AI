"use client";
import { Sun, Moon } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
export function Theme({ settings = false }: { settings?: boolean }) {
  const [message, setMessage] = useState("");
  function toggle() {
    const el = document.documentElement;
    const theme = el.dataset.theme === "light" ? "dark" : "light";
    el.dataset.theme = theme;
    try {
      localStorage.setItem("perfpilot-theme", theme);
      setMessage("Saved " + theme + " theme on this device.");
    } catch {
      setMessage("Changed for this page only. Storage unavailable.");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        onClick={toggle}
        aria-label="Toggle color theme"
        size={settings ? "default" : "icon"}
        variant={settings ? "outline" : "ghost"}
      >
        <Sun className="sun" />
        <Moon className="moon" />
        {settings && "Switch theme"}
      </Button>
      <span role="status" className={settings ? "text-sm muted" : "sr-only"}>
        {message}
      </span>
    </div>
  );
}
