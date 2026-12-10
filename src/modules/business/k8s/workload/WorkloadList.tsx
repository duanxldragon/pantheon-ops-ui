import React, { useEffect, useMemo, useState } from 'react';
import { Container, Download, Edit3, Minus, Plus, Trash2, Upload } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../../components';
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

const WorkloadList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [workloads, setWorkloads] = useState<WorkloadItem[]>([
    { cluster: 'prod-k3s', ns: 'order-prod', name: 'payment-service', kind: 'Deployment', ver: 'v2.7.1', pods: '2 / 3', status: 'CrashLoopBackOff', tone: 'danger', podName: 'payment-7d9f-x8p2', msg: 'Readiness probe 返回 503，容器日志显示数据库连接超时。' },
    { cluster: 'prod-k3s', ns: 'order-prod', name: 'redis-cluster-v1', kind: 'StatefulSet', ver: 'v7.4.1', pods: '3 / 3', status: 'Running', tone: 'ok', podName: 'redis-cluster-v1-0', msg: '有状态主从分片与 PVC 持久卷挂载稳定，16384 槽位正常。' },
    { cluster: 'prod-k3s', ns: 'order-prod', name: 'mysql-order', kind: 'StatefulSet', ver: 'v8.4.3', pods: '2 / 2', status: 'Running', tone: 'ok', podName: 'mysql-order-0', msg: 'Headless 服务直连正常，主从 GTID 复制延迟 0ms。' },
    { cluster: 'prod-k3s', ns: 'observability', name: 'node-exporter-agent', kind: 'DaemonSet', ver: 'v1.8.2', pods: '12 / 12', status: 'Running', tone: 'ok', podName: 'node-exporter-w01', msg: '已覆盖集群全部 12 个宿主机节点指标采集。' },
    { cluster: 'prod-k3s', ns: 'order-prod', name: 'order-worker', kind: 'Deployment', ver: 'v4.12.0', pods: '0 / 2', status: '副本不足', tone: 'danger', podName: 'order-worker-5c1a', msg: '节点资源调度不足，Pending 持续 11 分钟。' },
    { cluster: 'prod-k3s', ns: 'payment-prod', name: 'settlement-job', kind: 'CronJob', ver: 'v1.9.2', pods: '0 / 1', status: '最近执行失败', tone: 'warn', podName: 'settlement-28841', msg: '上游对账接口返回 504，退出码 1。' },
    { cluster: 'prod-k3s', ns: 'inventory-prod', name: 'inventory-sync', kind: 'Deployment', ver: 'v3.2.5', pods: '3 / 3', status: '更新中', tone: 'run', podName: 'inventory-sync-9a2e', msg: '滚动发布正常推进中。' },
    { cluster: 'prod-k3s', ns: 'observability', name: 'loki-gateway', kind: 'Deployment', ver: 'v2.9.8', pods: '2 / 2', status: 'Running', tone: 'ok', podName: 'loki-gateway-4b9c', msg: '日志采集链路稳定，所有探针通过。' },
    { cluster: 'prod-edge', ns: 'edge-gateway', name: 'pos-edge-proxy', kind: 'Deployment', ver: 'v1.18.0', pods: '4 / 4', status: 'Running', tone: 'ok', podName: 'pos-edge-proxy-8f21', msg: '杭州/华东门店边缘网关请求延迟低于 18ms。' },
    { cluster: 'prod-edge', ns: 'iot-ingest', name: 'mqtt-broker-relay', kind: 'Deployment', ver: 'v2.3.1', pods: '2 / 3', status: '节点波动', tone: 'warn', podName: 'mqtt-relay-3d12', msg: '边缘节点 edge-07 心跳抖动，正重新调度副本。' },
    { cluster: 'prod-edge', ns: 'cdn-relay', name: 'static-cache-sync', kind: 'CronJob', ver: 'v1.4.0', pods: '1 / 1', status: 'Running', tone: 'ok', podName: 'static-cache-28910', msg: '门店离线包同步已完成。' },
    { cluster: 'staging-k8s', ns: 'order-staging', name: 'order-api-canary', kind: 'Deployment', ver: 'v4.14.0-rc2', pods: '2 / 2', status: 'Running', tone: 'ok', podName: 'order-canary-7a11', msg: '预发灰度验证通过，等待生产审批。' },
    { cluster: 'staging-k8s', ns: 'payment-staging', name: 'risk-engine-mock', kind: 'Deployment', ver: 'v3.0.1-beta', pods: '1 / 1', status: 'Running', tone: 'ok', podName: 'risk-mock-2d88', msg: '风控沙箱模拟服务运行正常。' },
    { cluster: 'legacy-prod', ns: 'default', name: 'bill-export-legacy', kind: 'Deployment', ver: 'v1.2.4', pods: '1 / 2', status: '节点离线降级', tone: 'danger', podName: 'bill-export-19ab', msg: 'legacy-node-04 磁盘压力过高，Pod 被驱逐。' },
    { cluster: 'legacy-prod', ns: 'legacy-billing', name: 'tax-reconcile', kind: 'CronJob', ver: 'v1.0.9', pods: '1 / 1', status: '慢查询告警', tone: 'warn', podName: 'tax-reconcile-4410', msg: '账务批处理单次耗时超过 15 分钟阈值。' },
  ]);

  const [selectedNs, setSelectedNs] = useState<string>(activeCluster.namespaces[0]?.name ?? '全部');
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
      (kindFilter === '全部' || w.kind === kindFilter),
  );
  const activeW =
    visibleWorkloads.find((w) => w.name === selectedWorkload) ??
    clusterWorkloads.find((w) => w.name === selectedWorkload) ??
    visibleWorkloads[0] ??
    clusterWorkloads[0];

  const workloadColumns = ['工作负载', '类型', '命名空间', '镜像版本', '副本', '状态'];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNs = selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs;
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
    onToast(`已在 ${activeCluster.name} / ${targetNs} 创建 ${created.kind}`, `${created.name} (${created.pods} Pods)`);
  };

  const healthyCount = clusterWorkloads.filter((w) => w.tone === 'ok').length;
  const abnormalCount = clusterWorkloads.filter((w) => w.tone === 'danger' || w.tone === 'warn').length;

  return (
    <LegacyPageContainer>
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
        items={[
          { label: `${activeCluster.name} 工作负载`, value: String(clusterWorkloads.length), note: `健康 ${healthyCount} · 命名空间 ${activeCluster.namespaces.length}` },
          { label: '集群节点就绪', value: `${activeCluster.nodesReady} / ${activeCluster.nodesTotal}`, note: activeCluster.version, tone: activeCluster.nodesReady < activeCluster.nodesTotal ? 'warn' : 'ok' },
          { label: 'CPU 使用率', value: `${activeCluster.cpuUtil}%`, note: `内存 ${activeCluster.memUtil}%` },
          { label: '异常工作负载', value: String(abnormalCount), note: '最近 30 分钟探测', tone: abnormalCount > 0 ? 'danger' : 'ok' },
        ]}
      />

      <LegacyPageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left">
            <div className="card-head">
              <div className="card-head-title">
                <strong>命名空间健康</strong>
                <small>按异常优先排序</small>
              </div>
            </div>
            <div className="p-2 flex flex-col gap-1">
              <button
                type="button"
                className={`sidebar-list-btn ${selectedNs === '全部' ? 'active' : ''}`}
                onClick={() => setSelectedNs('全部')}
              >
                <div className="flex-1 min-w-0">
                  <strong className="block truncate">全部命名空间</strong>
                  <small className="text-[12px] text-[var(--text-secondary)]">{clusterWorkloads.length} workloads</small>
                </div>
                <StatusBadge tone={activeCluster.tone}>{activeCluster.name}</StatusBadge>
              </button>
              {activeCluster.namespaces.map((n) => (
                <button
                  type="button"
                  key={n.name}
                  className={`sidebar-list-btn ${selectedNs === n.name ? 'active' : ''}`}
                  onClick={() => setSelectedNs(n.name)}
                >
                  <div className="flex-1 min-w-0">
                    <strong className="block truncate">{n.name}</strong>
                    <small className="text-[12px] text-[var(--text-secondary)]">{n.count}</small>
                  </div>
                  <StatusBadge tone={n.tone}>{n.status}</StatusBadge>
                </button>
              ))}
            </div>
          </aside>
        }
        rightRail={
          <LegacySideRailPanel
            title="异常摘要"
            extra={<StatusBadge tone={activeW.tone}>{activeW.status}</StatusBadge>}
          >
            <h3 className="text-[16px] font-bold mb-1">{activeW.name}</h3>
            <p className="text-[13px] text-[var(--text-secondary)] mb-3">
              当前关联对象：{activeW.podName}
            </p>

            <div className="flex flex-col gap-1.5 text-[13px] mb-3">
              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex justify-between">
                <span className="text-[var(--text-secondary)]">{activeW.kind}</span>
                <strong>{activeW.name}</strong>
              </div>
              <div className="text-center text-[var(--text-muted)]">↓</div>
              <div className="p-2.5 rounded-lg bg-[#fef3f2] border border-[#fecdca] flex justify-between">
                <span className="text-[#b42318]">Pod</span>
                <strong className="mono">{activeW.podName}</strong>
              </div>
            </div>

            <div className="insight-box danger">
              <strong>诊断说明</strong>
              <p>{activeW.msg}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const cur = parseInt(activeW.pods.split('/')[1] || '2', 10);
                  setTargetReplicas(Number.isNaN(cur) ? 2 : cur);
                  setScaleOpen(true);
                }}
              >
                副本扩缩容
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setYamlPreviewOpen(true)}
              >
                查看 YAML
              </button>
            </div>

            <div className="flex flex-col gap-2 mt-2">
              <button type="button" className="btn btn-primary btn-wide" onClick={() => onView('k8sPods')}>
                下钻查看容器组 (Pods)
              </button>
              <button type="button" className="btn btn-wide" onClick={() => onView('topology')}>
                打开资源拓扑
              </button>
            </div>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <div className="tab-bar px-4 mb-0 mt-0">
            {[
              { key: '全部', label: `全部控制器 (${clusterWorkloads.length})` },
              { key: 'Deployment', label: `Deployments (${clusterWorkloads.filter((w) => w.kind === 'Deployment').length})` },
              { key: 'StatefulSet', label: `StatefulSets (${clusterWorkloads.filter((w) => w.kind === 'StatefulSet').length})` },
              { key: 'DaemonSet', label: `DaemonSets (${clusterWorkloads.filter((w) => w.kind === 'DaemonSet').length})` },
              { key: 'CronJob', label: `Jobs & CronJobs (${clusterWorkloads.filter((w) => w.kind === 'CronJob' || w.kind === 'Job').length})` },
            ].map((t) => (
              <button
                type="button"
                key={t.key}
                className={kindFilter === t.key ? 'active' : ''}
                onClick={() => setKindFilter(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="card-head">
            <div className="card-head-title">
              <strong>工作负载控制器</strong>
              <small>{activeCluster.name} / {selectedNs} · 点击行查看关联 Pod 或下钻容器组排障台</small>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" className="btn btn-sm" onClick={() => onView('k8sPods')}>
                <span>查看全量 Pods</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                <Upload size={13} />
                <span>导入</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                <Download size={13} />
                <span>导出</span>
              </button>
            </div>
          </div>
          <LegacyAppTable>
            <thead>
              <tr>
                <th>工作负载</th>
                <th>类型</th>
                <th>命名空间</th>
                <th>镜像版本</th>
                <th>副本</th>
                <th>状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleWorkloads.map((w) => (
                <tr
                  key={w.name}
                  onClick={() => setSelectedWorkload(w.name)}
                  className={`cursor-pointer ${activeW.name === w.name ? 'bg-[var(--primary-soft)]' : ''}`}
                >
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="record-badge-icon">
                        <Container size={14} />
                      </span>
                      <div>
                        <strong className="block">{w.name}</strong>
                        <small className="text-[12px] text-[var(--text-secondary)] mono">{w.podName}</small>
                      </div>
                    </div>
                  </td>
                  <td>{w.kind}</td>
                  <td className="mono">{w.ns}</td>
                  <td className="mono">{w.ver}</td>
                  <td className="tabular font-semibold">{w.pods}</td>
                  <td>
                    <StatusBadge tone={w.tone}>{w.status}</StatusBadge>
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWorkload(w.name);
                          const cur = parseInt(w.pods.split('/')[1] || '2', 10);
                          setTargetReplicas(Number.isNaN(cur) ? 2 : cur);
                          setScaleOpen(true);
                        }}
                      >
                        扩缩容
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditWorkloadTarget({ ...w });
                        }}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWorkload(w.name);
                          setYamlPreviewOpen(true);
                        }}
                      >
                        YAML
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteWorkloadTarget(w);
                        }}
                      >
                        <Trash2 size={12} />
                        <span>删除</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={createOpen}
        size="lg"
        title="创建 Kubernetes 工作负载"
        subtitle={`目标上下文：${activeCluster.name} / ${selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs}`}
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="k8s-create-form" className="btn btn-primary">
              下发到集群
            </button>
          </>
        }
      >
        <div className="segmented w-full mb-4">
          <button
            type="button"
            className={`flex-1 ${createTab === 'form' ? 'on-blue' : ''}`}
            onClick={() => setCreateTab('form')}
          >
            结构化表单创建
          </button>
          <button
            type="button"
            className={`flex-1 ${createTab === 'yaml' ? 'on-blue' : ''}`}
            onClick={() => setCreateTab('yaml')}
          >
            YAML 清单编辑
          </button>
        </div>

        <form id="k8s-create-form" onSubmit={handleCreateSubmit} className="flex flex-col gap-3">
          {createTab === 'form' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-field m-0">
                  <span>工作负载名称</span>
                  <input
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="例如：notify-relay"
                  />
                </label>
                <label className="form-field m-0">
                  <span>资源类型</span>
                  <select value={formKind} onChange={(e) => setFormKind(e.target.value)}>
                    <option value="Deployment">Deployment（无状态服务）</option>
                    <option value="StatefulSet">StatefulSet（有状态副本集）</option>
                    <option value="DaemonSet">DaemonSet（节点守护进程）</option>
                    <option value="CronJob">CronJob（定时任务）</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-field m-0">
                  <span>镜像标签</span>
                  <input value={formVer} onChange={(e) => setFormVer(e.target.value)} />
                </label>
                <label className="form-field m-0">
                  <span>期望副本数</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={formReplicas}
                    onChange={(e) => setFormReplicas(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>
              </div>
            </>
          ) : (
            <label className="form-field m-0">
              <span>Kubernetes Manifest YAML</span>
              <textarea
                className="code min-h-[210px]"
                value={yamlText}
                onChange={(e) => setYamlText(e.target.value)}
              />
            </label>
          )}
        </form>
      </LegacyAppModal>

      <LegacyAppModal
        visible={scaleOpen}
        size="sm"
        title={`副本扩缩容 · ${activeW.name}`}
        subtitle={`命名空间：${activeW.ns} · 当前副本 ${activeW.pods}`}
        onCancel={() => setScaleOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setScaleOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setWorkloads((prev) =>
                  prev.map((w) =>
                    w.cluster === activeCluster.id && w.name === activeW.name
                      ? { ...w, pods: `${targetReplicas} / ${targetReplicas}`, status: 'Running', tone: 'ok' }
                      : w,
                  ),
                );
                setScaleOpen(false);
                onToast(`已调整 ${activeCluster.name} / ${activeW.name} 副本数`, `目标期望副本：${targetReplicas}`);
              }}
            >
              确认扩缩容
            </button>
          </>
        }
      >
        <div className="flex items-center justify-between p-4 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
          <div>
            <strong className="block text-[14px]">期望副本数 (Replicas)</strong>
            <small className="text-[12px] text-[var(--text-secondary)]">将触发滚动扩缩容调度</small>
          </div>
          <div className="counter-group">
            <button
              type="button"
              onClick={() => setTargetReplicas((r) => Math.max(0, r - 1))}
              aria-label="减少副本"
            >
              <Minus size={14} />
            </button>
            <strong>{targetReplicas}</strong>
            <button
              type="button"
              onClick={() => setTargetReplicas((r) => Math.min(20, r + 1))}
              aria-label="增加副本"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </LegacyAppModal>

      <LegacyAppModal
        visible={yamlPreviewOpen}
        size="lg"
        title={`Manifest YAML · ${activeW.name}`}
        subtitle={`${activeCluster.name} / ${activeW.ns} (${activeW.kind})`}
        onCancel={() => setYamlPreviewOpen(false)}
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setYamlPreviewOpen(false)}>
            关闭
          </button>
        }
      >
        <pre className="p-4 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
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
      </LegacyAppModal>

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes 工作负载清单 · ${activeCluster.name}`}
        columns={workloadColumns}
        sampleRows={[
          ['notify-relay', 'Deployment', activeCluster.namespaces[0]?.name ?? 'default', 'v1.4.0', '2 / 2', 'Running'],
          ['reconcile-cron', 'CronJob', activeCluster.namespaces[1]?.name ?? activeCluster.namespaces[0]?.name ?? 'default', 'v2.1.0', '1 / 1', 'Running'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const fallbackNs = selectedNs === '全部' ? activeCluster.namespaces[0]?.name ?? 'default' : selectedNs;
          const added: WorkloadItem[] = importedRows.map((cells) => {
            const name = cells[0] || `wl-${Date.now().toString().slice(-4)}`;
            const status = cells[5] || 'Running';
            const tone: Tone = status.includes('Crash') || status.includes('不足') ? 'danger' : status.includes('失败') ? 'warn' : 'ok';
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
          onToast(`已导入 ${added.length} 个工作负载至 ${activeCluster.name}`, mode === 'upsert' ? '按名称覆盖更新' : '追加到当前集群视图');
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} 工作负载清单`}
        columns={workloadColumns}
        filteredRows={visibleWorkloads.map((w) => [w.name, w.kind, w.ns, w.ver, w.pods, w.status])}
        allRows={clusterWorkloads.map((w) => [w.name, w.kind, w.ns, w.ver, w.pods, w.status])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
      <LegacyAppModal
        visible={editWorkloadTarget !== null}
        size="sm"
        title={`编辑工作负载镜像与版本 · ${editWorkloadTarget?.name ?? ''}`}
        subtitle={editWorkloadTarget ? `${activeCluster.name} / ${editWorkloadTarget.ns}` : ''}
        onCancel={() => setEditWorkloadTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditWorkloadTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editWorkloadTarget) return;
                setWorkloads((prev) =>
                  prev.map((item) =>
                    item.cluster === editWorkloadTarget.cluster && item.name === editWorkloadTarget.name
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
                onToast('工作负载已滚动更新', `${editWorkloadTarget.name} -> ${editWorkloadTarget.ver}`);
                setEditWorkloadTarget(null);
              }}
            >
              保存并滚动更新
            </button>
          </>
        }
      >
        {editWorkloadTarget && (
          <div className="flex flex-col gap-3">
            <label className="form-field m-0">
              <span>控制器类型</span>
              <select
                value={editWorkloadTarget.kind}
                onChange={(e) =>
                  setEditWorkloadTarget({ ...editWorkloadTarget, kind: e.target.value })
                }
              >
                <option value="Deployment">Deployment</option>
                <option value="StatefulSet">StatefulSet</option>
                <option value="DaemonSet">DaemonSet</option>
                <option value="CronJob">CronJob</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>目标镜像版本 Tag *</span>
              <input
                className="mono"
                value={editWorkloadTarget.ver}
                onChange={(e) =>
                  setEditWorkloadTarget({ ...editWorkloadTarget, ver: e.target.value })
                }
              />
            </label>
          </div>
        )}
      </LegacyAppModal>

      <LegacyAppModal
        visible={deleteWorkloadTarget !== null}
        size="sm"
        title="确认删除工作负载"
        subtitle={deleteWorkloadTarget ? `即将销毁 ${deleteWorkloadTarget.kind}/${deleteWorkloadTarget.name}` : ''}
        onCancel={() => setDeleteWorkloadTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteWorkloadTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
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
                onToast('已删除工作负载', `${deleteWorkloadTarget.ns}/${deleteWorkloadTarget.name}`);
                setDeleteWorkloadTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除工作负载控制器将同步终止其管理的全部运行中 Pod 副本。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default WorkloadList;
