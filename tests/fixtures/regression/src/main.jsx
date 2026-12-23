import React from "react";
import { createRoot } from "react-dom/client";
function App() {
 return <main>
 <h1>Reading list</h1>
 <script async src="/widget.js"></script>
 </main>
}
createRoot(document.getElementById("root")).render(<App/>);
