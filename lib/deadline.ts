/** There isn't enough time left to finish a call. */
export class OutOfTimeError extends Error {
  constructor(what: string) {
    super(`${what} ran out of time.`);
    this.name = "OutOfTimeError";
  }
}

/** Waits, unless the wait would go past the deadline (epoch ms): then it throws at once. */
export async function sleepUntilDeadline(ms: number, deadline: number, what: string): Promise<void> {
  if (Date.now() + ms >= deadline) throw new OutOfTimeError(what);
  await new Promise((r) => setTimeout(r, ms));
}

/** Runs `fn` for at most `ms`. The signal stops the request; the race also covers code that ignores it. */
export async function withTimeout<T>(ms: number, what: string, fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (ms <= 0) throw new OutOfTimeError(what);
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new OutOfTimeError(what));
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([fn(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
