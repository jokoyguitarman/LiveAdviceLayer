const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources'),

  transcribeAudio: (audioBuffer) =>
    ipcRenderer.invoke('transcribe-audio', audioBuffer),

  getAdvice: (transcript, context) =>
    ipcRenderer.invoke('get-advice', transcript, context),

  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  togglePin: (pinned) => ipcRenderer.send('window-toggle-pin', pinned),

  saveSessionLog: (filename, content) =>
    ipcRenderer.invoke('save-session-log', filename, content),
  exportSession: (content) =>
    ipcRenderer.invoke('export-session', content),
  openSessionsFolder: () =>
    ipcRenderer.invoke('open-sessions-folder'),
});
