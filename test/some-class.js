import { reloading } from "../index.js";

const SomeClass = reloading(
  import.meta,
  class SomeClass {
    constructor(a, b, c) {
      Object.assign(this, { a, b, c });
    }
    toString() {
      const { a, b, c } = this;
      return [a, b, c].join(`, `);
    }
  }
);

export { SomeClass };
