import React, { useEffect, useState } from 'react';
import {
  Server,
  HardDrive,
  Receipt,
  Bookmark,
  Sparkles,
  ChevronRight,
  Activity,
  Cpu,
} from 'lucide-react';
import { api } from '../api/client';
import type { DashboardData, PageTab } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';

interface DashboardPageProps {
  onNavigate: (tab: PageTab) => void;
  onDataChanged: () => void;
}

function formatCapacity(gb: number): string {
  if (gb >= 1000) {
    const tb = gb / 1000;
    return `${tb >= 10 ? tb.toFixed(1) : tb.toFixed(2).replace(/\.00$/, '')} TB`;
  }
  return `${Math.round(gb)} GB`;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate, onDataChanged }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const { formatCurrency, getOptionColor } = useSettings();
  const { showToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      const res = await api.seedSampleData();
      if (res.inserted) {
        showToast('Sample homelab loaded');
        onDataChanged();
        await load();
      } else {
        showToast('Database already has nodes', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to seed data', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const isEmpty =
    data &&
    data.nodes.total === 0 &&
    data.storage.total_drives === 0 &&
    data.financials.total_items === 0 &&
    data.wishlist.total === 0;

  return (
    <div className="pb-24 md:pb-10">
      <PageHeader
        title="Overview"
        subtitle="Your homelab hardware, storage health, spend, and upgrade roadmap at a glance."
      />

      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 pt-6 space-y-6">
        {loading && !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="ios-card h-32 animate-pulse bg-ios-surface" />
            ))}
          </div>
        ) : data ? (
          <>
            {isEmpty && (
              <div className="ios-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-ios-blue/30 bg-gradient-to-r from-ios-blue/5 to-ios-indigo/5">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white shadow-ios-sm">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-[17px] font-semibold text-ios-label">Welcome to Hardware Tracker</h3>
                    <p className="text-[14px] text-ios-secondary mt-0.5">
                      Start from scratch or load a sample homelab (with an HP EliteDesk 800 G4 SFF, TrueNAS Vault,
                      SMART drive snapshot, and wishlist) to explore.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleLoadSample}
                  className="shrink-0 rounded-full bg-ios-blue px-4 py-2 text-[14px] font-semibold text-white shadow-ios-sm hover:opacity-90 disabled:opacity-50 ios-press"
                >
                  {seeding ? 'Loading…' : 'Load Sample Homelab'}
                </button>
              </div>
            )}

            {/* KPI Widgets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => onNavigate('hardware')}
                className="ios-card p-5 text-left hover:border-ios-blue/40 transition-colors ios-press"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ios-green/15 text-ios-green">
                    <Server className="h-5 w-5" />
                  </span>
                  <ChevronRight className="h-4 w-4 text-ios-tertiary" />
                </div>
                <div className="mt-3 text-[28px] font-bold tracking-tight tabular-nums text-ios-label">
                  {data.nodes.active}
                  <span className="text-[15px] font-medium text-ios-secondary ml-1.5">
                    / {data.nodes.total} nodes
                  </span>
                </div>
                <div className="text-[13px] text-ios-secondary mt-0.5">
                  {data.nodes.components} tracked components
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('drives')}
                className="ios-card p-5 text-left hover:border-ios-purple/40 transition-colors ios-press"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ios-purple/15 text-ios-purple">
                    <HardDrive className="h-5 w-5" />
                  </span>
                  <ChevronRight className="h-4 w-4 text-ios-tertiary" />
                </div>
                <div className="mt-3 text-[28px] font-bold tracking-tight tabular-nums text-ios-label">
                  {formatCapacity(data.storage.total_capacity_gb)}
                </div>
                <div className="text-[13px] text-ios-secondary mt-0.5">
                  {data.storage.total_drives} drives ({data.storage.in_use} in use, {data.storage.spare} spare)
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="ios-card p-5 text-left hover:border-ios-orange/40 transition-colors ios-press"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ios-orange/15 text-ios-orange">
                    <Receipt className="h-5 w-5" />
                  </span>
                  <ChevronRight className="h-4 w-4 text-ios-tertiary" />
                </div>
                <div className="mt-3 text-[28px] font-bold tracking-tight tabular-nums text-ios-label">
                  {formatCurrency(data.financials.net_cost)}
                </div>
                <div className="text-[13px] text-ios-secondary mt-0.5">
                  Net spend ({formatCurrency(data.financials.total_spent)} spent · {formatCurrency(data.financials.total_sold)} sold)
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('wishlist')}
                className="ios-card p-5 text-left hover:border-ios-pink/40 transition-colors ios-press"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-ios-pink/15 text-ios-pink">
                    <Bookmark className="h-5 w-5" />
                  </span>
                  <ChevronRight className="h-4 w-4 text-ios-tertiary" />
                </div>
                <div className="mt-3 text-[28px] font-bold tracking-tight tabular-nums text-ios-label">
                  {formatCurrency(data.wishlist.active_budget)}
                </div>
                <div className="text-[13px] text-ios-secondary mt-0.5">
                  {data.wishlist.total} wishlist items ({data.wishlist.high_priority} high priority)
                </div>
              </button>
            </div>

            {/* Middle Row: Storage Breakdown + SMART Health */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="ios-card p-5 lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-ios-label">Storage Capacity by Type</h3>
                  <span className="text-[13px] font-medium text-ios-secondary tabular-nums">
                    {formatCapacity(data.storage.total_capacity_gb)} total
                  </span>
                </div>

                {data.storage.by_type.length === 0 ? (
                  <p className="text-[14px] text-ios-secondary py-6 text-center">
                    No drives added yet.
                  </p>
                ) : (
                  <>
                    {/* Segmented iOS storage bar (like iPhone Storage bar) */}
                    <div className="flex h-4 w-full overflow-hidden rounded-full bg-ios-fill gap-[2px]">
                      {data.storage.by_type.map((seg) => {
                        const pct =
                          data.storage.total_capacity_gb > 0
                            ? Math.max((seg.capacity_gb / data.storage.total_capacity_gb) * 100, 3)
                            : 0;
                        const color = getOptionColor('drive_type', seg.drive_type);
                        return (
                          <div
                            key={seg.drive_type}
                            style={{ width: `${pct}%`, backgroundColor: color }}
                            title={`${seg.drive_type}: ${formatCapacity(seg.capacity_gb)}`}
                          />
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                      {data.storage.by_type.map((seg) => {
                        const color = getOptionColor('drive_type', seg.drive_type);
                        return (
                          <div key={seg.drive_type} className="flex items-center gap-2.5">
                            <span
                              className="h-3 w-3 rounded-[4px] shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-ios-label truncate">
                                {seg.drive_type}
                              </div>
                              <div className="text-[12px] text-ios-secondary tabular-nums">
                                {formatCapacity(seg.capacity_gb)} · {seg.count} {seg.count === 1 ? 'drive' : 'drives'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="ios-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-ios-label">SMART Drive Health</h3>
                  <Activity className="h-4 w-4 text-ios-secondary" />
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: 'Healthy (PASSED)', count: data.storage.health.PASSED, color: '#34C759' },
                    { label: 'Warning', count: data.storage.health.WARNING, color: '#FF9500' },
                    { label: 'Failing', count: data.storage.health.FAILED, color: '#FF3B30' },
                    { label: 'No SMART Data', count: data.storage.health.UNKNOWN, color: '#8E8E93' },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-[12px] bg-ios-fill/70 px-3.5 py-2.5"
                    >
                      <span className="flex items-center gap-2.5 text-[14px] text-ios-label">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                        {row.label}
                      </span>
                      <span className="text-[15px] font-semibold tabular-nums text-ios-label">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Row: Active Nodes + Priority Wishlist */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="ios-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-ios-label">Active Nodes</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('hardware')}
                    className="text-[13px] font-medium text-ios-blue hover:underline"
                  >
                    View All
                  </button>
                </div>

                {data.recent.nodes.length === 0 ? (
                  <p className="text-[14px] text-ios-secondary py-4 text-center">No nodes added yet.</p>
                ) : (
                  <div className="divide-y divide-ios-separator">
                    {data.recent.nodes.map((node) => (
                      <div
                        key={node.id}
                        onClick={() => onNavigate('hardware')}
                        className="flex items-center justify-between py-2.5 cursor-pointer hover:opacity-80"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-ios-blue/10 text-ios-blue">
                            <Cpu className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-ios-label truncate">{node.name}</div>
                            <div className="text-[12px] text-ios-secondary truncate">
                              {[node.node_role, node.node_type, node.ip_address, node.os].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <IOSBadge
                            label={node.status}
                            color={getOptionColor('node_status', node.status)}
                            dot
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ios-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-ios-label">Top Wishlist Upgrades</h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('wishlist')}
                    className="text-[13px] font-medium text-ios-blue hover:underline"
                  >
                    View All
                  </button>
                </div>

                {data.recent.wishlist.length === 0 ? (
                  <p className="text-[14px] text-ios-secondary py-4 text-center">Wishlist is empty.</p>
                ) : (
                  <div className="divide-y divide-ios-separator">
                    {data.recent.wishlist.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => onNavigate('wishlist')}
                        className="flex items-center justify-between py-2.5 cursor-pointer hover:opacity-80"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="text-[14px] font-semibold text-ios-label truncate">{item.name}</div>
                          <div className="text-[12px] text-ios-secondary truncate">
                            {[item.role, item.brand, item.model].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <IOSBadge
                            label={item.priority}
                            color={
                              item.priority === 'High'
                                ? '#FF3B30'
                                : item.priority === 'Medium'
                                ? '#FF9500'
                                : '#8E8E93'
                            }
                          />
                          <span className="text-[14px] font-semibold tabular-nums text-ios-label">
                            {formatCurrency(item.estimated_cost)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};
