import { watchFile } from "node:fs";
import { fileURLToPath } from "node:url";

const hotReloadInstances = {};
let logger = console;

/**
 * Change the log handler, if you absolutely need to.
 */
export function setLogger({ log, error } = {}) {
  logger = { log, error };
}

/**
 * Watch a module for changes and trigger the onChange handler when it does.
 */
async function watch(filePath, onChange) {
  // Step 1: don't run file-watching in production. Obviously.
  if (process.env.NODE_ENV === `production`) {
    return;
  }

  // Next, get the current callstack, so we can report on
  // that when a file change warrants an update.
  const callStack = new Error().stack
    .split(`\n`)
    .slice(2)
    .map((v) => {
      return v
        .trim()
        .replace(`file:///`, `./`)
        .replace(/^at /, `  in `)
        .replace(/new (\S+)/, `$1.constructor`);
    })
    .join(`\n`)
    .replace(/\.constructor \(([^)]+)\)(.|[\n\r])*/, `.constructor ($1)`);

  // If we're not running in production, check this file for changes every second:
  let moduleURL = `file:///${filePath}`;
  watchFile(filePath, { interval: 1000 }, async () => {
    logger?.log?.(`Reloading module ${filePath} at ${Date.now()}`);

    try {
      // If there was a change, re-import this file as an ES module, with a "cache busting" URL
      // that includes the current time stamp. Modules are cached based on their exact URL,
      // so adding a query argument that we can vary means we can "reimport" the code:
      const module = await import(`${moduleURL}?ts=${Date.now()}`);

      // Then we log the stack so we know where this reload was set up in our code:
      logger?.log?.(callStack);

      // To confirm to ourselves that a module was fully loaded as a "new module" we check
      // whether it has a `LOAD_TIME` constant that it set during load, and log what that
      // value is. Because it should be very close to our reload time.
      if (module.LOAD_TIME)
        logger?.log?.(`  Module-indicated load time is ${module.LOAD_TIME}`);

      // And then we run whatever code needs to run now that the module's been reloaded.
      onChange?.(module);
    } catch (e) {
      // Never crash the server just because someone saved a file with a typo.
      logger?.error?.(`\nWatcher could not load module: ${filePath}`);
      logger?.error?.(callStack);
      logger?.error?.(e);
    }
  });
}

/**
 * A Class "decorator" for turning regular classes into
 * hot-reloadable classes.
 */
export function reloading(meta, ClassObject) {
  // Step 1: don't run file-watching in production. Obviously.
  if (process.env.NODE_ENV === `production`) return ClassObject;

  // Step 2: do some basic administration.
  let CurrentClass = ClassObject;
  CurrentClass.__version = 1;
  const className = CurrentClass.name;
  const id = meta.url.replace(/\?ts=.+/, ``) + `:` + className;

  // Step 3: set up hot-reloading for this class if
  //         the code is not already aware of it.
  if (!hotReloadInstances[id]) {
    logger?.log?.(`adding live reload for ${id}`);
    hotReloadInstances[id] = [];
    const modulePath = fileURLToPath(meta.url);
    // When the module reloads, update both the class itself and all instances.
    watch(modulePath, async (module) => {
      // Update the class
      const v = CurrentClass.__version;
      CurrentClass = module[className];
      CurrentClass.__version = v + 1;
      // Then update all instances
      hotReloadInstances[id].forEach((instance) => {
        Object.setPrototypeOf(instance, module[className].prototype);
      });
    });
  }

  // Then, step 4, return what, for all intents and purposes, is
  // the same class, but which actually is a Proxy that intercepts
  // construction in order to keep track of all instances created,
  // And which actual underlying class prototype to use.
  return new Proxy(ClassObject, {
    construct(__target, args) {
      const instance = Reflect.construct(CurrentClass, args);
      hotReloadInstances[id].push(instance);
      return instance;
    },
  });
}
