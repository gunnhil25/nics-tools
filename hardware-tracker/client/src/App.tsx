import React, { useCallback, useEffect, useState } from 'react';
import type { PageTab } from './types';
import { api } from './api/client';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { Sidebar } from './components/layout/Sidebar';
import { MobileTabBar } from './components/layout/MobileTabBar';
import { DashboardPage } from './pages/DashboardPage';
import { HardwarePage } from './pages/HardwarePage';
import { HistoryPage } from './pages/HistoryPage';
import { DrivesPage } from './pages/DrivesPage';
import { WishlistPage } from './pages/WishlistPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PageTab>('dashboard');
  const [counts, setCounts] = useState<Partial<Record<PageTab, number>>>({});
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(null);

  const refreshCounts = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setCounts({
        hardware: dash.nodes.total,
        history: dash.financials.total_items,
        drives: dash.storage.total_drives,
        wishlist: dash.wishlist.total,
      });
    } catch {
      // ignore initial count fetch error
    }
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  return (
    <div className="relative flex min-h-screen text-ios-label">
      {/* Sleek Ambient Aurora Backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ios-bg">
        <div className="aurora-orb-1 absolute -top-[18%] -left-[10%] h-[55vw] w-[55vw] max-h-[680px] max-w-[680px] rounded-full bg-gradient-to-br from-[#007AFF]/20 via-[#5856D6]/18 to-transparent blur-[110px] dark:from-[#0A84FF]/28 dark:via-[#5E5CE6]/24" />
        <div className="aurora-orb-2 absolute top-[18%] -right-[12%] h-[50vw] w-[50vw] max-h-[620px] max-w-[620px] rounded-full bg-gradient-to-bl from-[#AF52DE]/18 via-[#FF2D55]/12 to-transparent blur-[120px] dark:from-[#BF5AF2]/22 dark:via-[#5E5CE6]/18" />
        <div className="aurora-orb-3 absolute -bottom-[20%] left-[25%] h-[48vw] w-[48vw] max-h-[580px] max-w-[580px] rounded-full bg-gradient-to-tr from-[#30B0C7]/16 via-[#34C759]/12 to-transparent blur-[115px] dark:from-[#64D2FF]/18 dark:via-[#30D158]/14" />
      </div>

      <Sidebar activeTab={activeTab} onSelect={setActiveTab} counts={counts} />

      <main className="flex-1 min-w-0">
        <div key={activeTab} className="animate-ios-page">
          {activeTab === 'dashboard' && (
            <DashboardPage onNavigate={setActiveTab} onDataChanged={refreshCounts} />
          )}
          {activeTab === 'hardware' && (
            <HardwarePage
              onDataChanged={refreshCounts}
              highlightedNodeId={highlightedNodeId}
              onClearHighlight={() => setHighlightedNodeId(null)}
              onOpenHistory={() => setActiveTab('history')}
            />
          )}
          {activeTab === 'history' && (
            <HistoryPage
              onDataChanged={refreshCounts}
              onJumpToNode={(nodeId) => {
                setHighlightedNodeId(nodeId);
                setActiveTab('hardware');
              }}
              onJumpToDrives={() => setActiveTab('drives')}
            />
          )}
          {activeTab === 'drives' && (
            <DrivesPage onDataChanged={refreshCounts} onOpenHistory={() => setActiveTab('history')} />
          )}
          {activeTab === 'wishlist' && <WishlistPage onDataChanged={refreshCounts} />}
          {activeTab === 'settings' && <SettingsPage onDataChanged={refreshCounts} />}
        </div>
      </main>

      <MobileTabBar activeTab={activeTab} onSelect={setActiveTab} />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <SettingsProvider>
          <AppShell />
        </SettingsProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
