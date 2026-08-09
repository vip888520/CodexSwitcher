'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveProvider: p => ipcRenderer.invoke('providers:save', p),
  deleteProvider: id => ipcRenderer.invoke('providers:delete', id),
  testProvider: p => ipcRenderer.invoke('providers:test', p),
  loadModels: p => ipcRenderer.invoke('providers:loadModels', p),
  activateProvider: id => ipcRenderer.invoke('providers:activate', id),
  backupNow: () => ipcRenderer.invoke('config:backupNow'),
  listBackups: () => ipcRenderer.invoke('config:listBackups'),
  restoreBackup: name => ipcRenderer.invoke('config:restoreBackup', name),
  saveSettings: s => ipcRenderer.invoke('settings:save', s),
  openPath: p => ipcRenderer.invoke('app:openPath', p),
  openExternal: u => ipcRenderer.invoke('app:openExternal', u)
});
