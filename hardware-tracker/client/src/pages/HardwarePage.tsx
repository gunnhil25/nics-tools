import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  Plus,
  Server,
  Trash2,
  ArrowUp,
  ArrowDown,
  MapPin,
  Network,
  Monitor,
  GripVertical,
  Receipt,
} from 'lucide-react';
import { api } from '../api/client';
import type { HardwareNode, NodeComponent, Transaction } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../contexts/ToastContext';
import { PageHeader } from '../components/layout/PageHeader';
import { IOSBadge } from '../components/ios/IOSBadge';
import { IOSConfirmDialog } from '../components/ios/IOSConfirmDialog';
import { IOSSelect } from '../components/ios/IOSSelect';
import { CreatableSelect } from '../components/ios/CreatableSelect';
import { NodeFormSheet } from '../components/hardware/NodeFormSheet';
import { ComponentFormSheet } from '../components/hardware/ComponentFormSheet';

interface HardwarePageProps {
  onDataChanged: () => void;
  highlightedNodeId?: string | null;
  onClearHighlight?: () => void;
  onOpenHistory?: () => void;
}

export const HardwarePage: React.FC<HardwarePageProps> = ({
  onDataChanged,
  highlightedNodeId,
  onClearHighlight,
  onOpenHistory,
}) => {
  const [nodes, setNodes] = useState<HardwareNode[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Quick-add inline component state per node
  const [quickAdd, setQuickAdd] = useState<Record<string, { category: string; model_spec: string; summary: string }>>({});

  // Drag-and-drop node reordering state
  const [dragReadyId, setDragReadyId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOverNodeId, setDragOverNodeId] = useState<string | null>(null);

  // Modals
  const [nodeSheetOpen, setNodeSheetOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<HardwareNode | null>(null);
  const [compSheetNode, setCompSheetNode] = useState<HardwareNode | null>(null);
  const [editingComp, setEditingComp] = useState<NodeComponent | null>(null);
  const [confirmDeleteNode, setConfirmDeleteNode] = useState<HardwareNode | null>(null);
  const [confirmDeleteComp, setConfirmDeleteComp] = useState<NodeComponent | null>(null);

  const { getOptionsForScope, getOptionColor, settings, formatCurrency } = useSettings();
  const { showToast } = useToast();
  const compact = settings.compact_tables === 'true';

  const loadNodes = async () => {
    setLoading(true);
    try {
      const [data, txList] = await Promise.all([api.getNodes(), api.getTransactions()]);
      setNodes(data);
      setTransactions(txList);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load nodes', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNodes();
  }, []);

  useEffect(() => {
    if (!highlightedNodeId || loading) return;
    const el = document.getElementById(`node-card-${highlightedNodeId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = setTimeout(() => {
      onClearHighlight?.();
    }, 2400);
    return () => clearTimeout(timer);
  }, [highlightedNodeId, loading, onClearHighlight]);

  const nodeTypes = getOptionsForScope('node_type');
  const nodeStatuses = getOptionsForScope('node_status');
  const componentCategories = getOptionsForScope('component_category');

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nodes.filter((n) => {
      if (typeFilter !== 'All' && n.node_type !== typeFilter) return false;
      if (statusFilter !== 'All' && n.status !== statusFilter) return false;
      if (!q) return true;

      const nodeMatch =
        n.name.toLowerCase().includes(q) ||
        n.node_role.toLowerCase().includes(q) ||
        n.ip_address.toLowerCase().includes(q) ||
        n.os.toLowerCase().includes(q) ||
        n.location.toLowerCase().includes(q) ||
        n.node_type.toLowerCase().includes(q);
      if (nodeMatch) return true;

      return n.components.some(
        (c) =>
          c.category.toLowerCase().includes(q) ||
          c.model_spec.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q)
      );
    });
  }, [nodes, search, typeFilter, statusFilter]);

  const handleSaveNode = async (payload: Partial<HardwareNode>) => {
    if (editingNode) {
      const updated = await api.updateNode(editingNode.id, payload);
      setNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      showToast('Node updated');
    } else {
      const created = await api.createNode(payload);
      setNodes((prev) => [...prev, created]);
      showToast('Node added');
    }
    onDataChanged();
  };

  const handleDeleteNode = async () => {
    if (!confirmDeleteNode) return;
    await api.deleteNode(confirmDeleteNode.id);
    setNodes((prev) => prev.filter((n) => n.id !== confirmDeleteNode.id));
    setConfirmDeleteNode(null);
    showToast('Node removed');
    onDataChanged();
  };

  const handleSaveComponent = async (
    payload: Partial<NodeComponent> & {
      linked_transaction_id?: string | null;
      linked_transaction_ids?: string[];
      linked_subitem_ids?: string[];
    }
  ) => {
    if (!compSheetNode) return;
    if (editingComp) {
      await api.updateComponent(editingComp.id, payload);
      showToast('Component updated');
    } else {
      await api.createComponent(compSheetNode.id, payload);
      showToast('Component added');
    }
    await loadNodes();
    onDataChanged();
  };

  const handleLinkNodeTransaction = async (txId: string, nodeId: string | null) => {
    await api.updateTransaction(txId, {
      linked_node_id: nodeId,
      linked_component_id: null,
    });
    await loadNodes();
    if (editingNode) {
      const refreshed = (await api.getNodes()).find((n) => n.id === editingNode.id) ?? null;
      setEditingNode(refreshed);
    }
    showToast(nodeId ? 'Purchase linked to node' : 'Purchase unlinked');
    onDataChanged();
  };

  const handleQuickAdd = async (nodeId: string) => {
    const draft = quickAdd[nodeId];
    if (!draft || (!draft.model_spec.trim() && !draft.summary.trim())) return;
    const category = draft.category || 'CPU';
    const created = await api.createComponent(nodeId, {
      category,
      model_spec: draft.model_spec.trim(),
      summary: draft.summary.trim(),
      quantity: 1,
    });
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, components: [...n.components, created] } : n))
    );
    setQuickAdd((prev) => ({
      ...prev,
      [nodeId]: { category, model_spec: '', summary: '' },
    }));
    showToast(`Added ${category}`);
    onDataChanged();
  };

  const handleDeleteComponent = async () => {
    if (!confirmDeleteComp) return;
    await api.deleteComponent(confirmDeleteComp.id);
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        components: n.components.filter((c) => c.id !== confirmDeleteComp.id),
      }))
    );
    setConfirmDeleteComp(null);
    showToast('Component deleted');
    onDataChanged();
  };

  const moveComponent = async (node: HardwareNode, index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= node.components.length) return;
    const next = [...node.components];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setNodes((prev) => prev.map((n) => (n.id === node.id ? { ...n, components: next } : n)));
    await api.reorderComponents(
      node.id,
      next.map((c) => c.id)
    );
  };

  const handleNodeDrop = async (targetNodeId: string) => {
    const sourceId = draggingNodeId;
    setDragReadyId(null);
    setDraggingNodeId(null);
    setDragOverNodeId(null);

    if (!sourceId || sourceId === targetNodeId) return;
    const fromIdx = nodes.findIndex((n) => n.id === sourceId);
    const toIdx = nodes.findIndex((n) => n.id === targetNodeId);
    if (fromIdx === -1 || toIdx === -1) return;

    const next = [...nodes];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setNodes(next);

    try {
      await api.reorderNodes(next.map((n) => n.id));
      onDataChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save node order', 'error');
      await loadNodes();
    }
  };

  return (
    <div className="pb-24 md:pb-10">
      <PageHeader
        title="Active Hardware"
        subtitle="Track your homelab nodes, servers, and per-component specs with highlighted summaries."
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search nodes, CPUs, RAM, IPs, or specs…"
        primaryActionLabel="Add Node"
        onPrimaryAction={() => {
          setEditingNode(null);
          setNodeSheetOpen(true);
        }}
      />

      <div className="mx-auto max-w-[1680px] px-4 sm:px-8 pt-5 space-y-5">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTypeFilter('All')}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
              typeFilter === 'All'
                ? 'bg-ios-label text-ios-surface'
                : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
            }`}
          >
            All Types ({nodes.length})
          </button>
          {nodeTypes.map((t) => {
            const count = nodes.filter((n) => n.node_type === t.label).length;
            if (count === 0 && typeFilter !== t.label) return null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.label)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ios-press ${
                  typeFilter === t.label
                    ? 'bg-ios-blue text-white'
                    : 'bg-ios-surface text-ios-secondary border border-ios-separator hover:text-ios-label'
                }`}
              >
                {t.label} ({count})
              </button>
            );
          })}

          <div className="ml-auto flex items-center gap-2">
            <IOSSelect
              pill
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'All', label: 'All Statuses' },
                ...nodeStatuses.map((s) => ({ value: s.label, label: s.label })),
              ]}
            />
          </div>
        </div>

        {/* Node Cards */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="ios-card h-48 animate-pulse bg-ios-surface" />
            ))}
          </div>
        ) : filteredNodes.length === 0 ? (
          <div className="ios-card p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ios-fill text-ios-secondary">
              <Server className="h-6 w-6" />
            </div>
            <h3 className="text-[17px] font-semibold text-ios-label">No Hardware Nodes Found</h3>
            <p className="text-[14px] text-ios-secondary max-w-md mx-auto">
              Add your first server, mini PC, NAS, or network appliance to start recording its CPU, RAM, storage, NIC, and other specs.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingNode(null);
                setNodeSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-ios-blue px-4 py-2 text-[14px] font-semibold text-white ios-press"
            >
              <Plus className="h-4 w-4" />
              Add Node
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredNodes.map((node) => {
              const isCollapsed = !!collapsed[node.id];
              const draft = quickAdd[node.id] ?? {
                category: componentCategories[0]?.label ?? 'CPU',
                model_spec: '',
                summary: '',
              };

              const isDragging = draggingNodeId === node.id;
              const isDragOver = dragOverNodeId === node.id && draggingNodeId !== node.id;
              const isHighlighted = highlightedNodeId === node.id;

              return (
                <div
                  key={node.id}
                  id={`node-card-${node.id}`}
                  draggable={dragReadyId === node.id}
                  onDragStart={(e) => {
                    setDraggingNodeId(node.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', node.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (draggingNodeId && draggingNodeId !== node.id && dragOverNodeId !== node.id) {
                      setDragOverNodeId(node.id);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleNodeDrop(node.id);
                  }}
                  onDragEnd={() => {
                    setDragReadyId(null);
                    setDraggingNodeId(null);
                    setDragOverNodeId(null);
                  }}
                  className={`ios-card overflow-hidden transition-all duration-200 ${
                    isDragging ? 'opacity-50 scale-[0.99]' : ''
                  } ${
                    isDragOver || isHighlighted
                      ? 'ring-2 ring-ios-blue ring-offset-2 ring-offset-ios-bg'
                      : ''
                  }`}
                >
                  {/* Node Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-ios-separator bg-ios-surface">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        onMouseDown={() => setDragReadyId(node.id)}
                        onMouseUp={() => setDragReadyId(null)}
                        title="Drag to reorder node"
                        className="rounded-lg p-1 text-ios-tertiary hover:text-ios-label hover:bg-ios-fill cursor-grab active:cursor-grabbing select-none"
                      >
                        <GripVertical className="h-5 w-5" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setCollapsed((p) => ({ ...p, [node.id]: !isCollapsed }))}
                        className="rounded-lg p-1 text-ios-secondary hover:bg-ios-fill ios-press"
                        aria-label="Toggle node components"
                      >
                        {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[18px] font-bold tracking-tight text-ios-label truncate">
                            {node.name}
                          </h2>
                          {node.node_role && (
                            <IOSBadge label={node.node_role} color="#5856D6" />
                          )}
                          <IOSBadge
                            label={node.node_type}
                            color={getOptionColor('node_type', node.node_type)}
                          />
                          <IOSBadge
                            label={node.status}
                            color={getOptionColor('node_status', node.status)}
                            dot
                          />
                          {(node.total_linked_cost ?? 0) > 0 && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-ios-green/15 px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-ios-green"
                              title="Total cost of linked purchases"
                            >
                              <Receipt className="h-3 w-3" />
                              {formatCurrency(node.total_linked_cost)}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ios-secondary">
                          {node.ip_address && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Network className="h-3.5 w-3.5" />
                              {node.ip_address}
                            </span>
                          )}
                          {node.os && (
                            <span className="inline-flex items-center gap-1">
                              <Monitor className="h-3.5 w-3.5" />
                              {node.os}
                            </span>
                          )}
                          {node.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {node.location}
                            </span>
                          )}
                          <span>{node.components.length} components</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCompSheetNode(node);
                          setEditingComp(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-3 py-1.5 text-[13px] font-semibold text-ios-blue hover:bg-ios-blue/15 ios-press"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Component
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNode(node);
                          setNodeSheetOpen(true);
                        }}
                        className="rounded-full p-2 text-ios-secondary hover:bg-ios-fill hover:text-ios-label ios-press"
                        aria-label="Edit node"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteNode(node)}
                        className="rounded-full p-2 text-ios-red hover:bg-ios-red/10 ios-press"
                        aria-label="Delete node"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Custom Variables & Notes Strip */}
                  {!isCollapsed && (node.notes || node.custom_fields.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 bg-ios-fill/40 border-b border-ios-separator text-[12px]">
                      {node.notes && <span className="text-ios-secondary mr-2">{node.notes}</span>}
                      {node.custom_fields.map((cf, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-md bg-ios-surface px-2 py-0.5 border border-ios-separator text-ios-label"
                        >
                          <span className="text-ios-secondary">{cf.key}:</span>
                          <span className="font-medium">{cf.value}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Component Table */}
                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[780px] text-left border-collapse">
                        <thead>
                          <tr className="border-b border-ios-separator text-[11px] font-semibold uppercase tracking-wider text-ios-secondary bg-ios-fill/25">
                            <th className="py-2.5 pl-5 pr-3 w-52 whitespace-nowrap">Category</th>
                            <th className="py-2.5 px-3 min-w-[320px]">Model / Description</th>
                            <th className="py-2.5 px-3 min-w-[200px]">Summary</th>
                            <th className="py-2.5 pl-3 pr-5 w-32 text-right whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ios-separator">
                          {node.components.map((comp, idx) => (
                            <tr
                              key={comp.id}
                              className="group hover:bg-ios-fill/35 transition-colors"
                            >
                              <td className={`${compact ? 'py-2' : 'py-3'} pl-5 pr-3 align-middle`}>
                                <div className="flex items-center gap-2">
                                  <IOSBadge
                                    label={comp.category}
                                    color={getOptionColor('component_category', comp.category)}
                                  />
                                  {comp.quantity > 1 && (
                                    <span className="rounded-md bg-ios-fill px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ios-secondary">
                                      ×{comp.quantity}
                                    </span>
                                  )}
                                  {comp.linked_subitems?.map((sub) => (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => onOpenHistory?.()}
                                      title={`Part "${sub.name}" from bundle "${sub.bundle_name}" (${formatCurrency(sub.bundle_cost)})`}
                                      className="inline-flex items-center gap-1 rounded-[8px] bg-ios-indigo/15 px-2 py-1 text-[12px] font-medium text-ios-indigo hover:bg-ios-indigo/25 ios-press"
                                    >
                                      From: {sub.bundle_name}
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className={`${compact ? 'py-2' : 'py-3'} px-3 align-middle text-[14px] text-ios-label`}>
                                <div>{comp.model_spec || <span className="text-ios-tertiary">—</span>}</div>
                                {comp.custom_fields.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1.5">
                                    {comp.custom_fields.map((cf, i) => (
                                      <span
                                        key={i}
                                        className="rounded bg-ios-fill px-1.5 py-0.5 text-[11px] text-ios-secondary"
                                      >
                                        {cf.key}: <strong className="text-ios-label">{cf.value}</strong>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td className={`${compact ? 'py-2' : 'py-3'} px-3 align-middle`}>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {comp.summary ? (
                                    <span className="inline-flex items-center rounded-[8px] bg-ios-blue/10 px-2.5 py-1 text-[13px] font-semibold text-ios-blue tabular-nums">
                                      {comp.summary}
                                    </span>
                                  ) : (
                                    <span className="text-ios-tertiary text-[13px]">—</span>
                                  )}
                                  {comp.linked_transactions && comp.linked_transactions.length > 0 && (() => {
                                    const sum = comp.linked_transactions.reduce((acc, t) => acc + t.cost, 0);
                                    const tooltip = comp.linked_transactions
                                      .map((t) => `${t.item_name} (${formatCurrency(t.cost)}${t.purchase_date ? ` · ${t.purchase_date}` : ''})`)
                                      .join('\n');
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => onOpenHistory?.()}
                                        title={tooltip}
                                        className="inline-flex items-center gap-1 rounded-[8px] bg-ios-green/15 px-2 py-1 text-[12px] font-semibold tabular-nums text-ios-green hover:bg-ios-green/25 ios-press"
                                      >
                                        <span>{formatCurrency(sum)}</span>
                                        {comp.linked_transactions.length > 1 && (
                                          <span className="text-[10px] opacity-80">
                                            ({comp.linked_transactions.length})
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })()}
                                  {comp.linked_subitems?.map((sub) => (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => onOpenHistory?.()}
                                      title={`Part "${sub.name}" from bundle "${sub.bundle_name}" (${formatCurrency(sub.bundle_cost)})`}
                                      className="inline-flex items-center gap-1 rounded-[8px] bg-ios-indigo/15 px-2 py-1 text-[12px] font-medium text-ios-indigo hover:bg-ios-indigo/25 ios-press"
                                    >
                                      From: {sub.bundle_name}
                                    </button>
                                  ))}
                                </div>
                              </td>
                              <td className={`${compact ? 'py-2' : 'py-3'} pl-3 pr-5 align-middle text-right`}>
                                <div className="inline-flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveComponent(node, idx, -1)}
                                    className="rounded p-1 text-ios-secondary hover:bg-ios-fill disabled:opacity-25"
                                    aria-label="Move up"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === node.components.length - 1}
                                    onClick={() => moveComponent(node, idx, 1)}
                                    className="rounded p-1 text-ios-secondary hover:bg-ios-fill disabled:opacity-25"
                                    aria-label="Move down"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCompSheetNode(node);
                                      setEditingComp(comp);
                                    }}
                                    className="rounded p-1 text-ios-secondary hover:bg-ios-fill hover:text-ios-label"
                                    aria-label="Edit component"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteComp(comp)}
                                    className="rounded p-1 text-ios-red hover:bg-ios-red/10"
                                    aria-label="Delete component"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                  {comp.linked_subitems?.map((sub) => (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => onOpenHistory?.()}
                                      title={`Part "${sub.name}" from bundle "${sub.bundle_name}" (${formatCurrency(sub.bundle_cost)})`}
                                      className="inline-flex items-center gap-1 rounded-[8px] bg-ios-indigo/15 px-2 py-1 text-[12px] font-medium text-ios-indigo hover:bg-ios-indigo/25 ios-press"
                                    >
                                      From: {sub.bundle_name}
                                    </button>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ))}

                          {/* Inline Quick-Add Row */}
                          <tr className="bg-ios-fill/20">
                            <td className="py-2.5 pl-5 pr-3">
                              <CreatableSelect
                                scope="component_category"
                                compact
                                value={draft.category}
                                onChange={(val) =>
                                  setQuickAdd((p) => ({
                                    ...p,
                                    [node.id]: { ...draft, category: val },
                                  }))
                                }
                                placeholder="Category…"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={draft.model_spec}
                                onChange={(e) =>
                                  setQuickAdd((p) => ({
                                    ...p,
                                    [node.id]: { ...draft, model_spec: e.target.value },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleQuickAdd(node.id);
                                }}
                                placeholder="Quick-add model / spec…"
                                className="w-full rounded-[9px] bg-ios-surface border border-ios-separator px-3 py-1.5 text-[13px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={draft.summary}
                                onChange={(e) =>
                                  setQuickAdd((p) => ({
                                    ...p,
                                    [node.id]: { ...draft, summary: e.target.value },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleQuickAdd(node.id);
                                }}
                                placeholder="Summary (e.g. 32GB)"
                                className="w-full rounded-[9px] bg-ios-surface border border-ios-separator px-3 py-1.5 text-[13px] text-ios-label placeholder:text-ios-tertiary focus:outline-none focus:ring-2 focus:ring-ios-blue"
                              />
                            </td>
                            <td className="py-2.5 pl-3 pr-5 text-right">
                              <button
                                type="button"
                                onClick={() => handleQuickAdd(node.id)}
                                disabled={!draft.model_spec.trim() && !draft.summary.trim()}
                                className="inline-flex items-center gap-1 rounded-full bg-ios-blue px-3 py-1 text-[12px] font-semibold text-white disabled:opacity-35 ios-press"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Add
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <NodeFormSheet
        open={nodeSheetOpen}
        initialNode={editingNode}
        transactions={transactions}
        onLinkTransaction={handleLinkNodeTransaction}
        onClose={() => setNodeSheetOpen(false)}
        onSave={handleSaveNode}
      />

      <ComponentFormSheet
        open={!!compSheetNode}
        nodeName={compSheetNode?.name ?? ''}
        initialComponent={editingComp}
        transactions={transactions}
        onClose={() => {
          setCompSheetNode(null);
          setEditingComp(null);
        }}
        onSave={handleSaveComponent}
      />

      <IOSConfirmDialog
        open={!!confirmDeleteNode}
        title="Delete Node?"
        message={`This will permanently delete "${confirmDeleteNode?.name}" and all of its components.`}
        onConfirm={handleDeleteNode}
        onCancel={() => setConfirmDeleteNode(null)}
      />

      <IOSConfirmDialog
        open={!!confirmDeleteComp}
        title="Delete Component?"
        message={`Remove "${confirmDeleteComp?.category}" (${confirmDeleteComp?.model_spec || 'no spec'})?`}
        onConfirm={handleDeleteComponent}
        onCancel={() => setConfirmDeleteComp(null)}
      />
    </div>
  );
};
