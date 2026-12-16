---
name: ninja-promise
description: Use when writing or reviewing code that synchronously observes Promise state with NinjaPromise. Defines imports, type narrowing, the behavior of each API, and safe error handling.
---

# ninja-promise

`ninja-promise` is an ESM package that provides the Promise-like class `NinjaPromise`. Because the current state—`"pending"`, `"fulfilled"`, or `"rejected"`—can be read synchronously from the `status` property, you can turn the results of callbacks or synchronous processing into a Promise while inspecting its state on the spot. It works in both Node.js and browsers.

## Imports

The package root exports only the named export `NinjaPromise`. Default imports cannot be used.

```ts
import { NinjaPromise } from "ninja-promise";
import type {
  FulfilledNinjaPromise,
  NinjaPromiseWithResolvers,
  PendingNinjaPromise,
  RejectedNinjaPromise,
} from "ninja-promise";
```

## Types

`NinjaPromise` is exported as both a value and a type. The type is a union discriminated by `status`.

```ts
type NinjaPromise<T> =
  | PendingNinjaPromise<T>
  | FulfilledNinjaPromise<T>
  | RejectedNinjaPromise<T>;

interface PendingNinjaPromise<T> {
  status: "pending";
  // then, toPromise
}

interface FulfilledNinjaPromise<T> {
  status: "fulfilled";
  value: T;
  // then, toPromise
}

interface RejectedNinjaPromise<T = never> {
  status: "rejected";
  reason: unknown;
  // then, toPromise
}

interface NinjaPromiseWithResolvers<T> {
  promise: NinjaPromise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}
```

- Narrowing by `status` allows access to `value: T` only when the state is `"fulfilled"`, and to `reason: unknown` only when it is `"rejected"`.
- In the `pending` state, neither `value` nor `reason` exists.
- The type of `reason` is `unknown`. Narrow it with `instanceof Error` or similar before reading properties.

## API reference

### `new NinjaPromise<T>(executor)`

`executor(resolve, reject)` runs synchronously inside the constructor.

- Calling `resolve(value)` / `reject(reason)` synchronously makes the instance `fulfilled` / `rejected` immediately.
- If `executor` throws synchronously, the instance becomes `rejected`.
- Passing a `PromiseLike` to `resolve` recursively inherits its settlement. For a `PromiseLike` that settles asynchronously (such as a native `Promise`), `status` remains `"pending"` until the source settles. However, with a custom thenable that calls callbacks synchronously, the instance may settle immediately.
- Any `resolve` / `reject` call after the instance has settled is ignored.
- Attempting to `resolve(promise)` with the instance itself makes it `rejected` with a `TypeError`.

### `status`

A getter that returns the current state, `"pending" | "fulfilled" | "rejected"`. At runtime it is read-only and has no setter, but the public type does not mark it `readonly`. It can be read synchronously, but treat the result as a snapshot of that moment.

### `then(onfulfilled?, onrejected?)`

Has the same signature as the standard `Promise.prototype.then` and returns a new `NinjaPromise<TResult1 | TResult2>`.

- Callbacks always run asynchronously in a microtask, even on an instance that has already settled. The return value immediately after calling `then` is `"pending"`.
- A `PromiseLike` returned by a callback is inherited asynchronously by the next `NinjaPromise`.
- If a callback throws, the next `NinjaPromise` becomes `rejected`.
- Passing `null` or `undefined` for `onfulfilled` / `onrejected` passes through the value or rejection reason unchanged.

### `toPromise()`

Converts the instance to a native `Promise<T>` and returns it. Internally, `Promise.resolve(this)` is used.

### `NinjaPromise.resolve(value?)`

Creates an instance from the specified value or `PromiseLike`.

- No argument: returns a `FulfilledNinjaPromise<undefined>` synchronously.
- Non-thenable value: becomes `"fulfilled"` immediately, with the specified value in `value`.
- `PromiseLike`: recursively adopts the source's fulfillment value or rejection reason. For a `PromiseLike` that settles asynchronously (such as a native `Promise`), returns a `"pending"` instance. With a custom thenable that calls callbacks synchronously, the instance may settle immediately.

### `NinjaPromise.reject(reason?)`

Returns a `RejectedNinjaPromise<T>` that is immediately in the rejected state with the specified reason. If `reason` is omitted, it is rejected with `undefined`.

### `NinjaPromise.withResolvers<T>()`

Returns `{ promise, resolve, reject }`. `promise` starts as `"pending"` and can be settled from outside. Attempting to resolve it with itself, as in `resolve(promise)`, makes it `rejected` with a `TypeError`.

```ts
const { promise, resolve, reject } = NinjaPromise.withResolvers<string>();

someAsyncOperation((error, data) => {
  if (error) {
    reject(error);
  } else {
    resolve(data);
  }
});
```

### `NinjaPromise.try(callbackFn, ...args)`

Calls `callbackFn` synchronously and forwards the remaining arguments unchanged.

- If the return value is not a thenable, it becomes `"fulfilled"` immediately.
- If `callbackFn` throws synchronously, it becomes `"rejected"` immediately.
- If the return value is a thenable, its settlement is inherited asynchronously. For a thenable that settles asynchronously (such as a native `Promise`), it returns `"pending"`.

```ts
const parsed = NinjaPromise.try(parseJson, input);
```

## Behavior notes

- `NinjaPromise` is not a native `Promise`. It interoperates with `await` and `Promise.resolve()` as a `PromiseLike`, but `instanceof Promise` is `false`. Use `toPromise()` when you need a native `Promise`.
- There is no `.catch()` or `.finally()`. To handle rejections, use `then(null, onrejected)`, `await` with `try`/`catch`, or `toPromise().catch(...)`. Because `Promise.prototype.finally()` does not handle rejections and simply passes them through, `.finally(...)` is for cleanup and cannot be used for rejection handling.
- Settlement happens only once. A second or later `resolve` / `reject` is ignored without throwing. Conversely, an instance left `"pending"` with nothing to trigger settlement remains `"pending"` forever.
- `await` and `then` chains are asynchronous. Even for an already `"fulfilled"` instance, `then` callbacks do not run synchronously.
- Pay attention to the type when passing a `PromiseLike` to `NinjaPromise.resolve`. The type is `FulfilledNinjaPromise<Awaited<T>>`, but at runtime the instance is `"pending"` until the source settles. Moreover, when a rejected `Promise` is passed, as in `NinjaPromise.resolve(Promise.reject(err))`, the static type remains `FulfilledNinjaPromise<Awaited<T>>` while the instance may settle to `"rejected"` at runtime, and TypeScript may treat a `status === "rejected"` comparison as impossible. Do not treat the result as if `value` could be read synchronously; when adopting a `PromiseLike`, check `status` at runtime or use `await` with `try`/`catch`.

## Practical TypeScript examples

### Wrapping a callback API with `withResolvers`

```ts
import { NinjaPromise } from "ninja-promise";

function loadConfig(): NinjaPromise<string> {
  const { promise, resolve, reject } = NinjaPromise.withResolvers<string>();

  readConfigFile((error, data) => {
    if (error) {
      reject(error);
    } else {
      resolve(data);
    }
  });

  return promise;
}

const config = loadConfig();
if (config.status === "pending") {
  showLoadingIndicator();
}
```

### Wrapping synchronous-throwing code with `try` and branching on `status`

```ts
function parseJson(input: string): unknown {
  return JSON.parse(input);
}

const result = NinjaPromise.try(parseJson, input);

switch (result.status) {
  case "fulfilled":
    console.log(result.value);
    break;
  case "rejected":
    console.error(result.reason);
    break;
  case "pending":
    break;
}
```

### Narrowing safely with `status`

```ts
function describeFailure(promise: NinjaPromise<unknown>): string | undefined {
  if (promise.status !== "rejected") {
    return undefined;
  }

  return promise.reason instanceof Error ? promise.reason.message : String(promise.reason);
}

const promise = NinjaPromise.resolve(42);
if (promise.status === "fulfilled") {
  console.log(promise.value satisfies number);
}
```

### Treating as a native `Promise` / using `await`

```ts
async function run(): Promise<void> {
  const request = loadConfig();

  try {
    const config = await request.toPromise();
    console.log(config);
  } catch (error) {
    console.error(error);
  }
}
```

`await request` also retrieves the value, but use `toPromise()` when you want to use `.catch()` or `.finally()` directly, or when passing the result to an API that requires a native `Promise`.

## Best practices

- Do not leave `"rejected"` instances unhandled; always handle them with `status === "rejected"` branching, `then(null, onrejected)`, `await` with `try`/`catch`, or `toPromise().catch(...)`. `NinjaPromise` itself has no notification equivalent to the native `unhandledrejection`.
- Wrap synchronous exceptions with `NinjaPromise.try()`. Using `try` lets you handle both success and exceptions from a synchronous function as the same `NinjaPromise`.
- Wrap callback APIs with `withResolvers()`. It makes the intent clearer than `new NinjaPromise` and makes it easier to settle from outside the callback.
- Keep the executor synchronous. If you use an `async` executor as in `new NinjaPromise(async (resolve) => { ... })`, its returned Promise is ignored, and exceptions inside are not propagated as a rejection of the `NinjaPromise`. If the ignored Promise is rejected, it may also cause an unhandled rejection on the host side. For asynchronous processing, use `withResolvers()` or `NinjaPromise.try(async () => ...)`.
- Treat `status` as a snapshot. Do not assume a `status` you read once remains valid forever; read it again each time you check across asynchronous operations. Do not wait while `"pending"` with a spin loop or polling; wait for settlement with `then` or `await`.
- Narrow `reason` before using it. Because `reason` is `unknown`, validate it with `instanceof Error` or a custom type guard before reading properties.
- Do not wrap if a native `Promise` is sufficient. Use `NinjaPromise` only when you need to observe state synchronously or when you want a `Promise.try()`-equivalent with synchronous state.
- Use `toPromise()` at boundaries that require a native `Promise`. Pass the result of `toPromise()` for `.catch()` / `.finally()` or to external APIs that require the `Promise` type.
