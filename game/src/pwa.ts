// Keep Vite's development server free of production caches.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((error) => {
    console.warn('Offline play unavailable', error);
  });
}

// Only browsers offering a native install prompt dispatch this event.
const install = document.querySelector<HTMLButtonElement>('#install')!;
window.addEventListener('beforeinstallprompt', (event) => {
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  event.preventDefault();
  install.hidden = false;
  install.onclick = () => {
    install.hidden = true;
    install.onclick = null;
    (event as Event & { prompt(): Promise<unknown> }).prompt().catch(console.warn);
  };
});
window.addEventListener('appinstalled', () => {
  install.hidden = true;
  install.onclick = null;
});
