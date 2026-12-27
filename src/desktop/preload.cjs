// The few things the page may ask of the app.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { open: () => ipcRenderer.invoke('open'), find: (code) => ipcRenderer.invoke('find', code), quit: () => ipcRenderer.invoke('quit'), fresh: () => ipcRenderer.invoke('fresh'), renew: () => ipcRenderer.invoke('renew') });
