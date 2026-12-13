const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eyeDesktop', {
  isDesktop: true,
  platform: process.platform,
  readStorageSync: (key) => ipcRenderer.sendSync('eye:storage-read', String(key)),
  writeStorageSync: (key, value) => ipcRenderer.sendSync('eye:storage-write', String(key), String(value)),
  removeStorageSync: (key) => ipcRenderer.sendSync('eye:storage-remove', String(key)),
  isFullscreenSync: () => Boolean(ipcRenderer.sendSync('eye:is-fullscreen')),
  toggleFullscreen: () => ipcRenderer.send('eye:toggle-fullscreen'),
  quitApp: () => ipcRenderer.send('eye:quit'),
});
