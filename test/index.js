import http from "node:http";
import { SomeClass } from "./some-class.js";

const s = new SomeClass(4, 5, 6);

http
  .createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain" });
    const t = new SomeClass(1, 2, 3, 4, 5, 6, 7, 8, 9);
    res.end(`"t" is "${t}" and "s" is "${s}"`);
  })
  .listen(8000);
