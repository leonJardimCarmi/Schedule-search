// The service worker (public/sw.js, A25 step 7.5) is registered only in the
// built site: in development Vite serves the files as they change, and a kept
// copy would hide the change.
export function registerServiceWorker(
  production = import.meta.env.PROD,
  container: ServiceWorkerContainer | undefined = navigator.serviceWorker,
): void {
  if (!production || !container) return
  window.addEventListener('load', () => {
    // A phone that refuses (private browsing, an old browser) runs the site as before
    container.register('/sw.js').catch(() => {})
  })
}
