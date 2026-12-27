// The few things the page may ask of the app.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { open: () => ipcRenderer.invoke('open'), find: (code) => ipcRenderer.invoke('find', code), rooms: (key) => ipcRenderer.invoke('rooms', key), drop: (code) => ipcRenderer.invoke('drop', code), full: () => ipcRenderer.invoke('full'), quit: () => ipcRenderer.invoke('quit'), fresh: () => ipcRenderer.invoke('fresh'), renew: () => ipcRenderer.invoke('renew') });
