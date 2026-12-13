/** How long a request may be pending before we tell the user the server may be waking up. */
export const SLOW_REQUEST_MS = 4000;

const listeners = new Set<() => void>();
const slowIds = new Set<symbol>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** Registers an in-flight request; call the returned function when it settles. */
export function trackRequest(): () => void {
  const id = Symbol('request');
  const timer = setTimeout(() => {
    slowIds.add(id);
    emit();
  }, SLOW_REQUEST_MS);
  return () => {
    clearTimeout(timer);
    if (slowIds.delete(id)) emit();
  };
}

export function subscribeToSlowRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const hasSlowRequest = (): boolean => slowIds.size > 0;
