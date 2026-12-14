import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Dropdown,
  Form,
  Input,
  Menu,
  Radio,
  Select,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconCheck,
  IconCode,
  IconCopy,
  IconDelete,
  IconDesktop,
  IconDownload,
  IconEdit,
  IconLock,
  IconMore,
  IconPlus,
  IconSafe,
  IconThunderbolt,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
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
  type K8sClusterNamespace,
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

const clusterExportCols = [
  '集群名称',
  'K8s 版本',
  '接入方式',
  'Endpoint',
  '节点就绪',
  '业务范围',
  'CPU 利用率',
  '状态',
];

const SELECTED_ROW_CLASS = '[&>td]:bg-[var(--surface-selected)]!';

interface NodePoolRow {
  name: string;
  ip: string;
  role: string;
  pods: string;
  cpu: number;
  mem: number;
  ready: boolean;
}

interface NamespaceQuotaRow extends K8sClusterNamespace {
  idx: number;
}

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
  const [tokenText, setTokenText] = useState(
    'eyJhbGciOiJSUzI1NiIsImtpZCI6InBhbnRoZW9uLWt3cyJ9...',
  );
  const [skipTls, setSkipTls] = useState(false);
  const [newNamespacesText, setNewNamespacesText] = useState(
    'app-prod, monitor-sys, ingress-nginx',
  );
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

  const readKubeconfigOriginFile = (file: File) => {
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

  const clusterColumns: ColumnProps<K8sClusterRecord>[] = [
    {
      title: '集群名称 / Endpoint',
      dataIndex: 'name',
      width: 280,
      ellipsis: true,
      render: (_: unknown, c) => {
        const isActive = c.id === activeCluster.id;
        return (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Tooltip content={c.name}>
                <span
                  role="link"
                  tabIndex={0}
                  className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline truncate cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveClusterId(c.id);
                    onView('clusterDetail');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setActiveClusterId(c.id);
                      onView('clusterDetail');
                    }
                  }}
                >
                  {c.name}
                </span>
              </Tooltip>
              <Tag size="small" color="gray" className="shrink-0">
                {c.envTag}
              </Tag>
              {isActive && (
                <Tag size="small" color="arcoblue" className="shrink-0">
                  当前上下文
                </Tag>
              )}
            </div>
            <Tooltip content={c.endpoint}>
              <div className="mono text-caption text-[var(--text-tertiary)] truncate mt-0.5">
                {c.endpoint}
              </div>
            </Tooltip>
          </div>
        );
      },
    },
    {
      title: '接入方式',
      dataIndex: 'authMode',
      width: 112,
      render: (_: unknown, c) => (
        <span className="whitespace-nowrap">{authLabel(c.authMode)}</span>
      ),
    },
    {
      title: '版本',
      dataIndex: 'version',
      width: 104,
      render: (v: string) => <span className="mono whitespace-nowrap">{v}</span>,
    },
    {
      title: '节点',
      key: 'nodes',
      width: 96,
      render: (_: unknown, c) => (
        <span className="tabular font-medium whitespace-nowrap">
          {c.nodesReady} / {c.nodesTotal}
        </span>
      ),
    },
    {
      title: '业务范围',
      dataIndex: 'domainScope',
      width: 200,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="text-[var(--text-secondary)] block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: 'CPU / 内存',
      key: 'util',
      width: 116,
      render: (_: unknown, c) => (
        <span className="tabular whitespace-nowrap">
          {c.cpuUtil}% / {c.memUtil}%
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 104,
      render: (_: unknown, c) => <StatusBadge tone={c.tone}>{c.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, c) => (
        <div className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => {
                setActiveClusterId(c.id);
                onView('clusterDetail');
              }}
            >
              详情
            </Button>
            <Button type="text" size="mini" onClick={() => jumpWithCluster(c, 'k8s')}>
              工作负载
            </Button>
            <Dropdown
              trigger="click"
              position="br"
              droplist={
                <Menu
                  onClickMenuItem={(key) => {
                    if (key === 'service') jumpWithCluster(c, 'k8sService');
                    if (key === 'ingress') jumpWithCluster(c, 'k8sIngress');
                    if (key === 'storage') jumpWithCluster(c, 'k8sStorage');
                    if (key === 'probe') {
                      const rtt = Math.max(6, Math.round(8 + Math.random() * 24));
                      updateCluster(c.id, { latencyMs: rtt });
                      onToast(
                        `集群 ${c.name} 连通性探测正常`,
                        `APIServer 握手耗时 ${rtt}ms · ${c.nodesReady}/${c.nodesTotal} 节点 Ready`,
                      );
                    }
                    if (key === 'edit') {
                      setEditTarget(c);
                      setEditDomain(c.domainScope);
                      setEditEnvTag(c.envTag);
                      setEditEndpoint(c.endpoint);
                      setEditVersion(c.version);
                    }
                    if (key === 'remove' && clusters.length > 1) {
                      setRemoveTarget(c);
                    }
                  }}
                >
                  <Menu.Item key="service">服务 (Service)</Menu.Item>
                  <Menu.Item key="ingress">路由 (Ingress)</Menu.Item>
                  <Menu.Item key="storage">存储 (Storage)</Menu.Item>
                  <Menu.Item key="probe">连通性探测</Menu.Item>
                  <Menu.Item key="edit">
                    <IconEdit className="mr-1" />
                    编辑配置
                  </Menu.Item>
                  <Menu.Item
                    key="remove"
                    disabled={clusters.length <= 1}
                    className="text-[var(--color-error)]"
                  >
                    <IconDelete className="mr-1" />
                    移除集群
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

  const nodePoolRows: NodePoolRow[] = [
    {
      name: `${activeCluster.name}-cp-01`,
      ip: '10.24.0.10',
      role: 'control-plane,etcd',
      pods: '18 / 110',
      cpu: 34,
      mem: 48,
      ready: true,
    },
    {
      name: 'worker-01',
      ip: '10.24.0.11',
      role: 'worker',
      pods: '46 / 110',
      cpu: activeCluster.cpuUtil,
      mem: activeCluster.memUtil,
      ready: true,
    },
    {
      name: 'worker-02',
      ip: '10.24.0.12',
      role: 'worker',
      pods: '39 / 110',
      cpu: Math.max(25, activeCluster.cpuUtil - 9),
      mem: Math.max(30, activeCluster.memUtil - 6),
      ready: true,
    },
    {
      name: 'worker-03',
      ip: '10.24.0.13',
      role: 'worker,storage',
      pods: '52 / 110',
      cpu: Math.min(94, activeCluster.cpuUtil + 8),
      mem: Math.min(92, activeCluster.memUtil + 7),
      ready: true,
    },
    {
      name: 'worker-12',
      ip: '10.24.0.22',
      role: 'worker',
      pods: '24 / 110',
      cpu: 62,
      mem: 79,
      ready: activeCluster.nodesReady === activeCluster.nodesTotal,
    },
  ];

  const nodePoolColumns: ColumnProps<NodePoolRow>[] = [
    {
      title: '节点名称 / 内网 IP',
      dataIndex: 'name',
      width: 220,
      ellipsis: true,
      render: (_: unknown, node) => (
        <div className="min-w-0">
          <Tooltip content={node.name}>
            <div className="font-medium mono truncate">{node.name}</div>
          </Tooltip>
          <div className="mono text-caption text-[var(--text-tertiary)] truncate">{node.ip}</div>
        </div>
      ),
    },
    {
      title: '角色 (Roles)',
      dataIndex: 'role',
      width: 170,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono text-caption block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Kubelet / 运行时',
      key: 'runtime',
      width: 176,
      render: () => (
        <span className="mono text-caption whitespace-nowrap">
          {activeCluster.version} · containerd
        </span>
      ),
    },
    {
      title: 'Pod 密度',
      dataIndex: 'pods',
      width: 108,
      render: (v: string) => <span className="tabular font-medium whitespace-nowrap">{v}</span>,
    },
    {
      title: 'CPU / 内存水位',
      key: 'util',
      width: 128,
      render: (_: unknown, node) => (
        <span className="tabular whitespace-nowrap">
          {node.cpu}% / {node.mem}%
        </span>
      ),
    },
    {
      title: '调度状态',
      key: 'status',
      width: 164,
      render: (_: unknown, node) => {
        const key = `${activeCluster.id}:${node.name}`;
        const isCordoned = Boolean(cordonedNodes[key]);
        return (
          <StatusBadge tone={!node.ready ? 'danger' : isCordoned ? 'warn' : 'ok'}>
            {!node.ready ? 'NotReady' : isCordoned ? 'SchedulingDisabled' : 'Ready'}
          </StatusBadge>
        );
      },
    },
    {
      title: '节点运维',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, node) => {
        const key = `${activeCluster.id}:${node.name}`;
        const isCordoned = Boolean(cordonedNodes[key]);
        return (
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => {
                const next = !isCordoned;
                setCordonedNodes((prev) => ({ ...prev, [key]: next }));
                onToast(
                  next
                    ? `已禁止节点 ${node.name} 新调度 (Cordon)`
                    : `已恢复节点 ${node.name} 调度 (Uncordon)`,
                  `${activeCluster.name} · 存量运行 Pod 不受影响`,
                );
              }}
            >
              {isCordoned ? '恢复调度' : '禁止调度'}
            </Button>
            <Button
              type="text"
              size="mini"
              onClick={() => {
                setCordonedNodes((prev) => ({ ...prev, [key]: true }));
                onToast(
                  `已发起节点 ${node.name} 安全排空 (Drain)`,
                  '已忽略 DaemonSet 并按 PodDisruptionBudget 优雅驱逐业务副本',
                );
              }}
            >
              排空
            </Button>
            <Button
              type="text"
              size="mini"
              onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}
            >
              Pods
            </Button>
          </Space>
        );
      },
    },
  ];

  const namespaceQuotaRows: NamespaceQuotaRow[] = [
    ...activeCluster.namespaces,
    {
      name: 'kube-system',
      status: '系统核心',
      count: '14 workloads',
      tone: 'ok' as const,
    },
  ].map((ns, idx) => ({ ...ns, idx }));

  const namespaceQuotaColumns: ColumnProps<NamespaceQuotaRow>[] = [
    {
      title: '命名空间 (Namespace)',
      dataIndex: 'name',
      width: 190,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono font-medium block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '工作负载规模',
      dataIndex: 'count',
      width: 140,
      render: (v: string) => <span className="tabular whitespace-nowrap">{v}</span>,
    },
    {
      title: 'CPU 配额水位 (Quota)',
      key: 'cpuQuota',
      width: 164,
      render: (_: unknown, ns) => (
        <span className="tabular whitespace-nowrap">{12 + ns.idx * 4} / 32 Cores</span>
      ),
    },
    {
      title: '内存配额水位 (Quota)',
      key: 'memQuota',
      width: 164,
      render: (_: unknown, ns) => (
        <span className="tabular whitespace-nowrap">{24 + ns.idx * 8} / 64 GiB</span>
      ),
    },
    {
      title: '健康态势',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, ns) => <StatusBadge tone={ns.tone}>{ns.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: () => (
        <Space size={0}>
          <Button
            type="text"
            size="mini"
            onClick={() => jumpWithCluster(activeCluster, 'k8s')}
          >
            工作负载
          </Button>
          <Button
            type="text"
            size="mini"
            onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}
          >
            容器组
          </Button>
          <Button
            type="text"
            size="mini"
            onClick={() => jumpWithCluster(activeCluster, 'k8sConfig')}
          >
            配置密文
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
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
        variant="strip"
        items={[
          {
            label: '纳管集群',
            value: String(clusters.length),
            note: `生产 ${clusters.filter((c) => c.envTag === '生产').length} · 边缘/预发 ${clusters.filter((c) => c.envTag !== '生产').length}`,
          },
          {
            label: '节点就绪',
            value: `${totalReady} / ${totalNodes}`,
            note: totalReady === totalNodes ? '全部节点 Ready' : `${totalNodes - totalReady} 个节点异常`,
            tone: totalReady === totalNodes ? 'ok' : 'warn',
          },
          { label: '平均 CPU 利用率', value: `${avgCpu}%`, note: '多集群算力水位' },
          {
            label: '证书 / 健康风险',
            value: String(riskCount),
            note: riskCount > 0 ? '需关注到期或版本巡检' : '全部正常',
            tone: riskCount > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel
            title="当前集群上下文"
            extra={<StatusBadge tone={activeCluster.tone}>{activeCluster.status}</StatusBadge>}
          >
            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 min-w-0">
                  <IconDesktop className="text-[var(--brand-primary)] shrink-0" />
                  <span className="truncate">{activeCluster.name}</span>
                </span>
                <StatusBadge tone="run">{activeCluster.envTag}</StatusBadge>
              </div>
              <div className="mono text-caption text-[var(--text-secondary)] break-all">
                {activeCluster.endpoint}
              </div>
            </div>

            <Descriptions
              column={1}
              size="small"
              labelStyle={{ width: 108 }}
              data={[
                {
                  label: 'Kubernetes 版本',
                  value: <span className="mono">{activeCluster.version}</span>,
                },
                { label: '接入方式', value: authLabel(activeCluster.authMode) },
                {
                  label: '节点状态',
                  value: (
                    <span className="tabular">
                      {activeCluster.nodesReady} / {activeCluster.nodesTotal} Ready
                    </span>
                  ),
                },
                {
                  label: 'CPU / 内存水位',
                  value: (
                    <span className="tabular">
                      {activeCluster.cpuUtil}% / {activeCluster.memUtil}%
                    </span>
                  ),
                },
                {
                  label: 'TLS 证书剩余',
                  value: (
                    <span
                      className={
                        activeCluster.certDaysLeft <= 45
                          ? 'text-[var(--color-warning)] font-semibold tabular'
                          : 'tabular'
                      }
                    >
                      {activeCluster.certDaysLeft} 天
                    </span>
                  ),
                },
                { label: '业务范围', value: activeCluster.domainScope },
              ]}
            />

            <Typography.Text className="block text-caption font-medium text-[var(--text-secondary)]">
              带入该集群上下文查看资源
            </Typography.Text>
            <div className="flex flex-col gap-2">
              <Button
                type="primary"
                long
                icon={<IconApps />}
                onClick={() => jumpWithCluster(activeCluster, 'k8s')}
              >
                进入工作负载 ({activeCluster.namespaces.length} NS)
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sPods')}>
                  容器组 (Pods)
                </Button>
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sService')}>
                  服务 (Service)
                </Button>
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sIngress')}>
                  应用路由 (Ingress)
                </Button>
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sConfig')}>
                  配置与密文
                </Button>
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sStorage')}>
                  存储管理
                </Button>
                <Button size="small" onClick={() => jumpWithCluster(activeCluster, 'k8sBackup')}>
                  备份与恢复
                </Button>
              </div>
              <Button
                long
                icon={<IconSafe />}
                onClick={() => jumpWithCluster(activeCluster, 'k8sAccess')}
              >
                查看集群访问控制 (RBAC)
              </Button>
            </div>
          </SideRailPanel>
        }
      >
        {clusterTab === 'clusters' && (
          <SearchToolbar
            keyword={query}
            keywordPlaceholder="搜索集群名称、APIServer Endpoint、版本或业务范围"
            onKeywordChange={setQuery}
            inlineFilters={
              <Select
                style={{ width: 140 }}
                value={envFilter}
                onChange={(v: string) => setEnvFilter(v)}
                options={['全部', '生产', '边缘', '预发', '测试'].map((opt) => ({
                  label: opt === '全部' ? '全部环境' : opt,
                  value: opt,
                }))}
              />
            }
            hasActiveFilters={Boolean(query.trim() || envFilter !== '全部')}
            onClearAll={() => {
              setQuery('');
              setEnvFilter('全部');
            }}
            extra={
              <Space>
                <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                  导入
                </Button>
                <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                  导出
                </Button>
              </Space>
            }
          />
        )}

        <Card className="page-panel">
          <Tabs
            activeTab={clusterTab}
            onChange={(k) => setClusterTab(k as 'clusters' | 'nodes' | 'namespaces')}
          >
            <Tabs.TabPane key="clusters" title={`纳管集群 (${clusters.length})`} />
            <Tabs.TabPane
              key="nodes"
              title={`${activeCluster.name} 节点池 Nodes (${activeCluster.nodesTotal})`}
            />
            <Tabs.TabPane
              key="namespaces"
              title={`${activeCluster.name} 命名空间 (${activeCluster.namespaces.length + 1})`}
            />
          </Tabs>

          {clusterTab === 'clusters' && (
            <AppTable<K8sClusterRecord>
              rowKey="id"
              columns={clusterColumns}
              data={filteredClusters}
              pagination={false}
              rowClassName={(record) =>
                record.id === activeCluster.id
                  ? `${SELECTED_ROW_CLASS} cursor-pointer`
                  : 'cursor-pointer'
              }
              onRow={(record) => ({
                onClick: () => {
                  setActiveClusterId(record.id);
                  onToast(
                    `已选中集群：${record.name}`,
                    `后续进入工作负载、服务、应用路由与存储管理页面将自动带入 ${record.name} 上下文`,
                  );
                },
              })}
            />
          )}

          {clusterTab === 'nodes' && (
            <AppTable<NodePoolRow>
              rowKey="name"
              columns={nodePoolColumns}
              data={nodePoolRows}
              pagination={false}
            />
          )}

          {clusterTab === 'namespaces' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  className="mono"
                  style={{ width: 280 }}
                  value={newNsName}
                  onChange={(v) => setNewNsName(v)}
                  placeholder="输入新命名空间名称，例如 marketing-prod"
                />
                <Button
                  type="primary"
                  icon={<IconPlus />}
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
                    onToast(
                      `已在 ${activeCluster.name} 创建命名空间 ${clean}`,
                      '默认 ResourceQuota 与 LimitRange 已注入',
                    );
                  }}
                >
                  创建命名空间
                </Button>
              </div>
              <AppTable<NamespaceQuotaRow>
                rowKey="name"
                columns={namespaceQuotaColumns}
                data={namespaceQuotaRows}
                pagination={false}
              />
            </div>
          )}
        </Card>
      </PageSplitLayout>

      <AppModal
        visible={onboardOpen}
        size="lg"
        title="接入 Kubernetes 集群"
        onCancel={() => setOnboardOpen(false)}
        footer={
          <div className="flex items-center justify-between gap-2 flex-wrap w-full">
            <Button icon={<IconThunderbolt />} onClick={handleProbeInModal}>
              测试集群连通性
            </Button>
            <Space>
              <Button onClick={() => setOnboardOpen(false)}>取消</Button>
              <Button type="primary" icon={<IconPlus />} onClick={handleConfirmOnboard}>
                接入并设为当前集群
              </Button>
            </Space>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            支持 Kubeconfig、APIServer Token 与 Pantheon Agent 三种安全纳管方式
          </div>

          <Radio.Group
            type="button"
            value={authMode}
            onChange={(v: ClusterAuthMode) => {
              setAuthMode(v);
              setProbeResult(null);
            }}
            options={[
              { label: 'Kubeconfig 文件接入', value: 'kubeconfig' },
              { label: 'APIServer + Token', value: 'token' },
              { label: 'Agent 反向注册（内网）', value: 'agent' },
            ]}
          />

          {onboardError && <Alert type="error" content={onboardError} />}

          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Form.Item label="集群标识名称">
                <Input
                  value={newName}
                  onChange={(v) => setNewName(v)}
                  placeholder="例如：ack-fin-prod"
                />
              </Form.Item>
              <Form.Item label="环境标签">
                <Select
                  value={newEnvTag}
                  onChange={(v: K8sClusterRecord['envTag']) => setNewEnvTag(v)}
                  options={['生产', '边缘', '预发', '测试'].map((opt) => ({
                    label: opt,
                    value: opt,
                  }))}
                />
              </Form.Item>
              <Form.Item label="业务范围归属">
                <Input
                  value={newDomain}
                  onChange={(v) => setNewDomain(v)}
                  placeholder="例如：支付域 / 核心集群"
                />
              </Form.Item>
            </div>

            {authMode === 'kubeconfig' && (
              <Form.Item
                label={
                  <div className="flex items-center justify-between gap-2 flex-wrap w-full">
                    <span>Kubeconfig 配置内容（YAML）</span>
                    <Space size={8}>
                      <Upload
                        showUploadList={false}
                        autoUpload={false}
                        accept=".yaml,.yml,.conf,.config,.txt"
                        onChange={(_, currentFile) => {
                          if (currentFile.originFile) {
                            readKubeconfigOriginFile(currentFile.originFile);
                          }
                        }}
                      >
                        <Button size="mini" icon={<IconUpload />}>
                          读取本地 kubeconfig
                        </Button>
                      </Upload>
                      <Button
                        size="mini"
                        onClick={() => {
                          setKubeconfigText(SAMPLE_KUBECONFIG);
                          setNewName('ack-fin-prod');
                          setNewEndpoint('https://10.32.8.15:6443');
                        }}
                      >
                        填入示例
                      </Button>
                    </Space>
                  </div>
                }
              >
                <Input.TextArea
                  className="mono"
                  autoSize={{ minRows: 6, maxRows: 10 }}
                  value={kubeconfigText}
                  onChange={(v) => {
                    setKubeconfigText(v);
                    setProbeResult(null);
                  }}
                />
              </Form.Item>
            )}

            {authMode === 'token' && (
              <>
                <Form.Item label="APIServer Endpoint">
                  <Input
                    className="mono"
                    value={newEndpoint}
                    onChange={(v) => setNewEndpoint(v)}
                    placeholder="https://10.32.8.15:6443"
                  />
                </Form.Item>
                <Form.Item
                  label={
                    <span className="inline-flex items-center gap-1">
                      <IconLock />
                      <span>ServiceAccount Bearer Token</span>
                    </span>
                  }
                >
                  <Input.TextArea
                    className="mono"
                    autoSize={{ minRows: 3, maxRows: 6 }}
                    value={tokenText}
                    onChange={(v) => setTokenText(v)}
                  />
                </Form.Item>
                <Form.Item>
                  <Checkbox checked={skipTls} onChange={(checked) => setSkipTls(Boolean(checked))}>
                    跳过服务端自签名 TLS 证书校验（insecure-skip-tls-verify）
                  </Checkbox>
                </Form.Item>
              </>
            )}

            {authMode === 'agent' && (
              <div className="flex flex-col gap-2.5 mb-4">
                <Alert
                  type="info"
                  title="内网 / 边缘集群免公网暴露接入"
                  content="在目标集群执行以下命令部署轻量 Pantheon Agent，控制面将自动建立 mTLS 反向通信通道。"
                />
                <div className="relative">
                  <pre className="p-3.5 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] border border-[var(--shell-sider-border)] mono text-caption leading-relaxed overflow-x-auto m-0">
                    {agentCommand}
                  </pre>
                  <Button
                    size="mini"
                    icon={copiedAgentCmd ? <IconCheck /> : <IconCopy />}
                    className="absolute top-2.5 right-2.5"
                    onClick={() => {
                      void navigator.clipboard?.writeText(agentCommand);
                      setCopiedAgentCmd(true);
                      window.setTimeout(() => setCopiedAgentCmd(false), 1800);
                    }}
                  >
                    {copiedAgentCmd ? '已复制' : '复制安装命令'}
                  </Button>
                </div>
              </div>
            )}

            <Form.Item
              label="预设关注命名空间（逗号分隔，自动同步到工作负载筛选）"
              className="mb-0"
            >
              <Input
                value={newNamespacesText}
                onChange={(v) => setNewNamespacesText(v)}
              />
            </Form.Item>
          </Form>

          {probeResult && (
            <Alert
              type="success"
              icon={<IconCode />}
              title={probeResult.message}
              content={`探测版本 ${probeResult.version} · Ready 节点 ${probeResult.nodes} 台 · RTT ${probeResult.latency}ms`}
              action={<StatusBadge tone="ok">可接入</StatusBadge>}
            />
          )}
        </div>
      </AppModal>

      {editTarget && (
        <AppModal
          visible={true}
          size="md"
          title={`编辑集群配置 · ${editTarget.name}`}
          onCancel={() => setEditTarget(null)}
          footer={
            <FormModalFooter
              onCancel={() => setEditTarget(null)}
              onSubmit={() => {
                updateCluster(editTarget.id, {
                  domainScope: editDomain.trim() || editTarget.domainScope,
                  envTag: editEnvTag,
                  endpoint: editEndpoint.trim() || editTarget.endpoint,
                  version: editVersion.trim() || editTarget.version,
                });
                onToast(`已更新集群 ${editTarget.name}`, `${editEnvTag} · ${editDomain}`);
                setEditTarget(null);
              }}
              submitText="保存配置"
            />
          }
        >
          <Form layout="vertical">
            <div className="text-caption text-[var(--text-secondary)] mb-3">
              接入方式：{authLabel(editTarget.authMode)}
            </div>
            <Form.Item label="业务范围归属">
              <Input value={editDomain} onChange={(v) => setEditDomain(v)} />
            </Form.Item>
            <div className="grid grid-cols-2 gap-3">
              <Form.Item label="环境标签">
                <Select
                  value={editEnvTag}
                  onChange={(v: K8sClusterRecord['envTag']) => setEditEnvTag(v)}
                  options={['生产', '边缘', '预发', '测试'].map((opt) => ({
                    label: opt,
                    value: opt,
                  }))}
                />
              </Form.Item>
              <Form.Item label="Kubernetes 版本">
                <Input className="mono" value={editVersion} onChange={(v) => setEditVersion(v)} />
              </Form.Item>
            </div>
            <Form.Item label="APIServer Endpoint" className="mb-0">
              <Input className="mono" value={editEndpoint} onChange={(v) => setEditEndpoint(v)} />
            </Form.Item>
          </Form>
        </AppModal>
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
            {
              label: '受管节点',
              value: `${removeTarget.nodesReady} / ${removeTarget.nodesTotal}`,
            },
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
          [
            'ack-sh-prod',
            'v1.31.3',
            'Kubeconfig',
            'https://10.40.1.10:6443',
            '10 / 10',
            '商品中心 / 华东',
            '52%',
            '健康',
          ],
          [
            'eks-sg-edge',
            'v1.30.9',
            'Token',
            'https://eks.sg.internal:6443',
            '6 / 6',
            '出海业务边缘',
            '44%',
            '健康',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows) => {
          importedRows.forEach((cells, idx) => {
            const name = cells[0] || `imported-k8s-${idx + 1}`;
            const nodeParts = (cells[4] || '4 / 4')
              .split('/')
              .map((x) => parseInt(x.trim(), 10));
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
              envTag: name.includes('staging')
                ? '预发'
                : name.includes('edge')
                  ? '边缘'
                  : '生产',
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
    </PageContainer>
  );
};

export default ClusterList;
