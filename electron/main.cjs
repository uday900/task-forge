const { app, BrowserWindow, dialog, ipcMain, Notification } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const isProductionRun = app.isPackaged || process.argv.includes('--production');
const attachmentLimitBytes = 4 * 1024 * 1024;
let mainWindow;

function isNotificationEvent(value) {
  return value &&
    typeof value === 'object' &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.body === 'string' &&
    typeof value.workspaceId === 'string';
}

function sendNotificationAction(type, event, minutes) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('notifications:action', { type, event, minutes });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 640,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.removeMenu();

  if (isProductionRun) {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('notifications:permission', () =>
  Notification.isSupported() ? 'granted' : 'unsupported'
);

ipcMain.handle('notifications:show', (_event, notificationEvent) => {
  if (!isNotificationEvent(notificationEvent)) {
    throw new TypeError('Invalid notification event.');
  }
  if (!Notification.isSupported()) {
    throw new Error('Native notifications are not supported on this system.');
  }

  const notificationOptions = {
    title: notificationEvent.title,
    body: notificationEvent.body,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    silent: false,
  };
  if (process.platform === 'darwin' && notificationEvent.canSnooze) {
    notificationOptions.actions = [
      { type: 'button', text: 'Snooze 5 min' },
      { type: 'button', text: 'Snooze 10 min' },
    ];
  }

  const notification = new Notification(notificationOptions);
  notification.on('click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
    sendNotificationAction('open-task', notificationEvent);
  });
  notification.on('action', (_actionEvent, actionIndex) => {
    const minutes = actionIndex === 0 ? 5 : actionIndex === 1 ? 10 : null;
    if (minutes) sendNotificationAction('snooze', notificationEvent, minutes);
  });
  notification.show();
  return true;
});

ipcMain.handle('attachments:select-files', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    throw new Error('The TaskForge window is not available.');
  }

  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
  });
  if (canceled) return [];

  return Promise.all(filePaths.map(async (filePath) => {
    const fileInfo = await fs.stat(filePath);
    if (fileInfo.size > attachmentLimitBytes) {
      throw new RangeError(`"${path.basename(filePath)}" exceeds the 4 MB attachment limit.`);
    }
    const file = await fs.readFile(filePath);

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: path.basename(filePath),
      mimeType: 'application/octet-stream',
      size: file.byteLength,
      dataUrl: `data:application/octet-stream;base64,${file.toString('base64')}`,
      addedAt: new Date().toISOString(),
    };
  }));
});

app.whenReady().then(() => {
  app.setAppUserModelId('com.darla.taskforge');
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});