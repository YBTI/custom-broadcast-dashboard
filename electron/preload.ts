import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // App
  getVersion: () => ipcRenderer.invoke('app:get-version'),

  // Config
  configLoad: () => ipcRenderer.invoke('config:load'),
  configSave: (data: object) => ipcRenderer.invoke('config:save', data),

  // YouTube
  youtubeLogin: () => ipcRenderer.invoke('youtube:login'),
  youtubeIsAuthenticated: () => ipcRenderer.invoke('youtube:is-authenticated'),
  youtubeCreateBroadcast: (args: {
    title: string;
    description: string;
    privacyStatus: 'public' | 'unlisted' | 'private';
  }) => ipcRenderer.invoke('youtube:create-broadcast', args),
  youtubeEndBroadcast: (broadcastId: string) =>
    ipcRenderer.invoke('youtube:end-broadcast', broadcastId),

  // LiveShell W
  liveshellUpdateSettings: (ipAddress: string, rtmpUrl: string, streamKey: string) =>
    ipcRenderer.invoke('liveshell:update-settings', ipAddress, rtmpUrl, streamKey),
  liveshellSetOutput: (ipAddress: string) =>
    ipcRenderer.invoke('liveshell:set-output', ipAddress),
  liveshellStartStreaming: (ipAddress: string) =>
    ipcRenderer.invoke('liveshell:start-streaming', ipAddress),
  liveshellStopStreaming: (ipAddress: string) =>
    ipcRenderer.invoke('liveshell:stop-streaming', ipAddress),
  liveshellCheckStatus: (ipAddress: string) =>
    ipcRenderer.invoke('liveshell:check-status', ipAddress),
  liveshellGetSettings: (ipAddress: string) =>
    ipcRenderer.invoke('liveshell:get-settings', ipAddress),
});
