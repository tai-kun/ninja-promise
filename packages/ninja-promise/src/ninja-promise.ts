import { isThenable } from "maypromise";

/**
 * {@link NinjaPromise} のすべての状態に共通するインターフェースです。
 *
 * @template T 非同期処理の結果として返される値の型です。
 */
interface BaseNinjaPromise<T> {
  /**
   * {@link NinjaPromise} が解決または拒否された際のコールバックを登録します。
   *
   * 標準の {@link Promise.prototype.then} と同じインターフェースを持ち、コールバックはマイクロタスクとして非同期に実行されます。
   *
   * @template TResult1 解決時コールバックの戻り値の型です。
   * @template TResult2 拒否時コールバックの戻り値の型です。
   * @param onfulfilled 解決時に実行されるコールバックです。`null` を渡すと値がそのまま透過されます。
   * @param onrejected 拒否時に実行されるコールバックです。`null` を渡すとエラーがそのまま透過されます。
   * @returns 新しい {@link NinjaPromise} インスタンスです。
   *
   * @example
   * ```ts
   * import { NinjaPromise } from "ninja-promise";
   *
   * const promise = NinjaPromise.resolve("hello");
   * const next = promise.then((value) => value.length);
   * console.log(next.status); // "pending"
   * await next;
   * console.log(next.status === "fulfilled" && next.value); // 5
   * ```
   */
  then<TResult1 = T, TResult2 = never>(
    onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): NinjaPromise<TResult1 | TResult2>;

  /**
   * {@link NinjaPromise} をネイティブの {@link Promise} に変換します。
   *
   * @returns ネイティブの {@link Promise} オブジェクトです。
   *
   * @example
   * ```ts
   * import { NinjaPromise } from "ninja-promise";
   *
   * const ninjaPromise = NinjaPromise.resolve("変換");
   * const nativePromise = ninjaPromise.toPromise();
   * console.log(nativePromise instanceof Promise); // true
   * console.log(await nativePromise); // "変換"
   * ```
   */
  toPromise(): Promise<T>;
}

/**
 * 待機状態にある {@link NinjaPromise} を表すインターフェースです。
 *
 * @template T 非同期処理の結果として返される値の型です。
 *
 * @example
 * ```ts
 * import { NinjaPromise } from "ninja-promise";
 *
 * const { promise } = NinjaPromise.withResolvers<string>();
 *
 * if (promise.status === "pending") {
 *   console.log("まだ解決も拒否もされていません");
 * }
 * ```
 */
export interface PendingNinjaPromise<T> extends BaseNinjaPromise<T> {
  /**
   * 現在の状態です。常に `"pending"` になります。
   */
  status: "pending";
}

/**
 * 完了状態にある {@link NinjaPromise} を表すインターフェースです。
 *
 * @template T 非同期処理の結果として返される値の型です。
 *
 * @example
 * ```ts
 * import { NinjaPromise } from "ninja-promise";
 *
 * const promise = NinjaPromise.resolve(42);
 *
 * if (promise.status === "fulfilled") {
 *   console.log(promise.value); // 42
 * }
 * ```
 */
export interface FulfilledNinjaPromise<T> extends BaseNinjaPromise<T> {
  /**
   * 現在の状態です。常に `"fulfilled"` になります。
   */
  status: "fulfilled";

  /**
   * 解決された値です。
   */
  value: T;
}

/**
 * 拒否状態にある {@link NinjaPromise} を表すインターフェースです。
 *
 * @template T 非同期処理の結果として期待されていた値の型です。
 *
 * @example
 * ```ts
 * import { NinjaPromise } from "ninja-promise";
 *
 * const error = new Error("データの取得に失敗しました");
 * const promise = NinjaPromise.reject(error);
 *
 * if (promise.status === "rejected") {
 *   console.error(promise.reason);
 * }
 * ```
 */
export interface RejectedNinjaPromise<T = never> extends BaseNinjaPromise<T> {
  /**
   * 拒否された理由です。
   */
  reason: unknown;

  /**
   * 現在の状態です。常に `"rejected"` になります。
   */
  status: "rejected";
}

/**
 * {@link NinjaPromise} は、すでに解決または拒否された状態であっても、続く解決や拒否の指示を静かに無視する {@link PromiseLike} なクラスです。
 *
 * {@link PendingNinjaPromise} / {@link FulfilledNinjaPromise} / {@link RejectedNinjaPromise} の 3 つの状態のうち、現在の状態を `status` プロパティーで同期的に参照できます。
 *
 * @template T 非同期処理の結果として返される値の型です。
 */
type NinjaPromise<T> = PendingNinjaPromise<T> | FulfilledNinjaPromise<T> | RejectedNinjaPromise<T>;

/**
 * 外部から解決または拒否が可能な {@link NinjaPromise} のリゾルバー群を表すインターフェースです。
 *
 * {@link NinjaPromiseConstructor.withResolvers | `NinjaPromise.withResolvers()`} の戻り値の型です。
 *
 * @template T {@link NinjaPromise} が解決された際の値の型です。
 */
export interface NinjaPromiseWithResolvers<T> {
  /**
   * 現在の状態を持つ {@link NinjaPromise} オブジェクトです。
   */
  promise: NinjaPromise<T>;

  /**
   * {@link NinjaPromise} を拒否する関数です。
   *
   * @param reason 拒否の理由です。
   */
  reject: (reason?: unknown) => void;

  /**
   * {@link NinjaPromise} を解決する関数です。
   *
   * @param value 解決に用いる値です。{@link PromiseLike} を渡すとその状態を再帰的に継承します。
   */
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

/**
 * {@link NinjaPromise} のコンストラクター型です。
 *
 * 標準の {@link Promise} と同じインターフェースに加え、状態を同期的に参照するための静的メソッドを提供します。
 */
export interface NinjaPromiseConstructor {
  /**
   * 新しい {@link NinjaPromise} インスタンスを作成します。
   *
   * @param executor `resolve` および `reject` 関数を引数として受け取る関数です。この関数はコンストラクター内で即座に同期的に実行されます。関数内で同期的に例外が投げられた場合、自動的に拒否状態になります。
   */
  new <T>(
    executor: (
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason?: unknown) => void,
    ) => void,
  ): NinjaPromise<T>;

  /**
   * 既に拒否状態となっている {@link NinjaPromise} インスタンスを作成します。
   *
   * @template T NinjaPromise が期待していた値の型です。
   * @param reason 拒否の理由です。
   * @returns 拒否状態の {@link NinjaPromise} です。
   */
  reject<T = never>(reason?: unknown): RejectedNinjaPromise<T>;

  /**
   * 値なしで既に解決状態となっている {@link NinjaPromise} インスタンスを作成します。
   *
   * @returns 解決状態の {@link NinjaPromise} です。`value` は `undefined` になります。
   */
  resolve(): FulfilledNinjaPromise<undefined>;

  /**
   * 指定された値で既に解決状態となっている {@link NinjaPromise} インスタンスを作成します。
   *
   * 引数に {@link PromiseLike} を渡すと、その状態を再帰的に継承します。この場合、継承元が解決されるまでは `status` は `"pending"` になります。
   *
   * @template T 解決される値の型です。
   * @param value 解決に用いる値です。{@link PromiseLike} の場合はその状態を再帰的に継承します。
   * @returns 解決状態の {@link NinjaPromise} です。
   */
  resolve<T>(value: T): FulfilledNinjaPromise<Awaited<T>>;

  /**
   * 指定された関数を実行し、その結果を {@link NinjaPromise} として返します。
   *
   * 標準の {@link Promise.try | `Promise.try()`} と同じ動作をします。関数が同期的に例外を投げた場合は即座に拒否状態のインスタンスを返します。関数の戻り値が {@link PromiseLike} の場合は、その状態を再帰的に継承します。
   *
   * @template T 関数の戻り値の型です。
   * @template U 関数に渡す引数の型配列です。
   * @param callbackFn 実行するコールバック関数です。
   * @param args 関数に渡す引数です。
   * @returns 実行結果をラップした {@link NinjaPromise} です。
   */
  try<T, U extends unknown[]>(
    callbackFn: (...args: U) => T | PromiseLike<T>,
    ...args: U
  ): NinjaPromise<Awaited<T>>;

  /**
   * {@link NinjaPromise} と、それを外部から制御するためのリゾルバーを作成します。
   *
   * @template T {@link NinjaPromise} が解決された際の値の型です。
   * @returns `{@link NinjaPromiseWithResolvers | promise, resolve, reject}` を含むオブジェクトです。
   */
  withResolvers<T>(): NinjaPromiseWithResolvers<T>;
}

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
