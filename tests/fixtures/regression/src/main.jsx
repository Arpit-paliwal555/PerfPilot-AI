import React from "react";
import { createRoot } from "react-dom/client";
function App() {
 const [open,setOpen]=React.useState(false);
 return <main>
 <h1>Reading list</h1>
 <button aria-controls="books" aria-expanded={open} onClick={()=>setOpen(!open)}>Books</button>
 <section id="books" hidden={!open}>Performance engineering</section>
 <script async src="/widget.js"></script>
 </main>
}
const root=document.getElementById("root");
if(!root) throw Error();
createRoot(root).render(<App/>);
