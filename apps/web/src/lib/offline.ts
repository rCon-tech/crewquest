/**
 * Has the service worker (public/sw.js) save the home screen and the offline page to this device, so
 * the installed app still opens with no signal.
 */
export async function prepareOffline(): Promise<void> {
  // In development the files change on every edit, so saved copies would only get in the way.
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  } catch {
    // Offline or blocked, so there's nothing new to save.
    return;
  }
  const { active } = await navigator.serviceWorker.ready;
  active?.postMessage('save');
}
