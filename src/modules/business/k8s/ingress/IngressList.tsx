import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  Lock,
  Network,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageEmpty,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  type AuditRecord,
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  DetailAuditDrawer,
  MetricCardGrid,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

export type IngressPathType = 'Prefix' | 'Exact';

export interface IngressPathRule {
  path: string;
  pathType: IngressPathType;
  serviceName: string;
  servicePort: number;
  backendHealthy: boolean;
  backendNote?: string;
}

export interface IngressRouteRow {
  cluster: string;
  name: string;
  ns: string;
  ingressClass: string;
  host: string;
  loadBalancerIp: string;
  tlsEnabled: boolean;
  tlsSecretName?: string;
  certDaysLeft?: number;
  paths: IngressPathRule[];
  annotations: Record<string, string>;
  policyTags: string[];
  canaryWeight?: number;
  resourceVersion: string;
  syncedAt: string;
  state: string;
  tone: Tone;
  diagnosis: string;
}

const INITIAL_INGRESSES: IngressRouteRow[] = [
  {
    cluster: 'prod-k3s',
    name: 'order-gateway-ing',
    ns: 'order-prod',
    ingressClass: 'nginx-external',
    host: 'order.pantheon.io',
    loadBalancerIp: '172.18.10.50',
    tlsEnabled: true,
    tlsSecretName: 'tls-pantheon-wildcard',
    certDaysLeft: 214,
    paths: [
      {
        path: '/api/v1/orders',
        pathType: 'Prefix',
        serviceName: 'order-api',
        servicePort: 80,
        backendHealthy: true,
      },
      {
        path: '/api/v1/inventory',
        pathType: 'Prefix',
        serviceName: 'inventory-sync',
        servicePort: 9000,
        backendHealthy: true,
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/ssl-redirect': 'true',
      'nginx.ingress.kubernetes.io/proxy-body-size': '50m',
      'nginx.ingress.kubernetes.io/limit-rps': '2000',
    },
    policyTags: ['强制 HTTPS', '限流 2000 RPS', 'Body 上限 50m'],
    resourceVersion: '2849210',
    syncedAt: '1 分钟前',
    state: '健康',
    tone: 'ok',
    diagnosis: '泛域名证书剩余 214 天，2 条后端路径对应的 Service Endpoints 均全部在线。',
  },
  {
    cluster: 'prod-k3s',
    name: 'payment-public-ing',
    ns: 'payment-prod',
    ingressClass: 'nginx-external',
    host: 'pay.pantheon.io',
    loadBalancerIp: '172.18.10.50',
    tlsEnabled: true,
    tlsSecretName: 'tls-payment-pci',
    certDaysLeft: 168,
    paths: [
      {
        path: '/v2/pay',
        pathType: 'Prefix',
        serviceName: 'payment',
        servicePort: 80,
        backendHealthy: false,
        backendNote: '0 / 3 Endpoints 就绪',
      },
      {
        path: '/v2/callback',
        pathType: 'Exact',
        serviceName: 'payment',
        servicePort: 80,
        backendHealthy: false,
        backendNote: '0 / 3 Endpoints 就绪',
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/ssl-redirect': 'true',
      'nginx.ingress.kubernetes.io/proxy-read-timeout': '15',
    },
    policyTags: ['强制 HTTPS', '双向超时保护 15s'],
    resourceVersion: '2849602',
    syncedAt: '刚刚',
    state: '后端无端点',
    tone: 'danger',
    diagnosis:
      'Ingress 规则与 TLS 证书均有效，但后端 Service/payment 当前无可用 Pod 端点，公网支付请求正返回 503。',
  },
  {
    cluster: 'prod-k3s',
    name: 'legacy-partner-ing',
    ns: 'order-prod',
    ingressClass: 'nginx-external',
    host: 'legacy-api.pantheon.io',
    loadBalancerIp: '172.18.10.50',
    tlsEnabled: true,
    tlsSecretName: 'tls-legacy-partner-2026',
    certDaysLeft: 6,
    paths: [
      {
        path: '/partner/openapi',
        pathType: 'Prefix',
        serviceName: 'order-api',
        servicePort: 80,
        backendHealthy: true,
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/ssl-redirect': 'true',
      'nginx.ingress.kubernetes.io/enable-cors': 'true',
    },
    policyTags: ['强制 HTTPS', 'CORS 白名单'],
    resourceVersion: '2803115',
    syncedAt: '3 分钟前',
    state: '证书即将到期',
    tone: 'warn',
    diagnosis:
      'Secret/tls-legacy-partner-2026 证书仅剩 6 天到期，未绑定 cert-manager 自动续期，请尽快轮换 Secret。',
  },
  {
    cluster: 'prod-k3s',
    name: 'order-canary-ing',
    ns: 'order-prod',
    ingressClass: 'nginx-external',
    host: 'order.pantheon.io',
    loadBalancerIp: '172.18.10.50',
    tlsEnabled: true,
    tlsSecretName: 'tls-pantheon-wildcard',
    certDaysLeft: 214,
    canaryWeight: 15,
    paths: [
      {
        path: '/api/v1/orders',
        pathType: 'Prefix',
        serviceName: 'order-api',
        servicePort: 80,
        backendHealthy: true,
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/canary': 'true',
      'nginx.ingress.kubernetes.io/canary-weight': '15',
      'nginx.ingress.kubernetes.io/canary-by-header': 'X-Pantheon-Canary',
    },
    policyTags: ['灰度分流 15%', 'Header 优先染色'],
    resourceVersion: '2849400',
    syncedAt: '2 分钟前',
    state: '灰度分流中',
    tone: 'run',
    diagnosis: 'Canary Ingress 处于生效状态，按 15% 流量权重及 X-Pantheon-Canary 请求头执行灰度切流。',
  },
  {
    cluster: 'prod-edge',
    name: 'edge-pos-gateway-ing',
    ns: 'edge-gateway',
    ingressClass: 'traefik-edge',
    host: 'edge.pos.pantheon.io',
    loadBalancerIp: '172.26.4.100',
    tlsEnabled: true,
    tlsSecretName: 'tls-edge-pos',
    certDaysLeft: 142,
    paths: [
      {
        path: '/',
        pathType: 'Prefix',
        serviceName: 'pos-edge-proxy',
        servicePort: 443,
        backendHealthy: true,
      },
    ],
    annotations: {
      'traefik.ingress.kubernetes.io/router.entrypoints': 'websecure',
      'traefik.ingress.kubernetes.io/router.tls': 'true',
    },
    policyTags: ['Traefik WebSecure', '门店就近接入'],
    resourceVersion: '940110',
    syncedAt: '2 分钟前',
    state: '健康',
    tone: 'ok',
    diagnosis: '华东边缘 POP 节点七层入口转发正常，TLS 握手平均耗时 9ms。',
  },
  {
    cluster: 'staging-k8s',
    name: 'staging-order-ing',
    ns: 'order-staging',
    ingressClass: 'nginx-internal',
    host: 'staging-order.internal',
    loadBalancerIp: '10.28.4.200',
    tlsEnabled: false,
    paths: [
      {
        path: '/api',
        pathType: 'Prefix',
        serviceName: 'order-api-canary',
        servicePort: 80,
        backendHealthy: true,
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/ssl-redirect': 'false',
    },
    policyTags: ['内网联调入口', 'HTTP 明文'],
    resourceVersion: '518290',
    syncedAt: '5 分钟前',
    state: '健康',
    tone: 'ok',
    diagnosis: '预发内网联调域名仅对办公网与自动化测试网段开放，未启用公网 TLS。',
  },
  {
    cluster: 'legacy-prod',
    name: 'legacy-bill-ing',
    ns: 'legacy-billing',
    ingressClass: 'nginx-internal',
    host: 'billing.old.internal',
    loadBalancerIp: '10.18.2.240',
    tlsEnabled: true,
    tlsSecretName: 'tls-legacy-billing',
    certDaysLeft: 11,
    paths: [
      {
        path: '/export',
        pathType: 'Prefix',
        serviceName: 'bill-export-svc',
        servicePort: 8080,
        backendHealthy: true,
        backendNote: '1 / 2 端点降级在线',
      },
    ],
    annotations: {
      'nginx.ingress.kubernetes.io/proxy-read-timeout': '180',
    },
    policyTags: ['长连接超时 180s'],
    resourceVersion: '1904490',
    syncedAt: '6 分钟前',
    state: '证书即将到期',
    tone: 'warn',
    diagnosis: '存量账务域名证书将在 11 天后过期，且后端导出服务处于单副本降级运行。',
  },
];

function buildIngressYaml(
  clusterName: string,
  clusterEndpoint: string,
  ing: IngressRouteRow,
): string {
  const annotationLines = Object.entries(ing.annotations)
    .map(([k, v]) => `    ${k}: "${v}"`)
    .join('\n');

  const tlsSection = ing.tlsEnabled
    ? `  tls:
    - hosts:
        - ${ing.host}
      secretName: ${ing.tlsSecretName ?? 'tls-default-secret'}\n`
    : '';

  const pathLines = ing.paths
    .map(
      (p) => `          - path: ${p.path}
            pathType: ${p.pathType}
            backend:
              service:
                name: ${p.serviceName}
                port:
                  number: ${p.servicePort}`,
    )
    .join('\n');

  return `# Cluster Context: ${clusterName} (${clusterEndpoint})
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: ${ing.name}
  namespace: ${ing.ns}
  resourceVersion: "${ing.resourceVersion}"
${annotationLines ? `  annotations:\n${annotationLines}` : ''}
spec:
  ingressClassName: ${ing.ingressClass}
${tlsSection}  rules:
    - host: ${ing.host}
      http:
        paths:
${pathLines}`;
}

const ingressExportColumns = [
  '路由名称',
  '命名空间',
  'IngressClass',
  '域名 (Host)',
  '转发路径',
  'TLS 证书',
  '入口 VIP',
  '状态',
];

const IngressList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();
  const [ingresses, setIngresses] = useState<IngressRouteRow[]>(INITIAL_INGRESSES);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedNs, setSelectedNs] = useState('全部');
  const [selectedName, setSelectedName] = useState('order-gateway-ing');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<IngressRouteRow | null>(null);
  const [editorTab, setEditorTab] = useState<'form' | 'yaml'>('form');
  const [formName, setFormName] = useState('');
  const [formNs, setFormNs] = useState('default');
  const [formClass, setFormClass] = useState('nginx-external');
  const [formHost, setFormHost] = useState('');
  const [formTlsEnabled, setFormTlsEnabled] = useState(true);
  const [formTlsSecret, setFormTlsSecret] = useState('tls-pantheon-wildcard');
  const [formSslRedirect, setFormSslRedirect] = useState(true);
  const [formRateLimit, setFormRateLimit] = useState('2000');
  const [formPaths, setFormPaths] = useState<IngressPathRule[]>([
    {
      path: '/api',
      pathType: 'Prefix',
      serviceName: 'order-api',
      servicePort: 80,
      backendHealthy: true,
    },
  ]);
  const [yamlDraft, setYamlDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [yamlPreviewTarget, setYamlPreviewTarget] = useState<IngressRouteRow | null>(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [drawerState, setDrawerState] = useState<{
    row: IngressRouteRow;
    mode: 'detail' | 'audit';
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<IngressRouteRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const clusterIngresses = useMemo(() => {
    const matched = ingresses.filter((r) => r.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `${activeCluster.name}-default-ing`,
        ns: defaultNs,
        ingressClass: 'nginx-external',
        host: `${activeCluster.name}.pantheon.io`,
        loadBalancerIp: '172.18.20.10',
        tlsEnabled: true,
        tlsSecretName: `tls-${activeCluster.name}`,
        certDaysLeft: activeCluster.certDaysLeft,
        paths: [
          {
            path: '/',
            pathType: 'Prefix' as const,
            serviceName: `${activeCluster.name}-gateway-svc`,
            servicePort: 80,
            backendHealthy: true,
          },
        ],
        annotations: {
          'nginx.ingress.kubernetes.io/ssl-redirect': 'true',
        },
        policyTags: ['强制 HTTPS'],
        resourceVersion: '100512',
        syncedAt: '刚刚',
        state: '健康',
        tone: 'ok' as Tone,
        diagnosis: `集群 ${activeCluster.name} 默认七层入口规则运行正常。`,
      },
    ];
  }, [ingresses, activeCluster]);

  useEffect(() => {
    setSelectedNs('全部');
    setQuery('');
    setStatusFilter('全部');
    setSelectedName(clusterIngresses[0]?.name ?? '');
  }, [activeCluster.id]);

  const visibleIngresses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterIngresses.filter((ing) => {
      if (selectedNs !== '全部' && ing.ns !== selectedNs) return false;
      if (statusFilter === 'HTTPS 正常' && (!ing.tlsEnabled || ing.tone !== 'ok')) return false;
      if (
        statusFilter === '证书即将到期' &&
        (!ing.tlsEnabled || (ing.certDaysLeft ?? 999) > 30)
      ) {
        return false;
      }
      if (statusFilter === '后端异常' && ing.paths.every((p) => p.backendHealthy)) return false;
      if (statusFilter === '灰度分流' && !ing.canaryWeight) return false;
      if (statusFilter === 'HTTP 明文' && ing.tlsEnabled) return false;

      if (!q) return true;
      const pathText = ing.paths
        .map((p) => `${p.path} ${p.serviceName}:${p.servicePort}`)
        .join(' ')
        .toLowerCase();
      return (
        ing.name.toLowerCase().includes(q) ||
        ing.ns.toLowerCase().includes(q) ||
        ing.host.toLowerCase().includes(q) ||
        ing.ingressClass.toLowerCase().includes(q) ||
        (ing.tlsSecretName ?? '').toLowerCase().includes(q) ||
        pathText.includes(q)
      );
    });
  }, [clusterIngresses, query, selectedNs, statusFilter]);

  const activeIng =
    visibleIngresses.find((r) => r.name === selectedName) ??
    clusterIngresses.find((r) => r.name === selectedName) ??
    visibleIngresses[0] ??
    clusterIngresses[0];

  const uniqueHostsCount = new Set(clusterIngresses.map((r) => r.host)).size;
  const totalPathRules = clusterIngresses.reduce((acc, r) => acc + r.paths.length, 0);
  const tlsEnabledCount = clusterIngresses.filter((r) => r.tlsEnabled).length;
  const minCertDays = clusterIngresses.reduce((min, r) => {
    if (!r.tlsEnabled || r.certDaysLeft === undefined) return min;
    return Math.min(min, r.certDaysLeft);
  }, 365);
  const riskRouteCount = clusterIngresses.filter(
    (r) => r.tone === 'danger' || r.tone === 'warn',
  ).length;

  const handleSyncSnapshots = () => {
    setIngresses((prev) =>
      prev.map((item) =>
        item.cluster === activeCluster.id ? { ...item, syncedAt: '刚刚' } : item,
      ),
    );
    onToast(
      `已同步 ${activeCluster.name} 应用路由快照`,
      `共刷新 ${clusterIngresses.length} 条 Ingress 规则与 TLS 证书有效期`,
    );
  };

  const openCreateModal = () => {
    const defaultNs =
      selectedNs !== '全部'
        ? selectedNs
        : activeCluster.namespaces[0]?.name ?? 'default';
    setEditingRow(null);
    setEditorTab('form');
    setFormName('');
    setFormNs(defaultNs);
    setFormClass('nginx-external');
    setFormHost('checkout.pantheon.io');
    setFormTlsEnabled(true);
    setFormTlsSecret('tls-pantheon-wildcard');
    setFormSslRedirect(true);
    setFormRateLimit('2000');
    setFormPaths([
      {
        path: '/api/v1/checkout',
        pathType: 'Prefix',
        serviceName: 'order-api',
        servicePort: 80,
        backendHealthy: true,
      },
    ]);
    setYamlDraft(`apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: checkout-gateway-ing
  namespace: ${defaultNs}
  annotations:
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
spec:
  ingressClassName: nginx-external
  tls:
    - hosts:
        - checkout.pantheon.io
      secretName: tls-pantheon-wildcard
  rules:
    - host: checkout.pantheon.io
      http:
        paths:
          - path: /api/v1/checkout
            pathType: Prefix
            backend:
              service:
                name: order-api
                port:
                  number: 80`);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (ing: IngressRouteRow) => {
    setEditingRow(ing);
    setEditorTab('form');
    setFormName(ing.name);
    setFormNs(ing.ns);
    setFormClass(ing.ingressClass);
    setFormHost(ing.host);
    setFormTlsEnabled(ing.tlsEnabled);
    setFormTlsSecret(ing.tlsSecretName ?? 'tls-pantheon-wildcard');
    setFormSslRedirect(ing.annotations['nginx.ingress.kubernetes.io/ssl-redirect'] !== 'false');
    setFormRateLimit(ing.annotations['nginx.ingress.kubernetes.io/limit-rps'] ?? '');
    setFormPaths(ing.paths.map((p) => ({ ...p })));
    setYamlDraft(buildIngressYaml(activeCluster.name, activeCluster.endpoint, ing));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveIngress = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      editorTab === 'form'
        ? formName.trim()
        : yamlDraft.match(/name:\s*([^\s\n]+)/)?.[1]?.trim() ?? '';
    const resolvedHost =
      editorTab === 'form'
        ? formHost.trim()
        : yamlDraft.match(/host:\s*([^\s\n]+)/)?.[1]?.trim() ?? 'app.pantheon.io';

    if (!resolvedName || !resolvedHost) {
      setFormError('请完整填写 Ingress 路由名称与访问域名 (Host)');
      return;
    }

    const nextAnnotations: Record<string, string> = {
      'nginx.ingress.kubernetes.io/ssl-redirect': formSslRedirect ? 'true' : 'false',
    };
    const nextTags: string[] = [];
    if (formTlsEnabled && formSslRedirect) {
      nextTags.push('强制 HTTPS');
    } else if (!formTlsEnabled) {
      nextTags.push('HTTP 明文');
    }
    if (formRateLimit.trim()) {
      nextAnnotations['nginx.ingress.kubernetes.io/limit-rps'] = formRateLimit.trim();
      nextTags.push(`限流 ${formRateLimit.trim()} RPS`);
    }

    const cleanPaths =
      formPaths.length > 0
        ? formPaths.map((p) => ({
            ...p,
            path: p.path.startsWith('/') ? p.path : `/${p.path}`,
            serviceName: p.serviceName.trim() || 'order-api',
          }))
        : [
            {
              path: '/',
              pathType: 'Prefix' as const,
              serviceName: 'order-api',
              servicePort: 80,
              backendHealthy: true,
            },
          ];

    const nextRev = String(2852000 + Math.floor(Math.random() * 8000));

    if (editingRow) {
      setIngresses((prev) =>
        prev.map((item) =>
          item.cluster === activeCluster.id &&
          item.name === editingRow.name &&
          item.ns === editingRow.ns
            ? {
                ...item,
                ingressClass: formClass,
                host: resolvedHost,
                tlsEnabled: formTlsEnabled,
                tlsSecretName: formTlsEnabled ? formTlsSecret.trim() : undefined,
                certDaysLeft: formTlsEnabled ? item.certDaysLeft ?? 180 : undefined,
                paths: cleanPaths,
                annotations: nextAnnotations,
                policyTags: nextTags,
                resourceVersion: nextRev,
                syncedAt: '刚刚',
              }
            : item,
        ),
      );
      setSelectedName(editingRow.name);
      setModalOpen(false);
      onToast(
        `已更新应用路由 ${editingRow.ns}/${editingRow.name}`,
        `${resolvedHost} · 共 ${cleanPaths.length} 条路径规则已热加载`,
      );
      return;
    }

    const created: IngressRouteRow = {
      cluster: activeCluster.id,
      name: resolvedName,
      ns: formNs,
      ingressClass: formClass,
      host: resolvedHost,
      loadBalancerIp: clusterIngresses[0]?.loadBalancerIp ?? '172.18.10.50',
      tlsEnabled: formTlsEnabled,
      tlsSecretName: formTlsEnabled ? formTlsSecret.trim() || 'tls-pantheon-wildcard' : undefined,
      certDaysLeft: formTlsEnabled ? 214 : undefined,
      paths: cleanPaths,
      annotations: nextAnnotations,
      policyTags: nextTags,
      resourceVersion: nextRev,
      syncedAt: '刚刚',
      state: '健康',
      tone: 'ok',
      diagnosis: `域名 ${resolvedHost} 已绑定 ${formClass} 控制器并完成后端连通性探测。`,
    };

    setIngresses((prev) => [created, ...prev]);
    setSelectedName(created.name);
    setModalOpen(false);
    onToast(
      `已在 ${activeCluster.name} 创建应用路由 ${created.name}`,
      `${created.tlsEnabled ? 'HTTPS' : 'HTTP'}://${created.host} -> ${cleanPaths[0].serviceName}:${cleanPaths[0].servicePort}`,
    );
  };

  const buildAuditRecords = (ing: IngressRouteRow): AuditRecord[] => [
    {
      time: '今天 14:25',
      actor: 'Administrator',
      action: '同步 Ingress 与证书快照',
      detail: `${ing.host} (${ing.ingressClass}) · RV ${ing.resourceVersion}`,
      status: ing.state,
    },
    {
      time: '昨天 17:10',
      actor: 'release-pipeline',
      action: '更新七层转发路径与网关策略',
      detail: `同步 ${ing.paths.length} 条路径规则，启用策略：${ing.policyTags.join('、') || '默认策略'}`,
      status: '成功',
    },
    {
      time: '5 天前',
      actor: 'lin.zhou',
      action: '配置域名与 TLS Secret 绑定',
      detail: ing.tlsEnabled
        ? `绑定 Secret/${ing.tlsSecretName} 至 ${ing.host}`
        : `登记内网 HTTP 域名 ${ing.host}`,
      status: '成功',
    },
  ];

  const namespaceOptions = [
    '全部',
    ...Array.from(
      new Set([
        ...activeCluster.namespaces.map((n) => n.name),
        ...clusterIngresses.map((r) => r.ns),
      ]),
    ),
  ];

  const formatPathsInline = (paths: IngressPathRule[]) =>
    paths.map((p) => `${p.path} (${p.pathType}) -> ${p.serviceName}:${p.servicePort}`).join(' ; ');

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 应用路由`}
        title="七层应用路由与证书治理"
        description="统一管理 Ingress 域名转发规则、网关策略注解、TLS 证书有效期与后端 Service 连通性"
        action="创建路由"
        onAction={openCreateModal}
        onSecondaryAction={(msg) => onToast(msg, `应用路由 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <>
            <button type="button" className="btn btn-sm" onClick={handleSyncSnapshots}>
              <RefreshCw size={13} />
              <span>同步路由快照</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onView('k8sService')}
            >
              <Network size={13} />
              <span>查看后端服务</span>
            </button>
          </>
        }
      />

      <MetricCardGrid
        items={[
          {
            label: '应用路由 (Ingress)',
            value: String(clusterIngresses.length),
            note: `控制器 ${Array.from(new Set(clusterIngresses.map((i) => i.ingressClass))).join(' · ')}`,
          },
          {
            label: '绑定域名 / 转发规则',
            value: `${uniqueHostsCount} / ${totalPathRules}`,
            note: `${uniqueHostsCount} 个独立域名 · ${totalPathRules} 条 Path 规则`,
          },
          {
            label: 'HTTPS 证书覆盖',
            value: `${tlsEnabledCount} / ${clusterIngresses.length}`,
            note:
              tlsEnabledCount > 0
                ? `最短证书剩余 ${minCertDays} 天`
                : '当前均为内网 HTTP 明文路由',
            tone: minCertDays <= 14 ? 'warn' : 'ok',
          },
          {
            label: '路由与证书风险',
            value: String(riskRouteCount),
            note: riskRouteCount > 0 ? '含证书临期或后端 0 端点' : '全部七层转发链路正常',
            tone: clusterIngresses.some((r) => r.tone === 'danger')
              ? 'danger'
              : riskRouteCount > 0
                ? 'warn'
                : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          activeIng ? (
            <LegacySideRailPanel
              title="七层转发规则与证书链路"
              extra={<StatusBadge tone={activeIng.tone}>{activeIng.state}</StatusBadge>}
            >
              <div className="mb-3">
                <strong className="block text-[15px] text-[var(--text-primary)] mono">
                  {activeIng.name}
                </strong>
                <small className="text-[12px] text-[var(--text-muted)]">
                  {activeCluster.name} / {activeIng.ns} · 最近同步 {activeIng.syncedAt}
                </small>
              </div>

              <div className="flex flex-col gap-1.5 text-[13px] mb-3">
                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--text-muted)]">外部访问入口</span>
                    <StatusBadge
                      tone={
                        !activeIng.tlsEnabled
                          ? 'idle'
                          : (activeIng.certDaysLeft ?? 99) <= 14
                            ? 'warn'
                            : 'ok'
                      }
                    >
                      {activeIng.tlsEnabled
                        ? `TLS · 余 ${activeIng.certDaysLeft} 天`
                        : 'HTTP 明文'}
                    </StatusBadge>
                  </div>
                  <strong className="block mono text-[13px] mt-1 break-all">
                    {activeIng.tlsEnabled ? 'https' : 'http'}://{activeIng.host}
                  </strong>
                  <small className="block mono text-[12px] text-[var(--text-muted)] mt-0.5">
                    VIP {activeIng.loadBalancerIp}
                    {activeIng.tlsSecretName ? ` · Secret/${activeIng.tlsSecretName}` : ''}
                  </small>
                </div>

                <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                <div className="p-2.5 rounded-lg bg-[var(--primary-soft)] border border-[#c7d9ff]">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-[var(--primary)] font-semibold">
                      IngressClass: {activeIng.ingressClass}
                    </span>
                    <span className="mono text-[12px] text-[var(--text-secondary)]">
                      RV {activeIng.resourceVersion}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {activeIng.policyTags.length > 0 ? (
                      activeIng.policyTags.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[#c7d9ff] text-[12px] text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))
                    ) : (
                      <small className="text-[12px] text-[var(--text-muted)]">默认转发策略</small>
                    )}
                  </div>
                </div>

                <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] text-[var(--text-muted)]">
                      Path 后端服务转发 ({activeIng.paths.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-[var(--primary)]"
                      onClick={() => onView('k8sService')}
                    >
                      <span>查看服务</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {activeIng.paths.map((rule) => (
                      <div
                        key={`${rule.path}-${rule.serviceName}`}
                        className={`px-2.5 py-2 rounded border text-[12px] ${
                          rule.backendHealthy
                            ? 'bg-[var(--surface)] border-[var(--border-subtle)]'
                            : 'bg-[var(--danger-bg)] border-[var(--danger-border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="mono text-[12px]">
                            {rule.path}{' '}
                            <span className="font-normal text-[var(--text-muted)]">
                              ({rule.pathType})
                            </span>
                          </strong>
                          <StatusBadge tone={rule.backendHealthy ? 'ok' : 'danger'}>
                            {rule.backendHealthy ? '后端正常' : '后端失联'}
                          </StatusBadge>
                        </div>
                        <small className="block mono text-[12px] text-[var(--text-secondary)] mt-1">
                          → {rule.serviceName}:{rule.servicePort}
                          {rule.backendNote ? ` · ${rule.backendNote}` : ''}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className={`insight-box ${
                  activeIng.tone === 'danger'
                    ? 'danger'
                    : activeIng.tone === 'warn'
                      ? ''
                      : 'info'
                }`}
              >
                <strong>七层路由健康评估</strong>
                <p>{activeIng.diagnosis}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openEditModal(activeIng)}
                >
                  编辑转发规则
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setYamlPreviewTarget(activeIng)}
                >
                  查看 YAML
                </button>
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => onView('k8sService')}
                >
                  跳转后端 Service 端点核验
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => setDrawerState({ row: activeIng, mode: 'audit' })}
                >
                  查看变更审计记录
                </button>
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索路由名称、域名 Host、路径前缀或后端 Service"
            filterOptions={[
              '全部',
              'HTTPS 正常',
              '证书即将到期',
              '后端异常',
              '灰度分流',
              'HTTP 明文',
            ]}
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部');
              setSelectedNs('全部');
            }}
            extra={
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className="filter-select"
                  value={selectedNs}
                  onChange={(e) => setSelectedNs(e.target.value)}
                  aria-label="按命名空间筛选应用路由"
                >
                  {namespaceOptions.map((ns) => (
                    <option key={ns} value={ns}>
                      {ns === '全部' ? '命名空间：全部' : `NS: ${ns}`}
                    </option>
                  ))}
                </select>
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

          {visibleIngresses.length === 0 ? (
            <LegacyPageEmpty
              title="没有匹配的 Ingress 应用路由"
              description="当前筛选条件下未找到对应的七层转发规则，可重置筛选或新建路由。"
              action={
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('全部');
                    setSelectedNs('全部');
                  }}
                >
                  重置筛选条件
                </button>
              }
            />
          ) : (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>路由名称 / 命名空间</th>
                  <th>域名 (Host) / VIP</th>
                  <th>路径转发规则</th>
                  <th>TLS 证书</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleIngresses.map((ing) => {
                  const isSelected = activeIng?.name === ing.name && activeIng?.ns === ing.ns;
                  const firstPath = ing.paths[0];
                  return (
                    <tr
                      key={`${ing.ns}-${ing.name}`}
                      onClick={() => setSelectedName(ing.name)}
                      className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="record-badge-icon">
                            <Globe size={14} />
                          </span>
                          <div className="min-w-0">
                            <strong className="block mono whitespace-nowrap">{ing.name}</strong>
                            <small className="block mono text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                              {ing.ns} · {ing.ingressClass}
                              {ing.canaryWeight ? ` · ${ing.canaryWeight}%` : ''}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="block mono text-[13px] whitespace-nowrap">
                          {ing.host}
                        </strong>
                        <small className="block mono text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                          VIP {ing.loadBalancerIp}
                        </small>
                      </td>
                      <td>
                        {firstPath && (
                          <span className="block mono text-[12px] whitespace-nowrap">
                            {firstPath.path} → {firstPath.serviceName}:{firstPath.servicePort}
                          </span>
                        )}
                        {ing.paths.length > 1 && (
                          <small className="block text-[12px] text-[var(--primary)]">
                            +{ing.paths.length - 1} 条附加路径规则
                          </small>
                        )}
                      </td>
                      <td>
                        {ing.tlsEnabled ? (
                          <div className="flex items-center gap-1.5">
                            <Lock
                              size={13}
                              className={
                                (ing.certDaysLeft ?? 99) <= 14
                                  ? 'text-[var(--warning)] shrink-0'
                                  : 'text-[var(--success)] shrink-0'
                              }
                            />
                            <div className="min-w-0">
                              <span
                                className={`block tabular text-[12px] whitespace-nowrap ${
                                  (ing.certDaysLeft ?? 99) <= 14
                                    ? 'text-[var(--warning)] font-semibold'
                                    : 'text-[var(--text-primary)] font-medium'
                                }`}
                              >
                                剩余 {ing.certDaysLeft} 天
                              </span>
                              <small
                                className="block mono text-[11px] text-[var(--text-muted)] truncate max-w-[132px]"
                                title={ing.tlsSecretName}
                              >
                                {ing.tlsSecretName}
                              </small>
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                            <Unlock size={13} />
                            <span>HTTP 明文</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge tone={ing.tone}>{ing.state}</StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(ing);
                            }}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setYamlPreviewTarget(ing);
                            }}
                          >
                            YAML
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDrawerState({ row: ing, mode: 'detail' });
                            }}
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[var(--danger)]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRemoveTarget(ing);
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
          )}
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={modalOpen}
        size="lg"
        title={
          editingRow
            ? `编辑应用路由 · ${editingRow.ns}/${editingRow.name}`
            : `创建应用路由 (Ingress) · ${activeCluster.name}`
        }
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})${
          editingRow ? ` · RV ${editingRow.resourceVersion}` : ''
        }`}
        onCancel={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="k8s-ingress-editor-form" className="btn btn-primary">
              {editingRow ? '保存路由变更' : '创建并发布路由'}
            </button>
          </>
        }
      >
        <div className="segmented w-full mb-4">
          <button
            type="button"
            className={`flex-1 ${editorTab === 'form' ? 'on-blue' : ''}`}
            onClick={() => setEditorTab('form')}
          >
            结构化路由规则
          </button>
          <button
            type="button"
            className={`flex-1 ${editorTab === 'yaml' ? 'on-blue' : ''}`}
            onClick={() => setEditorTab('yaml')}
          >
            YAML 清单编辑
          </button>
        </div>

        <form id="k8s-ingress-editor-form" onSubmit={handleSaveIngress} className="flex flex-col gap-3">
          {formError && (
            <div className="insight-box danger m-0">
              <p className="text-[var(--danger)]">{formError}</p>
            </div>
          )}

          {editorTab === 'form' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="form-field m-0">
                  <span>路由名称</span>
                  <input
                    value={formName}
                    disabled={Boolean(editingRow)}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="例如：checkout-gateway-ing"
                  />
                </label>
                <label className="form-field m-0">
                  <span>所属命名空间</span>
                  <select
                    value={formNs}
                    disabled={Boolean(editingRow)}
                    onChange={(e) => setFormNs(e.target.value)}
                  >
                    {(activeCluster.namespaces.length > 0
                      ? activeCluster.namespaces.map((n) => n.name)
                      : ['default']
                    ).map((ns) => (
                      <option key={ns} value={ns}>
                        {ns}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field m-0">
                  <span>网关控制器 (IngressClass)</span>
                  <select value={formClass} onChange={(e) => setFormClass(e.target.value)}>
                    <option value="nginx-external">nginx-external（公网入口）</option>
                    <option value="nginx-internal">nginx-internal（内网入口）</option>
                    <option value="traefik-edge">traefik-edge（边缘网关）</option>
                    <option value="apisix-gateway">apisix-gateway（API 网关）</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="form-field m-0">
                  <span>访问域名 (Host)</span>
                  <input
                    className="mono"
                    value={formHost}
                    onChange={(e) => setFormHost(e.target.value)}
                    placeholder="例如：checkout.pantheon.io"
                  />
                </label>
                <label className="form-field m-0">
                  <span>HTTPS / TLS 模式</span>
                  <select
                    value={formTlsEnabled ? 'tls' : 'http'}
                    onChange={(e) => setFormTlsEnabled(e.target.value === 'tls')}
                  >
                    <option value="tls">启用 HTTPS (绑定 TLS Secret)</option>
                    <option value="http">仅 HTTP 明文（内网联调）</option>
                  </select>
                </label>
                <label className="form-field m-0">
                  <span>TLS 证书 Secret</span>
                  <input
                    className="mono"
                    disabled={!formTlsEnabled}
                    value={formTlsSecret}
                    onChange={(e) => setFormTlsSecret(e.target.value)}
                    placeholder="tls-pantheon-wildcard"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-field m-0">
                  <span>单实例限流阈值 (RPS 注解)</span>
                  <input
                    className="mono"
                    value={formRateLimit}
                    onChange={(e) => setFormRateLimit(e.target.value)}
                    placeholder="留空代表不限流，例如 2000"
                  />
                </label>
                <label className="flex items-center gap-2.5 text-[13px] pt-6 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formSslRedirect}
                    onChange={(e) => setFormSslRedirect(e.target.checked)}
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span>自动将 80/HTTP 重定向至 443/HTTPS (ssl-redirect)</span>
                </label>
              </div>

              <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
                <div className="flex items-center justify-between mb-2">
                  <strong className="text-[13px]">HTTP Path 转发规则</strong>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setFormPaths((prev) => [
                        ...prev,
                        {
                          path: `/v${prev.length + 1}`,
                          pathType: 'Prefix',
                          serviceName: 'order-api',
                          servicePort: 80,
                          backendHealthy: true,
                        },
                      ])
                    }
                  >
                    <Plus size={13} />
                    <span>添加路径</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {formPaths.map((rule, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-[var(--surface)] p-2 rounded border border-[var(--border-subtle)]"
                    >
                      <input
                        className="col-span-4 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={rule.path}
                        placeholder="/api"
                        aria-label="URL 路径"
                        onChange={(e) =>
                          setFormPaths((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, path: e.target.value } : r)),
                          )
                        }
                      />
                      <select
                        className="col-span-2 text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={rule.pathType}
                        aria-label="匹配方式"
                        onChange={(e) =>
                          setFormPaths((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, pathType: e.target.value as IngressPathType }
                                : r,
                            ),
                          )
                        }
                      >
                        <option value="Prefix">Prefix</option>
                        <option value="Exact">Exact</option>
                      </select>
                      <input
                        className="col-span-3 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={rule.serviceName}
                        placeholder="后端 Service"
                        aria-label="后端 Service 名称"
                        onChange={(e) =>
                          setFormPaths((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, serviceName: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <input
                        type="number"
                        className="col-span-2 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={rule.servicePort}
                        placeholder="端口"
                        aria-label="后端 Service 端口"
                        onChange={(e) =>
                          setFormPaths((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, servicePort: Number(e.target.value) || 80 }
                                : r,
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="col-span-1 btn btn-ghost btn-sm text-[var(--danger)] justify-center"
                        disabled={formPaths.length <= 1}
                        aria-label="删除路径规则"
                        onClick={() =>
                          setFormPaths((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <label className="form-field m-0">
              <span>Ingress Manifest YAML (networking.k8s.io/v1)</span>
              <textarea
                className="code min-h-[240px]"
                value={yamlDraft}
                onChange={(e) => setYamlDraft(e.target.value)}
              />
            </label>
          )}
        </form>
      </LegacyAppModal>

      {yamlPreviewTarget && (
        <LegacyAppModal
          visible
          size="lg"
          title={`Manifest YAML · Ingress/${yamlPreviewTarget.name}`}
          subtitle={`${activeCluster.name} / ${yamlPreviewTarget.ns} · ${yamlPreviewTarget.host}`}
          onCancel={() => {
            setYamlPreviewTarget(null);
            setCopiedYaml(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const text = buildIngressYaml(
                    activeCluster.name,
                    activeCluster.endpoint,
                    yamlPreviewTarget,
                  );
                  void navigator.clipboard?.writeText(text);
                  setCopiedYaml(true);
                  window.setTimeout(() => setCopiedYaml(false), 1800);
                  onToast('YAML 已复制', `Ingress/${yamlPreviewTarget.name} 清单已复制到剪贴板`);
                }}
              >
                {copiedYaml ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedYaml ? '已复制' : '复制 YAML'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setYamlPreviewTarget(null);
                  setCopiedYaml(false);
                }}
              >
                关闭
              </button>
            </>
          }
        >
          <pre className="p-4 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
            {buildIngressYaml(activeCluster.name, activeCluster.endpoint, yamlPreviewTarget)}
          </pre>
        </LegacyAppModal>
      )}

      {drawerState && (
        <DetailAuditDrawer
          visible
          mode={drawerState.mode}
          title={`Ingress/${drawerState.row.name}`}
          subtitle={`${activeCluster.name} · ${drawerState.row.ns} · ${drawerState.row.host}`}
          kvList={[
            { label: '所属集群', value: activeCluster.name },
            { label: '命名空间', value: drawerState.row.ns },
            { label: 'IngressClass', value: drawerState.row.ingressClass },
            { label: '访问域名', value: drawerState.row.host },
            { label: '入口负载均衡 VIP', value: drawerState.row.loadBalancerIp },
            {
              label: 'TLS 证书',
              value: drawerState.row.tlsEnabled
                ? `${drawerState.row.tlsSecretName} (余 ${drawerState.row.certDaysLeft} 天)`
                : '未启用 TLS',
            },
            { label: '转发路径', value: formatPathsInline(drawerState.row.paths) },
            {
              label: '网关策略',
              value: drawerState.row.policyTags.join(' · ') || '默认转发策略',
            },
            { label: 'ResourceVersion', value: drawerState.row.resourceVersion },
          ]}
          relations={drawerState.row.paths.map((p) => ({
            name: `Service/${p.serviceName}:${p.servicePort}`,
            kind: `路径 ${p.path} (${p.pathType})`,
            status: p.backendHealthy ? '后端正常' : '后端失联',
          }))}
          audits={buildAuditRecords(drawerState.row)}
          onClose={() => setDrawerState(null)}
          onEdit={() => {
            const target = drawerState.row;
            setDrawerState(null);
            openEditModal(target);
          }}
        />
      )}

      {removeTarget && (
        <ConfirmActionModal
          visible
          tone="danger"
          title={`移除应用路由 Ingress/${removeTarget.name}`}
          subtitle={`集群 ${activeCluster.name} · 域名 ${removeTarget.host}`}
          requireAck
          ackLabel={`我已确认域名 ${removeTarget.host} 的公网或内网入口流量已完成切换`}
          warningText={`删除该 Ingress 后，网关控制器 ${removeTarget.ingressClass} 将立即摘除 ${removeTarget.host} 下的 ${removeTarget.paths.length} 条路径转发规则。`}
          summaryRows={[
            { label: '所属集群', value: activeCluster.name },
            { label: 'Ingress 对象', value: `${removeTarget.ns}/${removeTarget.name}` },
            { label: '影响域名', value: removeTarget.host },
            { label: '后端服务', value: formatPathsInline(removeTarget.paths) },
          ]}
          confirmLabel="确认移除路由"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            setIngresses((prev) =>
              prev.filter(
                (item) =>
                  !(
                    item.cluster === activeCluster.id &&
                    item.name === removeTarget.name &&
                    item.ns === removeTarget.ns
                  ),
              ),
            );
            onToast(
              `已从 ${activeCluster.name} 移除 Ingress/${removeTarget.name}`,
              `域名 ${removeTarget.host} 的七层转发规则已下线`,
            );
            setRemoveTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes 应用路由清单 · ${activeCluster.name}`}
        columns={ingressExportColumns}
        sampleRows={[
          [
            'member-portal-ing',
            activeCluster.namespaces[0]?.name ?? 'default',
            'nginx-external',
            'member.pantheon.io',
            '/api -> member-svc:80',
            'tls-pantheon-wildcard',
            '172.18.10.50',
            '健康',
          ],
          [
            'ops-webhook-ing',
            activeCluster.namespaces[0]?.name ?? 'default',
            'nginx-internal',
            'hook.pantheon.internal',
            '/events -> hook-relay:8080',
            'HTTP 明文',
            '10.24.0.250',
            '健康',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
          const added: IngressRouteRow[] = importedRows.map((cells, idx) => {
            const name = cells[0] || `ing-${Date.now().toString().slice(-4)}-${idx}`;
            const tlsRaw = cells[5] || '';
            const hasTls = Boolean(tlsRaw && !tlsRaw.includes('HTTP') && tlsRaw !== '无');
            const state = cells[7] || '健康';
            const tone: Tone =
              state.includes('无') || state.includes('失联')
                ? 'danger'
                : state.includes('到期')
                  ? 'warn'
                  : 'ok';
            return {
              cluster: activeCluster.id,
              name,
              ns: cells[1] || defaultNs,
              ingressClass: cells[2] || 'nginx-external',
              host: cells[3] || `${name}.pantheon.io`,
              loadBalancerIp: cells[6] || '172.18.10.50',
              tlsEnabled: hasTls,
              tlsSecretName: hasTls ? tlsRaw : undefined,
              certDaysLeft: hasTls ? 180 : undefined,
              paths: [
                {
                  path: '/api',
                  pathType: 'Prefix',
                  serviceName: 'order-api',
                  servicePort: 80,
                  backendHealthy: tone !== 'danger',
                },
              ],
              annotations: {
                'nginx.ingress.kubernetes.io/ssl-redirect': hasTls ? 'true' : 'false',
              },
              policyTags: hasTls ? ['强制 HTTPS'] : ['HTTP 明文'],
              resourceVersion: String(2863000 + idx),
              syncedAt: '刚刚导入',
              state,
              tone,
              diagnosis: `通过批量路由清单导入至集群 ${activeCluster.name}。`,
            };
          });

          setIngresses((prev) => {
            if (mode === 'upsert') {
              const keys = new Set(added.map((a) => `${a.cluster}:${a.ns}:${a.name}`));
              return [
                ...added,
                ...prev.filter((r) => !keys.has(`${r.cluster}:${r.ns}:${r.name}`)),
              ];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(
            `已导入 ${added.length} 条应用路由至 ${activeCluster.name}`,
            mode === 'upsert' ? '同名 Ingress 已覆盖更新' : '已追加至当前集群路由视图',
          );
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} Kubernetes 应用路由清单`}
        columns={ingressExportColumns}
        filteredRows={visibleIngresses.map((r) => [
          r.name,
          r.ns,
          r.ingressClass,
          r.host,
          formatPathsInline(r.paths),
          r.tlsEnabled ? `${r.tlsSecretName} (${r.certDaysLeft}d)` : 'HTTP 明文',
          r.loadBalancerIp,
          r.state,
        ])}
        allRows={clusterIngresses.map((r) => [
          r.name,
          r.ns,
          r.ingressClass,
          r.host,
          formatPathsInline(r.paths),
          r.tlsEnabled ? `${r.tlsSecretName} (${r.certDaysLeft}d)` : 'HTTP 明文',
          r.loadBalancerIp,
          r.state,
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </LegacyPageContainer>
  );
};

export default IngressList;
