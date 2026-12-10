import React, { useState } from 'react';
import { Download, Edit3, GitBranch, Trash2 } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../../components';
import {
  BusinessPageHeader,
  DataExportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';

interface ArgoAppItem {
  name: string;
  scope: string;
  sync: 'OutOfSync' | 'Synced';
  health: 'Healthy' | 'Degraded';
  rev: string;
  diffs: number;
}

const ArgoCDList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [apps, setApps] = useState<ArgoAppItem[]>([
    { name: 'payment-prod', scope: '订单中心 · prod', sync: 'OutOfSync', health: 'Degraded', rev: 'main@9f3c2a1 → prod-k3s/order-prod', diffs: 3 },
    { name: 'order-api-prod', scope: '订单中心 · prod', sync: 'Synced', health: 'Healthy', rev: 'main@4a8c12d → prod-k3s/order-prod', diffs: 0 },
    { name: 'inventory-prod', scope: '商品中心 · prod', sync: 'Synced', health: 'Healthy', rev: 'main@8b1e90a → prod-k3s/inventory', diffs: 0 },
    { name: 'member-staging', scope: '会员中心 · staging', sync: 'OutOfSync', health: 'Healthy', rev: 'release@2d9f411 → staging-k8s/member', diffs: 1 },
  ]);
  const [selectedApp, setSelectedApp] = useState('payment-prod');
  const [syncedMap, setSyncedMap] = useState<Record<string, boolean>>({});

  const [registerOpen, setRegisterOpen] = useState(false);
  const [editAppTarget, setEditAppTarget] = useState<ArgoAppItem | null>(null);
  const [deleteAppTarget, setDeleteAppTarget] = useState<ArgoAppItem | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [pruneEnabled, setPruneEnabled] = useState(false);
  const [dryRunFirst, setDryRunFirst] = useState(true);

  const active = apps.find((a) => a.name === selectedApp) ?? apps[0];
  const isSynced = syncedMap[active.name] || active.sync === 'Synced';

  const resourceTreeRows = [
    {
      name: `Application / ${active.name}`,
      kindPath: 'argoproj.io/v1alpha1 · Root',
      syncStatus: isSynced ? 'Synced' : 'OutOfSync',
      syncTone: isSynced ? ('ok' as const) : ('warn' as const),
      healthStatus: active.health,
      healthTone: active.health === 'Healthy' ? ('ok' as const) : ('danger' as const),
    },
    {
      name: 'Deployment / payment',
      kindPath: 'apps/v1 · order-prod',
      syncStatus: isSynced ? 'Synced' : 'Modified',
      syncTone: isSynced ? ('ok' as const) : ('warn' as const),
      healthStatus: active.health,
      healthTone: active.health === 'Healthy' ? ('ok' as const) : ('danger' as const),
    },
    {
      name: 'Service / payment',
      kindPath: 'v1 · order-prod:8080',
      syncStatus: 'Synced',
      syncTone: 'ok' as const,
      healthStatus: 'Healthy',
      healthTone: 'ok' as const,
    },
    {
      name: 'ConfigMap / payment-config',
      kindPath: 'v1 · DB_MAX_CONNECTIONS',
      syncStatus: isSynced ? 'Synced' : 'Modified',
      syncTone: isSynced ? ('ok' as const) : ('warn' as const),
      healthStatus: 'Healthy',
      healthTone: 'ok' as const,
    },
  ];

  const treeColumns = ['资源对象', 'Kind / 路径', '同步状态', '健康状态'];

  const executeSync = () => {
    setSyncedMap((prev) => ({ ...prev, [active.name]: true }));
    setSyncModalOpen(false);
    onToast(
      `已触发 ${active.name} GitOps 同步`,
      `Prune=${pruneEnabled ? '开启' : '关闭'} · Dry-Run=${dryRunFirst ? '已通过' : '跳过'}`,
    );
  };

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="ArgoCD / 应用交付"
        title="GitOps 应用交付"
        description="统一查看 Git 期望状态、集群实际状态、同步历史和资源健康"
        action="登记应用"
        onAction={() => setRegisterOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, 'GitOps 应用交付')}
      />

      <MetricCardGrid
        items={[
          { label: '应用', value: String(20 + apps.length), note: '自动同步 18' },
          { label: 'Synced', value: '21', note: '同步率 87.5%', tone: 'ok' },
          { label: 'OutOfSync', value: String(apps.filter((a) => !syncedMap[a.name] && a.sync === 'OutOfSync').length + 1), note: '包含生产应用', tone: 'warn' },
          { label: 'Degraded', value: '1', note: 'payment-prod', tone: 'danger' },
        ]}
      />

      <LegacyPageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">应用列表</div>
            <div className="flex flex-col gap-1.5">
              {apps.map((a) => {
                const appSynced = syncedMap[a.name] || a.sync === 'Synced';
                return (
                  <button
                    type="button"
                    key={a.name}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active.name === a.name
                        ? 'bg-[var(--primary-soft)] border-[#98b9fa]'
                        : 'bg-[var(--surface)] border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]'
                    }`}
                    onClick={() => setSelectedApp(a.name)}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <GitBranch size={14} className="text-[#155eef]" />
                      <strong className="text-[13px]">{a.name}</strong>
                    </div>
                    <small className="block text-[12px] text-[var(--text-secondary)] mb-2">{a.scope}</small>
                    <div className="flex gap-1.5 flex-wrap">
                      <StatusBadge tone={appSynced ? 'ok' : 'warn'}>
                        {appSynced ? 'Synced' : a.sync}
                      </StatusBadge>
                      <StatusBadge tone={a.health === 'Healthy' ? 'ok' : 'danger'}>
                        {a.health}
                      </StatusBadge>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        }
        rightRail={
          <LegacySideRailPanel title="同步计划">
            <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center gap-3 mb-3">
              <span className="text-[24px] font-bold text-[#b54708] tabular">
                {isSynced ? 0 : active.diffs}
              </span>
              <div>
                <strong className="block text-[13px]">资源将发生变化</strong>
                <small className="text-[12px] text-[var(--text-secondary)]">新增 0 · 更新 {isSynced ? 0 : active.diffs} · 删除 0</small>
              </div>
            </div>
            {[
              { name: 'Deployment/payment', diff: '镜像 v2.7.0 → v2.7.1' },
              { name: 'ConfigMap/payment-config', diff: '连接池 50 → 80' },
              { name: 'HPA/payment', diff: 'maxReplicas 6 → 10' },
            ].map((c) => (
              <div key={c.name} className="py-2.5 border-b border-[var(--border-subtle)] text-[13px]">
                <strong className="block">{c.name}</strong>
                <span className="text-[var(--text-secondary)]">{c.diff}</span>
              </div>
            ))}
            <div className="insight-box mt-4">
              <strong>同步前检查</strong>
              <p>生产应用需要发布负责人批准，健康检查失败时自动停止。</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={() => setSyncModalOpen(true)}
            >
              审阅并同步
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div>
              <h2 className="text-[18px] font-bold m-0">{active.name}</h2>
              <p className="text-[13px] text-[var(--text-secondary)] mono m-0 mt-1">{active.rev}</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setEditAppTarget({ ...active })}
              >
                <Edit3 size={13} />
                <span>编辑应用</span>
              </button>
              <button
                type="button"
                className="btn btn-sm text-[var(--danger)]"
                onClick={() => setDeleteAppTarget(active)}
              >
                <Trash2 size={13} />
                <span>删除应用</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onToast(`已刷新 ${active.name} Git 索引`, '最新 Commit 与集群状态已对齐')}
              >
                刷新状态
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSyncModalOpen(true)}
              >
                {isSynced ? '重新同步' : '立即同步'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              { title: 'Git Revision', sub: '9f3c2a1 · 14:18', tone: 'ok' as const },
              { title: '检测变更', sub: isSynced ? '已对齐期望版本' : `${active.diffs} 个资源有差异`, tone: isSynced ? ('ok' as const) : ('warn' as const) },
              { title: '同步状态', sub: isSynced ? '已下发到集群' : '等待同步确认', tone: isSynced ? ('ok' as const) : ('warn' as const) },
              { title: '健康检查', sub: active.health, tone: active.health === 'Healthy' ? ('ok' as const) : ('danger' as const) },
            ].map((s) => (
              <div key={s.title} className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                <strong className="block text-[13px] mb-1">{s.title}</strong>
                <StatusBadge tone={s.tone}>{s.sub}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>资源关系树</strong>
                <small>目标版本与集群实际状态 · {resourceTreeRows.length} 项对象</small>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                  <Download size={13} />
                  <span>导出清单</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setDiffModalOpen(true)}
                >
                  查看 Manifest Diff
                </button>
              </div>
            </div>
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>资源对象</th>
                  <th>Kind / 路径</th>
                  <th>同步状态</th>
                  <th>健康状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {resourceTreeRows.map((r) => (
                  <tr key={r.name}>
                    <td>
                      <strong>{r.name}</strong>
                    </td>
                    <td className="mono text-[12px] text-[var(--text-secondary)]">{r.kindPath}</td>
                    <td>
                      <StatusBadge tone={r.syncTone}>{r.syncStatus}</StatusBadge>
                    </td>
                    <td>
                      <StatusBadge tone={r.healthTone}>{r.healthStatus}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setDiffModalOpen(true)}
                        >
                          Diff
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setSyncModalOpen(true)}
                        >
                          同步
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </LegacyAppTable>
          </div>
        </section>
      </LegacyPageSplitLayout>

      <ResourceFormModal
        visible={registerOpen}
        title="登记 ArgoCD GitOps 应用"
        subtitle="绑定 Git 清单仓库路径与目标集群命名空间"
        submitLabel="登记并拉取索引"
        fields={[
          { name: 'name', label: '应用名称', required: true, placeholder: '例如：billing-prod' },
          { name: 'scope', label: '业务归属与环境', required: true, defaultValue: '订单中心 · prod' },
          { name: 'repoPath', label: 'Git 修订与目标集群路径', required: true, defaultValue: 'main@HEAD → prod-k3s/order-prod' },
        ]}
        onCancel={() => setRegisterOpen(false)}
        onSubmit={(vals) => {
          const item: ArgoAppItem = {
            name: vals.name.trim(),
            scope: vals.scope.trim(),
            sync: 'OutOfSync',
            health: 'Healthy',
            rev: vals.repoPath.trim(),
            diffs: 2,
          };
          setApps((prev) => [item, ...prev]);
          setSelectedApp(item.name);
          setRegisterOpen(false);
          onToast(`已登记 ArgoCD 应用 ${item.name}`, item.rev);
        }}
      />

      <LegacyAppModal
        visible={syncModalOpen}
        size="md"
        title={`确认同步 ArgoCD 应用 · ${active.name}`}
        subtitle={active.rev}
        onCancel={() => setSyncModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setSyncModalOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={executeSync}>
              执行同步
            </button>
          </>
        }
      >
        <div className="confirm-summary mt-0 mb-3">
          <div className="confirm-summary-row">
            <span>目标资源变更数</span>
            <strong>{isSynced ? 0 : active.diffs} 个对象</strong>
          </div>
          <div className="confirm-summary-row">
            <span>健康检查门禁</span>
            <strong>启用自动回滚熔断</strong>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-[var(--primary)]"
              checked={dryRunFirst}
              onChange={(e) => setDryRunFirst(e.target.checked)}
            />
            <span>同步前执行 Server-Side Dry-Run 语法预检</span>
          </label>
          <label className="flex items-center gap-2.5 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              className="w-4 h-4 accent-[var(--primary)]"
              checked={pruneEnabled}
              onChange={(e) => setPruneEnabled(e.target.checked)}
            />
            <span>Prune（自动清理 Git 清单中已删除的集群资源）</span>
          </label>
        </div>
      </LegacyAppModal>

      <LegacyAppModal
        visible={diffModalOpen}
        size="lg"
        title={`Manifest YAML Diff · ${active.name}`}
        subtitle="Live Cluster State (-) vs Desired Git Revision (+)"
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDiffModalOpen(false)}>
              关闭
            </button>
            {!isSynced && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setDiffModalOpen(false);
                  setSyncModalOpen(true);
                }}
              >
                前往同步确认
              </button>
            )}
          </>
        }
      >
        <div className="diff-viewer">
          <div className="diff-line ctx"><span></span><span># apps/v1 Deployment/payment</span></div>
          <div className="diff-line del"><span>-</span><span>        image: harbor.pantheon.io/order/payment:v2.7.0</span></div>
          <div className="diff-line add"><span>+</span><span>        image: harbor.pantheon.io/order/payment:v2.7.1</span></div>
          <div className="diff-line ctx"><span></span><span># v1 ConfigMap/payment-config</span></div>
          <div className="diff-line del"><span>-</span><span>  DB_MAX_CONNECTIONS: "50"</span></div>
          <div className="diff-line add"><span>+</span><span>  DB_MAX_CONNECTIONS: "80"</span></div>
          <div className="diff-line ctx"><span></span><span># autoscaling/v2 HorizontalPodAutoscaler/payment</span></div>
          <div className="diff-line del"><span>-</span><span>  maxReplicas: 6</span></div>
          <div className="diff-line add"><span>+</span><span>  maxReplicas: 10</span></div>
        </div>
      </LegacyAppModal>

      <DataExportModal
        visible={exportOpen}
        title={`ArgoCD 资源清单 (${active.name})`}
        columns={treeColumns}
        filteredRows={resourceTreeRows.map((r) => [r.name, r.kindPath, r.syncStatus, r.healthStatus])}
        allRows={resourceTreeRows.map((r) => [r.name, r.kindPath, r.syncStatus, r.healthStatus])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
      <ResourceFormModal
        visible={editAppTarget !== null}
        title={`编辑 ArgoCD 应用 · ${editAppTarget?.name ?? ''}`}
        subtitle="调整业务归属与目标 Git 修订/集群映射路径"
        submitLabel="保存修改"
        fields={[
          { name: 'scope', label: '业务归属与环境', required: true, defaultValue: editAppTarget?.scope ?? '' },
          { name: 'repoPath', label: 'Git 修订与目标集群路径', required: true, defaultValue: editAppTarget?.rev ?? '' },
        ]}
        onCancel={() => setEditAppTarget(null)}
        onSubmit={(vals) => {
          if (!editAppTarget) return;
          setApps((prev) =>
            prev.map((item) =>
              item.name === editAppTarget.name
                ? { ...item, scope: vals.scope.trim() || item.scope, rev: vals.repoPath.trim() || item.rev }
                : item,
            ),
          );
          onToast('ArgoCD 应用已更新', `${editAppTarget.name} -> ${vals.repoPath}`);
          setEditAppTarget(null);
        }}
      />

      <LegacyAppModal
        visible={deleteAppTarget !== null}
        size="sm"
        title="确认删除 ArgoCD 应用"
        subtitle={deleteAppTarget ? `即将解除 GitOps 应用「${deleteAppTarget.name}」纳管` : ''}
        onCancel={() => setDeleteAppTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteAppTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteAppTarget || apps.length <= 1) {
                  if (apps.length <= 1) onToast('至少保留 1 个示例应用', '可先登记新应用后再删除');
                  setDeleteAppTarget(null);
                  return;
                }
                const remaining = apps.filter((item) => item.name !== deleteAppTarget.name);
                setApps(remaining);
                setSelectedApp(remaining[0].name);
                onToast('已删除 ArgoCD 应用', `${deleteAppTarget.name} (Non-Cascading 非级联模式)`);
                setDeleteAppTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          默认以非级联（Non-Cascading）安全模式解除 ArgoCD 应用跟踪，不会直接销毁生产集群中运行的工作负载。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ArgoCDList;
