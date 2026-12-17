export function getBrowserNotificationPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export class WebNotificationAdapter {
  constructor({ onToast, onError } = {}) {
    this.onToast = onToast;
    this.onError = onError;
  }

  async requestPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission !== 'default') return Notification.permission;
    const permission = await Notification.requestPermission();
    return permission;
  }

  notify(event) {
    this.onToast?.(event);
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;

    try {
      const notification = new Notification(event.title, {
        body: event.body,
        tag: event.id,
        renotify: false,
        icon: '/app-logo.png',
      });
      notification.onclick = () => {
        globalThis.window?.focus?.();
        notification.close();
      };
      return true;
    } catch (error) {
      this.onError?.(error);
      return false;
    }
  }
}
