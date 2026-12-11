const appVersion = document.getElementById('appVersion');
const swStatus = document.getElementById('swStatus');
const updateStatus = document.getElementById('updateStatus');

if (appVersion) appVersion.textContent = '3.0.2';

const setUpdateStatus = message => {
  if (updateStatus) updateStatus.textContent = message;
};

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', {
        updateViaCache: 'none'
      });

      const showWorkerStatus = async () => {
        if (!swStatus) return;
        if (registration.installing || registration.waiting) {
          swStatus.textContent = 'Preparing offline access…';
        } else if (navigator.serviceWorker.controller &&
          await caches.match(new URL('./', location.href).href, { cacheName: 'semion-training-v3.0.2' }).catch(() => null)) {
          swStatus.textContent = 'Ready for offline use';
        } else {
          swStatus.textContent = 'Offline access not ready. Reload while online.';
        }
      };

      showWorkerStatus();

      const checkForUpdates = async () => {
        if (!navigator.onLine) {
          setUpdateStatus('Offline');
          return;
        }

        setUpdateStatus('Checking for updates...');

        try {
          await registration.update();
          showWorkerStatus();
          setUpdateStatus('Update check completed. Reload to check the latest page.');
        } catch (error) {
          setUpdateStatus('Update check failed: ' + error.message);
        }
      };

      checkForUpdates();

      window.addEventListener('pageshow', checkForUpdates);
      window.addEventListener('focus', checkForUpdates);
      window.addEventListener('online', checkForUpdates);

      document.getElementById('checkUpdates')
        ?.addEventListener('click', checkForUpdates);

      document.getElementById('reloadApp')
        ?.addEventListener('click', () => window.location.reload());

      registration.addEventListener('updatefound', () => {
        registration.installing?.addEventListener('statechange', showWorkerStatus);
        showWorkerStatus();
      });
      registration.installing?.addEventListener('statechange', showWorkerStatus);
      navigator.serviceWorker.addEventListener('controllerchange', showWorkerStatus);
    } catch (error) {
      if (swStatus) swStatus.textContent = 'Registration failed';
      setUpdateStatus(error.message);
    }
  });
} else {
  if (swStatus) swStatus.textContent = 'Not supported';
}
