import { useState, useRef } from 'react';
import { Settings as SettingsIcon, Radio, Video, Globe } from 'lucide-react';
import { Settings } from './components/Settings';
import { Dashboard } from './components/Dashboard';
import { PierOnline } from './components/PierOnline';

// Pier Online タブを離れてからこの時間(分)を超えると再ロードする
const PIER_ONLINE_KEEPALIVE_MINUTES = 120;

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'pierOnline' | 'settings'>('dashboard');
  const [pierOnlineKey, setPierOnlineKey] = useState(0);
  const pierOnlineLeftAt = useRef<number | null>(null);

  const handleTabChange = (tab: typeof activeTab) => {
    // PierOnlineタブのkeep-aliveにたいしてタイムアウトを設定
    if (activeTab === 'pierOnline' && tab !== 'pierOnline') {
      pierOnlineLeftAt.current = Date.now();
    }
    if (tab === 'pierOnline' && activeTab !== 'pierOnline') {
      const left = pierOnlineLeftAt.current;
      if (left !== null) {
        const elapsed = Date.now() - left;
        if (elapsed > PIER_ONLINE_KEEPALIVE_MINUTES * 60 * 1000) {
          setPierOnlineKey(k => k + 1);
        }
      }
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 font-sans flex flex-col">
      {/* Header */}
      <header className="bg-neutral-950 border-b border-neutral-800 p-4 shrink-0">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="bg-red-600 p-2 rounded-lg">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Custom Broadcast Dashboard</h1>
          </div>
          <nav className="flex gap-2">
            <button
              onClick={() => handleTabChange('dashboard')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
              }`}
            >
              <Video className="w-4 h-4" />
              <span>Dashboard</span>
            </button>
            <button
              onClick={() => handleTabChange('pierOnline')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
                activeTab === 'pierOnline'
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Pier Online</span>
            </button>
            <button
              onClick={() => handleTabChange('settings')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
                activeTab === 'settings'
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
              }`}
            >
              <SettingsIcon className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto relative">
        {/* Pier Online: keep-alive のため常時レンダリング、CSS で表示切り替え */}
        <div className={`absolute inset-0 ${activeTab === 'pierOnline' ? 'block' : 'hidden'}`}>
          <PierOnline key={pierOnlineKey} />
        </div>
        <div className={`h-full p-6 ${activeTab !== 'pierOnline' ? 'block' : 'hidden'}`}>
          <div className="max-w-5xl mx-auto h-full">
            {activeTab === 'dashboard' && <Dashboard />}
            {activeTab === 'settings' && <Settings />}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
