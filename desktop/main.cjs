const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

// Prevent Electron 35+ Windows DirectComposition (IDCompositionDevice4) GPU crashes (0xC0000005)
// on systems whose GPU driver or Windows build does not expose IDCompositionDevice4.
// Eye Destroyer renders a 640x360 pixel-art 2D canvas and runs smoothly at 60 FPS with this enabled.
if (!process.argv.includes('--enable-gpu')) {
  app.commandLine.appendSwitch('disable-direct-composition');
  app.commandLine.appendSwitch('disable-gpu-sandbox');
  if (process.platform === 'win32') {
    app.disableHardwareAcceleration();
  }
}

const SAVE_FILE_NAME = 'eye-destroyer-save.json';
let mainWindow = null;
let saveCache = null;

function getSavePath() {
  return path.join(app.getPath('userData'), SAVE_FILE_NAME);
}

function loadSaveStore() {
  if (saveCache !== null) return saveCache;
  try {
    const raw = fs.readFileSync(getSavePath(), 'utf8');
    const parsed = JSON.parse(raw);
    saveCache = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    saveCache = {};
  }
  return saveCache;
}

function flushSaveStore() {
  if (saveCache === null) return;
  const target = getSavePath();
  const tmp = `${target}.tmp`;
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(saveCache, null, 2), 'utf8');
    fs.renameSync(tmp, target);
  } catch (err) {
    console.error('[Eye Destroyer Desktop] Failed to persist save file:', err);
  }
}

function resolveDistIndex() {
  // Packaged inside asar/app folder -> ./dist/index.html; local dev -> ../dist/index.html
  const packagedPath = path.join(__dirname, 'dist', 'index.html');
  if (fs.existsSync(packagedPath)) return packagedPath;
  return path.join(__dirname, '..', 'dist', 'index.html');
}

function resolveAppIcon() {
  const candidates =
    process.platform === 'win32'
      ? [path.join(__dirname, 'assets', 'icon.ico'), path.join(__dirname, 'assets', 'icon.png')]
      : [path.join(__dirname, 'assets', 'icon.png'), path.join(__dirname, 'assets', 'icon.ico')];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 640,
    minHeight: 360,
    title: 'EYE DESTROYER',
    icon: resolveAppIcon(),
    backgroundColor: '#08050f',
    autoHideMenuBar: true,
    useContentSize: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Native Alt+Enter / F11 fullscreen shortcut
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown') {
      if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
        event.preventDefault();
        if (mainWindow) {
          mainWindow.setFullScreen(!mainWindow.isFullScreen());
        }
      }
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const devUrl = process.env.EYE_DESTROYER_DEV_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(resolveDistIndex());
  }
}

ipcMain.on('eye:storage-read', (event, key) => {
  const store = loadSaveStore();
  event.returnValue = typeof store[key] === 'string' ? store[key] : null;
});

ipcMain.on('eye:storage-write', (event, key, value) => {
  const store = loadSaveStore();
  store[String(key)] = String(value);
  flushSaveStore();
  event.returnValue = true;
});

ipcMain.on('eye:storage-remove', (event, key) => {
  const store = loadSaveStore();
  delete store[String(key)];
  flushSaveStore();
  event.returnValue = true;
});

ipcMain.on('eye:is-fullscreen', (event) => {
  event.returnValue = Boolean(mainWindow?.isFullScreen());
});

ipcMain.on('eye:toggle-fullscreen', () => {
  if (mainWindow) {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  }
});

ipcMain.on('eye:quit', () => {
  flushSaveStore();
  app.quit();
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  flushSaveStore();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
