import { getDesktopBridge } from '../platform/capabilities';

export class ElectronNotificationAdapter {
  constructor({ onToast, onError } = {}) {
    this.onToast = onToast;
    this.onError = onError;
  }

  async requestPermission() {
    const bridge = getDesktopBridge();
    if (!bridge) return 'unsupported';
    return bridge.notifications.permission();
  }

  notify(event) {
    this.onToast?.(event);
    const bridge = getDesktopBridge();
    if (!bridge) {
      this.onError?.(new Error('The Electron notification bridge is unavailable.'));
      return false;
    }

    return bridge.notifications.show(event).catch((error) => {
      this.onError?.(error);
      return false;
    });
  }

  subscribeActions(listener) {
    const bridge = getDesktopBridge();
    return bridge ? bridge.notifications.onAction(listener) : () => {};
  }
}
