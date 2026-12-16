import { isThenable } from "maypromise";

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-ninja-promise) */
interface BaseNinjaPromise<T> {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#instance-then) */
  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): NinjaPromise<TResult1 | TResult2>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#instance-to-promise) */
  toPromise(): Promise<T>;
}

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-pending) */
export interface PendingNinjaPromise<T> extends BaseNinjaPromise<T> {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#instance-status) */
  status: "pending";
}

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-fulfilled) */
export interface FulfilledNinjaPromise<T> extends BaseNinjaPromise<T> {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#instance-status) */
  status: "fulfilled";

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#type-fulfilled) */
  value: T;
}

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-rejected) */
export interface RejectedNinjaPromise<T = never> extends BaseNinjaPromise<T> {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#type-rejected) */
  reason: unknown;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#instance-status) */
  status: "rejected";
}

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-ninja-promise) */
type NinjaPromise<T> = PendingNinjaPromise<T> | FulfilledNinjaPromise<T> | RejectedNinjaPromise<T>;

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-with-resolvers) */
export interface NinjaPromiseWithResolvers<T> {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#resolvers-promise) */
  promise: NinjaPromise<T>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#resolvers-reject) */
  reject: (reason?: unknown) => void;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#resolvers-resolve) */
  resolve: (value: T | PromiseLike<T>) => void;
}

type NinjaPromiseState<T> =
  | { readonly status: "pending" }
  | {
      readonly value: T;
      readonly status: "fulfilled";
    }
  | {
      readonly reason: unknown;
      readonly status: "rejected";
    };

type NinjaPromiseStatus = NinjaPromise<unknown>["status"];

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-constructor) */
export interface NinjaPromiseConstructor {
  /** [Document](https://tai-kun.github.io/ninja-promise/api/#constructor) */
  new <T>(
    executor: (
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason?: unknown) => void,
    ) => void,
  ): NinjaPromise<T>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#static-reject) */
  reject<T = never>(reason?: unknown): RejectedNinjaPromise<T>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#static-resolve) */
  resolve(): FulfilledNinjaPromise<undefined>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#static-resolve) */
  resolve<T>(value: T): FulfilledNinjaPromise<Awaited<T>>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#static-try) */
  try<T, U extends unknown[]>(
    callbackFn: (...args: U) => T | PromiseLike<T>,
    ...args: U
  ): NinjaPromise<Awaited<T>>;

  /** [Document](https://tai-kun.github.io/ninja-promise/api/#static-with-resolvers) */
  withResolvers<T>(): NinjaPromiseWithResolvers<T>;
}

/** [Document](https://tai-kun.github.io/ninja-promise/api/#type-ninja-promise) */
// @ts-expect-error 状態ごとの判別共用体型 NinjaPromise<T> をコンストラクター型で公開するため、クラス実装型との差分を許容します。
const NinjaPromise: NinjaPromiseConstructor = class NinjaPromise<T> implements PromiseLike<T> {
  readonly #queue: (() => void)[] = [];
  #state: NinjaPromiseState<T> = { status: "pending" };

  constructor(
    executor: (
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason?: unknown) => void,
    ) => void,
  ) {
    try {
      executor(
        (value) => this.#resolve(value),
        (reason) => this.#reject(reason),
      );
    } catch (error) {
      this.#reject(error);
    }
  }

  public static reject<T = never>(reason?: unknown): NinjaPromise<T> {
    const promise = new NinjaPromise<T>(() => {});
    promise.#reject(reason);

    return promise;
  }

  public static resolve(): NinjaPromise<undefined>;
  public static resolve<T>(value: T): NinjaPromise<Awaited<T>>;
  public static resolve(value?: unknown): NinjaPromise<unknown> {
    const promise = new NinjaPromise<unknown>(() => {});
    promise.#resolve(value);

    return promise;
  }

  public static try<T, U extends unknown[]>(
    callbackFn: (...args: U) => T | PromiseLike<T>,
    ...args: U
  ): NinjaPromise<Awaited<T>> {
    let value: T | PromiseLike<T>;
    try {
      value = callbackFn(...args);
      if (!isThenable(value)) {
        return NinjaPromise.resolve(value);
      }
    } catch (error) {
      return NinjaPromise.reject<Awaited<T>>(error);
    }

    const { reject, promise, resolve } = NinjaPromise.withResolvers<Awaited<T>>();
    void (async () => {
      try {
        resolve(await value);
      } catch (error) {
        reject(error);
      }
    })();

    return promise;
  }

  public static withResolvers<T>() {
    const promise = new NinjaPromise<T>(() => {});

    return {
      reject: (reason?: unknown): void => {
        promise.#reject(reason);
      },
      promise,
      resolve: (value: T | PromiseLike<T>): void => {
        promise.#resolve(value);
      },
    };
  }

  public get status(): NinjaPromiseStatus {
    return this.#state.status;
  }

  public then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): NinjaPromise<TResult1 | TResult2> {
    const nextPromise = new NinjaPromise<TResult1 | TResult2>(() => {});

    this.#queue.push(() => {
      const state = this.#state;
      try {
        if (state.status === "fulfilled") {
          if (typeof onfulfilled === "function") {
            nextPromise.#resolve(onfulfilled(state.value));
          } else {
            nextPromise.#resolvePassthrough(state.value);
          }
        } else if (state.status === "rejected") {
          if (typeof onrejected === "function") {
            nextPromise.#resolve(onrejected(state.reason));
          } else {
            nextPromise.#reject(state.reason);
          }
        }
      } catch (error) {
        nextPromise.#reject(error);
      }
    });

    this.#processQueue();

    return nextPromise;
  }

  public toPromise(): Promise<T> {
    return Promise.resolve(this);
  }

  #processQueue(): void {
    if (this.#state.status === "pending") {
      return;
    }

    // Promise/A+ の仕様に従い、ハンドラーをマイクロタスクで非同期実行します。
    queueMicrotask(() => {
      while (this.#queue.length > 0) {
        const callback = this.#queue.shift();
        callback?.();
      }
    });
  }

  #reject(reason?: unknown): void {
    if (this.#state.status !== "pending") {
      return;
    }

    this.#state = {
      reason,
      status: "rejected",
    };
    Object.defineProperty(this, "reason", {
      value: reason,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    this.#processQueue();
  }

  #resolve(value: T | PromiseLike<T>): void {
    if (this.#state.status !== "pending") {
      return;
    }

    if (value === this) {
      this.#reject(new TypeError("Chaining cycle detected for NinjaPromise"));
      return;
    }

    if (!isThenable(value)) {
      this.#state = {
        value,
        status: "fulfilled",
      };
      Object.defineProperty(this, "value", {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
      this.#processQueue();
      return;
    }

    try {
      value.then.call(
        value,
        (y: T) => this.#resolve(y),
        (r: unknown) => this.#reject(r),
      );
    } catch (error) {
      this.#reject(error);
    }
  }

  #resolvePassthrough(value: unknown): void {
    // @ts-expect-error onfulfilled 省略時の値透過では TResult1 が T の既定型に一致します。
    this.#resolve(value);
  }
};

export default NinjaPromise;
