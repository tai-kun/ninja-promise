import { test, describe } from "vite-plus/test";

import { NinjaPromise } from "../src/index.js";

describe("NinjaPromise", () => {
  test("コンストラクターで同期的に resolve を呼ぶと即座に fulfilled 状態になる", ({ expect }) => {
    // 準備
    const promise = new NinjaPromise<number>((resolve) => {
      resolve(42);
    });

    // 検証
    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(42);
    }
  });

  test("コンストラクターで同期的に reject を呼ぶと即座に rejected 状態になる", ({ expect }) => {
    // 準備
    const error = new Error("テストエラー");
    const promise = new NinjaPromise((_resolve, reject) => {
      reject(error);
    });

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("executor が同期的に例外を投げると即座に rejected 状態になる", ({ expect }) => {
    // 準備
    const error = new Error("executor エラー");
    const promise = new NinjaPromise(() => {
      throw error;
    });

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("静的 resolve は引数なしで undefined に解決する", ({ expect }) => {
    // 実行
    const promise = NinjaPromise.resolve();

    // 検証
    expect(promise.status).toBe("fulfilled");
    expect(promise.value).toBeUndefined();
  });

  test("静的 resolve で fulfilled 状態のインスタンスを作成できる", ({ expect }) => {
    // 実行
    const promise = NinjaPromise.resolve("hello");

    // 検証
    expect(promise.status).toBe("fulfilled");
    expect(promise.value).toBe("hello");
  });

  test("静的 reject で rejected 状態のインスタンスを作成できる", ({ expect }) => {
    // 準備
    const error = new Error("拒否");

    // 実行
    const promise = NinjaPromise.reject(error);

    // 検証
    expect(promise.status).toBe("rejected");
    expect(promise.reason).toBe(error);
  });

  test("withResolvers で外部から解決できる", ({ expect }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<number>();

    // 実行
    resolve(99);

    // 検証
    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(99);
    }
  });

  test("withResolvers で外部から拒否できる", ({ expect }) => {
    // 準備
    const { reject, promise } = NinjaPromise.withResolvers();
    const error = new Error("外部拒否");

    // 実行
    reject(error);

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("fulfilled 状態で then を呼ぶと onfulfilled が非同期に実行される", async ({ expect }) => {
    // 準備
    const promise = NinjaPromise.resolve(10);
    let result: number | undefined;

    // 実行
    const next = promise.then((value) => {
      result = value;
      return value * 2;
    });

    // 検証
    expect(result).toBeUndefined();
    expect(next.status).toBe("pending");

    await promise.toPromise();

    expect(result).toBe(10);
    expect(next.status).toBe("fulfilled");
    if (next.status === "fulfilled") {
      expect(next.value).toBe(20);
    }
  });

  test("rejected 状態で then を呼ぶと onrejected が非同期に実行される", async ({ expect }) => {
    // 準備
    const error = new Error("拒否");
    const promise = NinjaPromise.reject(error);
    let result: unknown;

    // 実行
    const next = promise.then(null, (error_) => {
      result = error_;
      return "回復";
    });

    // 検証
    expect(result).toBeUndefined();

    await promise.toPromise().catch(() => {});

    expect(result).toBe(error);
    expect(next.status).toBe("fulfilled");
    if (next.status === "fulfilled") {
      expect(next.value).toBe("回復");
    }
  });

  test("then でコールバックを省略すると fulfilled の値が透過される", async ({ expect }) => {
    // 準備
    const promise = NinjaPromise.resolve("透過値");

    // 実行
    const next = promise.then();
    const value = await next.toPromise();

    // 検証
    expect(value).toBe("透過値");
    expect(next.status).toBe("fulfilled");
  });

  test("then で onrejected を省略すると rejected の理由が透過される", async ({ expect }) => {
    // 準備
    const error = new Error("透過エラー");
    const promise = NinjaPromise.reject(error);

    // 実行
    const next = promise.then();
    await next.toPromise().catch(() => {});

    // 検証
    expect(next.status).toBe("rejected");
    if (next.status === "rejected") {
      expect(next.reason).toBe(error);
    }
  });

  test("onfulfilled 内の例外は次の Promise を拒否する", async ({ expect }) => {
    // 準備
    const error = new Error("コールバックエラー");
    const promise = NinjaPromise.resolve(1);

    // 実行
    const next = promise.then(() => {
      throw error;
    });
    await next.toPromise().catch(() => {});

    // 検証
    expect(next.status).toBe("rejected");
    if (next.status === "rejected") {
      expect(next.reason).toBe(error);
    }
  });

  test("onrejected 内の例外は次の Promise を拒否する", async ({ expect }) => {
    // 準備
    const initialError = new Error("初期エラー");
    const handlerError = new Error("ハンドラーエラー");
    const promise = NinjaPromise.reject(initialError);

    // 実行
    const next = promise.then(null, () => {
      throw handlerError;
    });
    await next.toPromise().catch(() => {});

    // 検証
    expect(next.status).toBe("rejected");
    if (next.status === "rejected") {
      expect(next.reason).toBe(handlerError);
    }
  });

  test("自身を解決しようとすると TypeError で拒否される", ({ expect }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<unknown>();

    // 実行
    resolve(promise);

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBeInstanceOf(TypeError);
      if (promise.reason instanceof TypeError) {
        expect(promise.reason.message).toBe("Chaining cycle detected for NinjaPromise");
      }
    }
  });

  test("2 回目の解決は無視される", ({ expect }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<number>();

    // 実行
    resolve(1);
    resolve(2);

    // 検証
    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(1);
    }
  });

  test("解決後の拒否は無視される", ({ expect }) => {
    // 準備
    const { reject, promise, resolve } = NinjaPromise.withResolvers<number>();

    // 実行
    resolve(1);
    reject(new Error("後からの拒否"));

    // 検証
    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(1);
    }
  });

  test("拒否後の解決や再拒否は無視される", ({ expect }) => {
    // 準備
    const { reject, promise, resolve } = NinjaPromise.withResolvers<number>();
    const firstError = new Error("最初の拒否");

    // 実行
    reject(firstError);
    resolve(1);
    reject(new Error("2 回目の拒否"));

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(firstError);
    }
  });

  test("toPromise でネイティブの Promise に変換できる", async ({ expect }) => {
    // 準備
    const ninjaPromise = NinjaPromise.resolve("promise");

    // 実行
    const nativePromise = ninjaPromise.toPromise();

    // 検証
    expect(nativePromise).toBeInstanceOf(Promise);
    await expect(nativePromise).resolves.toBe("promise");
  });

  test("静的 try は同期関数の結果を引数付きで解決する", ({ expect }) => {
    // 実行
    const promise = NinjaPromise.try((a: number, b: number) => a + b, 20, 22);

    // 検証
    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(42);
    }
  });

  test("静的 try は同期例外を拒否する", ({ expect }) => {
    // 準備
    const error = new Error("try エラー");

    // 実行
    const promise = NinjaPromise.try(() => {
      throw error;
    });

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("静的 try は非同期関数の結果を解決する", async ({ expect }) => {
    // 実行
    const promise = NinjaPromise.try(async () => "非同期");

    // 検証
    expect(promise.status).toBe("pending");

    await promise.toPromise();

    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe("非同期");
    }
  });

  test("静的 try は非同期関数の拒否を伝播する", async ({ expect }) => {
    // 準備
    const error = new Error("非同期 try エラー");

    // 実行
    const promise = NinjaPromise.try(async () => {
      throw error;
    });

    // 検証
    expect(promise.status).toBe("pending");

    await promise.toPromise().catch(() => {});

    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("resolve に PromiseLike を渡すとその状態を継承する", async ({ expect }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<number>();

    // 実行
    resolve(Promise.resolve(7));

    // 検証
    expect(promise.status).toBe("pending");

    await promise.toPromise();

    expect(promise.status).toBe("fulfilled");
    if (promise.status === "fulfilled") {
      expect(promise.value).toBe(7);
    }
  });

  test("resolve に拒否された PromiseLike を渡すと rejected 状態になる", async ({ expect }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers();
    const error = new Error("継承エラー");

    // 実行
    resolve(Promise.reject(error));
    await promise.toPromise().catch(() => {});

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("resolve に渡した thenable の then 呼び出しが例外を投げると rejected 状態になる", ({
    expect,
  }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<number>();
    const error = new Error("then 例外");
    const brokenThenable: PromiseLike<number> = {
      then() {
        throw error;
      },
    };

    // 実行
    resolve(brokenThenable);

    // 検証
    expect(promise.status).toBe("rejected");
    if (promise.status === "rejected") {
      expect(promise.reason).toBe(error);
    }
  });

  test("status を同期的に参照できる", ({ expect }) => {
    // 準備
    const pending = new NinjaPromise(() => {});
    const fulfilled = NinjaPromise.resolve("完了");
    const rejected = NinjaPromise.reject(new Error("失敗"));

    // 検証
    expect(pending.status).toBe("pending");
    expect(fulfilled.status).toBe("fulfilled");
    expect(rejected.status).toBe("rejected");
  });

  test("pending 状態で登録した then ハンドラーは後からの resolve で非同期に実行される", async ({
    expect,
  }) => {
    // 準備
    const { promise, resolve } = NinjaPromise.withResolvers<number>();
    const order: string[] = [];

    // 実行
    const next = promise.then((value) => {
      order.push(`then:${value}`);
      return value + 1;
    });
    expect(next.status).toBe("pending");
    expect(order).toStrictEqual([]);

    await Promise.resolve();
    expect(order).toStrictEqual([]);

    resolve(10);
    expect(order).toStrictEqual([]);

    const result = await next.toPromise();

    // 検証
    expect(result).toBe(11);
    expect(order).toStrictEqual(["then:10"]);
  });

  test("pending 状態で登録した then ハンドラーは後からの reject で非同期に実行される", async ({
    expect,
  }) => {
    // 準備
    const { reject, promise } = NinjaPromise.withResolvers<number>();
    const error = new Error("遅延拒否");
    const order: string[] = [];

    // 実行
    const next = promise.then(null, (error_) => {
      order.push(error_ instanceof Error ? error_.message : "unknown");
      return "回復済み";
    });
    expect(next.status).toBe("pending");
    expect(order).toStrictEqual([]);

    reject(error);
    expect(order).toStrictEqual([]);

    const result = await next.toPromise();

    // 検証
    expect(result).toBe("回復済み");
    expect(order).toStrictEqual(["遅延拒否"]);
  });

  test("fulfilled 時の value プロパティは writable・enumerable・configurable である", ({
    expect,
  }) => {
    // 実行
    const promise = NinjaPromise.resolve("abc");
    const descriptor = Object.getOwnPropertyDescriptor(promise, "value");

    // 検証
    expect(descriptor).toStrictEqual({
      value: "abc",
      writable: true,
      enumerable: true,
      configurable: true,
    });
  });

  test("rejected 時の reason プロパティは writable・enumerable・configurable である", ({
    expect,
  }) => {
    // 準備
    const error = new Error("descriptor");

    // 実行
    const promise = NinjaPromise.reject(error);
    const descriptor = Object.getOwnPropertyDescriptor(promise, "reason");

    // 検証
    expect(descriptor).toStrictEqual({
      value: error,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  });
});
