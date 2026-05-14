import { useState, useEffect } from 'react';
import { Save, Wifi, LogIn, CheckCircle2, AlertCircle } from 'lucide-react';

export function Settings() {
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [liveshellIp, setLiveshellIp] = useState('');
  const [fixedStreamId, setFixedStreamId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [liveshellStatus, setLiveshellStatus] = useState<'unknown' | 'online' | 'offline' | 'api_disabled'>('unknown');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [streams, setStreams] = useState<Array<{ id: string; title: string; streamKey: string }>>([]);
  const [isListingStreams, setIsListingStreams] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const config = await window.electronAPI.configLoad();
        if (config.clientId) setClientId(config.clientId);
        if (config.clientSecret) setClientSecret(config.clientSecret);
        if (config.liveshellIp) setLiveshellIp(config.liveshellIp);
        if (config.fixedStreamId) setFixedStreamId(config.fixedStreamId);
        const authed = await window.electronAPI.youtubeIsAuthenticated();
        setIsAuthenticated(authed);
      } catch (e) {
        console.error('Failed to load config:', e);
      }
    })();
  }, []);

  const handleSave = async () => {
    setIsSaving(true); setSaveMsg(null);
    try {
      await window.electronAPI.configSave({ clientId, clientSecret, liveshellIp, fixedStreamId });
      setSaveMsg({ type: 'ok', text: '設定を保存しました' });
    } catch (e: any) {
      setSaveMsg({ type: 'err', text: e.message || '保存に失敗しました' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true); setSaveMsg(null);
    try {
      await window.electronAPI.configSave({ clientId, clientSecret, liveshellIp, fixedStreamId });
      await window.electronAPI.youtubeLogin();
      setIsAuthenticated(true);
      setSaveMsg({ type: 'ok', text: 'YouTubeへのログインが完了しました' });
    } catch (e: any) {
      setSaveMsg({ type: 'err', text: e.message || 'ログインに失敗しました' });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const checkLiveshellStatus = async () => {
    if (!liveshellIp) return;
    setCheckingStatus(true);
    try {
      const res = await window.electronAPI.liveshellCheckStatus(liveshellIp);
      if (res.online) {
        setLiveshellStatus('online');
      } else if (res.reason === 'api_disabled') {
        setLiveshellStatus('api_disabled');
      } else {
        setLiveshellStatus('offline');
      }
    } catch {
      setLiveshellStatus('offline');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleListStreams = async () => {
    setIsListingStreams(true); setSaveMsg(null);
    try {
      const list = await window.electronAPI.youtubeListStreams();
      setStreams(list);
      if (list.length === 0) setSaveMsg({ type: 'err', text: '利用可能なストリームキーが見つかりませんでした' });
    } catch (e: any) {
      setSaveMsg({ type: 'err', text: e.message || '取得に失敗しました' });
    } finally {
      setIsListingStreams(false);
    }
  };

  const inputCls = "w-full bg-neutral-900 border border-neutral-700 rounded-lg px-4 py-2.5 text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* YouTube OAuth */}
      <div className="bg-neutral-800 rounded-xl p-6 border border-neutral-700 shadow-xl">
        <h2 className="text-lg font-bold mb-4 text-white flex items-center gap-2">
          <span className="text-red-500">▶</span> YouTube Data API v3 設定
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-1">Client ID</label>
            <input type="text" value={clientId} onChange={e => setClientId(e.target.value)}
              className={inputCls} placeholder="127458692500-..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-1">Client Secret</label>
            <input type="password" value={clientSecret} onChange={e => setClientSecret(e.target.value)}
              className={inputCls} placeholder="GOCSPX-..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-1">Fixed Stream ID (固定ストリームID)</label>
            <div className="flex gap-2">
              <input type="text" value={fixedStreamId} onChange={e => setFixedStreamId(e.target.value)}
                className={inputCls} placeholder="youtube-stream-id-..." />
              <button onClick={handleListStreams} disabled={isListingStreams || !isAuthenticated}
                className="bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 text-white text-xs font-medium px-3 py-2 rounded-lg transition-colors whitespace-nowrap">
                {isListingStreams ? '取得中...' : '一覧を取得'}
              </button>
            </div>
            <p className="text-[10px] text-neutral-500 mt-1">
              YouTube Studioで作成したストリームキーの「ストリームID」を入力してください。
            </p>
            
            {streams.length > 0 && (
              <div className="mt-3 bg-black/30 rounded-lg border border-neutral-700 overflow-hidden">
                <table className="w-full text-[10px] text-neutral-300">
                  <thead className="bg-neutral-800 text-neutral-500 border-b border-neutral-700">
                    <tr>
                      <th className="px-2 py-1 text-left">名称</th>
                      <th className="px-2 py-1 text-left">ストリームID (設定にコピー)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-700">
                    {streams.map(s => (
                      <tr key={s.id} className="hover:bg-neutral-700/50 cursor-pointer" onClick={() => setFixedStreamId(s.id)}>
                        <td className="px-2 py-1.5 truncate max-w-[120px]">{s.title}</td>
                        <td className="px-2 py-1.5 font-mono text-blue-400">{s.id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-sm">
              {isAuthenticated
                ? <><CheckCircle2 className="w-4 h-4 text-green-400" /><span className="text-green-400">認証済み</span></>
                : <><AlertCircle className="w-4 h-4 text-yellow-400" /><span className="text-yellow-400">未認証</span></>}
            </div>
            <button onClick={handleLogin} disabled={isLoggingIn}
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              <LogIn className="w-4 h-4" />
              {isLoggingIn ? '認証中...' : 'Googleでログイン'}
            </button>
          </div>
        </div>
      </div>

      {/* LiveShell W */}
      <div className="bg-neutral-800 rounded-xl p-6 border border-neutral-700 shadow-xl">
        <h2 className="text-lg font-bold mb-4 text-white flex items-center gap-2">
          <span className="text-blue-400">◈</span> LiveShell W 設定
        </h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-1">ローカルIPアドレス</label>
            <div className="flex gap-2">
              <input type="text" value={liveshellIp} onChange={e => setLiveshellIp(e.target.value)}
                className={inputCls} placeholder="192.168.1.100" />
              <button onClick={checkLiveshellStatus} disabled={checkingStatus || !liveshellIp}
                className="flex items-center gap-2 bg-neutral-700 hover:bg-neutral-600 disabled:opacity-50 text-white text-sm font-medium px-3 py-2 rounded-lg transition-colors whitespace-nowrap">
                <Wifi className="w-4 h-4" />
                {checkingStatus ? '確認中...' : '接続確認'}
              </button>
            </div>
            {liveshellStatus !== 'unknown' && (
              <div className={`flex items-center gap-2 mt-2 text-sm ${liveshellStatus === 'online' ? 'text-green-400' : (liveshellStatus === 'api_disabled' ? 'text-yellow-400' : 'text-red-400')}`}>
                <div className={`w-2 h-2 rounded-full ${liveshellStatus === 'online' ? 'bg-green-400' : (liveshellStatus === 'api_disabled' ? 'bg-yellow-400' : 'bg-red-400')}`} />
                {liveshellStatus === 'online' ? 'LiveShell W オンライン' : (liveshellStatus === 'api_disabled' ? 'API未有効（本体の設定を確認してください）' : 'LiveShell W オフライン / 接続不可')}
              </div>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            同一ネットワーク内のLiveShell WのIPアドレスを入力してください。<br />
            設定を反映するには送信側の「ローカルAPI」設定が有効である必要があります。
          </p>
        </div>
      </div>

      {/* Save */}
      {saveMsg && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg border ${saveMsg.type === 'ok' ? 'bg-green-900/30 border-green-700 text-green-300' : 'bg-red-900/30 border-red-700 text-red-300'}`}>
          {saveMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span className="text-sm">{saveMsg.text}</span>
        </div>
      )}
      <div className="flex justify-end">
        <button onClick={handleSave} disabled={isSaving}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium px-6 py-2.5 rounded-lg transition-colors">
          <Save className="w-4 h-4" />
          {isSaving ? '保存中...' : '設定を保存'}
        </button>
      </div>
    </div>
  );
}
