import { useState } from 'react';
import { Settings as SettingsIcon, Radio, Video } from 'lucide-react';
import { Settings } from './components/Settings';
import { Dashboard } from './components/Dashboard';

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'settings'>('dashboard');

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
              onClick={() => setActiveTab('dashboard')}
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
              onClick={() => setActiveTab('settings')}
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
      <main className="flex-1 overflow-auto p-6">
        <div className="max-w-5xl mx-auto h-full">
          {activeTab === 'dashboard' ? <Dashboard /> : <Settings />}
        </div>
      </main>
    </div>
  );
}

export default App;
