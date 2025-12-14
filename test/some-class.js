import { reloading } from "../index.js";

const SomeClass = reloading(
  import.meta,
  class SomeClass {
    constructor(a, b, c, d) {
      Object.assign(this, { a, b, c, d });
    }

    toString() {
      const { a, b, c, d } = this;
      return `${a}, ${b}, ${c}, ${d}`;
    }
  }
);

export { SomeClass };
