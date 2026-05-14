export interface ElectronAPI {
  // App
  getVersion: () => Promise<string>;

  // Config
  configLoad: () => Promise<{ clientId?: string; clientSecret?: string; liveshellIp?: string; fixedStreamId?: string }>;
  configSave: (data: { clientId?: string; clientSecret?: string; liveshellIp?: string; fixedStreamId?: string }) => Promise<{ success: boolean }>;

  // YouTube
  youtubeLogin: () => Promise<{ success: boolean; hasRefreshToken: boolean }>;
  youtubeIsAuthenticated: () => Promise<boolean>;
  youtubeCreateBroadcast: (args: {
    title: string;
    description: string;
    privacyStatus: 'public' | 'unlisted' | 'private';
  }) => Promise<{
    broadcastId: string;
    streamId: string;
    watchUrl: string;
    rtmpUrl: string;
    streamKey: string;
  }>;
  youtubeEndBroadcast: (broadcastId: string) => Promise<{ success: boolean }>;
  youtubeListStreams: () => Promise<Array<{ id: string; title: string; streamKey: string }>>;

  // LiveShell W
  liveshellUpdateSettings: (ipAddress: string, rtmpUrl: string, streamKey: string) => Promise<{ success: boolean; result?: any; error?: string }>;
  liveshellSetOutput: (ipAddress: string) => Promise<{ success: boolean; result?: any; error?: string }>;
  liveshellStartStreaming: (ipAddress: string) => Promise<{ success: boolean; result?: any; error?: string }>;
  liveshellStopStreaming: (ipAddress: string) => Promise<{ success: boolean; result?: any; error?: string }>;
  liveshellCheckStatus: (ipAddress: string) => Promise<{ online: boolean; streaming?: boolean; rawData?: string; reason?: 'unreachable' | 'api_disabled' }>;
  liveshellGetSettings: (ipAddress: string, expectedStrings?: string[]) => Promise<{ success: boolean; verified?: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
