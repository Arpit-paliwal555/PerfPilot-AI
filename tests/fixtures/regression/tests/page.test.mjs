import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("retains the heading and async widget",()=>{
 const source=readFileSync("src/main.jsx","utf8");
 assert.match(source,/<h1>Reading list<\/h1>/);
 assert.match(source, /<script async [^>]*src="\/widget.js"/);
});
