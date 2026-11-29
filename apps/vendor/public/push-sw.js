/* Vendor panel push service worker. Receives web-push events from the API
   and shows them as system notifications; clicks focus the panel page. */

self.addEventListener("push", event => {
  let data = { title: "Hybreed", body: "", url: "/" };
  try {
    data = event.data ? event.data.json() : data;
  } catch {
    /* keep defaults */
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      data: { url: data.url },
      icon: "/favicon.ico",
      tag: "hybreed-vendor",
      renotify: true,
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(list => {
        for (const client of list) {
          if ("focus" in client && client.url.includes(url.split("?")[0])) {
            return client.focus();
          }
        }
        return clients.openWindow(url);
      })
  );
});
