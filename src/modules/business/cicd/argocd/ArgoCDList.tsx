import React, { useState } from 'react';
import { Button, Card, Checkbox, Space, Tag, Tooltip } from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconBranch,
  IconDelete,
  IconDownload,
  IconEdit,
  IconRefresh,
  IconSync,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SideRailNote,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone } from '../../../../core/router/types';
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

interface ResourceTreeRow {
  name: string;
  kindPath: string;
  syncStatus: string;
  syncTone: Tone;
  healthStatus: string;
  healthTone: Tone;
}

const ArgoCDList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [apps, setApps] = useState<ArgoAppItem[]>([
    {
      name: 'payment-prod',
      scope: '订单中心 · prod',
      sync: 'OutOfSync',
      health: 'Degraded',
      rev: 'main@9f3c2a1 → prod-k3s/order-prod',
      diffs: 3,
    },
    {
      name: 'order-api-prod',
      scope: '订单中心 · prod',
      sync: 'Synced',
      health: 'Healthy',
      rev: 'main@4a8c12d → prod-k3s/order-prod',
      diffs: 0,
    },
    {
      name: 'inventory-prod',
      scope: '商品中心 · prod',
      sync: 'Synced',
      health: 'Healthy',
      rev: 'main@8b1e90a → prod-k3s/inventory',
      diffs: 0,
    },
    {
      name: 'member-staging',
      scope: '会员中心 · staging',
      sync: 'OutOfSync',
      health: 'Healthy',
      rev: 'release@2d9f411 → staging-k8s/member',
      diffs: 1,
    },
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

  const resourceTreeRows: ResourceTreeRow[] = [
    {
      name: `Application / ${active.name}`,
      kindPath: 'argoproj.io/v1alpha1 · Root',
      syncStatus: isSynced ? 'Synced' : 'OutOfSync',
      syncTone: isSynced ? 'ok' : 'warn',
      healthStatus: active.health,
      healthTone: active.health === 'Healthy' ? 'ok' : 'danger',
    },
    {
      name: 'Deployment / payment',
      kindPath: 'apps/v1 · order-prod',
      syncStatus: isSynced ? 'Synced' : 'Modified',
      syncTone: isSynced ? 'ok' : 'warn',
      healthStatus: active.health,
      healthTone: active.health === 'Healthy' ? 'ok' : 'danger',
    },
    {
      name: 'Service / payment',
      kindPath: 'v1 · order-prod:8080',
      syncStatus: 'Synced',
      syncTone: 'ok',
      healthStatus: 'Healthy',
      healthTone: 'ok',
    },
    {
      name: 'ConfigMap / payment-config',
      kindPath: 'v1 · DB_MAX_CONNECTIONS',
      syncStatus: isSynced ? 'Synced' : 'Modified',
      syncTone: isSynced ? 'ok' : 'warn',
      healthStatus: 'Healthy',
      healthTone: 'ok',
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

  const columns: ColumnProps<ResourceTreeRow>[] = [
    {
      title: '资源对象',
      dataIndex: 'name',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate font-medium text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Kind / 路径',
      dataIndex: 'kindPath',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {val}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '同步状态',
      dataIndex: 'syncStatus',
      width: 120,
      render: (_: unknown, row: ResourceTreeRow) => (
        <StatusBadge tone={row.syncTone}>{row.syncStatus}</StatusBadge>
      ),
    },
    {
      title: '健康状态',
      dataIndex: 'healthStatus',
      width: 120,
      render: (_: unknown, row: ResourceTreeRow) => (
        <StatusBadge tone={row.healthTone}>{row.healthStatus}</StatusBadge>
      ),
    },
    {
      title: '操作',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      fixed: 'right',
      render: () => (
        <Space size={4} className="whitespace-nowrap">
          <Button type="text" size="mini" onClick={() => setDiffModalOpen(true)}>
            Diff
          </Button>
          <Button type="text" size="mini" onClick={() => setSyncModalOpen(true)}>
            同步
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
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
          {
            label: 'OutOfSync',
            value: String(
              apps.filter((a) => !syncedMap[a.name] && a.sync === 'OutOfSync').length + 1,
            ),
            note: '包含生产应用',
            tone: 'warn',
          },
          { label: 'Degraded', value: '1', note: 'payment-prod', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel title="同步计划">
            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex items-center gap-3 mb-3">
              <span
                className="text-display font-semibold tabular"
                style={{
                  color: isSynced ? 'var(--color-success)' : 'var(--color-warning)',
                }}
              >
                {isSynced ? 0 : active.diffs}
              </span>
              <div>
                <span className="block text-body-sm font-medium text-[var(--text-primary)]">
                  资源将发生变化
                </span>
                <span className="block text-caption text-[var(--text-secondary)]">
                  新增 0 · 更新 {isSynced ? 0 : active.diffs} · 删除 0
                </span>
              </div>
            </div>
            <div className="flex flex-col divide-y divide-[var(--panel-border)] mb-3">
              {[
                { name: 'Deployment/payment', diff: '镜像 v2.7.0 → v2.7.1' },
                { name: 'ConfigMap/payment-config', diff: '连接池 50 → 80' },
                { name: 'HPA/payment', diff: 'maxReplicas 6 → 10' },
              ].map((c) => (
                <div key={c.name} className="py-2.5 text-body-sm">
                  <span className="block font-medium text-[var(--text-primary)]">{c.name}</span>
                  <span className="text-caption text-[var(--text-secondary)]">{c.diff}</span>
                </div>
              ))}
            </div>
            <div className="mb-3">
              <SideRailNote
                tone="warning"
                title="同步前检查"
                description="生产应用需要发布负责人批准，健康检查失败时自动停止。"
              />
            </div>
            <Button
              type="primary"
              long
              icon={<IconSync />}
              onClick={() => setSyncModalOpen(true)}
            >
              审阅并同步
            </Button>
          </SideRailPanel>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)] gap-4 items-start">
          <Card className="page-panel" title="应用列表">
            <div className="flex flex-col gap-2">
              {apps.map((a) => {
                const appSynced = syncedMap[a.name] || a.sync === 'Synced';
                const isSelected = active.name === a.name;
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    key={a.name}
                    onClick={() => setSelectedApp(a.name)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedApp(a.name);
                      }
                    }}
                    className={`p-3 rounded-[var(--radius-md)] border text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--brand-primary-muted)] border-[var(--brand-primary)]'
                        : 'bg-[var(--panel-bg)] border-[var(--panel-border)] hover:bg-[var(--panel-muted)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <IconBranch style={{ color: 'var(--brand-primary)' }} />
                      <span className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                        {a.name}
                      </span>
                    </div>
                    <span className="block text-caption text-[var(--text-secondary)] mb-2 truncate">
                      {a.scope}
                    </span>
                    <div className="flex gap-1.5 flex-wrap">
                      <Tag size="small" color={appSynced ? 'green' : 'orange'}>
                        {appSynced ? 'Synced' : a.sync}
                      </Tag>
                      <Tag size="small" color={a.health === 'Healthy' ? 'green' : 'red'}>
                        {a.health}
                      </Tag>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="page-panel">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--panel-border)] flex-wrap">
                <div className="min-w-0">
                  <h2 className="text-heading-sm font-semibold text-[var(--text-primary)] m-0">
                    {active.name}
                  </h2>
                  <p className="text-body-sm text-[var(--text-secondary)] mono m-0 mt-1 truncate">
                    {active.rev}
                  </p>
                </div>
                <Space size={8} wrap>
                  <Button
                    size="small"
                    icon={<IconEdit />}
                    onClick={() => setEditAppTarget({ ...active })}
                  >
                    编辑应用
                  </Button>
                  <Button
                    size="small"
                    status="danger"
                    icon={<IconDelete />}
                    onClick={() => setDeleteAppTarget(active)}
                  >
                    删除应用
                  </Button>
                  <Button
                    size="small"
                    icon={<IconRefresh />}
                    onClick={() =>
                      onToast(`已刷新 ${active.name} Git 索引`, '最新 Commit 与集群状态已对齐')
                    }
                  >
                    刷新状态
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    icon={<IconSync />}
                    onClick={() => setSyncModalOpen(true)}
                  >
                    {isSynced ? '重新同步' : '立即同步'}
                  </Button>
                </Space>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { title: 'Git Revision', sub: '9f3c2a1 · 14:18', tone: 'ok' as const },
                  {
                    title: '检测变更',
                    sub: isSynced ? '已对齐期望版本' : `${active.diffs} 个资源有差异`,
                    tone: isSynced ? ('ok' as const) : ('warn' as const),
                  },
                  {
                    title: '同步状态',
                    sub: isSynced ? '已下发到集群' : '等待同步确认',
                    tone: isSynced ? ('ok' as const) : ('warn' as const),
                  },
                  {
                    title: '健康检查',
                    sub: active.health,
                    tone: active.health === 'Healthy' ? ('ok' as const) : ('danger' as const),
                  },
                ].map((s) => (
                  <div
                    key={s.title}
                    className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]"
                  >
                    <span className="block text-body-sm font-medium text-[var(--text-primary)] mb-1.5">
                      {s.title}
                    </span>
                    <StatusBadge tone={s.tone}>{s.sub}</StatusBadge>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">资源关系树</span>
                  <span className="block text-caption text-[var(--text-secondary)]">
                    目标版本与集群实际状态 · {resourceTreeRows.length} 项对象
                  </span>
                </div>
                <Space size={8} wrap>
                  <Button
                    size="small"
                    icon={<IconDownload />}
                    onClick={() => setExportOpen(true)}
                  >
                    导出清单
                  </Button>
                  <Button size="small" onClick={() => setDiffModalOpen(true)}>
                    查看 Manifest Diff
                  </Button>
                </Space>
              </div>

              <AppTable<ResourceTreeRow>
                rowKey="name"
                columns={columns}
                data={resourceTreeRows}
                pagination={false}
                scroll={{ x: 'max-content' }}
              />
            </div>
          </Card>
        </div>
      </PageSplitLayout>

      <ResourceFormModal
        visible={registerOpen}
        title="登记 ArgoCD GitOps 应用"
        subtitle="绑定 Git 清单仓库路径与目标集群命名空间"
        submitLabel="登记并拉取索引"
        fields={[
          { name: 'name', label: '应用名称', required: true, placeholder: '例如：billing-prod' },
          {
            name: 'scope',
            label: '业务归属与环境',
            required: true,
            defaultValue: '订单中心 · prod',
          },
          {
            name: 'repoPath',
            label: 'Git 修订与目标集群路径',
            required: true,
            defaultValue: 'main@HEAD → prod-k3s/order-prod',
          },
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

      <AppModal
        visible={syncModalOpen}
        size="md"
        title={`确认同步 ArgoCD 应用 · ${active.name}`}
        onCancel={() => setSyncModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setSyncModalOpen(false)}
            onSubmit={executeSync}
            submitText="执行同步"
          />
        }
      >
        <div className="mb-3 text-caption text-[var(--text-secondary)] mono">{active.rev}</div>
        <div className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex flex-col gap-2 mb-4">
          <div className="flex items-center justify-between text-body-sm">
            <span className="text-[var(--text-secondary)]">目标资源变更数</span>
            <span className="font-medium text-[var(--text-primary)]">
              {isSynced ? 0 : active.diffs} 个对象
            </span>
          </div>
          <div className="flex items-center justify-between text-body-sm">
            <span className="text-[var(--text-secondary)]">健康检查门禁</span>
            <span className="font-medium text-[var(--text-primary)]">启用自动回滚熔断</span>
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <Checkbox checked={dryRunFirst} onChange={(checked) => setDryRunFirst(Boolean(checked))}>
            同步前执行 Server-Side Dry-Run 语法预检
          </Checkbox>
          <Checkbox
            checked={pruneEnabled}
            onChange={(checked) => setPruneEnabled(Boolean(checked))}
          >
            Prune（自动清理 Git 清单中已删除的集群资源）
          </Checkbox>
        </div>
      </AppModal>

      <AppModal
        visible={diffModalOpen}
        size="lg"
        title={`Manifest YAML Diff · ${active.name}`}
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDiffModalOpen(false)}>关闭</Button>
            {!isSynced && (
              <Button
                type="primary"
                onClick={() => {
                  setDiffModalOpen(false);
                  setSyncModalOpen(true);
                }}
              >
                前往同步确认
              </Button>
            )}
          </Space>
        }
      >
        <div className="mb-3 text-caption text-[var(--text-secondary)]">
          Live Cluster State (-) vs Desired Git Revision (+)
        </div>
        <div className="diff-viewer">
          <div className="diff-line ctx">
            <span />
            <span># apps/v1 Deployment/payment</span>
          </div>
          <div className="diff-line del">
            <span>-</span>
            <span>{'        image: harbor.pantheon.io/order/payment:v2.7.0'}</span>
          </div>
          <div className="diff-line add">
            <span>+</span>
            <span>{'        image: harbor.pantheon.io/order/payment:v2.7.1'}</span>
          </div>
          <div className="diff-line ctx">
            <span />
            <span># v1 ConfigMap/payment-config</span>
          </div>
          <div className="diff-line del">
            <span>-</span>
            <span>{'  DB_MAX_CONNECTIONS: "50"'}</span>
          </div>
          <div className="diff-line add">
            <span>+</span>
            <span>{'  DB_MAX_CONNECTIONS: "80"'}</span>
          </div>
          <div className="diff-line ctx">
            <span />
            <span># autoscaling/v2 HorizontalPodAutoscaler/payment</span>
          </div>
          <div className="diff-line del">
            <span>-</span>
            <span>{'  maxReplicas: 6'}</span>
          </div>
          <div className="diff-line add">
            <span>+</span>
            <span>{'  maxReplicas: 10'}</span>
          </div>
        </div>
      </AppModal>

      <DataExportModal
        visible={exportOpen}
        title={`ArgoCD 资源清单 (${active.name})`}
        columns={treeColumns}
        filteredRows={resourceTreeRows.map((r) => [
          r.name,
          r.kindPath,
          r.syncStatus,
          r.healthStatus,
        ])}
        allRows={resourceTreeRows.map((r) => [
          r.name,
          r.kindPath,
          r.syncStatus,
          r.healthStatus,
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />

      <ResourceFormModal
        visible={editAppTarget !== null}
        title={`编辑 ArgoCD 应用 · ${editAppTarget?.name ?? ''}`}
        subtitle="调整业务归属与目标 Git 修订/集群映射路径"
        submitLabel="保存修改"
        fields={[
          {
            name: 'scope',
            label: '业务归属与环境',
            required: true,
            defaultValue: editAppTarget?.scope ?? '',
          },
          {
            name: 'repoPath',
            label: 'Git 修订与目标集群路径',
            required: true,
            defaultValue: editAppTarget?.rev ?? '',
          },
        ]}
        onCancel={() => setEditAppTarget(null)}
        onSubmit={(vals) => {
          if (!editAppTarget) return;
          setApps((prev) =>
            prev.map((item) =>
              item.name === editAppTarget.name
                ? {
                    ...item,
                    scope: vals.scope.trim() || item.scope,
                    rev: vals.repoPath.trim() || item.rev,
                  }
                : item,
            ),
          );
          onToast('ArgoCD 应用已更新', `${editAppTarget.name} -> ${vals.repoPath}`);
          setEditAppTarget(null);
        }}
      />

      <AppModal
        visible={deleteAppTarget !== null}
        size="sm"
        title="确认删除 ArgoCD 应用"
        onCancel={() => setDeleteAppTarget(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteAppTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteAppTarget || apps.length <= 1) {
                  if (apps.length <= 1) {
                    onToast('至少保留 1 个示例应用', '可先登记新应用后再删除');
                  }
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
            </Button>
          </Space>
        }
      >
        {deleteAppTarget ? (
          <p className="text-body-sm font-medium text-[var(--text-primary)] m-0 mb-2">
            即将解除 GitOps 应用「{deleteAppTarget.name}」纳管
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          默认以非级联（Non-Cascading）安全模式解除 ArgoCD 应用跟踪，不会直接销毁生产集群中运行的工作负载。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default ArgoCDList;
