const KEY = 'tixcraft:sidebar-collapsed';
const EVENT = 'tixcraft:sidebar';

export const readCollapsed = () => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

export function writeCollapsed(value: boolean) {
  try {
    window.localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // preference is optional
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeCollapsed(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
