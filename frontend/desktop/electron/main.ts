import { app, BrowserWindow, shell } from 'electron';
import path from 'node:path';

function resolveTargetOrigin(): string {
  const raw = process.env.PHYSICS_ARENA_APP_URL ?? 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    const isLocal =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol === 'https:' || isLocal) {
      return parsed.origin;
    }
  } catch {
    // fallback below
  }
  return 'http://localhost:3000';
}

function createWindow() {
  const targetOrigin = resolveTargetOrigin();

  const mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 620,
    title: 'PHYSICS ARENA',
    backgroundColor: '#050816',
    contentProtection: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        void shell.openExternal(parsed.toString());
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl);
      if (parsed.origin !== targetOrigin) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });

  void mainWindow.loadURL(targetOrigin);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
