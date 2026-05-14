import { ipcMain, shell, BrowserWindow } from 'electron';
import { google } from 'googleapis';
import * as http from 'http';
import * as url from 'url';
import path from 'path';
import fs from 'fs';

// === Hardcoded YouTube Credentials ===
// 開発者の方は、Google Cloud Consoleで作成した認証情報を入力してください。
// GitHubにプッシュする際は、これらの値を空にするか環境変数を使用してください。
const CLIENT_ID = '';
const CLIENT_SECRET = '';
const REDIRECT_URI = 'http://localhost:3999'; // Google Cloud usually allows any localhost port for Desktop apps

// === Types ===
interface StoredTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  expiry_date?: number | null;
}

// === Token Storage ===
const TOKEN_FILE = path.join(
  process.env.APPDATA || process.env.HOME || '.',
  '.custom-broadcast-dashboard',
  'tokens.json'
);

function saveTokens(tokens: StoredTokens) {
  const dir = path.dirname(TOKEN_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify(tokens));
}

function loadTokens(): StoredTokens | null {
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf-8'));
    }
  } catch {
    // ignore
  }
  return null;
}

// === OAuth2 Client factory ===
function createOAuth2Client() {
  const config = loadConfig();
  const clientId = config.clientId || CLIENT_ID;
  const clientSecret = config.clientSecret || CLIENT_SECRET;
  
  return new google.auth.OAuth2(
    clientId,
    clientSecret,
    REDIRECT_URI
  );
}

// === OAuth2 Login Flow ===
async function performLogin(): Promise<StoredTokens> {
  const oAuth2Client = createOAuth2Client();
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline', // Ensures we receive a refresh_token
    prompt: 'consent',      // Forces Google to return a new refresh_token even if previously authorized
    scope: [
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/youtube.force-ssl',
    ],
  });

  // Open the auth URL in the user's browser
  shell.openExternal(authUrl);

  // Listen for the redirect on a local HTTP server
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      // Allow exact match or `/oauth2callback` just in case
      try {
        const reqUrl = req.url || '';
        const params = new url.URL(reqUrl, `http://localhost:3999`).searchParams;
        const code = params.get('code');
        
        if (!code) {
          // Ignore requests like favicon
          if (reqUrl !== '/' && !reqUrl.includes('code=')) return;
          res.end('<html><body><h1>Invalid request. No OAuth code received.</h1></body></html>');
          return;
        }

        res.end('<html><body><h1>認証が完了しました。このウィンドウを閉じてください。</h1></body></html>');
        server.close();

        const { tokens } = await oAuth2Client.getToken(code);
        oAuth2Client.setCredentials(tokens);
        // Save both access token and refresh token (refresh token is sent only on initial consent)
        saveTokens(tokens as StoredTokens);
        resolve(tokens as StoredTokens);
      } catch (err) {
        server.close();
        reject(err);
      }
    });
    server.listen(3999, 'localhost');
    setTimeout(() => {
      server.close();
      reject(new Error('OAuth2 login timed out (5 min). Please try again.'));
    }, 5 * 60 * 1000);
  });
}

// === YouTube API helpers ===
async function getYouTubeClient() {
  const oAuth2Client = createOAuth2Client();
  const tokens = loadTokens();
  if (!tokens || !tokens.access_token) {
    throw new Error('Not authenticated. Please log in first.');
  }

  oAuth2Client.setCredentials(tokens);

  // setCredentials handles token refresh internally if refresh_token is present,
  // but we can proactively refresh and save if auto-refresh triggers.
  oAuth2Client.on('tokens', (newTokens) => {
    // Merge new tokens with existing refresh token if not provided in new payload
    const updatedTokens = {
      ...tokens,
      ...newTokens,
      refresh_token: newTokens.refresh_token || tokens.refresh_token
    };
    saveTokens(updatedTokens);
  });

  return google.youtube({ version: 'v3', auth: oAuth2Client });
}

async function createBroadcast(
  youtube: ReturnType<typeof google.youtube>,
  title: string,
  description: string,
  privacyStatus: 'public' | 'unlisted' | 'private',
  scheduledStartTime: string
) {
  const res = await youtube.liveBroadcasts.insert({
    part: ['snippet', 'status', 'contentDetails'],
    requestBody: {
      snippet: {
        title,
        description,
        scheduledStartTime,
      },
      status: { privacyStatus },
      contentDetails: {
        enableAutoStart: true,
        enableAutoStop: true,
        monitorStream: {
          enableMonitorStream: false,
        },
      },
    },
  });
  return res.data;
}

async function createStream(youtube: ReturnType<typeof google.youtube>, title: string) {
  const res = await youtube.liveStreams.insert({
    part: ['snippet', 'cdn'],
    requestBody: {
      snippet: { title: `${title} - Stream` },
      cdn: {
        frameRate: 'variable',
        ingestionType: 'rtmp',
        resolution: 'variable',
      },
    },
  });
  return res.data;
}

async function bindBroadcast(
  youtube: ReturnType<typeof google.youtube>,
  broadcastId: string,
  streamId: string
) {
  const res = await youtube.liveBroadcasts.bind({
    id: broadcastId,
    part: ['id', 'snippet'],
    streamId,
  });
  return res.data;
}

async function endBroadcast(youtube: ReturnType<typeof google.youtube>, broadcastId: string) {
  // Transition to testing first, then complete
  try {
    await youtube.liveBroadcasts.transition({
      broadcastStatus: 'complete',
      id: broadcastId,
      part: ['id', 'status'],
    });
  } catch (err: any) {
    // If already in complete state or transition is not possible, ignore
    const msg = err?.message?.toLowerCase() || '';
    const status = err?.status || err?.code;
    if (msg.includes('redundanttransition') || msg.includes('invalidtransition') || status === 403) {
      console.log(`[YouTube] Broadcast already completed or transition invalid (likely never went live). Skipping error.`);
      return;
    }
    throw err;
  }
}

// === Config file path for credentials ===
const CONFIG_FILE = path.join(
  process.env.APPDATA || process.env.HOME || '.',
  '.custom-broadcast-dashboard',
  'config.json'
);

function loadConfig(): { clientId?: string; clientSecret?: string; liveshellIp?: string; fixedStreamId?: string } {
  try {
    if (fs.existsSync(CONFIG_FILE)) return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
  } catch { /* ignore */ }
  return {};
}

function saveConfig(data: object) {
  const dir = path.dirname(CONFIG_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const existing = loadConfig();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...existing, ...data }));
}

async function updateBroadcast(
  youtube: ReturnType<typeof google.youtube>,
  broadcastId: string,
  title: string,
  description: string
) {
  // We need to fetch current broadcast to preserve other fields
  const current = await youtube.liveBroadcasts.list({
    id: [broadcastId],
    part: ['snippet', 'status', 'contentDetails'],
  });
  const snippet = current.data.items?.[0]?.snippet;
  if (!snippet) throw new Error('Broadcast not found.');

  const res = await youtube.liveBroadcasts.update({
    part: ['snippet'],
    requestBody: {
      id: broadcastId,
      snippet: {
        ...snippet,
        title,
        description,
      },
    },
  });
  return res.data;
}

// === IPC Handlers ===

ipcMain.handle('config:load', async () => {
  return loadConfig();
});

ipcMain.handle('config:save', async (_, data: object) => {
  saveConfig(data);
  return { success: true };
});

ipcMain.handle('youtube:login', async () => {
  const tokens = await performLogin();
  return { success: true, hasRefreshToken: !!tokens.refresh_token };
});

ipcMain.handle('youtube:is-authenticated', async () => {
  const tokens = loadTokens();
  return !!tokens?.access_token;
});

ipcMain.handle('youtube:create-broadcast', async (_, args: {
  title: string;
  description: string;
  privacyStatus: 'public' | 'unlisted' | 'private';
}) => {
  const youtube = await getYouTubeClient();
  const config = loadConfig();
  const scheduledStartTime = new Date(Date.now() + 60 * 1000).toISOString(); 

  // check if a fixed stream ID is set
  let streamId = config.fixedStreamId;
  
  // 1. Try to find the broadcast currently bound to the stream (if streamId is known)
  // or just the most recent upcoming/active one.
  console.log('[YouTube API] Searching for existing broadcast to update...');
  let broadcastToUpdate = null;

  try {
    const activeList = await youtube.liveBroadcasts.list({
      part: ['id', 'snippet', 'contentDetails', 'status'],
      broadcastStatus: 'active',
      maxResults: 5,
    });
    const upcomingList = await youtube.liveBroadcasts.list({
      part: ['id', 'snippet', 'contentDetails', 'status'],
      broadcastStatus: 'upcoming',
      maxResults: 5,
    });

    const broadcasts = [...(activeList.data.items || []), ...(upcomingList.data.items || [])];
    
    if (streamId) {
      // Find one bound to our fixed stream
      broadcastToUpdate = broadcasts.find(b => b.contentDetails?.boundStreamId === streamId);
    }
    
    // If none bound to stream specifically, just pick the first one (most plausible target)
    if (!broadcastToUpdate) {
      broadcastToUpdate = broadcasts[0];
    }
  } catch (err) {
    console.warn('[YouTube API] Error listing broadcasts:', err);
  }

  let broadcastId = '';
  if (broadcastToUpdate) {
    broadcastId = broadcastToUpdate.id!;
    console.log(`[YouTube API] Found existing broadcast: ${broadcastId} ("${broadcastToUpdate.snippet?.title}"). Updating title...`);
    await updateBroadcast(youtube, broadcastId, args.title, args.description);
  } else {
    console.log('[YouTube API] No existing broadcast found to update. Creating new one...');
    const newBroadcast = await createBroadcast(youtube, args.title, args.description, args.privacyStatus, scheduledStartTime);
    broadcastId = newBroadcast.id!;
  }
  
  // 2. Resolve Stream ID for binding (if not fixed)
  if (!streamId) {
    console.log('[YouTube API] No fixed stream ID in config. Listing streams to auto-pick...');
    const streamList = await youtube.liveStreams.list({
      part: ['id', 'snippet'],
      mine: true,
    });
    const streams = streamList.data.items || [];
    if (streams.length === 0) {
      throw new Error('利用可能なストリームが見つかりません。YouTube Studioで一度ストリームをセットアップしてください。');
    }
    streamId = streams[0].id!;
  }

  // 3. Ensure it's bound
  console.log(`[YouTube API] Finalizing binding: ${broadcastId} -> ${streamId}`);
  try {
    await bindBroadcast(youtube, broadcastId, streamId);
  } catch (err: any) {
    // Redundant binding is fine
    console.log(`[YouTube API] Binding info (likely already bound): ${err.message}`);
  }

  return {
    broadcastId: broadcastId,
    streamId: streamId,
    watchUrl: `https://www.youtube.com/watch?v=${broadcastId}`,
    rtmpUrl: '', 
    streamKey: '',
  };
});

ipcMain.handle('youtube:end-broadcast', async (_, broadcastId: string) => {
  const youtube = await getYouTubeClient();
  await endBroadcast(youtube, broadcastId);
  return { success: true };
});

ipcMain.handle('youtube:list-streams', async () => {
  const youtube = await getYouTubeClient();
  const res = await youtube.liveStreams.list({
    part: ['id', 'snippet', 'cdn'],
    mine: true,
  });
  return res.data.items?.map(s => ({
    id: s.id,
    title: s.snippet?.title,
    streamKey: s.cdn?.ingestionInfo?.streamName,
  })) || [];
});
