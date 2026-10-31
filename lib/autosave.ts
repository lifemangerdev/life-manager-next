/** Saves a little after the last change, and straight away on `flush` (closing), so nothing typed is lost. */
export function autoSaver<T>(save: (v: T) => void, delay = 800, onState?: (saving: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined, waiting = false, value: T;
  const flush = () => {
    clearTimeout(timer);
    if (!waiting) return;
    waiting = false;
    save(value);
    onState?.(false);
  };
  const change = (v: T) => {
    value = v; waiting = true;
    onState?.(true);
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };
  return { change, flush };
}
