"use client";
import { Sun, Moon } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { Button } from "./ui/button";
const ThemeContext = createContext<{
  message: string;
  toggle: () => void;
} | null>(null);
export function ThemeProvider({ children }: { children: React.ReactNode }) {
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
    <ThemeContext.Provider value={{ message, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}
export function Theme({ settings = false }: { settings?: boolean }) {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is required");
  const { message, toggle } = context;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        onClick={toggle}
        aria-label={settings ? undefined : "Toggle color theme"}
        size={settings ? "default" : "icon"}
        variant={settings ? "outline" : "ghost"}
      >
        <Sun className="sun" />
        <Moon className="moon" />
        {settings && "Switch theme"}
      </Button>
      <span
        role={settings ? undefined : "status"}
        className={settings ? "text-sm muted" : "sr-only"}
      >
        {message}
      </span>
    </div>
  );
}
