import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Boxes,
  Layers,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
} from '../../shared';
import { useK8sClusters } from '../shared/K8sClusterContext';

const NAMESPACE_ACTION_GROUPS: Array<{
  key: string;
  label: string;
  perms: string;
}> = [
  { key: 'workload', label: '工作负载扩缩容与滚动重启', perms: 'workload:scale, workload:restart' },
  { key: 'service', label: 'Service 与 Ingress 暴露管理', perms: 'service:*, ingress:*' },
  { key: 'configmap', label: 'ConfigMap 热配置变更', perms: 'configmap:create, configmap:delete' },
  { key: 'secret', label: 'Secret 密文只写托管', perms: 'secret:create, secret:delete' },
  { key: 'pvc', label: 'PVC 持久卷声明管理', perms: 'pvc:create, pvc:delete' },
  { key: 'release', label: 'Helm Chart 版本发布', perms: 'release:create' },
];

export interface ClusterDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const ClusterDetail: React.FC<ClusterDetailProps> = ({ onView, onToast }) => {
  const {
    clusters,
    activeCluster,
    setActiveClusterId,
    updateCluster,
  } = useK8sClusters();

  const [tab, setTab] = useState<'nodes' | 'namespaces' | 'addons'>('nodes');
  const [cordonedMap, setCordonedMap] = useState<Record<string, boolean>>({});
  const [nsModalOpen, setNsModalOpen] = useState(false);
  const [newNsName, setNewNsName] = useState('');
  const [checkedGroups, setCheckedGroups] = useState<string[]>([
    'workload',
    'service',
    'configmap',
  ]);

  const clusterNodes = useMemo(() => {
    const count = Math.min(activeCluster.nodesTotal, 6);
    return Array.from({ length: count }, (_, idx) => {
      const isControl = idx < 2;
      const notReady =
        activeCluster.nodesReady < activeCluster.nodesTotal && idx === count - 1;
      const nodeName = `${activeCluster.name}-${isControl ? 'master' : 'worker'}-0${idx + 1}`;
      return {
        name: nodeName,
        role: isControl ? 'control-plane,etcd' : 'worker',
        internalIp: `10.24.${activeCluster.id === 'prod-k3s' ? 20 : 28}.${11 + idx}`,
        kubelet: activeCluster.version,
        cpuPct: Math.min(94, activeCluster.cpuUtil + (idx % 3) * 6 - 5),
        memPct: Math.min(92, activeCluster.memUtil + (idx % 2) * 5 - 3),
        pods: `${14 + idx * 3} / 110`,
        ready: !notReady,
      };
    });
  }, [activeCluster]);

  const handleCreateNamespace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNsName.trim();
    if (!trimmed) return;
    updateCluster(activeCluster.id, {
      namespaces: [
        ...activeCluster.namespaces,
        {
          name: trimmed,
          status: '健康',
          count: `0 workloads · 授权 ${checkedGroups.length} 组`,
          tone: 'ok',
        },
      ],
    });
    setNewNsName('');
    setNsModalOpen(false);
    onToast(
      `受管命名空间「${trimmed}」已创建`,
      `已写入集群 ${activeCluster.name} 并绑定 ${checkedGroups.length} 组 RBAC 动作白名单`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 集群详情"
        title={`集群详情 · ${activeCluster.name} (/business/k8s/cluster/${activeCluster.id})`}
        badge={<StatusBadge tone={activeCluster.tone}>{activeCluster.status}</StatusBadge>}
        description="对齐 pantheon-ops ClusterDetail 二级路由页：查看控制面连接与证书健康、节点池调度状态、受管命名空间与 RBAC 动作白名单。"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('clusters')}
            >
              <ArrowLeft size={13} />
              <span>返回集群列表</span>
            </button>
            <select
              className="select"
              aria-label="切换 Kubernetes 集群"
              value={activeCluster.id}
              onChange={(e) => setActiveClusterId(e.target.value)}
            >
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.version} · {c.envTag})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn"
              onClick={() =>
                onToast(
                  '集群元数据同步完成 (syncK8sCluster)',
                  `${activeCluster.name} 节点、Namespace 与工作负载快照已刷新`,
                )
              }
            >
              <RefreshCw size={13} />
              <span>同步元数据</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onView('k8s')}
            >
              <Layers size={13} />
              <span>查看工作负载</span>
            </button>
          </div>
        }
      />

      <GovernanceSummaryBar
        metrics={[
          {
            label: 'K8s 版本 / RTT 延迟',
            value: `${activeCluster.version} · ${activeCluster.latencyMs}ms`,
            tone: 'ok',
          },
          {
            label: '节点就绪状态',
            value: `${activeCluster.nodesReady} / ${activeCluster.nodesTotal} Ready`,
            tone:
              activeCluster.nodesReady === activeCluster.nodesTotal
                ? 'ok'
                : 'warn',
          },
          {
            label: '集群资源水位',
            value: `CPU ${activeCluster.cpuUtil}% · 内存 ${activeCluster.memUtil}%`,
            tone: activeCluster.cpuUtil >= 80 ? 'warn' : undefined,
          },
          {
            label: 'APIServer 证书有效期',
            value: `剩余 ${activeCluster.certDaysLeft} 天`,
            tone: activeCluster.certDaysLeft < 60 ? 'warn' : 'ok',
          },
        ]}
      />

      <div className="card p-4 mb-3">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
          <div className="flex items-center gap-2">
            <Boxes size={14} className="text-[var(--primary)]" />
            <span className="text-[13px] font-semibold">控制面接入契约与快捷工作台跳转</span>
          </div>
          <span className="badge badge-info mono">{activeCluster.authMode}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[12.5px] mb-3">
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">APIServer / Agent 端点</span>
            <strong className="mono">{activeCluster.endpoint}</strong>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">业务承载范围</span>
            <span>
              {activeCluster.domainScope} ({activeCluster.envTag})
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">受管命名空间数</span>
            <span className="mono">{activeCluster.namespaces.length} 个 Namespace</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sPods')}>
            容器组 (Pods)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sService')}>
            服务 (Service)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sIngress')}>
            应用路由 (Ingress)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sConfig')}>
            配置与密文 (ConfigMap/Secret)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sStorage')}>
            存储管理 (PVC/SC)
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sHelm')}>
            Helm 发布
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onView('k8sAccess')}>
            <ShieldCheck size={12} />
            <span>集群 RBAC 访问控制</span>
          </button>
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('nodes')}
              className={`btn btn-sm ${tab === 'nodes' ? 'btn-primary' : ''}`}
            >
              节点池明细 ({clusterNodes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('namespaces')}
              className={`btn btn-sm ${tab === 'namespaces' ? 'btn-primary' : ''}`}
            >
              受管命名空间与写白名单 ({activeCluster.namespaces.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('addons')}
              className={`btn btn-sm ${tab === 'addons' ? 'btn-primary' : ''}`}
            >
              核心系统组件健康
            </button>
          </div>

          {tab === 'namespaces' && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setNsModalOpen(true)}
            >
              <Plus size={12} />
              <span>新建受管命名空间</span>
            </button>
          )}
        </div>

        {tab === 'nodes' && (
          <AppTable
            data={clusterNodes}
            rowKey={(r) => r.name}
            columns={[
              {
                key: 'name',
                title: '节点名称 / 内网 IP',
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <Server size={14} className="text-[var(--primary)] shrink-0" />
                    <div>
                      <strong className="mono text-[12.5px]">{r.name}</strong>
                      <div className="mono text-[11px] text-[var(--text-muted)]">
                        {r.internalIp} · {r.kubelet}
                      </div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'role',
                title: '角色',
                width: '150px',
                render: (r) => <span className="badge badge-neutral mono">{r.role}</span>,
              },
              {
                key: 'usage',
                title: 'CPU / 内存分配率',
                render: (r) => (
                  <span className="mono text-[12px]">
                    CPU {r.cpuPct}% · 内存 {r.memPct}%
                  </span>
                ),
              },
              {
                key: 'pods',
                title: 'Pod 密度',
                width: '110px',
                render: (r) => <span className="mono text-[12px]">{r.pods}</span>,
              },
              {
                key: 'status',
                title: '调度状态',
                width: '150px',
                render: (r) => {
                  const cordoned = cordonedMap[r.name];
                  return (
                    <StatusBadge
                      tone={!r.ready ? 'danger' : cordoned ? 'warn' : 'ok'}
                    >
                      {!r.ready
                        ? 'NotReady'
                        : cordoned
                          ? 'SchedulingDisabled'
                          : 'Ready'}
                    </StatusBadge>
                  );
                },
              },
              {
                key: 'action',
                title: '操作',
                width: '130px',
                align: 'right',
                render: (r) => {
                  const cordoned = Boolean(cordonedMap[r.name]);
                  return (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setCordonedMap((prev) => ({
                          ...prev,
                          [r.name]: !cordoned,
                        }));
                        onToast(
                          cordoned ? '已恢复节点调度 (Uncordon)' : '已封锁节点新调度 (Cordon)',
                          r.name,
                        );
                      }}
                    >
                      {cordoned ? '恢复调度' : 'Cordon 封锁'}
                    </button>
                  );
                },
              },
            ]}
          />
        )}

        {tab === 'namespaces' && (
          <AppTable
            data={activeCluster.namespaces}
            rowKey={(r) => r.name}
            columns={[
              {
                key: 'name',
                title: 'Namespace',
                render: (r) => (
                  <strong className="mono text-[12.5px]">{r.name}</strong>
                ),
              },
              {
                key: 'count',
                title: '承载工作负载与授权策略',
                render: (r) => <span className="text-[12px]">{r.count}</span>,
              },
              {
                key: 'allowList',
                title: '受控写操作白名单 (NAMESPACE_ACTION_GROUPS)',
                render: () => (
                  <div className="flex flex-wrap gap-1">
                    <span className="badge badge-info mono">workload:*</span>
                    <span className="badge badge-info mono">service:*</span>
                    <span className="badge badge-neutral mono">configmap:*</span>
                  </div>
                ),
              },
              {
                key: 'status',
                title: '健康状态',
                width: '120px',
                render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
              },
              {
                key: 'action',
                title: '操作',
                width: '130px',
                align: 'right',
                render: () => (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onView('k8sConfig')}
                  >
                    管理配置/密文
                  </button>
                ),
              },
            ]}
          />
        )}

        {tab === 'addons' && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-[12.5px]">
            {[
              { name: 'CoreDNS & Calico CNI', ver: 'v1.11.3 / v3.28', state: '运行正常' },
              { name: 'Ingress-Nginx Controller', ver: 'v1.11.2 (DaemonSet)', state: '运行正常' },
              { name: 'Pantheon K8s Metrics Agent', ver: 'v2.6.0', state: '指标与事件实时同步中' },
            ].map((addon) => (
              <div
                key={addon.name}
                className="rounded border border-[var(--border)] p-3 flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold">{addon.name}</div>
                  <div className="mono text-[11.5px] text-[var(--text-muted)]">
                    {addon.ver} · {addon.state}
                  </div>
                </div>
                <StatusBadge tone="ok">Healthy</StatusBadge>
              </div>
            ))}
          </div>
        )}
      </div>

      <AppModal
        visible={nsModalOpen}
        title={`新建受管命名空间 · ${activeCluster.name}`}
        subtitle="勾选允许平台在该命名空间执行的受控写操作白名单组"
        onCancel={() => setNsModalOpen(false)}
      >
        <form onSubmit={handleCreateNamespace} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium">Namespace 名称</span>
            <input
              className="input w-full mono"
              placeholder="例如 settlement-prod"
              value={newNsName}
              onChange={(e) => setNewNsName(e.target.value)}
              required
            />
          </label>
          <div className="space-y-1.5">
            <span className="block text-[12px] font-medium">
              允许的业务写操作组 (RBAC Binding Allow-List)
            </span>
            <div className="rounded border border-[var(--border)] divide-y divide-[var(--border-subtle)]">
              {NAMESPACE_ACTION_GROUPS.map((grp) => {
                const checked = checkedGroups.includes(grp.key);
                return (
                  <label
                    key={grp.key}
                    className="flex items-center justify-between px-3 py-2 text-[12px] cursor-pointer hover:bg-[var(--surface-hover)]"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCheckedGroups((prev) =>
                            checked
                              ? prev.filter((k) => k !== grp.key)
                              : [...prev, grp.key],
                          )
                        }
                      />
                      <span>{grp.label}</span>
                    </div>
                    <code className="mono text-[11px] text-[var(--text-muted)]">
                      {grp.perms}
                    </code>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn"
              onClick={() => setNsModalOpen(false)}
            >
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              创建并绑定授权策略
            </button>
          </div>
        </form>
      </AppModal>
    </PageContainer>
  );
};

export default ClusterDetail;
