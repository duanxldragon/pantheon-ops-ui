import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Menu,
  Radio,
  Select,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconCode,
  IconDelete,
  IconDownload,
  IconEdit,
  IconMore,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface WorkloadItem {
  cluster: string;
  ns: string;
  name: string;
  kind: string;
  ver: string;
  pods: string;
  status: string;
  tone: Tone;
  podName: string;
  msg: string;
}

const SELECTED_ROW_CLASS = '[&>td]:bg-[var(--surface-selected)]!';

function toneTagColor(tone: Tone): string {
  if (tone === 'danger') return 'red';
  if (tone === 'warn') return 'orange';
  if (tone === 'run') return 'arcoblue';
  if (tone === 'ok') return 'green';
  return 'gray';
}

const WorkloadList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [workloads, setWorkloads] = useState<WorkloadItem[]>([
    {
      cluster: 'prod-k3s',
      ns: 'order-prod',
      name: 'payment-service',
      kind: 'Deployment',
      ver: 'v2.7.1',
      pods: '2 / 3',
      status: 'CrashLoopBackOff',
      tone: 'danger',
      podName: 'payment-7d9f-x8p2',
      msg: 'Readiness probe 返回 503，容器日志显示数据库连接超时。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'order-prod',
      name: 'redis-cluster-v1',
      kind: 'StatefulSet',
      ver: 'v7.4.1',
      pods: '3 / 3',
      status: 'Running',
      tone: 'ok',
      podName: 'redis-cluster-v1-0',
      msg: '有状态主从分片与 PVC 持久卷挂载稳定，16384 槽位正常。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'order-prod',
      name: 'mysql-order',
      kind: 'StatefulSet',
      ver: 'v8.4.3',
      pods: '2 / 2',
      status: 'Running',
      tone: 'ok',
      podName: 'mysql-order-0',
      msg: 'Headless 服务直连正常，主从 GTID 复制延迟 0ms。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'observability',
      name: 'node-exporter-agent',
      kind: 'DaemonSet',
      ver: 'v1.8.2',
      pods: '12 / 12',
      status: 'Running',
      tone: 'ok',
      podName: 'node-exporter-w01',
      msg: '已覆盖集群全部 12 个宿主机节点指标采集。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'order-prod',
      name: 'order-worker',
      kind: 'Deployment',
      ver: 'v4.12.0',
      pods: '0 / 2',
      status: '副本不足',
      tone: 'danger',
      podName: 'order-worker-5c1a',
      msg: '节点资源调度不足，Pending 持续 11 分钟。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'payment-prod',
      name: 'settlement-job',
      kind: 'CronJob',
      ver: 'v1.9.2',
      pods: '0 / 1',
      status: '最近执行失败',
      tone: 'warn',
      podName: 'settlement-28841',
      msg: '上游对账接口返回 504，退出码 1。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'inventory-prod',
      name: 'inventory-sync',
      kind: 'Deployment',
      ver: 'v3.2.5',
      pods: '3 / 3',
      status: '更新中',
      tone: 'run',
      podName: 'inventory-sync-9a2e',
      msg: '滚动发布正常推进中。',
    },
    {
      cluster: 'prod-k3s',
      ns: 'observability',
      name: 'loki-gateway',
      kind: 'Deployment',
      ver: 'v2.9.8',
      pods: '2 / 2',
      status: 'Running',
      tone: 'ok',
      podName: 'loki-gateway-4b9c',
      msg: '日志采集链路稳定，所有探针通过。',
    },
    {
      cluster: 'prod-edge',
      ns: 'edge-gateway',
      name: 'pos-edge-proxy',
      kind: 'Deployment',
      ver: 'v1.18.0',
      pods: '4 / 4',
      status: 'Running',
      tone: 'ok',
      podName: 'pos-edge-proxy-8f21',
      msg: '杭州/华东门店边缘网关请求延迟低于 18ms。',
    },
    {
      cluster: 'prod-edge',
      ns: 'iot-ingest',
      name: 'mqtt-broker-relay',
      kind: 'Deployment',
      ver: 'v2.3.1',
      pods: '2 / 3',
      status: '节点波动',
      tone: 'warn',
      podName: 'mqtt-relay-3d12',
      msg: '边缘节点 edge-07 心跳抖动，正重新调度副本。',
    },
    {
      cluster: 'prod-edge',
      ns: 'cdn-relay',
      name: 'static-cache-sync',
      kind: 'CronJob',
      ver: 'v1.4.0',
      pods: '1 / 1',
      status: 'Running',
      tone: 'ok',
      podName: 'static-cache-28910',
      msg: '门店离线包同步已完成。',
    },
    {
      cluster: 'staging-k8s',
      ns: 'order-staging',
      name: 'order-api-canary',
      kind: 'Deployment',
      ver: 'v4.14.0-rc2',
      pods: '2 / 2',
      status: 'Running',
      tone: 'ok',
      podName: 'order-canary-7a11',
      msg: '预发灰度验证通过，等待生产审批。',
    },
    {
      cluster: 'staging-k8s',
      ns: 'payment-staging',
      name: 'risk-engine-mock',
      kind: 'Deployment',
      ver: 'v3.0.1-beta',
      pods: '1 / 1',
      status: 'Running',
      tone: 'ok',
      podName: 'risk-mock-2d88',
      msg: '风控沙箱模拟服务运行正常。',
    },
    {
      cluster: 'legacy-prod',
      ns: 'default',
      name: 'bill-export-legacy',
      kind: 'Deployment',
      ver: 'v1.2.4',
      pods: '1 / 2',
      status: '节点离线降级',
      tone: 'danger',
      podName: 'bill-export-19ab',
      msg: 'legacy-node-04 磁盘压力过高，Pod 被驱逐。',
    },
    {
      cluster: 'legacy-prod',
      ns: 'legacy-billing',
      name: 'tax-reconcile',
      kind: 'CronJob',
      ver: 'v1.0.9',
      pods: '1 / 1',
      status: '慢查询告警',
      tone: 'warn',
      podName: 'tax-reconcile-4410',
      msg: '账务批处理单次耗时超过 15 分钟阈值。',
    },
  ]);

  const [selectedNs, setSelectedNs] = useState<string>('全部');
  const [kindFilter, setKindFilter] = useState('全部');
  const [selectedWorkload, setSelectedWorkload] = useState('payment-service');

  const [createOpen, setCreateOpen] = useState(false);
  const [createTab, setCreateTab] = useState<'form' | 'yaml'>('form');
  const [formName, setFormName] = useState('');
  const [formKind, setFormKind] = useState('Deployment');
  const [formVer, setFormVer] = useState('v1.0.0');
  const [formReplicas, setFormReplicas] = useState(2);
  const [yamlText, setYamlText] = useState(
    `apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: notify-relay\n  namespace: order-prod\nspec:\n  replicas: 2\n  template:\n    spec:\n      containers:\n        - name: notify-relay\n          image: harbor.pantheon.io/order/notify-relay:v1.0.0`,
  );

  const [scaleOpen, setScaleOpen] = useState(false);
  const [targetReplicas, setTargetReplicas] = useState(3);
  const [yamlPreviewOpen, setYamlPreviewOpen] = useState(false);
  const [editWorkloadTarget, setEditWorkloadTarget] = useState<WorkloadItem | null>(null);
  const [deleteWorkloadTarget, setDeleteWorkloadTarget] = useState<WorkloadItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const clusterWorkloads = useMemo(() => {
    const matched = workloads.filter((w) => w.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        ns: defaultNs,
        name: `${activeCluster.name}-ingress-controller`,
        kind: 'Deployment',
        ver: activeCluster.version,
        pods: '2 / 2',
        status: 'Running',
        tone: 'ok' as Tone,
        podName: `${activeCluster.name}-ingress-7b4d`,
        msg: `新接入集群 ${activeCluster.name} 核心网关控制器已就绪。`,
      },
    ];
  }, [workloads, activeCluster]);

  useEffect(() => {
    setSelectedNs('全部');
    setSelectedWorkload(clusterWorkloads[0]?.name ?? '');
  }, [activeCluster.id]);

  const visibleWorkloads = clusterWorkloads.filter(
    (w) =>
      (selectedNs === '全部' || w.ns === selectedNs) &&
      (kindFilter === '全部' ||
        (kindFilter === 'CronJob' ? w.kind === 'CronJob' || w.kind === 'Job' : w.kind === kindFilter)),
  );
  const activeW =
    visibleWorkloads.find((w) => w.name === selectedWorkload) ??
    clusterWorkloads.find((w) => w.name === selectedWorkload) ??
    visibleWorkloads[0] ??
    clusterWorkloads[0];

  const workloadColumns = ['工作负载', '类型', '命名空间', '镜像版本', '副本', '状态'];

  const handleCreateSubmit = () => {
    const targetNs =
      selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs;
    const resolvedName =
      createTab === 'form'
        ? formName.trim() || 'custom-service'
        : yamlText.match(/name:\s*([^\s\n]+)/)?.[1] ?? 'yaml-workload';
    const created: WorkloadItem = {
      cluster: activeCluster.id,
      ns: targetNs,
      name: resolvedName,
      kind: formKind,
      ver: formVer.trim() || 'v1.0.0',
      pods: `${formReplicas} / ${formReplicas}`,
      status: 'Running',
      tone: 'ok',
      podName: `${resolvedName}-6b4f`,
      msg: '所有副本通过 Readiness 探针校验，运行正常。',
    };
    setWorkloads((prev) => [created, ...prev]);
    setSelectedWorkload(created.name);
    setCreateOpen(false);
    setFormName('');
    onToast(
      `已在 ${activeCluster.name} / ${targetNs} 创建 ${created.kind}`,
      `${created.name} (${created.pods} Pods)`,
    );
  };

  const healthyCount = clusterWorkloads.filter((w) => w.tone === 'ok').length;
  const abnormalCount = clusterWorkloads.filter(
    (w) => w.tone === 'danger' || w.tone === 'warn',
  ).length;

  const columns: ColumnProps<WorkloadItem>[] = [
    {
      title: '工作负载',
      dataIndex: 'name',
      width: 224,
      ellipsis: true,
      render: (_: unknown, w) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-[var(--radius-md)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] grid place-items-center shrink-0">
            <IconApps />
          </span>
          <div className="min-w-0 flex-1">
            <Tooltip content={w.name}>
              <div className="font-medium text-[var(--text-primary)] truncate">{w.name}</div>
            </Tooltip>
            <Tooltip content={w.podName}>
              <div className="text-caption text-[var(--text-secondary)] mono truncate">
                {w.podName}
              </div>
            </Tooltip>
          </div>
        </div>
      ),
    },
    {
      title: '类型',
      dataIndex: 'kind',
      width: 116,
      render: (v: string) => <span className="whitespace-nowrap">{v}</span>,
    },
    {
      title: '命名空间',
      dataIndex: 'ns',
      width: 148,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '镜像版本',
      dataIndex: 'ver',
      width: 120,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '副本',
      dataIndex: 'pods',
      width: 96,
      render: (v: string) => (
        <span className="tabular font-medium whitespace-nowrap">{v}</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 164,
      render: (_: unknown, w) => <StatusBadge tone={w.tone}>{w.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, w) => (
        <div className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => {
                setSelectedWorkload(w.name);
                const cur = parseInt(w.pods.split('/')[1] || '2', 10);
                setTargetReplicas(Number.isNaN(cur) ? 2 : cur);
                setScaleOpen(true);
              }}
            >
              扩缩容
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditWorkloadTarget({ ...w })}
            >
              编辑
            </Button>
            <Dropdown
              trigger="click"
              position="br"
              droplist={
                <Menu
                  onClickMenuItem={(key) => {
                    if (key === 'yaml') {
                      setSelectedWorkload(w.name);
                      setYamlPreviewOpen(true);
                    }
                    if (key === 'delete') {
                      setDeleteWorkloadTarget(w);
                    }
                  }}
                >
                  <Menu.Item key="yaml">
                    <IconCode className="mr-1" />
                    查看 YAML
                  </Menu.Item>
                  <Menu.Item key="delete" className="text-[var(--color-error)]">
                    <IconDelete className="mr-1" />
                    删除
                  </Menu.Item>
                </Menu>
              }
            >
              <Button type="text" size="mini" icon={<IconMore />}>
                更多
              </Button>
            </Dropdown>
          </Space>
        </div>
      ),
    },
  ];

  const namespaceItems = [
    {
      key: '全部',
      label: '全部命名空间',
      countText: `${clusterWorkloads.length} workloads`,
      badgeText: activeCluster.name,
      tone: activeCluster.tone,
    },
    ...activeCluster.namespaces.map((n) => ({
      key: n.name,
      label: n.name,
      countText: n.count,
      badgeText: n.status,
      tone: n.tone,
    })),
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 工作负载`}
        title="集群运行工作台"
        description="从命名空间健康态势进入具体工作负载、Pod、事件和日志"
        action="创建资源"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `Kubernetes 工作负载 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${activeCluster.name} 工作负载`,
            value: String(clusterWorkloads.length),
            note: `健康 ${healthyCount} · 命名空间 ${activeCluster.namespaces.length}`,
          },
          {
            label: '集群节点就绪',
            value: `${activeCluster.nodesReady} / ${activeCluster.nodesTotal}`,
            note: activeCluster.version,
            tone: activeCluster.nodesReady < activeCluster.nodesTotal ? 'warn' : 'ok',
          },
          {
            label: 'CPU 使用率',
            value: `${activeCluster.cpuUtil}%`,
            note: `内存 ${activeCluster.memUtil}%`,
          },
          {
            label: '异常工作负载',
            value: String(abnormalCount),
            note: '最近 30 分钟探测',
            tone: abnormalCount > 0 ? 'danger' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          activeW ? (
            <SideRailPanel
              title="异常摘要"
              extra={<StatusBadge tone={activeW.tone}>{activeW.status}</StatusBadge>}
            >
              <div>
                <Typography.Text className="block text-body-lg font-semibold mb-1">
                  {activeW.name}
                </Typography.Text>
                <div className="text-body-sm text-[var(--text-secondary)]">
                  当前关联对象：<span className="mono">{activeW.podName}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-body-sm">
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)] shrink-0">{activeW.kind}</span>
                  <Tooltip content={activeW.name}>
                    <span className="font-medium truncate">{activeW.name}</span>
                  </Tooltip>
                </div>
                <div className="text-center text-[var(--text-tertiary)]">↓</div>
                <div
                  className={`p-2.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-2 ${
                    activeW.tone === 'ok'
                      ? 'bg-[var(--color-success-bg)] border-[var(--color-success)]'
                      : activeW.tone === 'warn'
                        ? 'bg-[var(--color-warning-bg)] border-[var(--color-warning)]'
                        : 'bg-[var(--color-error-bg)] border-[var(--danger-border)]'
                  }`}
                >
                  <span
                    className={`shrink-0 ${
                      activeW.tone === 'ok'
                        ? 'text-[var(--color-success)]'
                        : activeW.tone === 'warn'
                          ? 'text-[var(--color-warning)]'
                          : 'text-[var(--color-error)]'
                    }`}
                  >
                    Pod
                  </span>
                  <Tooltip content={activeW.podName}>
                    <span className="font-medium mono truncate">{activeW.podName}</span>
                  </Tooltip>
                </div>
              </div>

              <Alert
                type={
                  activeW.tone === 'ok'
                    ? 'success'
                    : activeW.tone === 'warn'
                      ? 'warning'
                      : 'error'
                }
                title="诊断说明"
                content={activeW.msg}
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="small"
                  onClick={() => {
                    const cur = parseInt(activeW.pods.split('/')[1] || '2', 10);
                    setTargetReplicas(Number.isNaN(cur) ? 2 : cur);
                    setScaleOpen(true);
                  }}
                >
                  副本扩缩容
                </Button>
                <Button size="small" onClick={() => setYamlPreviewOpen(true)}>
                  查看 YAML
                </Button>
              </div>

              <div className="flex flex-col gap-2">
                <Button type="primary" long onClick={() => onView('k8sPods')}>
                  下钻查看容器组 (Pods)
                </Button>
                <Button long onClick={() => onView('topology')}>
                  打开资源拓扑
                </Button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)] gap-4 items-start">
          <Card className="page-panel" title="命名空间健康" bodyStyle={{ padding: 12 }}>
            <div className="text-caption text-[var(--text-tertiary)] mb-2 px-1">
              按异常优先排序
            </div>
            <div className="flex flex-col gap-1">
              {namespaceItems.map((item) => {
                const isSelected = selectedNs === item.key;
                return (
                  <Tooltip
                    key={item.key}
                    position="right"
                    content={`${item.label} · ${item.countText} · ${item.badgeText}`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedNs(item.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNs(item.key);
                        }
                      }}
                      className={`px-2.5 py-2 rounded-[var(--radius-md)] cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                          : 'hover:bg-[var(--panel-muted)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-medium truncate min-w-0 flex-1">{item.label}</span>
                        <Tag size="small" color={toneTagColor(item.tone)} className="shrink-0">
                          {item.badgeText}
                        </Tag>
                      </div>
                      <div className="text-caption text-[var(--text-secondary)] truncate mt-0.5">
                        {item.countText}
                      </div>
                    </div>
                  </Tooltip>
                );
              })}
            </div>
          </Card>

          <Card className="page-panel">
            <Tabs activeTab={kindFilter} onChange={(k) => setKindFilter(k)}>
              <Tabs.TabPane
                key="全部"
                title={`全部控制器 (${clusterWorkloads.length})`}
              />
              <Tabs.TabPane
                key="Deployment"
                title={`Deployments (${clusterWorkloads.filter((w) => w.kind === 'Deployment').length})`}
              />
              <Tabs.TabPane
                key="StatefulSet"
                title={`StatefulSets (${clusterWorkloads.filter((w) => w.kind === 'StatefulSet').length})`}
              />
              <Tabs.TabPane
                key="DaemonSet"
                title={`DaemonSets (${clusterWorkloads.filter((w) => w.kind === 'DaemonSet').length})`}
              />
              <Tabs.TabPane
                key="CronJob"
                title={`Jobs & CronJobs (${clusterWorkloads.filter((w) => w.kind === 'CronJob' || w.kind === 'Job').length})`}
              />
            </Tabs>

            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <div>
                <Typography.Text className="block font-medium">工作负载控制器</Typography.Text>
                <span className="text-caption text-[var(--text-secondary)]">
                  {activeCluster.name} / {selectedNs} · 点击行查看关联 Pod 或下钻容器组排障台
                </span>
              </div>
              <Space wrap>
                <Button size="small" onClick={() => onView('k8sPods')}>
                  查看全量 Pods
                </Button>
                <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                  导入
                </Button>
                <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                  导出
                </Button>
              </Space>
            </div>

            <AppTable<WorkloadItem>
              rowKey={(w) => `${w.cluster}:${w.ns}:${w.name}`}
              columns={columns}
              data={visibleWorkloads}
              pagination={false}
              rowClassName={(record) =>
                activeW?.name === record.name
                  ? `${SELECTED_ROW_CLASS} cursor-pointer`
                  : 'cursor-pointer'
              }
              onRow={(record) => ({
                onClick: () => setSelectedWorkload(record.name),
              })}
            />
          </Card>
        </div>
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="lg"
        title="创建 Kubernetes 工作负载"
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleCreateSubmit}
            submitText="下发到集群"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            目标上下文：{activeCluster.name} /{' '}
            {selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs}
          </div>

          <Radio.Group
            type="button"
            value={createTab}
            onChange={(v: 'form' | 'yaml') => setCreateTab(v)}
            options={[
              { label: '结构化表单创建', value: 'form' },
              { label: 'YAML 清单编辑', value: 'yaml' },
            ]}
          />

          <Form layout="vertical">
            {createTab === 'form' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Form.Item label="工作负载名称">
                    <Input
                      value={formName}
                      onChange={(v) => setFormName(v)}
                      placeholder="例如：notify-relay"
                    />
                  </Form.Item>
                  <Form.Item label="资源类型">
                    <Select
                      value={formKind}
                      onChange={(v: string) => setFormKind(v)}
                      options={[
                        { label: 'Deployment（无状态服务）', value: 'Deployment' },
                        { label: 'StatefulSet（有状态副本集）', value: 'StatefulSet' },
                        { label: 'DaemonSet（节点守护进程）', value: 'DaemonSet' },
                        { label: 'CronJob（定时任务）', value: 'CronJob' },
                      ]}
                    />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Form.Item label="镜像标签" className="mb-0">
                    <Input className="mono" value={formVer} onChange={(v) => setFormVer(v)} />
                  </Form.Item>
                  <Form.Item label="期望副本数" className="mb-0">
                    <InputNumber
                      min={1}
                      max={20}
                      value={formReplicas}
                      onChange={(v) => setFormReplicas(Math.max(1, Number(v) || 1))}
                      className="w-full"
                    />
                  </Form.Item>
                </div>
              </>
            ) : (
              <Form.Item label="Kubernetes Manifest YAML" className="mb-0">
                <Input.TextArea
                  className="mono"
                  autoSize={{ minRows: 9, maxRows: 14 }}
                  value={yamlText}
                  onChange={(v) => setYamlText(v)}
                />
              </Form.Item>
            )}
          </Form>
        </div>
      </AppModal>

      <AppModal
        visible={scaleOpen}
        size="sm"
        title={`副本扩缩容 · ${activeW.name}`}
        onCancel={() => setScaleOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setScaleOpen(false)}
            onSubmit={() => {
              setWorkloads((prev) =>
                prev.map((w) =>
                  w.cluster === activeCluster.id && w.name === activeW.name
                    ? {
                        ...w,
                        pods: `${targetReplicas} / ${targetReplicas}`,
                        status: 'Running',
                        tone: 'ok',
                      }
                    : w,
                ),
              );
              setScaleOpen(false);
              onToast(
                `已调整 ${activeCluster.name} / ${activeW.name} 副本数`,
                `目标期望副本：${targetReplicas}`,
              );
            }}
            submitText="确认扩缩容"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            命名空间：{activeW.ns} · 当前副本 {activeW.pods}
          </div>
          <div className="flex items-center justify-between gap-3 p-4 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
            <div>
              <div className="font-medium">期望副本数 (Replicas)</div>
              <span className="text-caption text-[var(--text-secondary)]">
                将触发滚动扩缩容调度
              </span>
            </div>
            <InputNumber
              mode="button"
              min={0}
              max={20}
              value={targetReplicas}
              onChange={(v) => setTargetReplicas(Math.max(0, Math.min(20, Number(v) || 0)))}
              style={{ width: 136 }}
            />
          </div>
        </div>
      </AppModal>

      <AppModal
        visible={yamlPreviewOpen}
        size="lg"
        title={`Manifest YAML · ${activeW.name}`}
        onCancel={() => setYamlPreviewOpen(false)}
        footer={
          <Button type="primary" onClick={() => setYamlPreviewOpen(false)}>
            关闭
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="text-caption text-[var(--text-secondary)]">
            {activeCluster.name} / {activeW.ns} ({activeW.kind})
          </div>
          <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] border border-[var(--shell-sider-border)] mono text-caption leading-relaxed overflow-x-auto m-0">
            {`# Cluster Context: ${activeCluster.name} (${activeCluster.endpoint})
apiVersion: apps/v1
kind: ${activeW.kind}
metadata:
  name: ${activeW.name}
  namespace: ${activeW.ns}
spec:
  replicas: ${activeW.pods.split('/')[1]?.trim() || '2'}
  selector:
    matchLabels:
      app: ${activeW.name}
  template:
    spec:
      containers:
        - name: ${activeW.name}
          image: harbor.pantheon.io/order/${activeW.name}:${activeW.ver}
          readinessProbe:
            httpGet:
              path: /health
              port: 8080`}
          </pre>
        </div>
      </AppModal>

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes 工作负载清单 · ${activeCluster.name}`}
        columns={workloadColumns}
        sampleRows={[
          [
            'notify-relay',
            'Deployment',
            activeCluster.namespaces[0]?.name ?? 'default',
            'v1.4.0',
            '2 / 2',
            'Running',
          ],
          [
            'reconcile-cron',
            'CronJob',
            activeCluster.namespaces[1]?.name ?? activeCluster.namespaces[0]?.name ?? 'default',
            'v2.1.0',
            '1 / 1',
            'Running',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const fallbackNs =
            selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs;
          const added: WorkloadItem[] = importedRows.map((cells) => {
            const name = cells[0] || `wl-${Date.now().toString().slice(-4)}`;
            const status = cells[5] || 'Running';
            const tone: Tone =
              status.includes('Crash') || status.includes('不足')
                ? 'danger'
                : status.includes('失败')
                  ? 'warn'
                  : 'ok';
            return {
              cluster: activeCluster.id,
              name,
              kind: cells[1] || 'Deployment',
              ns: cells[2] || fallbackNs,
              ver: cells[3] || 'v1.0.0',
              pods: cells[4] || '2 / 2',
              status,
              tone,
              podName: `${name}-7c2b`,
              msg: `通过清单批量导入创建并下发至 ${activeCluster.name} 调度队列。`,
            };
          });
          setWorkloads((prev) => {
            if (mode === 'upsert') {
              const keys = new Set(added.map((a) => `${a.cluster}:${a.name}`));
              return [...added, ...prev.filter((w) => !keys.has(`${w.cluster}:${w.name}`))];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(
            `已导入 ${added.length} 个工作负载至 ${activeCluster.name}`,
            mode === 'upsert' ? '按名称覆盖更新' : '追加到当前集群视图',
          );
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} 工作负载清单`}
        columns={workloadColumns}
        filteredRows={visibleWorkloads.map((w) => [
          w.name,
          w.kind,
          w.ns,
          w.ver,
          w.pods,
          w.status,
        ])}
        allRows={clusterWorkloads.map((w) => [w.name, w.kind, w.ns, w.ver, w.pods, w.status])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />

      <AppModal
        visible={editWorkloadTarget !== null}
        size="sm"
        title={`编辑工作负载镜像与版本 · ${editWorkloadTarget?.name ?? ''}`}
        onCancel={() => setEditWorkloadTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditWorkloadTarget(null)}
            onSubmit={() => {
              if (!editWorkloadTarget) return;
              setWorkloads((prev) =>
                prev.map((item) =>
                  item.cluster === editWorkloadTarget.cluster &&
                  item.name === editWorkloadTarget.name
                    ? {
                        ...item,
                        ver: editWorkloadTarget.ver.trim() || item.ver,
                        kind: editWorkloadTarget.kind,
                        status: 'Running',
                        tone: 'ok',
                      }
                    : item,
                ),
              );
              onToast(
                '工作负载已滚动更新',
                `${editWorkloadTarget.name} -> ${editWorkloadTarget.ver}`,
              );
              setEditWorkloadTarget(null);
            }}
            submitText="保存并滚动更新"
          />
        }
      >
        {editWorkloadTarget && (
          <Form layout="vertical">
            <div className="text-caption text-[var(--text-secondary)] mb-3">
              {activeCluster.name} / {editWorkloadTarget.ns}
            </div>
            <Form.Item label="控制器类型">
              <Select
                value={editWorkloadTarget.kind}
                onChange={(v: string) =>
                  setEditWorkloadTarget({ ...editWorkloadTarget, kind: v })
                }
                options={['Deployment', 'StatefulSet', 'DaemonSet', 'CronJob'].map((k) => ({
                  label: k,
                  value: k,
                }))}
              />
            </Form.Item>
            <Form.Item label="目标镜像版本 Tag" required className="mb-0">
              <Input
                className="mono"
                value={editWorkloadTarget.ver}
                onChange={(v) =>
                  setEditWorkloadTarget({ ...editWorkloadTarget, ver: v })
                }
              />
            </Form.Item>
          </Form>
        )}
      </AppModal>

      <AppModal
        visible={deleteWorkloadTarget !== null}
        size="sm"
        title="确认删除工作负载"
        onCancel={() => setDeleteWorkloadTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setDeleteWorkloadTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteWorkloadTarget) return;
                setWorkloads((prev) =>
                  prev.filter(
                    (item) =>
                      !(
                        item.cluster === deleteWorkloadTarget.cluster &&
                        item.name === deleteWorkloadTarget.name
                      ),
                  ),
                );
                onToast(
                  '已删除工作负载',
                  `${deleteWorkloadTarget.ns}/${deleteWorkloadTarget.name}`,
                );
                setDeleteWorkloadTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteWorkloadTarget && (
            <Typography.Text className="font-medium">
              即将销毁 {deleteWorkloadTarget.kind}/{deleteWorkloadTarget.name}
            </Typography.Text>
          )}
          <p className="text-[var(--text-secondary)] m-0">
            删除工作负载控制器将同步终止其管理的全部运行中 Pod 副本。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default WorkloadList;
