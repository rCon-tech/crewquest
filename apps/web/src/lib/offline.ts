/**
 * Saves the demo game to this device through the service worker (public/sw.js). Resolves to true
 * only once the worker has checked that every file the demo needs is really there.
 */
export async function prepareOffline(): Promise<boolean> {
  // In development the files change on every edit, so saved copies would only get in the way.
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return false;
  try {
    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  } catch {
    // Offline or blocked. A worker from an earlier visit may still be there.
    if (!(await navigator.serviceWorker.getRegistration().catch(() => undefined))) return false;
  }
  const { active } = await navigator.serviceWorker.ready;
  if (!active) return false;
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => resolve(e.data === true);
    active.postMessage('save-demo', [port2]);
  });
}
