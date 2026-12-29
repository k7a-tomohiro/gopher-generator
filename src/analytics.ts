// Google Analytics 4. Loaded only in production builds where VITE_GA_MEASUREMENT_ID is set (e.g. G-XXXXXXXXXX).
// Without it (local dev, forks, self-hosting) nothing is loaded and no requests are made.
type Gtag = (...args: unknown[]) => void;

export function initAnalytics(): void {
  const id = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;
  if (!import.meta.env.PROD || !id || !/^G-[A-Z0-9]+$/.test(id)) return;

  const w = window as unknown as { dataLayer: unknown[]; gtag: Gtag };
  w.dataLayer = w.dataLayer || [];
  // gtag.js expects the `arguments` object itself, not an array
  w.gtag = function gtag() { w.dataLayer.push(arguments); } as Gtag;
  w.gtag('js', new Date());
  // Share links carry the whole design in the hash (#s=…); report the URL without it
  w.gtag('config', id, { page_location: location.origin + location.pathname + location.search });

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}
