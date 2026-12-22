import "@fontsource-variable/geist/index.css";
import "./globals.css";
import { ThemeProvider } from "../components/theme";
import { AccountProvider } from "../components/account";
export const metadata = {
  title: {
    default: "PerfPilot AI — Web performance engineering",
    template: "%s | PerfPilot AI",
  },
  description:
    "A performance engineering workspace for React and Next.js repositories.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('perfpilot-theme')==='light')document.documentElement.dataset.theme='light'}catch{}",
          }}
        />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <ThemeProvider>
          <AccountProvider>{children}</AccountProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
