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
    <div className="flex min-h-screen bg-ios-bg text-ios-label">
      <Sidebar activeTab={activeTab} onSelect={setActiveTab} counts={counts} />

      <main className="flex-1 min-w-0">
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
