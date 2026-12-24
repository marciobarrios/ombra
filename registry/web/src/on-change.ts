type Stop = () => void;

/** An effect that runs again, after its last stop, only when a value it is given changes. */
export type ChangeEffect<Values extends readonly unknown[]> = {
  set: (...values: Values) => void;
  stop: Stop;
};

export function onChange<Values extends readonly unknown[]>(
  run: (...values: Values) => Stop | undefined,
): ChangeEffect<Values> {
  let last: Values | null = null;
  let stopLast: Stop | undefined;

  const stop = () => {
    stopLast?.();
    stopLast = undefined;
  };

  return {
    set(...values) {
      if (last?.every((value, at) => Object.is(value, values[at]))) return;

      stop();
      last = values;
      stopLast = run(...values);
    },
    stop,
  };
}
