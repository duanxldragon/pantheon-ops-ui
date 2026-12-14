import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Space,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import { IconDelete, IconEdit, IconRefresh } from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface ConflictItem {
  cluster: string;
  name: string;
  msg: string;
  risk: string;
  tone: Tone;
  resolved: boolean;
  cmdbVal: string;
  clusterVal: string;
}

interface SyncSourceItem {
  id: string;
  name: string;
  kind: string;
  endpoint: string;
  interval: string;
  status: string;
}

const K8sSyncPage: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [conflicts, setConflicts] = useState<ConflictItem[]>([
    {
      cluster: 'prod-k3s',
      name: 'payment-db',
      msg: 'CMDB 已存在同 IP 资产',
      risk: '高',
      tone: 'danger',
      resolved: false,
      cmdbVal: '主机资产 payment-db-legacy (10.24.8.12) · 业务域：历史遗留',
      clusterVal: 'StatefulSet/mysql-payment (10.24.8.12) · 业务域：订单中心',
    },
    {
      cluster: 'prod-k3s',
      name: 'order-api',
      msg: '服务归属不一致',
      risk: '中',
      tone: 'warn',
      resolved: false,
      cmdbVal: 'owner=chen.wang · 网关基础设施组',
      clusterVal: 'label app.kubernetes.io/owner=order-team · 订单研发组',
    },
    {
      cluster: 'prod-k3s',
      name: 'worker-03',
      msg: '主机标签发生变化',
      risk: '低',
      tone: 'warn',
      resolved: false,
      cmdbVal: 'node-role=compute',
      clusterVal: 'node-role=compute,gpu=enabled',
    },
    {
      cluster: 'prod-edge',
      name: 'edge-pop-hz-07',
      msg: '边缘网关主机名变更',
      risk: '中',
      tone: 'warn',
      resolved: false,
      cmdbVal: 'hostname=pos-hz-07 · 杭州西湖门店',
      clusterVal: 'node/edge-pop-hz-07 · 区域网关节点',
    },
    {
      cluster: 'legacy-prod',
      name: 'bill-oracle-proxy',
      msg: 'CMDB 资产状态为待下线但集群仍在运行',
      risk: '高',
      tone: 'danger',
      resolved: false,
      cmdbVal: 'status=retiring · 财务中心',
      clusterVal: 'Deployment/bill-oracle-proxy (2 replicas) · default',
    },
  ]);

  const [syncSeqMap, setSyncSeqMap] = useState<Record<string, number>>({});
  const [createSourceOpen, setCreateSourceOpen] = useState(false);
  const [conflictTarget, setConflictTarget] = useState<ConflictItem | null>(null);
  const [syncSources, setSyncSources] = useState<SyncSourceItem[]>([
    {
      id: 'src-1',
      name: 'prod-k3s-api-discovery',
      kind: 'Kubernetes API',
      endpoint: 'https://10.24.0.10:6443',
      interval: '每 5 分钟',
      status: '同步正常',
    },
    {
      id: 'src-2',
      name: 'prod-edge-agent-sync',
      kind: 'Kubernetes API',
      endpoint: 'https://edge-api.pantheon.internal:6443',
      interval: '每 15 分钟',
      status: '同步正常',
    },
    {
      id: 'src-3',
      name: 'prom-sd-exporter',
      kind: 'Prometheus SD',
      endpoint: 'http://prom.prod.pantheon.internal:9090/api/v1/targets',
      interval: '每 5 分钟',
      status: '同步正常',
    },
  ]);
  const [editSourceTarget, setEditSourceTarget] = useState<SyncSourceItem | null>(null);

  const clusterConflicts = useMemo(
    () => conflicts.filter((c) => c.cluster === activeCluster.id),
    [conflicts, activeCluster.id],
  );
  const unresolvedCount = clusterConflicts.filter((c) => !c.resolved).length;
  const syncRunCount = syncSeqMap[activeCluster.id] ?? 0;
  const discoveredCount =
    activeCluster.nodesTotal * 18 + activeCluster.namespaces.length * 14 + syncRunCount * 3;
  const standardizedCount = Math.max(12, discoveredCount - 28);

  const resolveConflict = (name: string, strategy: 'cluster' | 'cmdb') => {
    setConflicts((prev) =>
      prev.map((c) =>
        c.cluster === activeCluster.id && c.name === name
          ? { ...c, resolved: true, risk: '已解决', tone: 'ok' }
          : c,
      ),
    );
    setConflictTarget(null);
    onToast(
      `已解决 ${activeCluster.name} 冲突：${name}`,
      strategy === 'cluster'
        ? '已采用集群主发现记录合并到 CMDB'
        : '已保留 CMDB 原有登记属性并忽略本次变更',
    );
  };

  const triggerSyncNow = () => {
    setSyncSeqMap((prev) => ({ ...prev, [activeCluster.id]: (prev[activeCluster.id] ?? 0) + 1 }));
    onToast(
      `已触发 ${activeCluster.name} 资源同步`,
      `从 ${activeCluster.endpoint} 拉取命名空间与工作负载元数据并对齐 CMDB`,
    );
  };

  const columns: ColumnProps<SyncSourceItem>[] = [
    {
      title: '同步源名称',
      dataIndex: 'name',
      width: 220,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="font-medium mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '数据源类型',
      dataIndex: 'kind',
      width: 144,
      render: (v: string) => <span className="whitespace-nowrap">{v}</span>,
    },
    {
      title: '连接端点',
      dataIndex: 'endpoint',
      width: 260,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono text-caption block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '同步周期',
      dataIndex: 'interval',
      width: 112,
      render: (v: string) => <span className="whitespace-nowrap">{v}</span>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 112,
      render: (v: string) => <StatusBadge tone="ok">{v}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, src) => (
        <Space size={0}>
          <Button type="text" size="mini" icon={<IconRefresh />} onClick={triggerSyncNow}>
            同步
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => setEditSourceTarget({ ...src })}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => {
              setSyncSources((prev) => prev.filter((item) => item.id !== src.id));
              onToast('已删除资源同步源', src.name);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 资源同步`}
        title="统一资源同步中心"
        description="将集群、云资源和基础设施发现结果标准化后同步到 CMDB 与服务管理"
        action="新建同步源"
        onAction={() => setCreateSourceOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `统一资源同步 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <Button icon={<IconRefresh />} onClick={triggerSyncNow}>
            立即同步当前集群
          </Button>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${activeCluster.name} 数据源`,
            value: activeCluster.authMode === 'agent' ? 'Agent 上报' : 'API 轮询',
            note: activeCluster.endpoint,
          },
          {
            label: '本轮发现对象',
            value: String(discoveredCount),
            note: `标准化实体 ${standardizedCount}`,
          },
          {
            label: '待处理冲突',
            value: String(unresolvedCount),
            note: unresolvedCount > 0 ? '归属或唯一键冲突' : '全部冲突已解决',
            tone: unresolvedCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '同步健康度',
            value: activeCluster.tone === 'ok' ? '正常' : '降级',
            note: `RTT ${activeCluster.latencyMs}ms`,
            tone: activeCluster.tone,
          },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel title={`${activeCluster.name} 同步冲突`}>
            <div className="flex flex-col gap-2.5">
              {clusterConflicts.length > 0 ? (
                clusterConflicts.map((c) => (
                  <div
                    key={c.name}
                    className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-body-sm font-medium truncate">{c.name}</span>
                      <StatusBadge tone={c.tone}>{c.risk}</StatusBadge>
                    </div>
                    <p className="text-caption text-[var(--text-secondary)] m-0 mb-2">{c.msg}</p>
                    <Button
                      size="small"
                      disabled={c.resolved}
                      onClick={() => setConflictTarget(c)}
                    >
                      {c.resolved ? '已合并' : '合并解决'}
                    </Button>
                  </div>
                ))
              ) : (
                <Alert
                  type="success"
                  title={`${activeCluster.name} 无待处理冲突`}
                  content="当前集群全部命名空间与工作负载均已与 CMDB 自动对齐。"
                />
              )}
            </div>
          </SideRailPanel>
        }
      >
        <Card className="page-panel">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <Typography.Text className="block font-semibold">
                  {activeCluster.name} 资源发现流水线
                </Typography.Text>
                <span className="text-caption text-[var(--text-secondary)]">
                  {activeCluster.endpoint} · 每 5 分钟{' '}
                  {syncRunCount > 0 ? `· 刚刚手动同步 (#${syncRunCount})` : '· 最近运行 14:30'}
                </span>
              </div>
              <StatusBadge tone="run">
                {syncRunCount > 0 ? '已完成最新同步' : '同步中 78%'}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              {[
                {
                  title: 'Kubernetes',
                  desc: `发现 ${discoveredCount} 个对象`,
                  tone: 'ok' as const,
                },
                { title: '标准化', desc: '过滤临时 Pod', tone: 'ok' as const },
                {
                  title: '匹配去重',
                  desc: `${unresolvedCount} 个冲突`,
                  tone: unresolvedCount > 0 ? ('warn' as const) : ('ok' as const),
                },
                {
                  title: 'CMDB',
                  desc: `更新 ${activeCluster.nodesTotal * 2 + 4} 个资产`,
                  tone: 'run' as const,
                },
                {
                  title: '服务管理',
                  desc: `绑定 ${activeCluster.namespaces.length} 个域`,
                  tone: 'idle' as const,
                },
              ].map((s) => (
                <div
                  key={s.title}
                  className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]"
                >
                  <div className="text-body-sm font-medium mb-1">{s.title}</div>
                  <StatusBadge tone={s.tone}>{s.desc}</StatusBadge>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular">
              {[
                { val: String(discoveredCount), label: '原始资源' },
                { val: String(standardizedCount), label: '标准化实体' },
                { val: String(unresolvedCount), label: '待解决冲突' },
                { val: String(activeCluster.namespaces.length * 8), label: '计划更新' },
              ].map((st) => (
                <div
                  key={st.label}
                  className="p-3.5 rounded-[var(--radius-md)] border border-[var(--panel-border)] text-center"
                >
                  <div className="text-heading font-semibold">{st.val}</div>
                  <span className="text-caption text-[var(--text-secondary)]">{st.label}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--panel-border)]">
              <div className="mb-3">
                <Typography.Text className="block font-medium">
                  已接入资源同步源 ({syncSources.length})
                </Typography.Text>
                <span className="text-caption text-[var(--text-secondary)]">
                  定时拉取集群与云资源元数据并对齐 CMDB 资产标签
                </span>
              </div>
              <AppTable<SyncSourceItem>
                rowKey="id"
                columns={columns}
                data={syncSources}
                pagination={false}
              />
            </div>
          </div>
        </Card>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createSourceOpen}
        title={`接入新资源同步源 · ${activeCluster.name}`}
        subtitle="支持 Kubernetes API、阿里云 ACK、AWS EKS 或 Prometheus 服务发现"
        submitLabel="测试并保存"
        fields={[
          {
            name: 'name',
            label: '同步源名称',
            required: true,
            defaultValue: `${activeCluster.name}-discovery`,
            placeholder: '例如：aliyun-ack-prod',
          },
          {
            name: 'kind',
            label: '数据源类型',
            type: 'select',
            options: ['Kubernetes API', '阿里云 ECS / RDS', 'AWS EC2 / EKS', 'Prometheus SD'],
            required: true,
          },
          {
            name: 'endpoint',
            label: 'Endpoint / 凭据引用',
            required: true,
            defaultValue: activeCluster.endpoint,
          },
          {
            name: 'interval',
            label: '轮询同步周期',
            type: 'select',
            options: ['每 5 分钟', '每 15 分钟', '每小时'],
            required: true,
          },
        ]}
        onCancel={() => setCreateSourceOpen(false)}
        onSubmit={(vals) => {
          setSyncSources((prev) => [
            {
              id: `src-${Date.now().toString().slice(-4)}`,
              name: vals.name.trim(),
              kind: vals.kind,
              endpoint: vals.endpoint.trim(),
              interval: vals.interval,
              status: '同步正常',
            },
            ...prev,
          ]);
          setCreateSourceOpen(false);
          onToast(`已接入同步源「${vals.name}」`, `${vals.kind} · ${vals.interval}自动发现`);
        }}
      />

      <ResourceFormModal
        visible={editSourceTarget !== null}
        title={`编辑资源同步源 · ${editSourceTarget?.name ?? ''}`}
        subtitle="调整同步端点或发现轮询周期"
        submitLabel="保存修改"
        fields={[
          {
            name: 'name',
            label: '同步源名称',
            required: true,
            defaultValue: editSourceTarget?.name ?? '',
          },
          {
            name: 'kind',
            label: '数据源类型',
            type: 'select',
            options: ['Kubernetes API', '阿里云 ECS / RDS', 'AWS EC2 / EKS', 'Prometheus SD'],
            defaultValue: editSourceTarget?.kind ?? 'Kubernetes API',
            required: true,
          },
          {
            name: 'endpoint',
            label: 'Endpoint / 凭据引用',
            required: true,
            defaultValue: editSourceTarget?.endpoint ?? '',
          },
          {
            name: 'interval',
            label: '轮询同步周期',
            type: 'select',
            options: ['每 5 分钟', '每 15 分钟', '每小时'],
            defaultValue: editSourceTarget?.interval ?? '每 5 分钟',
            required: true,
          },
        ]}
        onCancel={() => setEditSourceTarget(null)}
        onSubmit={(vals) => {
          if (!editSourceTarget) return;
          setSyncSources((prev) =>
            prev.map((item) =>
              item.id === editSourceTarget.id
                ? {
                    ...item,
                    name: vals.name.trim() || item.name,
                    kind: vals.kind,
                    endpoint: vals.endpoint.trim() || item.endpoint,
                    interval: vals.interval,
                  }
                : item,
            ),
          );
          onToast('同步源已更新', vals.name);
          setEditSourceTarget(null);
        }}
      />

      <AppModal
        visible={!!conflictTarget}
        size="md"
        title={`同步冲突比对与裁决 · ${conflictTarget?.name ?? ''}`}
        onCancel={() => setConflictTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setConflictTarget(null)}>取消</Button>
            <Button
              onClick={() => conflictTarget && resolveConflict(conflictTarget.name, 'cmdb')}
            >
              保留 CMDB 记录
            </Button>
            <Button
              type="primary"
              onClick={() => conflictTarget && resolveConflict(conflictTarget.name, 'cluster')}
            >
              以集群发现为准合并
            </Button>
          </Space>
        }
      >
        {conflictTarget && (
          <div className="flex flex-col gap-3">
            <div className="text-body-sm text-[var(--text-secondary)]">{conflictTarget.msg}</div>
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]">
              <div className="text-caption font-medium text-[var(--text-secondary)] mb-1">
                CMDB 现有台账记录
              </div>
              <div className="text-body-sm font-medium text-[var(--text-primary)]">
                {conflictTarget.cmdbVal}
              </div>
            </div>
            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)]">
              <div className="text-caption font-medium text-[var(--brand-primary)] mb-1">
                集群最新自动发现（推荐合并）
              </div>
              <div className="text-body-sm font-medium text-[var(--text-primary)]">
                {conflictTarget.clusterVal}
              </div>
            </div>
          </div>
        )}
      </AppModal>
    </PageContainer>
  );
};

export default K8sSyncPage;
