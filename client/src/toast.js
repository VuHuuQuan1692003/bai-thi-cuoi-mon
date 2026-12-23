const listeners = new Set();
let items = [],
  nextId = 0;
function update(next) {
  items = next;
  listeners.forEach((fn) => fn());
}
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const snapshot = () => items;
export const dismiss = (id) => update(items.filter((item) => item.id !== id));
function show(type, message) {
  if (!message) return;
  update([...items.filter((item) => item.message !== message), { id: ++nextId, type, message }].slice(-4));
}
export const toast = {
  info: (message) => show('info', message),
  success: (message) => show('success', message),
  error: (message) => show('error', message),
  warning: (message) => show('warning', message),
};
