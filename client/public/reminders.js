self.addEventListener('push', (event) => {
  const payload = event.data?.json() || {};
  const page = payload.page === 'weekly' ? 'weekly' : 'projects';
  event.waitUntil(
    self.registration.showNotification(payload.title || 'StudentPulse AI', {
      body: payload.body,
      tag: 'studentpulse-' + page,
      data: { page },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL('/#' + event.notification.data.page, self.location.origin).href;
  event.waitUntil(clients.openWindow(url));
});
