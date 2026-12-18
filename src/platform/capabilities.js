export function isDesktopApp() {
  return typeof window !== 'undefined' && window.taskForge?.isElectron === true;
}

export function getDesktopBridge() {
  return isDesktopApp() ? window.taskForge : null;
}
