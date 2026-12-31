self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = event.notification.data?.path
  if (typeof path === 'string' && ['/notificacoes', '/devedor/notificacoes', '/credor/notificacoes'].includes(path)) {
    event.waitUntil(self.clients.openWindow(path))
  }
})
