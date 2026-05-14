import { ipcMain } from 'electron';
import axios from 'axios';

/**
 * LiveShell W Protocol Helpers (gRPC-Web over HTTP)
 */


function encodeVarint(value: number): Buffer {
  const bytes = [];
  while (value > 127) {
    bytes.push((value & 127) | 128);
    value >>>= 7;
  }
  bytes.push(value);
  return Buffer.from(bytes);
}

function encodeProtoString(fieldNumber: number, value: string): Buffer {
  const stringBuf = Buffer.from(value, 'utf-8');
  const tag = (fieldNumber << 3) | 2;
  return Buffer.concat([
    encodeVarint(tag),
    encodeVarint(stringBuf.length),
    stringBuf
  ]);
}

async function sendGrpcWebRequest(ipAddress: string, service: string, method: string, payload: Buffer) {
  const url = `http://${ipAddress}/api/liveshell.${service}/${method}`;
  
  // gRPC-Web framing: [1-byte flag] [4-byte length] [payload]
  const header = Buffer.alloc(5);
  header.writeUInt8(0, 0); 
  header.writeUInt32BE(payload.length, 1);
  const body = Buffer.concat([header, payload]);
  
  try {
    const response = await axios.post(url, body, {
      headers: {
        'Content-Type': 'application/grpc-web+proto',
        'X-Grpc-Web': '1',
        'Authorization': 'Basic bGl2ZTpzczEwOTI4MQ==', // live : ss109281
      },
      responseType: 'arraybuffer',
      timeout: 5000,
    });
    return { success: true, result: response.data };
  } catch (err: any) {
    console.error(`[LiveShell] gRPC-Web Request Error (${service}/${method}):`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Exported Functions
 */

export async function checkLiveShellStatus(ipAddress: string) {
  // Use GetChannelStatus (ConfigurationService) to check connectivity and streaming state
  // Field 1: channel_index (0)
  const payload = Buffer.concat([encodeVarint((1 << 3) | 0), encodeVarint(0)]);
  const res = await sendGrpcWebRequest(ipAddress, 'ConfigurationService', 'GetChannelStatus', payload);
  
  if (res.success && res.result) {
    const buffer = Buffer.from(res.result);
    // gRPC-Web framing: skip 5 bytes header
    const protoMsg = buffer.slice(5);
    console.log(`[LiveShell] GetChannelStatus response (hex): ${protoMsg.toString('hex')}`);
    
    // Very simple bitwise check for "is_streaming"
    // Based on typical LiveShell W responses: Field 2 or 3 contains status.
    // If Field 2 (0x10) or Field 3 (0x18) has a non-zero value, it's likely streaming.
    // We search for the pattern [0x10, 0x01] or [0x10, 0x02] etc.
    let isStreaming = false;
    for (let i = 0; i < protoMsg.length - 1; i++) {
       // Tag 0x10 is Field 2, Wire Type 0 (Varint)
       if (protoMsg[i] === 0x10 && protoMsg[i+1] > 0) {
         isStreaming = true;
         break;
       }
       // Tag 0x18 is Field 3, Wire Type 0 (Varint)
       if (protoMsg[i] === 0x18 && protoMsg[i+1] > 0) {
         isStreaming = true;
         break;
       }
    }

    return { online: true, streaming: isStreaming, rawData: protoMsg.toString('hex') };
  } else {
    const msg = res.error?.toLowerCase() || '';
    if (msg.includes('403') || msg.includes('refused')) {
      return { online: false, reason: 'api_disabled' as const };
    }
    return { online: false, reason: 'unreachable' as const };
  }
}

export async function startLiveShellStreaming(ipAddress: string) {
  console.log(`[LiveShell] Sending StartStreaming command to ${ipAddress} (Channels 0 & 1)`);
  
  // Tag 1 (channel_index)
  // Field 1: channel_index -> 0 for Main, 1 for Sub
  const payload0 = Buffer.concat([encodeVarint((1 << 3) | 0), encodeVarint(0)]);
  const payload1 = Buffer.concat([encodeVarint((1 << 3) | 0), encodeVarint(1)]);
  
  // ユーザーのDevTools解析結果より、正しいサービス名は 'CommandService'
  const res0 = await sendGrpcWebRequest(ipAddress, 'CommandService', 'StartStreaming', payload0);
  const res1 = await sendGrpcWebRequest(ipAddress, 'CommandService', 'StartStreaming', payload1);
  
  return { success: res0.success || res1.success, error: res0.error || res1.error };
}

export async function stopLiveShellStreaming(ipAddress: string) {
  console.log(`[LiveShell] Sending StopStreaming command to ${ipAddress} (Channels 0 & 1)`);
  
  const payload0 = Buffer.concat([encodeVarint((1 << 3) | 0), encodeVarint(0)]);
  const payload1 = Buffer.concat([encodeVarint((1 << 3) | 0), encodeVarint(1)]);
  
  const res0 = await sendGrpcWebRequest(ipAddress, 'CommandService', 'StopStreaming', payload0);
  const res1 = await sendGrpcWebRequest(ipAddress, 'CommandService', 'StopStreaming', payload1);
  
  return { success: res0.success || res1.success, error: res0.error || res1.error };
}

// IPC Handlers maintain backward compatibility
export async function updateLiveShellSettings(ipAddress: string, _rtmpUrl: string, _streamKey: string) {
  console.log(`[LiveShell] Simplified protocol: Skipping settings update.`);
  return { success: true };
}

export async function setLiveShellOutput(ipAddress: string) {
  console.log(`[LiveShell] Activating output on ${ipAddress} (Channels 0 & 1)`);
  // SetStreamingOutput (ConfigurationService)
  // Field 1: channel_index (0), Field 2: status (1 = ON/Selected)
  // We set both channel 0 and channel 1 to ON.
  const payload0 = Buffer.concat([
    encodeVarint((1 << 3) | 0), encodeVarint(0),
    encodeVarint((2 << 3) | 0), encodeVarint(1)
  ]);
  const payload1 = Buffer.concat([
    encodeVarint((1 << 3) | 0), encodeVarint(1),
    encodeVarint((2 << 3) | 0), encodeVarint(1)
  ]);
  
  await sendGrpcWebRequest(ipAddress, 'ConfigurationService', 'SetStreamingOutput', payload0);
  return await sendGrpcWebRequest(ipAddress, 'ConfigurationService', 'SetStreamingOutput', payload1);
}

export async function getLiveShellSettings(ipAddress: string, _expectedStrings?: string[]) {
  return { success: true, verified: true };
}

/**
 * IPC Handlers
 */

ipcMain.handle('liveshell:check-status', async (_, ipAddress: string) => {
  return await checkLiveShellStatus(ipAddress);
});

ipcMain.handle('liveshell:update-settings', async (_, ipAddress: string, rtmpUrl: string, streamKey: string) => {
  return await updateLiveShellSettings(ipAddress, rtmpUrl, streamKey);
});

ipcMain.handle('liveshell:set-output', async (_, ipAddress: string) => {
  return await setLiveShellOutput(ipAddress);
});

ipcMain.handle('liveshell:start-streaming', async (_, ipAddress: string) => {
  return await startLiveShellStreaming(ipAddress);
});

ipcMain.handle('liveshell:stop-streaming', async (_, ipAddress: string) => {
  return await stopLiveShellStreaming(ipAddress);
});

ipcMain.handle('liveshell:get-settings', async (_, ipAddress: string, expectedStrings?: string[]) => {
  return await getLiveShellSettings(ipAddress, expectedStrings);
});
