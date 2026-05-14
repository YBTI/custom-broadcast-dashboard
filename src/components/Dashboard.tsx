import { useState, useEffect, useCallback } from 'react';
import { Play, Square, ShieldAlert, Loader2 } from 'lucide-react';

interface StatusBarProps {
  label: string;
  status: 'ok' | 'warn' | 'err' | 'loading';
  text: string;
}

function StatusBar({ label, status, text }: StatusBarProps) {
  const colors = {
    ok: 'text-green-400',
    warn: 'text-yellow-400',
    err: 'text-red-400',
    loading: 'text-neutral-400',
  };
  const dotColors = {
    ok: 'bg-green-400 shadow-green-400/50',
    warn: 'bg-yellow-400 shadow-yellow-400/50',
    err: 'bg-red-400',
    loading: 'bg-neutral-500',
  };
  return (
    <div className="flex justify-between items-center bg-neutral-900/70 px-3 py-2.5 rounded-lg border border-neutral-800">
      <span className="text-neutral-400 text-xs font-medium">{label}</span>
      <div className={`flex items-center gap-1.5 ${colors[status]}`}>
        <div className={`w-1.5 h-1.5 rounded-full shadow-sm ${dotColors[status]} ${status === 'ok' ? 'animate-pulse' : ''}`} />
        <span className="text-xs font-medium">{text}</span>
      </div>
    </div>
  );
}

export function Dashboard() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [privacyStatus, setPrivacyStatus] = useState<'public' | 'unlisted' | 'private'>('unlisted');

  type StreamState = 'IDLE' | 'PREPARING' | 'READY' | 'LIVE';
  const [streamState, setStreamState] = useState<StreamState>('IDLE');
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentBroadcastId, setCurrentBroadcastId] = useState<string | null>(null);
  const [liveshellIp, setLiveshellIp] = useState('');

  const [ytStatus, setYtStatus] = useState<'ok' | 'warn' | 'err' | 'loading'>('loading');
  const [ytText, setYtText] = useState('確認中...');
  const [lsStatus, setLsStatus] = useState<'warn' | 'ok' | 'err' | 'loading'>('loading');
  const [lsText, setLsText] = useState('確認中...');

  const [log, setLog] = useState<{ type: 'info' | 'err'; text: string }[]>([]);

  const addLog = (type: 'info' | 'err', text: string) => {
    setLog(prev => [...prev.slice(-19), { type, text }]);
  };

  const checkStatuses = useCallback(async () => {
    try {
      const config = await window.electronAPI.configLoad();
      setLiveshellIp(config.liveshellIp || '');

      const authed = await window.electronAPI.youtubeIsAuthenticated();
      setYtStatus(authed ? 'ok' : 'warn');
      setYtText(authed ? '認証済み' : '未ログイン');

      if (config.liveshellIp) {
        const lsRes = await window.electronAPI.liveshellCheckStatus(config.liveshellIp);
        setLsStatus(lsRes.online ? 'ok' : 'err');
        
        if (lsRes.online) {
          setLsText(lsRes.streaming ? '配信中' : 'オンライン');
          
          // 自動連動 (Start Only)
          if (lsRes.streaming && streamState !== 'LIVE') {
            setStreamState('LIVE');
            addLog('info', '📣 LiveShell W の配信開始を検知しました。');
          }
          // Note: Automatic stop detection removed to prevent false positives
        } else if (lsRes.reason === 'api_disabled') {
          setLsText('API未有効');
        } else {
          setLsText('オフライン');
        }
      } else {
        setLsStatus('warn');
        setLsText('IP未設定');
      }
    } catch {
      setYtStatus('err'); setYtText('エラー');
      setLsStatus('err'); setLsText('エラー');
    }
  }, [streamState, addLog]);

  useEffect(() => {
    checkStatuses();
    const id = setInterval(checkStatuses, 10000); // 10秒に短縮
    return () => clearInterval(id);
  }, [checkStatuses]);

  /**
   * フェーズ1: 配信準備 (YouTube枠作成 + LiveShell設定)
   */
  const handlePrepareStream = async () => {
    if (!title.trim()) return;
    setIsProcessing(true);
    setStreamState('PREPARING');
    addLog('info', '【準備開始】YouTube配信枠を作成しています...');
    
    try {
      // 1. YouTube認証確認
      const authed = await window.electronAPI.youtubeIsAuthenticated();
      if (!authed) throw new Error('YouTube未認証です。');

      // 2. Broadcast 作成 & 固定ストリームへの紐付け
      const broadcast = await window.electronAPI.youtubeCreateBroadcast({
        title: title.trim(),
        description: description.trim(),
        privacyStatus,
      });
      addLog('info', `YouTube枠作成 & 固定ストリーム紐付け完了 (ID: ${broadcast.broadcastId})`);
      addLog('info', `📺 視聴URL: ${broadcast.watchUrl}`);

      setCurrentBroadcastId(broadcast.broadcastId);
      
      // LiveShell W の出力先を確定させる
      if (liveshellIp) {
        addLog('info', 'LiveShell W の出力先を有効化しています...');
        await window.electronAPI.liveshellSetOutput(liveshellIp);
      }

      setStreamState('READY');
      addLog('info', '✅ 準備完了。「配信開始」ボタンを押してください。');
      
    } catch (e: any) {
      setStreamState('IDLE');
      addLog('err', `❌ 準備エラー: ${e.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  /**
   * フェーズ2: 配信開始 (LiveShell W 起動)
   */
  const handleBeginStreaming = async () => {
    if (!liveshellIp || streamState !== 'READY') return;
    setIsProcessing(true);
    addLog('info', '【配信開始】LiveShell W を起動しています(Start All)...');
    
    try {
      // 念のため再度出力を設定してから開始
      await window.electronAPI.liveshellSetOutput(liveshellIp);
      await new Promise(r => setTimeout(r, 500));
      
      const res = await window.electronAPI.liveshellStartStreaming(liveshellIp);
      if (!res.success) {
        throw new Error(res.error || 'LiveShellの起動に失敗しました。');
      }
      setStreamState('LIVE');
      addLog('info', '✅ LIVE配信を開始しました！');
      checkStatuses();
    } catch (e: any) {
      addLog('err', `❌ 開始エラー: ${e.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStopStream = async () => {
    setIsProcessing(true);
    addLog('info', '【配信終了】処理中...');
    try {
      if (liveshellIp) {
        addLog('info', 'LiveShell W を停止中(Stop All)...');
        const res = await window.electronAPI.liveshellStopStreaming(liveshellIp);
        if (!res.success) {
           addLog('err', `⚠️ LiveShellの停止に失敗しました: ${res.error}`);
        }
      }
      if (currentBroadcastId) {
        addLog('info', 'YouTube配信を終了中...');
        await window.electronAPI.youtubeEndBroadcast(currentBroadcastId);
      }
      setStreamState('IDLE');
      setCurrentBroadcastId(null);
      addLog('info', '✅ 配信を正常に終了しました。');
      checkStatuses();
    } catch (e: any) {
      addLog('err', `❌ 終了エラー: ${e.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const inputCls = "w-full bg-neutral-900 border border-neutral-700 rounded-lg px-4 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all disabled:opacity-50";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      {/* Left Column: Broadcast Settings */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-neutral-800 rounded-xl p-6 border border-neutral-700 shadow-xl">
          <h2 className="text-xl font-bold mb-5 text-white border-b border-neutral-700 pb-4">📡 配信設定</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-1">配信タイトル <span className="text-red-400">*</span></label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)}
                disabled={streamState !== 'IDLE' || isProcessing} className={inputCls} placeholder="My Awesome Live Stream" />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-1">説明文</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)}
                disabled={streamState !== 'IDLE' || isProcessing}
                className={`${inputCls} h-28 resize-none`}
                placeholder="配信の概要やルールを記入してください..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-1">公開設定</label>
              <select value={privacyStatus} onChange={e => setPrivacyStatus(e.target.value as any)}
                disabled={streamState !== 'IDLE' || isProcessing}
                className={`${inputCls} appearance-none cursor-pointer`}>
                <option value="public">公開 (Public)</option>
                <option value="unlisted">限定公開 (Unlisted)</option>
                <option value="private">非公開 (Private)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Log */}
        <div className="bg-neutral-900 rounded-xl p-4 border border-neutral-800 shadow-inner">
          <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">実行ログ</h3>
          <div className="space-y-1 max-h-48 overflow-y-auto font-mono text-xs">
            {log.length === 0
              ? <p className="text-neutral-600">ログはまだありません</p>
              : log.map((l, i) => (
                <p key={i} className={l.type === 'err' ? 'text-red-400' : 'text-neutral-300'}>{l.text}</p>
              ))
            }
          </div>
        </div>
      </div>

      {/* Right Column: Status & Controls */}
      <div className="space-y-6">
        {/* Status */}
        <div className="bg-neutral-800 rounded-xl p-5 border border-neutral-700 shadow-xl">
          <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">接続状態</h2>
          <div className="space-y-2">
            <StatusBar label="YouTube API" status={ytStatus} text={ytText} />
            <StatusBar label="LiveShell W" status={lsStatus} text={lsText} />
          </div>
          {streamState === 'LIVE' && (
            <div className="mt-3 flex items-center gap-2 bg-red-900/30 border border-red-600/40 rounded-lg px-3 py-2">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-red-300 text-xs font-bold">LIVE 配信中</span>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="bg-neutral-800 rounded-xl p-5 border border-neutral-700 shadow-xl">
          <h2 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-4">配信コントロール</h2>

          {streamState === 'IDLE' && (
            <button onClick={handlePrepareStream}
              disabled={isProcessing || !title.trim()}
              className="w-full bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 text-white font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-neutral-600/30">
              <Play className="w-5 h-5" /> 配信準備を開始
            </button>
          )}

          {streamState === 'PREPARING' && (
            <div className="w-full bg-blue-900/20 border border-blue-600/40 text-blue-300 font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2 animate-pulse">
              <Loader2 className="w-5 h-5 animate-spin" /> 準備中...
            </div>
          )}

          {streamState === 'READY' && (
            <button onClick={handleBeginStreaming}
              disabled={isProcessing}
              className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-blue-600/30 border-2 border-white/20">
              <Play className="w-5 h-5 fill-current" /> 配信を開始する
            </button>
          )}

          {streamState === 'LIVE' && (
            <div className="space-y-3">
              <div className="bg-red-900/20 border border-red-600/40 rounded-lg p-3 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p className="text-red-200/80 text-xs leading-snug">現在ライブ配信中です。終了ボタンを押すとYouTubeとLiveShell W の両方が停止します。</p>
              </div>
              <button onClick={handleStopStream} disabled={isProcessing}
                className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-red-600/30">
                {isProcessing
                  ? <><Loader2 className="w-5 h-5 animate-spin" /> 終了中...</>
                  : <><Square className="w-5 h-5 fill-current" /> 配信を終了</>}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
