import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  KeyRound,
  Layers,
  Plus,
  Server,
  ShieldCheck,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  StatusBadge,
} from '../../shared';
import {
  type ClusterAuthMode,
  type K8sClusterRecord,
  useK8sClusters,
} from '../shared/K8sClusterContext';

const SAMPLE_KUBECONFIG = `apiVersion: v1
kind: Config
clusters:
- cluster:
    server: https://10.32.8.15:6443
    certificate-authority-data: LS0tLS1CRUdJTi...
  name: ack-fin-prod
contexts:
- context:
    cluster: ack-fin-prod
    user: pantheon-deployer
  name: ack-fin-prod
current-context: ack-fin-prod`;

const clusterExportCols = ['集群名称', 'K8s 版本', '接入方式', 'Endpoint', '节点就绪', '业务范围', 'CPU 利用率', '状态'];

const ClusterList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    clusters,
    activeCluster,
    setActiveClusterId,
    addCluster,
    updateCluster,
    removeCluster,
  } = useK8sClusters();

  const [query, setQuery] = useState('');
  const [envFilter, setEnvFilter] = useState('全部');
  const [clusterTab, setClusterTab] = useState<'clusters' | 'nodes' | 'namespaces'>('clusters');
  const [cordonedNodes, setCordonedNodes] = useState<Record<string, boolean>>({});
  const [newNsName, setNewNsName] = useState('');

  const [onboardOpen, setOnboardOpen] = useState(false);
  const [authMode, setAuthMode] = useState<ClusterAuthMode>('kubeconfig');
  const [newName, setNewName] = useState('');
  const [newEnvTag, setNewEnvTag] = useState<K8sClusterRecord['envTag']>('生产');
  const [newDomain, setNewDomain] = useState('订单中心 / 核心交易');
  const [newEndpoint, setNewEndpoint] = useState('https://10.32.8.15:6443');
  const [kubeconfigText, setKubeconfigText] = useState(SAMPLE_KUBECONFIG);
  const [tokenText, setTokenText] = useState('eyJhbGciOiJSUzI1NiIsImtpZCI6InBhbnRoZW9uLWt3cyJ9...');
  const [skipTls, setSkipTls] = useState(false);
  const [newNamespacesText, setNewNamespacesText] = useState('app-prod, monitor-sys, ingress-nginx');
  const [probeResult, setProbeResult] = useState<{
    ok: boolean;
    message: string;
    version: string;
    nodes: number;
    latency: number;
  } | null>(null);
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [copiedAgentCmd, setCopiedAgentCmd] = useState(false);

  const [editTarget, setEditTarget] = useState<K8sClusterRecord | null>(null);
  const [editDomain, setEditDomain] = useState('');
  const [editEnvTag, setEditEnvTag] = useState<K8sClusterRecord['envTag']>('生产');
  const [editEndpoint, setEditEndpoint] = useState('');
  const [editVersion, setEditVersion] = useState('');

  const [removeTarget, setRemoveTarget] = useState<K8sClusterRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const filteredClusters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusters.filter((c) => {
      const matchEnv = envFilter === '全部' || c.envTag === envFilter;
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.endpoint.toLowerCase().includes(q) ||
        c.domainScope.toLowerCase().includes(q) ||
        c.version.toLowerCase().includes(q);
      return matchEnv && matchQuery;
    });
  }, [clusters, query, envFilter]);

  const totalReady = clusters.reduce((s, c) => s + c.nodesReady, 0);
  const totalNodes = clusters.reduce((s, c) => s + c.nodesTotal, 0);
  const avgCpu = clusters.length
    ? Math.round(clusters.reduce((s, c) => s + c.cpuUtil, 0) / clusters.length)
    : 0;
  const riskCount = clusters.filter((c) => c.certDaysLeft <= 45 || c.tone !== 'ok').length;

  const jumpWithCluster = (cluster: K8sClusterRecord, targetView: View) => {
    setActiveClusterId(cluster.id);
    onView(targetView);
    onToast(
      `已带入集群上下文：${cluster.name}`,
      `正在查看 ${cluster.name} (${cluster.version}) 的资源视图`,
    );
  };

  const resetOnboardForm = () => {
    setAuthMode('kubeconfig');
    setNewName('');
    setNewEnvTag('生产');
    setNewDomain('订单中心 / 扩展集群');
    setNewEndpoint('https://10.32.8.15:6443');
    setKubeconfigText(SAMPLE_KUBECONFIG);
    setTokenText('eyJhbGciOiJSUzI1NiIsImtpZCI6InBhbnRoZW9uLWt3cyJ9...');
    setSkipTls(false);
    setNewNamespacesText('app-prod, monitor-sys, ingress-nginx');
    setProbeResult(null);
    setOnboardError(null);
    setCopiedAgentCmd(false);
  };

  const handleKubeconfigFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setKubeconfigText(reader.result);
        const serverMatch = reader.result.match(/server:\s*(https?:\/\/[^\s]+)/);
        const nameMatch = reader.result.match(/current-context:\s*([^\s]+)/);
        if (serverMatch?.[1]) setNewEndpoint(serverMatch[1]);
        if (nameMatch?.[1] && !newName.trim()) setNewName(nameMatch[1]);
        setProbeResult(null);
      }
    };
    reader.readAsText(file);
  };

  const handleProbeInModal = () => {
    if (authMode === 'kubeconfig' && !kubeconfigText.trim()) {
      setOnboardError('请先上传或粘贴 Kubeconfig YAML 内容');
      return;
    }
    if (authMode === 'token' && (!newEndpoint.trim() || !tokenText.trim())) {
      setOnboardError('请填写 APIServer 地址和 ServiceAccount Token');
      return;
    }
    setOnboardError(null);
    setProbeResult({
      ok: true,
      message:
        authMode === 'agent'
          ? 'Agent 心跳通道已响应，加密隧道握手成功'
          : 'APIServer /healthz 返回 200 OK，权限校验通过',
      version: 'v1.31.3',
      nodes: authMode === 'agent' ? 4 : 8,
      latency: authMode === 'agent' ? 22 : 14,
    });
  };

  const handleConfirmOnboard = () => {
    const resolvedName =
      newName.trim() ||
      (authMode === 'kubeconfig'
        ? kubeconfigText.match(/current-context:\s*([^\s]+)/)?.[1]
        : '') ||
      `k8s-cluster-${clusters.length + 1}`;

    if (authMode === 'kubeconfig' && !kubeconfigText.trim()) {
      setOnboardError('请先提供 Kubeconfig 配置');
      return;
    }
    if (authMode === 'token' && (!newEndpoint.trim() || !tokenText.trim())) {
      setOnboardError('请填写 APIServer Endpoint 和 Bearer Token');
      return;
    }

    const nsList = newNamespacesText
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedEndpoint =
      authMode === 'kubeconfig'
        ? kubeconfigText.match(/server:\s*(https?:\/\/[^\s]+)/)?.[1] ?? newEndpoint.trim()
        : authMode === 'agent'
          ? `agent://${resolvedName}.pantheon.internal`
          : newEndpoint.trim();

    const created: K8sClusterRecord = {
      id: resolvedName,
      name: resolvedName,
      version: probeResult?.version ?? 'v1.31.3',
      authMode,
      endpoint: parsedEndpoint,
      nodesReady: probeResult?.nodes ?? 6,
      nodesTotal: probeResult?.nodes ?? 6,
      domainScope: newDomain.trim() || '平台纳管集群',
      envTag: newEnvTag,
      cpuUtil: 38,
      memUtil: 44,
      status: '健康',
      tone: 'ok',
      latencyMs: probeResult?.latency ?? 15,
      certDaysLeft: 365,
      namespaces: (nsList.length > 0 ? nsList : ['default', 'kube-system']).map((ns, idx) => ({
        name: ns,
        status: idx === 0 ? '健康' : '运行中',
        count: `${6 + idx * 3} workloads`,
        tone: 'ok',
      })),
    };

    addCluster(created);
    setOnboardOpen(false);
    onToast(
      `已接入集群「${created.name}」并切换为当前上下文`,
      `${created.version} · ${created.nodesTotal} 个就绪节点 · ${created.endpoint}`,
    );
  };

  const agentCommand = `helm upgrade --install pantheon-agent pantheon/k8s-agent \\\n  --namespace pantheon-system --create-namespace \\\n  --set clusterName=${newName.trim() || 'edge-cluster-01'} \\\n  --set controlPlane=wss://ops.pantheon.internal/agent`;

  const authLabel = (mode: ClusterAuthMode) =>
    mode === 'kubeconfig' ? 'Kubeconfig' : mode === 'token' ? 'Token' : 'Agent';

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 集群与节点"
        title="集群接入、节点池与命名空间"
        description="统一纳管多集群连接、宿主机节点调度状态 (Cordon / Drain) 与命名空间配额；切换集群后各子页面自动带入当前上下文"
        action="接入集群"
        onAction={() => {
          resetOnboardForm();
          setOnboardOpen(true);
        }}
        onSecondaryAction={(msg) => onToast(msg, '多集群管理')}
      />

      <MetricCardGrid
        items={[
          { label: '纳管集群', value: String(clusters.length), note: `生产 ${clusters.filter((c) => c.envTag === '生产').length} · 边缘/预发 ${clusters.filter((c) => c.envTag !== '生产').length}` },
          { label: '节点就绪', value: `${totalReady} / ${totalNodes}`, note: totalReady === totalNodes ? '全部节点 Ready' : `${totalNodes - totalReady} 个节点异常`, tone: totalReady === totalNodes ? 'ok' : 'warn' },
          { label: '平均 CPU 利用率', value: `${avgCpu}%`, note: '多集群算力水位' },
          { label: '证书 / 健康风险', value: String(riskCount), note: riskCount > 0 ? '需关注到期或版本巡检' : '全部正常', tone: riskCount > 0 ? 'warn' : 'ok' },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel
            title="当前集群上下文"
            extra={<StatusBadge tone={activeCluster.tone}>{activeCluster.status}</StatusBadge>}
          >
            <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] mb-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <strong className="text-[15px] text-[var(--text-primary)] flex items-center gap-1.5">
                  <Server size={15} className="text-[#155eef]" />
                  <span>{activeCluster.name}</span>
                </strong>
                <StatusBadge tone="run">{activeCluster.envTag}</StatusBadge>
              </div>
              <small className="block mono text-[12px] text-[var(--text-secondary)] break-all">
                {activeCluster.endpoint}
              </small>
            </div>

            <dl className="kv-dl">
              <dt>Kubernetes 版本</dt>
              <dd className="mono">{activeCluster.version}</dd>
              <dt>接入方式</dt>
              <dd>{authLabel(activeCluster.authMode)}</dd>
              <dt>节点状态</dt>
              <dd className="tabular">
                {activeCluster.nodesReady} / {activeCluster.nodesTotal} Ready
              </dd>
              <dt>CPU / 内存水位</dt>
              <dd className="tabular">
                {activeCluster.cpuUtil}% / {activeCluster.memUtil}%
              </dd>
              <dt>TLS 证书剩余</dt>
              <dd className={activeCluster.certDaysLeft <= 45 ? 'text-[#b54708] font-semibold' : ''}>
                {activeCluster.certDaysLeft} 天
              </dd>
              <dt>业务范围</dt>
              <dd>{activeCluster.domainScope}</dd>
            </dl>

            <span className="section-micro-label mt-3">带入该集群上下文查看资源</span>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                className="btn btn-primary btn-wide"
                onClick={() => jumpWithCluster(activeCluster, 'k8s')}
              >
                <Layers size={14} />
                <span>进入工作负载 ({activeCluster.namespaces.length} NS)</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}
                >
                  容器组 (Pods)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sService')}
                >
                  服务 (Service)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sIngress')}
                >
                  应用路由 (Ingress)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sConfig')}
                >
                  配置与密文
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sStorage')}
                >
                  存储管理 (Storage)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => jumpWithCluster(activeCluster, 'k8sBackup')}
                >
                  备份与恢复
                </button>
              </div>
              <button
                type="button"
                className="btn btn-wide"
                onClick={() => jumpWithCluster(activeCluster, 'k8sAccess')}
              >
                <ShieldCheck size={14} />
                <span>查看集群访问控制 (RBAC)</span>
              </button>
            </div>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <div className="tab-bar px-4 mb-0 mt-0">
            <button
              type="button"
              className={clusterTab === 'clusters' ? 'active' : ''}
              onClick={() => setClusterTab('clusters')}
            >
              纳管集群 ({clusters.length})
            </button>
            <button
              type="button"
              className={clusterTab === 'nodes' ? 'active' : ''}
              onClick={() => setClusterTab('nodes')}
            >
              {activeCluster.name} 节点池 Nodes ({activeCluster.nodesTotal})
            </button>
            <button
              type="button"
              className={clusterTab === 'namespaces' ? 'active' : ''}
              onClick={() => setClusterTab('namespaces')}
            >
              {activeCluster.name} 命名空间 ({activeCluster.namespaces.length + 1})
            </button>
          </div>

          {clusterTab === 'clusters' && (
            <>
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索集群名称、APIServer Endpoint、版本或业务范围"
            filterOptions={['全部', '生产', '边缘', '预发', '测试']}
            filterValue={envFilter}
            onFilterChange={setEnvFilter}
            onReset={() => {
              setQuery('');
              setEnvFilter('全部');
            }}
            extra={
              <div className="flex items-center gap-2">
                <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                  <Download size={13} />
                  <span>导出</span>
                </button>
              </div>
            }
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>集群名称 / Endpoint</th>
                <th>接入方式</th>
                <th>版本</th>
                <th>节点</th>
                <th>业务范围</th>
                <th>CPU / 内存</th>
                <th>状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredClusters.map((c) => {
                const isActive = c.id === activeCluster.id;
                return (
                  <tr
                    key={c.id}
                    onClick={() => {
                      setActiveClusterId(c.id);
                      onToast(
                        `已选中集群：${c.name}`,
                        `后续进入工作负载、服务、应用路由与存储管理页面将自动带入 ${c.name} 上下文`,
                      );
                    }}
                    className={`cursor-pointer ${isActive ? 'bg-[var(--primary-soft)]' : ''}`}
                  >
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] hover:underline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveClusterId(c.id);
                            onView('clusterDetail');
                          }}
                        >
                          {c.name}
                        </button>
                        <StatusBadge tone="idle">{c.envTag}</StatusBadge>
                        {isActive && <StatusBadge tone="run">当前上下文</StatusBadge>}
                      </div>
                      <small className="block mono text-[12px] text-[var(--text-secondary)] mt-0.5">
                        {c.endpoint}
                      </small>
                    </td>
                    <td>{authLabel(c.authMode)}</td>
                    <td className="mono">{c.version}</td>
                    <td className="tabular font-medium">
                      {c.nodesReady} / {c.nodesTotal}
                    </td>
                    <td className="text-[13px] text-[var(--text-secondary)]">{c.domainScope}</td>
                    <td className="tabular text-[13px]">
                      {c.cpuUtil}% / {c.memUtil}%
                    </td>
                    <td>
                      <StatusBadge tone={c.tone}>{c.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm font-semibold text-[#155eef]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveClusterId(c.id);
                            onView('clusterDetail');
                          }}
                        >
                          详情
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[#155eef]"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpWithCluster(c, 'k8s');
                          }}
                        >
                          工作负载
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpWithCluster(c, 'k8sService');
                          }}
                        >
                          服务
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpWithCluster(c, 'k8sIngress');
                          }}
                        >
                          路由
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpWithCluster(c, 'k8sStorage');
                          }}
                        >
                          存储
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            const rtt = Math.max(6, Math.round(8 + Math.random() * 24));
                            updateCluster(c.id, { latencyMs: rtt });
                            onToast(
                              `集群 ${c.name} 连通性探测正常`,
                              `APIServer 握手耗时 ${rtt}ms · ${c.nodesReady}/${c.nodesTotal} 节点 Ready`,
                            );
                          }}
                        >
                          探测
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditTarget(c);
                            setEditDomain(c.domainScope);
                            setEditEnvTag(c.envTag);
                            setEditEndpoint(c.endpoint);
                            setEditVersion(c.version);
                          }}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[#b42318]"
                          disabled={clusters.length <= 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            setRemoveTarget(c);
                          }}
                        >
                          移除
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </LegacyAppTable>
            </>
          )}

          {clusterTab === 'nodes' && (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>节点名称 / 内网 IP</th>
                  <th>角色 (Roles)</th>
                  <th>Kubelet / 运行时</th>
                  <th>Pod 密度</th>
                  <th>CPU / 内存水位</th>
                  <th>调度状态</th>
                  <th className="whitespace-nowrap">节点运维</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { name: `${activeCluster.name}-cp-01`, ip: '10.24.0.10', role: 'control-plane,etcd', pods: '18 / 110', cpu: 34, mem: 48, ready: true },
                  { name: 'worker-01', ip: '10.24.0.11', role: 'worker', pods: '46 / 110', cpu: activeCluster.cpuUtil, mem: activeCluster.memUtil, ready: true },
                  { name: 'worker-02', ip: '10.24.0.12', role: 'worker', pods: '39 / 110', cpu: Math.max(25, activeCluster.cpuUtil - 9), mem: Math.max(30, activeCluster.memUtil - 6), ready: true },
                  { name: 'worker-03', ip: '10.24.0.13', role: 'worker,storage', pods: '52 / 110', cpu: Math.min(94, activeCluster.cpuUtil + 8), mem: Math.min(92, activeCluster.memUtil + 7), ready: true },
                  { name: 'worker-12', ip: '10.24.0.22', role: 'worker', pods: '24 / 110', cpu: 62, mem: 79, ready: activeCluster.nodesReady === activeCluster.nodesTotal },
                ].map((node) => {
                  const key = `${activeCluster.id}:${node.name}`;
                  const isCordoned = Boolean(cordonedNodes[key]);
                  return (
                    <tr key={node.name}>
                      <td>
                        <strong className="block mono">{node.name}</strong>
                        <small className="block mono text-[12px] text-[var(--text-muted)]">
                          {node.ip}
                        </small>
                      </td>
                      <td className="mono text-[12px]">{node.role}</td>
                      <td className="mono text-[12px]">{activeCluster.version} · containerd</td>
                      <td className="tabular font-medium">{node.pods}</td>
                      <td className="tabular text-[13px]">
                        {node.cpu}% / {node.mem}%
                      </td>
                      <td>
                        <StatusBadge
                          tone={!node.ready ? 'danger' : isCordoned ? 'warn' : 'ok'}
                        >
                          {!node.ready
                            ? 'NotReady'
                            : isCordoned
                              ? 'SchedulingDisabled'
                              : 'Ready'}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              const next = !isCordoned;
                              setCordonedNodes((prev) => ({ ...prev, [key]: next }));
                              onToast(
                                next ? `已禁止节点 ${node.name} 新调度 (Cordon)` : `已恢复节点 ${node.name} 调度 (Uncordon)`,
                                `${activeCluster.name} · 存量运行 Pod 不受影响`,
                              );
                            }}
                          >
                            {isCordoned ? '恢复调度' : '禁止调度 (Cordon)'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setCordonedNodes((prev) => ({ ...prev, [key]: true }));
                              onToast(
                                `已发起节点 ${node.name} 安全排空 (Drain)`,
                                '已忽略 DaemonSet 并按 PodDisruptionBudget 优雅驱逐业务副本',
                              );
                            }}
                          >
                            排空 (Drain)
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}
                          >
                            查看 Pods
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </LegacyAppTable>
          )}

          {clusterTab === 'namespaces' && (
            <>
              <div className="search-toolbar">
                <input
                  className="mono text-[13px] px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] min-w-[240px]"
                  value={newNsName}
                  onChange={(e) => setNewNsName(e.target.value)}
                  placeholder="输入新命名空间名称，例如 marketing-prod"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const clean = newNsName.trim();
                    if (!clean) return;
                    updateCluster(activeCluster.id, {
                      namespaces: [
                        ...activeCluster.namespaces,
                        { name: clean, status: '健康', count: '0 workloads', tone: 'ok' },
                      ],
                    });
                    setNewNsName('');
                    onToast(`已在 ${activeCluster.name} 创建命名空间 ${clean}`, '默认 ResourceQuota 与 LimitRange 已注入');
                  }}
                >
                  <Plus size={13} />
                  <span>创建命名空间</span>
                </button>
              </div>
              <LegacyAppTable>
                <thead>
                  <tr>
                    <th>命名空间 (Namespace)</th>
                    <th>工作负载规模</th>
                    <th>CPU 配额水位 (Quota)</th>
                    <th>内存配额水位 (Quota)</th>
                    <th>健康态势</th>
                    <th className="whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...activeCluster.namespaces,
                    { name: 'kube-system', status: '系统核心', count: '14 workloads', tone: 'ok' as const },
                  ].map((ns, idx) => (
                    <tr key={ns.name}>
                      <td className="mono font-semibold">{ns.name}</td>
                      <td className="mono text-[13px]">{ns.count}</td>
                      <td className="tabular text-[13px]">{12 + idx * 4} / 32 Cores</td>
                      <td className="tabular text-[13px]">{24 + idx * 8} / 64 GiB</td>
                      <td>
                        <StatusBadge tone={ns.tone}>{ns.status}</StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => jumpWithCluster(activeCluster, 'k8s')}
                          >
                            工作负载
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}
                          >
                            容器组
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => jumpWithCluster(activeCluster, 'k8sConfig')}
                          >
                            配置密文
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </LegacyAppTable>
            </>
          )}
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={onboardOpen}
        size="lg"
        title="接入 Kubernetes 集群"
        subtitle="支持 Kubeconfig、APIServer Token 与 Pantheon Agent 三种安全纳管方式"
        onCancel={() => setOnboardOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={handleProbeInModal}>
              <Activity size={14} />
              <span>测试集群连通性</span>
            </button>
            <div className="flex-1" />
            <button type="button" className="btn" onClick={() => setOnboardOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirmOnboard}>
              <Plus size={14} />
              <span>接入并设为当前集群</span>
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="segmented w-full">
            <button
              type="button"
              className={`flex-1 ${authMode === 'kubeconfig' ? 'on-blue' : ''}`}
              onClick={() => {
                setAuthMode('kubeconfig');
                setProbeResult(null);
              }}
            >
              Kubeconfig 文件接入
            </button>
            <button
              type="button"
              className={`flex-1 ${authMode === 'token' ? 'on-blue' : ''}`}
              onClick={() => {
                setAuthMode('token');
                setProbeResult(null);
              }}
            >
              APIServer + Token
            </button>
            <button
              type="button"
              className={`flex-1 ${authMode === 'agent' ? 'on-blue' : ''}`}
              onClick={() => {
                setAuthMode('agent');
                setProbeResult(null);
              }}
            >
              Agent 反向注册（内网）
            </button>
          </div>

          {onboardError && (
            <div className="insight-box danger m-0">
              <p className="text-[#b42318]">{onboardError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="form-field m-0">
              <span>集群标识名称</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：ack-fin-prod"
              />
            </label>
            <label className="form-field m-0">
              <span>环境标签</span>
              <select
                value={newEnvTag}
                onChange={(e) => setNewEnvTag(e.target.value as K8sClusterRecord['envTag'])}
              >
                <option value="生产">生产</option>
                <option value="边缘">边缘</option>
                <option value="预发">预发</option>
                <option value="测试">测试</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>业务范围归属</span>
              <input
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="例如：支付域 / 核心集群"
              />
            </label>
          </div>

          {authMode === 'kubeconfig' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Kubeconfig 配置内容（YAML）
                </span>
                <div className="flex items-center gap-2">
                  <label className="btn btn-sm cursor-pointer">
                    <Upload size={13} />
                    <span>读取本地 kubeconfig</span>
                    <input
                      type="file"
                      accept=".yaml,.yml,.conf,.config,.txt"
                      className="hidden"
                      onChange={handleKubeconfigFile}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setKubeconfigText(SAMPLE_KUBECONFIG);
                      setNewName('ack-fin-prod');
                      setNewEndpoint('https://10.32.8.15:6443');
                    }}
                  >
                    填入示例
                  </button>
                </div>
              </div>
              <textarea
                className="code min-h-[150px] p-3 rounded-lg border border-[#d0d7e2] text-[12px]"
                value={kubeconfigText}
                onChange={(e) => {
                  setKubeconfigText(e.target.value);
                  setProbeResult(null);
                }}
              />
            </div>
          )}

          {authMode === 'token' && (
            <div className="flex flex-col gap-3">
              <label className="form-field m-0">
                <span>APIServer Endpoint</span>
                <input
                  value={newEndpoint}
                  onChange={(e) => setNewEndpoint(e.target.value)}
                  placeholder="https://10.32.8.15:6443"
                />
              </label>
              <label className="form-field m-0">
                <span>
                  <KeyRound size={12} className="inline mr-1" />
                  ServiceAccount Bearer Token
                </span>
                <textarea
                  className="code min-h-[84px]"
                  value={tokenText}
                  onChange={(e) => setTokenText(e.target.value)}
                />
              </label>
              <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[var(--primary)]"
                  checked={skipTls}
                  onChange={(e) => setSkipTls(e.target.checked)}
                />
                <span>跳过服务端自签名 TLS 证书校验（insecure-skip-tls-verify）</span>
              </label>
            </div>
          )}

          {authMode === 'agent' && (
            <div className="flex flex-col gap-2.5">
              <div className="insight-box info m-0">
                <strong>内网 / 边缘集群免公网暴露接入</strong>
                <p className="mt-1">
                  在目标集群执行以下命令部署轻量 Pantheon Agent，控制面将自动建立 mTLS 反向通信通道。
                </p>
              </div>
              <div className="relative">
                <pre className="p-3.5 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
                  {agentCommand}
                </pre>
                <button
                  type="button"
                  className="btn btn-sm absolute top-2.5 right-2.5"
                  onClick={() => {
                    void navigator.clipboard?.writeText(agentCommand);
                    setCopiedAgentCmd(true);
                    window.setTimeout(() => setCopiedAgentCmd(false), 1800);
                  }}
                >
                  {copiedAgentCmd ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedAgentCmd ? '已复制' : '复制安装命令'}</span>
                </button>
              </div>
            </div>
          )}

          <label className="form-field m-0">
            <span>预设关注命名空间（逗号分隔，自动同步到工作负载筛选）</span>
            <input
              value={newNamespacesText}
              onChange={(e) => setNewNamespacesText(e.target.value)}
            />
          </label>

          {probeResult && (
            <div className="insight-box info m-0 flex items-center justify-between gap-3">
              <div>
                <strong className="flex items-center gap-1.5 text-[#067647]">
                  <Terminal size={14} />
                  <span>{probeResult.message}</span>
                </strong>
                <p className="mt-0.5 text-[12px]">
                  探测版本 {probeResult.version} · Ready 节点 {probeResult.nodes} 台 · RTT {probeResult.latency}ms
                </p>
              </div>
              <StatusBadge tone="ok">可接入</StatusBadge>
            </div>
          )}
        </div>
      </LegacyAppModal>

      {editTarget && (
        <LegacyAppModal
          visible={true}
          size="md"
          title={`编辑集群配置 · ${editTarget.name}`}
          subtitle={`接入方式：${authLabel(editTarget.authMode)}`}
          onCancel={() => setEditTarget(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setEditTarget(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  updateCluster(editTarget.id, {
                    domainScope: editDomain.trim() || editTarget.domainScope,
                    envTag: editEnvTag,
                    endpoint: editEndpoint.trim() || editTarget.endpoint,
                    version: editVersion.trim() || editTarget.version,
                  });
                  onToast(`已更新集群 ${editTarget.name}`, `${editEnvTag} · ${editDomain}`);
                  setEditTarget(null);
                }}
              >
                保存配置
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <label className="form-field m-0">
              <span>业务范围归属</span>
              <input value={editDomain} onChange={(e) => setEditDomain(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>环境标签</span>
                <select
                  value={editEnvTag}
                  onChange={(e) => setEditEnvTag(e.target.value as K8sClusterRecord['envTag'])}
                >
                  <option value="生产">生产</option>
                  <option value="边缘">边缘</option>
                  <option value="预发">预发</option>
                  <option value="测试">测试</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>Kubernetes 版本</span>
                <input value={editVersion} onChange={(e) => setEditVersion(e.target.value)} />
              </label>
            </div>
            <label className="form-field m-0">
              <span>APIServer Endpoint</span>
              <input value={editEndpoint} onChange={(e) => setEditEndpoint(e.target.value)} />
            </label>
          </div>
        </LegacyAppModal>
      )}

      {removeTarget && (
        <ConfirmActionModal
          visible={true}
          tone="danger"
          title={`移除托管集群 · ${removeTarget.name}`}
          subtitle={removeTarget.endpoint}
          summaryRows={[
            { label: '环境标签', value: removeTarget.envTag },
            { label: '业务范围', value: removeTarget.domainScope },
            { label: '受管节点', value: `${removeTarget.nodesReady} / ${removeTarget.nodesTotal}` },
          ]}
          warningText="移除集群仅解除 Pantheon Ops 控制面纳管与同步凭据，不会销毁集群内部正在运行的 Pod 与 PVC 资源。"
          confirmLabel="确认解除纳管"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            removeCluster(removeTarget.id);
            onToast(`已移除托管集群 ${removeTarget.name}`, '集群凭据与心跳探针已清理');
            setRemoveTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title="Kubernetes 多集群接入清单"
        columns={clusterExportCols}
        sampleRows={[
          ['ack-sh-prod', 'v1.31.3', 'Kubeconfig', 'https://10.40.1.10:6443', '10 / 10', '商品中心 / 华东', '52%', '健康'],
          ['eks-sg-edge', 'v1.30.9', 'Token', 'https://eks.sg.internal:6443', '6 / 6', '出海业务边缘', '44%', '健康'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows) => {
          importedRows.forEach((cells, idx) => {
            const name = cells[0] || `imported-k8s-${idx + 1}`;
            const nodeParts = (cells[4] || '4 / 4').split('/').map((x) => parseInt(x.trim(), 10));
            const rawMode = (cells[2] || '').toLowerCase();
            const mode: ClusterAuthMode = rawMode.includes('token')
              ? 'token'
              : rawMode.includes('agent')
                ? 'agent'
                : 'kubeconfig';
            addCluster({
              id: name,
              name,
              version: cells[1] || 'v1.31.2',
              authMode: mode,
              endpoint: cells[3] || `https://${name}.internal:6443`,
              nodesReady: Number.isNaN(nodeParts[0]) ? 4 : nodeParts[0],
              nodesTotal: Number.isNaN(nodeParts[1]) ? 4 : nodeParts[1],
              domainScope: cells[5] || '业务扩展集群',
              envTag: name.includes('staging') ? '预发' : name.includes('edge') ? '边缘' : '生产',
              cpuUtil: parseInt(cells[6] || '48', 10) || 48,
              memUtil: 54,
              status: cells[7] || '健康',
              tone: (cells[7] || '健康') === '健康' ? 'ok' : 'warn',
              latencyMs: 16,
              certDaysLeft: 300,
              namespaces: [
                { name: 'default', status: '健康', count: '8 workloads', tone: 'ok' },
                { name: 'app-prod', status: '健康', count: '12 workloads', tone: 'ok' },
              ],
            });
          });
          setImportOpen(false);
          onToast(`已批量导入 ${importedRows.length} 个 Kubernetes 集群`, '已加入多集群控制面');
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title="Kubernetes 多集群资产台账"
        columns={clusterExportCols}
        filteredRows={filteredClusters.map((c) => [
          c.name,
          c.version,
          authLabel(c.authMode),
          c.endpoint,
          `${c.nodesReady} / ${c.nodesTotal}`,
          c.domainScope,
          `${c.cpuUtil}%`,
          c.status,
        ])}
        allRows={clusters.map((c) => [
          c.name,
          c.version,
          authLabel(c.authMode),
          c.endpoint,
          `${c.nodesReady} / ${c.nodesTotal}`,
          c.domainScope,
          `${c.cpuUtil}%`,
          c.status,
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </LegacyPageContainer>
  );
};

export default ClusterList;
