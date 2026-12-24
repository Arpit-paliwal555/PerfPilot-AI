import React from "react";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="data:," />
        <script src="/regions.js"></script>
      </head>
      <body>{children}</body>
    </html>
  );
}
