import React, { useMemo, useState } from 'react';
import { Edit3, RefreshCw, Trash2 } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, ResourceFormModal, StatusBadge } from '../../shared';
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
  const [syncSources, setSyncSources] = useState([
    { id: 'src-1', name: 'prod-k3s-api-discovery', kind: 'Kubernetes API', endpoint: 'https://10.24.0.10:6443', interval: '每 5 分钟', status: '同步正常' },
    { id: 'src-2', name: 'prod-edge-agent-sync', kind: 'Kubernetes API', endpoint: 'https://edge-api.pantheon.internal:6443', interval: '每 15 分钟', status: '同步正常' },
    { id: 'src-3', name: 'prom-sd-exporter', kind: 'Prometheus SD', endpoint: 'http://prom.prod.pantheon.internal:9090/api/v1/targets', interval: '每 5 分钟', status: '同步正常' },
  ]);
  const [editSourceTarget, setEditSourceTarget] = useState<(typeof syncSources)[number] | null>(null);

  const clusterConflicts = useMemo(
    () => conflicts.filter((c) => c.cluster === activeCluster.id),
    [conflicts, activeCluster.id],
  );
  const unresolvedCount = clusterConflicts.filter((c) => !c.resolved).length;
  const syncRunCount = syncSeqMap[activeCluster.id] ?? 0;
  const discoveredCount = activeCluster.nodesTotal * 18 + activeCluster.namespaces.length * 14 + syncRunCount * 3;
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
      strategy === 'cluster' ? '已采用集群主发现记录合并到 CMDB' : '已保留 CMDB 原有登记属性并忽略本次变更',
    );
  };

  const triggerSyncNow = () => {
    setSyncSeqMap((prev) => ({ ...prev, [activeCluster.id]: (prev[activeCluster.id] ?? 0) + 1 }));
    onToast(
      `已触发 ${activeCluster.name} 资源同步`,
      `从 ${activeCluster.endpoint} 拉取命名空间与工作负载元数据并对齐 CMDB`,
    );
  };

  return (
    <LegacyPageContainer>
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
          <button type="button" className="btn btn-sm" onClick={triggerSyncNow}>
            <RefreshCw size={13} />
            <span>立即同步当前集群</span>
          </button>
        }
      />

      <MetricCardGrid
        items={[
          { label: `${activeCluster.name} 数据源`, value: activeCluster.authMode === 'agent' ? 'Agent 上报' : 'API 轮询', note: activeCluster.endpoint },
          { label: '本轮发现对象', value: String(discoveredCount), note: `标准化实体 ${standardizedCount}` },
          { label: '待处理冲突', value: String(unresolvedCount), note: unresolvedCount > 0 ? '归属或唯一键冲突' : '全部冲突已解决', tone: unresolvedCount > 0 ? 'warn' : 'ok' },
          { label: '同步健康度', value: activeCluster.tone === 'ok' ? '正常' : '降级', note: `RTT ${activeCluster.latencyMs}ms`, tone: activeCluster.tone },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel title={`${activeCluster.name} 同步冲突`}>
            <div className="flex flex-col gap-2.5">
              {clusterConflicts.length > 0 ? (
                clusterConflicts.map((c) => (
                  <div key={c.name} className="p-3 rounded-lg border border-[var(--border)]">
                    <div className="flex items-center justify-between mb-1">
                      <strong className="text-[13px]">{c.name}</strong>
                      <StatusBadge tone={c.tone}>{c.risk}</StatusBadge>
                    </div>
                    <p className="text-[12px] text-[var(--text-secondary)] mb-2">{c.msg}</p>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={c.resolved}
                      onClick={() => setConflictTarget(c)}
                    >
                      {c.resolved ? '已合并' : '合并解决'}
                    </button>
                  </div>
                ))
              ) : (
                <div className="insight-box info m-0">
                  <strong>{activeCluster.name} 无待处理冲突</strong>
                  <p>当前集群全部命名空间与工作负载均已与 CMDB 自动对齐。</p>
                </div>
              )}
            </div>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <strong className="text-[15px]">{activeCluster.name} 资源发现流水线</strong>
              <small className="block text-[12px] text-[var(--text-secondary)]">
                {activeCluster.endpoint} · 每 5 分钟 {syncRunCount > 0 ? `· 刚刚手动同步 (#${syncRunCount})` : '· 最近运行 14:30'}
              </small>
            </div>
            <StatusBadge tone="run">{syncRunCount > 0 ? '已完成最新同步' : '同步中 78%'}</StatusBadge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { title: 'Kubernetes', desc: `发现 ${discoveredCount} 个对象`, tone: 'ok' as const },
              { title: '标准化', desc: '过滤临时 Pod', tone: 'ok' as const },
              { title: '匹配去重', desc: `${unresolvedCount} 个冲突`, tone: unresolvedCount > 0 ? ('warn' as const) : ('ok' as const) },
              { title: 'CMDB', desc: `更新 ${activeCluster.nodesTotal * 2 + 4} 个资产`, tone: 'run' as const },
              { title: '服务管理', desc: `绑定 ${activeCluster.namespaces.length} 个域`, tone: 'idle' as const },
            ].map((s) => (
              <div key={s.title} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
                <strong className="block text-[13px] mb-1">{s.title}</strong>
                <StatusBadge tone={s.tone}>{s.desc}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 tabular">
            {[
              { val: String(discoveredCount), label: '原始资源' },
              { val: String(standardizedCount), label: '标准化实体' },
              { val: String(unresolvedCount), label: '待解决冲突' },
              { val: String(activeCluster.namespaces.length * 8), label: '计划更新' },
            ].map((st) => (
              <div key={st.label} className="p-3.5 rounded-lg border border-[var(--border-subtle)] text-center">
                <strong className="block text-[20px]">{st.val}</strong>
                <small className="text-[12px] text-[var(--text-secondary)]">{st.label}</small>
              </div>
            ))}
          </div>

          <div className="panel mt-2">
            <div className="card-head">
              <div className="card-head-title">
                <strong>已接入资源同步源 ({syncSources.length})</strong>
                <small>定时拉取集群与云资源元数据并对齐 CMDB 资产标签</small>
              </div>
            </div>
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>同步源名称</th>
                  <th>数据源类型</th>
                  <th>连接端点</th>
                  <th>同步周期</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {syncSources.map((src) => (
                  <tr key={src.id}>
                    <td className="font-semibold mono">{src.name}</td>
                    <td>{src.kind}</td>
                    <td className="mono text-[12px]">{src.endpoint}</td>
                    <td>{src.interval}</td>
                    <td>
                      <StatusBadge tone="ok">{src.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={triggerSyncNow}
                        >
                          同步
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditSourceTarget({ ...src })}
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={() => {
                            setSyncSources((prev) => prev.filter((item) => item.id !== src.id));
                            onToast('已删除资源同步源', src.name);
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
          </div>
        </section>
      </LegacyPageSplitLayout>

      <ResourceFormModal
        visible={createSourceOpen}
        title={`接入新资源同步源 · ${activeCluster.name}`}
        subtitle="支持 Kubernetes API、阿里云 ACK、AWS EKS 或 Prometheus 服务发现"
        submitLabel="测试并保存"
        fields={[
          { name: 'name', label: '同步源名称', required: true, defaultValue: `${activeCluster.name}-discovery`, placeholder: '例如：aliyun-ack-prod' },
          { name: 'kind', label: '数据源类型', type: 'select', options: ['Kubernetes API', '阿里云 ECS / RDS', 'AWS EC2 / EKS', 'Prometheus SD'], required: true },
          { name: 'endpoint', label: 'Endpoint / 凭据引用', required: true, defaultValue: activeCluster.endpoint },
          { name: 'interval', label: '轮询同步周期', type: 'select', options: ['每 5 分钟', '每 15 分钟', '每小时'], required: true },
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
          { name: 'name', label: '同步源名称', required: true, defaultValue: editSourceTarget?.name ?? '' },
          { name: 'kind', label: '数据源类型', type: 'select', options: ['Kubernetes API', '阿里云 ECS / RDS', 'AWS EC2 / EKS', 'Prometheus SD'], defaultValue: editSourceTarget?.kind ?? 'Kubernetes API', required: true },
          { name: 'endpoint', label: 'Endpoint / 凭据引用', required: true, defaultValue: editSourceTarget?.endpoint ?? '' },
          { name: 'interval', label: '轮询同步周期', type: 'select', options: ['每 5 分钟', '每 15 分钟', '每小时'], defaultValue: editSourceTarget?.interval ?? '每 5 分钟', required: true },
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

      <LegacyAppModal
        visible={!!conflictTarget}
        size="md"
        title={`同步冲突比对与裁决 · ${conflictTarget?.name ?? ''}`}
        subtitle={conflictTarget?.msg}
        onCancel={() => setConflictTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConflictTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => conflictTarget && resolveConflict(conflictTarget.name, 'cmdb')}
            >
              保留 CMDB 记录
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => conflictTarget && resolveConflict(conflictTarget.name, 'cluster')}
            >
              以集群发现为准合并
            </button>
          </>
        }
      >
        {conflictTarget && (
          <div className="flex flex-col gap-3">
            <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
              <small className="block text-[12px] font-semibold text-[var(--text-secondary)] mb-1">CMDB 现有台账记录</small>
              <strong className="text-[13px] text-[var(--text-primary)]">{conflictTarget.cmdbVal}</strong>
            </div>
            <div className="p-3 rounded-lg border border-[#98b9fa] bg-[var(--primary-soft)]">
              <small className="block text-[12px] font-semibold text-[#155eef] mb-1">集群最新自动发现（推荐合并）</small>
              <strong className="text-[13px] text-[var(--text-primary)]">{conflictTarget.clusterVal}</strong>
            </div>
          </div>
        )}
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default K8sSyncPage;
