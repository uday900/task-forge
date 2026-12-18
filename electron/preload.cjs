const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, listener) {
  const wrappedListener = (_event, payload) => listener(payload);
  ipcRenderer.on(channel, wrappedListener);
  return () => ipcRenderer.removeListener(channel, wrappedListener);
}

contextBridge.exposeInMainWorld('taskForge', {
  isElectron: true,
  notifications: {
    permission: () => ipcRenderer.invoke('notifications:permission'),
    show: (event) => ipcRenderer.invoke('notifications:show', event),
    onAction: (listener) => subscribe('notifications:action', listener),
  },
  attachments: {
    selectFiles: () => ipcRenderer.invoke('attachments:select-files'),
  },
});