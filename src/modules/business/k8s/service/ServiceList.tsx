import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Globe,
  Network,
  Plus,
  Trash2,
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

export type K8sServiceType = 'ClusterIP' | 'NodePort' | 'LoadBalancer' | 'Headless';

export interface ServicePortSpec {
  name: string;
  protocol: 'TCP' | 'UDP';
  port: number;
  targetPort: number;
  nodePort?: number;
}

export interface EndpointPodItem {
  podName: string;
  ip: string;
  node: string;
  ready: boolean;
  reason?: string;
}

export interface K8sServiceRow {
  cluster: string;
  name: string;
  ns: string;
  type: K8sServiceType;
  clusterIP: string;
  externalIP?: string;
  ports: ServicePortSpec[];
  selector: string;
  sessionAffinity: 'None' | 'ClientIP';
  endpointsReady: number;
  endpointsTotal: number;
  endpoints: EndpointPodItem[];
  upstreamIngress?: string;
  workloadName: string;
  resourceVersion: string;
  state: string;
  tone: Tone;
  diagnosis: string;
}

const INITIAL_SERVICES: K8sServiceRow[] = [
  {
    cluster: 'prod-k3s',
    name: 'order-api',
    ns: 'order-prod',
    type: 'ClusterIP',
    clusterIP: '10.96.18.42',
    ports: [
      { name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 },
      { name: 'metrics', protocol: 'TCP', port: 9090, targetPort: 9090 },
    ],
    selector: 'app=order-api,tier=backend',
    sessionAffinity: 'None',
    endpointsReady: 3,
    endpointsTotal: 3,
    endpoints: [
      { podName: 'order-api-6d8f-a12c', ip: '10.244.1.18', node: 'worker-01', ready: true },
      { podName: 'order-api-6d8f-b44e', ip: '10.244.2.29', node: 'worker-02', ready: true },
      { podName: 'order-api-6d8f-c91a', ip: '10.244.3.14', node: 'worker-03', ready: true },
    ],
    upstreamIngress: 'order.pantheon.io (/api)',
    workloadName: 'order-api',
    resourceVersion: '2849120',
    state: '健康',
    tone: 'ok',
    diagnosis: 'Selector 匹配 3 个就绪 Pod，上游 Ingress 转发延迟稳定在 11ms 以内。',
  },
  {
    cluster: 'prod-k3s',
    name: 'payment',
    ns: 'payment-prod',
    type: 'ClusterIP',
    clusterIP: '10.96.44.19',
    ports: [{ name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 }],
    selector: 'app=payment-service',
    sessionAffinity: 'ClientIP',
    endpointsReady: 0,
    endpointsTotal: 3,
    endpoints: [
      {
        podName: 'payment-7d9f-x8p2',
        ip: '10.244.1.53',
        node: 'worker-01',
        ready: false,
        reason: 'Readiness probe 503',
      },
      {
        podName: 'payment-7d9f-k3m9',
        ip: '10.244.2.67',
        node: 'worker-02',
        ready: false,
        reason: 'CrashLoopBackOff',
      },
      {
        podName: 'payment-7d9f-q1v4',
        ip: '10.244.3.48',
        node: 'worker-03',
        ready: false,
        reason: 'Readiness probe 503',
      },
    ],
    upstreamIngress: 'pay.pantheon.io (/v2/pay)',
    workloadName: 'payment-service',
    resourceVersion: '2849588',
    state: '无可用端点',
    tone: 'danger',
    diagnosis:
      'Selector 已关联 3 个 Pod，但全部未通过就绪探针，Endpoints 列表已摘除流量，上游请求将返回 503。',
  },
  {
    cluster: 'prod-k3s',
    name: 'ingress-gateway-lb',
    ns: 'observability',
    type: 'LoadBalancer',
    clusterIP: '10.96.0.88',
    externalIP: '172.18.10.50',
    ports: [
      { name: 'https', protocol: 'TCP', port: 443, targetPort: 8443, nodePort: 30443 },
      { name: 'http', protocol: 'TCP', port: 80, targetPort: 8080, nodePort: 30080 },
    ],
    selector: 'app.kubernetes.io/name=ingress-nginx',
    sessionAffinity: 'None',
    endpointsReady: 2,
    endpointsTotal: 2,
    endpoints: [
      { podName: 'ingress-nginx-controller-4f21', ip: '10.244.1.9', node: 'worker-01', ready: true },
      { podName: 'ingress-nginx-controller-9c83', ip: '10.244.2.11', node: 'worker-02', ready: true },
    ],
    workloadName: 'ingress-nginx-controller',
    resourceVersion: '2841004',
    state: '健康',
    tone: 'ok',
    diagnosis: '外部 VIP 172.18.10.50 BGP 宣告正常，双网关实例承载集群七层入口流量。',
  },
  {
    cluster: 'prod-k3s',
    name: 'mysql-order-headless',
    ns: 'order-prod',
    type: 'Headless',
    clusterIP: 'None',
    ports: [{ name: 'mysql', protocol: 'TCP', port: 3306, targetPort: 3306 }],
    selector: 'statefulset=mysql-order',
    sessionAffinity: 'None',
    endpointsReady: 2,
    endpointsTotal: 2,
    endpoints: [
      { podName: 'mysql-order-0', ip: '10.244.1.80', node: 'worker-01', ready: true },
      { podName: 'mysql-order-1', ip: '10.244.3.82', node: 'worker-03', ready: true },
    ],
    workloadName: 'mysql-order',
    resourceVersion: '2810432',
    state: '健康',
    tone: 'ok',
    diagnosis: 'Headless DNS 直连模式，为 StatefulSet 提供稳定的单实例 Pod DNS 解析记录。',
  },
  {
    cluster: 'prod-k3s',
    name: 'inventory-sync',
    ns: 'inventory-prod',
    type: 'ClusterIP',
    clusterIP: '10.96.71.15',
    ports: [{ name: 'grpc', protocol: 'TCP', port: 9000, targetPort: 9000 }],
    selector: 'app=inventory-sync',
    sessionAffinity: 'None',
    endpointsReady: 3,
    endpointsTotal: 3,
    endpoints: [
      { podName: 'inventory-sync-9a2e-1', ip: '10.244.1.33', node: 'worker-01', ready: true },
      { podName: 'inventory-sync-9a2e-2', ip: '10.244.2.35', node: 'worker-02', ready: true },
      { podName: 'inventory-sync-9a2e-3', ip: '10.244.3.39', node: 'worker-03', ready: true },
    ],
    workloadName: 'inventory-sync',
    resourceVersion: '2848901',
    state: '健康',
    tone: 'ok',
    diagnosis: '滚动更新期间新旧副本平滑切换，全部 gRPC 端点均在线。',
  },
  {
    cluster: 'prod-edge',
    name: 'mqtt-broker-svc',
    ns: 'iot-ingest',
    type: 'NodePort',
    clusterIP: '10.102.4.18',
    externalIP: 'NodeIP:31883',
    ports: [{ name: 'mqtt', protocol: 'TCP', port: 1883, targetPort: 1883, nodePort: 31883 }],
    selector: 'app=mqtt-broker-relay',
    sessionAffinity: 'ClientIP',
    endpointsReady: 2,
    endpointsTotal: 3,
    endpoints: [
      { podName: 'mqtt-relay-3d12-a', ip: '10.246.1.12', node: 'edge-01', ready: true },
      { podName: 'mqtt-relay-3d12-b', ip: '10.246.2.15', node: 'edge-02', ready: true },
      {
        podName: 'mqtt-relay-3d12-c',
        ip: '10.246.7.19',
        node: 'edge-07',
        ready: false,
        reason: 'Node heartbeat jitter',
      },
    ],
    workloadName: 'mqtt-broker-relay',
    resourceVersion: '940221',
    state: '部分未就绪',
    tone: 'warn',
    diagnosis: '边缘节点 edge-07 网络抖动，1 个副本已自动从 Service Endpoints 中隔离。',
  },
  {
    cluster: 'prod-edge',
    name: 'pos-edge-proxy',
    ns: 'edge-gateway',
    type: 'LoadBalancer',
    clusterIP: '10.102.1.10',
    externalIP: '172.26.4.100',
    ports: [{ name: 'https', protocol: 'TCP', port: 443, targetPort: 8080, nodePort: 30843 }],
    selector: 'app=pos-edge-proxy',
    sessionAffinity: 'None',
    endpointsReady: 4,
    endpointsTotal: 4,
    endpoints: [
      { podName: 'pos-edge-proxy-8f21-1', ip: '10.246.1.20', node: 'edge-01', ready: true },
      { podName: 'pos-edge-proxy-8f21-2', ip: '10.246.2.21', node: 'edge-02', ready: true },
      { podName: 'pos-edge-proxy-8f21-3', ip: '10.246.3.18', node: 'edge-03', ready: true },
      { podName: 'pos-edge-proxy-8f21-4', ip: '10.246.4.25', node: 'edge-04', ready: true },
    ],
    upstreamIngress: 'edge.pos.pantheon.io (/)',
    workloadName: 'pos-edge-proxy',
    resourceVersion: '939812',
    state: '健康',
    tone: 'ok',
    diagnosis: '门店边缘收银网关 4 个端点全部就绪。',
  },
  {
    cluster: 'staging-k8s',
    name: 'order-api-canary',
    ns: 'order-staging',
    type: 'ClusterIP',
    clusterIP: '10.98.12.30',
    ports: [{ name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 }],
    selector: 'app=order-api,track=canary',
    sessionAffinity: 'None',
    endpointsReady: 2,
    endpointsTotal: 2,
    endpoints: [
      { podName: 'order-canary-7a11-1', ip: '10.245.1.16', node: 'stg-node-01', ready: true },
      { podName: 'order-canary-7a11-2', ip: '10.245.2.19', node: 'stg-node-02', ready: true },
    ],
    upstreamIngress: 'staging-order.internal (/api)',
    workloadName: 'order-api-canary',
    resourceVersion: '518220',
    state: '健康',
    tone: 'ok',
    diagnosis: '预发联调服务运行正常，已承接 staging Ingress 流量。',
  },
  {
    cluster: 'legacy-prod',
    name: 'bill-export-svc',
    ns: 'default',
    type: 'NodePort',
    clusterIP: '10.97.8.64',
    externalIP: 'NodeIP:32080',
    ports: [{ name: 'http', protocol: 'TCP', port: 8080, targetPort: 8080, nodePort: 32080 }],
    selector: 'app=bill-export-legacy',
    sessionAffinity: 'ClientIP',
    endpointsReady: 1,
    endpointsTotal: 2,
    endpoints: [
      { podName: 'bill-export-19ab-1', ip: '10.243.1.40', node: 'legacy-node-01', ready: true },
      {
        podName: 'bill-export-19ab-2',
        ip: '10.243.4.12',
        node: 'legacy-node-04',
        ready: false,
        reason: 'DiskPressure evicted',
      },
    ],
    workloadName: 'bill-export-legacy',
    resourceVersion: '1904412',
    state: '部分未就绪',
    tone: 'warn',
    diagnosis: 'legacy-node-04 磁盘压力导致 1 个副本驱逐，当前单副本承接导出请求。',
  },
];

function formatPortsSummary(ports: ServicePortSpec[]): string {
  return ports
    .map((p) =>
      p.nodePort
        ? `${p.port}:${p.nodePort}→${p.targetPort}/${p.protocol}`
        : `${p.port}:${p.targetPort}/${p.protocol}`,
    )
    .join(', ');
}

function buildServiceYaml(clusterName: string, clusterEndpoint: string, svc: K8sServiceRow): string {
  const selectorPairs = svc.selector
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [k, v] = pair.split('=');
      return `    ${k || 'app'}: ${v || svc.name}`;
    })
    .join('\n');

  const portsBlock = svc.ports
    .map((p) => {
      const lines = [
        `    - name: ${p.name}`,
        `      protocol: ${p.protocol}`,
        `      port: ${p.port}`,
        `      targetPort: ${p.targetPort}`,
      ];
      if (p.nodePort) {
        lines.push(`      nodePort: ${p.nodePort}`);
      }
      return lines.join('\n');
    })
    .join('\n');

  const k8sType = svc.type === 'Headless' ? 'ClusterIP' : svc.type;

  return `# Cluster Context: ${clusterName} (${clusterEndpoint})
apiVersion: v1
kind: Service
metadata:
  name: ${svc.name}
  namespace: ${svc.ns}
  resourceVersion: "${svc.resourceVersion}"
spec:
  type: ${k8sType}
  clusterIP: ${svc.clusterIP}
  sessionAffinity: ${svc.sessionAffinity}
  selector:
${selectorPairs || `    app: ${svc.name}`}
  ports:
${portsBlock}`;
}

const serviceExportColumns = [
  '服务名称',
  '类型',
  '命名空间',
  'ClusterIP',
  '端口映射',
  'Selector',
  '就绪端点',
  '状态',
];

const ServiceList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();
  const [services, setServices] = useState<K8sServiceRow[]>(INITIAL_SERVICES);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('全部');
  const [selectedNs, setSelectedNs] = useState('全部');
  const [selectedName, setSelectedName] = useState('order-api');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<K8sServiceRow | null>(null);
  const [editorTab, setEditorTab] = useState<'form' | 'yaml'>('form');
  const [formName, setFormName] = useState('');
  const [formNs, setFormNs] = useState('default');
  const [formType, setFormType] = useState<K8sServiceType>('ClusterIP');
  const [formSelector, setFormSelector] = useState('app=demo-service');
  const [formAffinity, setFormAffinity] = useState<'None' | 'ClientIP'>('None');
  const [formPorts, setFormPorts] = useState<ServicePortSpec[]>([
    { name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 },
  ]);
  const [yamlDraft, setYamlDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [yamlPreviewTarget, setYamlPreviewTarget] = useState<K8sServiceRow | null>(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [drawerState, setDrawerState] = useState<{
    row: K8sServiceRow;
    mode: 'detail' | 'audit';
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<K8sServiceRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const clusterServices = useMemo(() => {
    const matched = services.filter((s) => s.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `${activeCluster.name}-gateway-svc`,
        ns: defaultNs,
        type: 'ClusterIP' as const,
        clusterIP: '10.96.10.20',
        ports: [{ name: 'http', protocol: 'TCP' as const, port: 80, targetPort: 8080 }],
        selector: `app=${activeCluster.name}-ingress-controller`,
        sessionAffinity: 'None' as const,
        endpointsReady: 2,
        endpointsTotal: 2,
        endpoints: [
          { podName: `${activeCluster.name}-gw-1`, ip: '10.244.0.11', node: 'node-01', ready: true },
          { podName: `${activeCluster.name}-gw-2`, ip: '10.244.0.12', node: 'node-02', ready: true },
        ],
        workloadName: `${activeCluster.name}-ingress-controller`,
        resourceVersion: '100241',
        state: '健康',
        tone: 'ok' as Tone,
        diagnosis: `集群 ${activeCluster.name} 默认网关服务运行正常。`,
      },
    ];
  }, [services, activeCluster]);

  useEffect(() => {
    setSelectedNs('全部');
    setQuery('');
    setTypeFilter('全部');
    setSelectedName(clusterServices[0]?.name ?? '');
  }, [activeCluster.id]);

  const visibleServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterServices.filter((s) => {
      if (selectedNs !== '全部' && s.ns !== selectedNs) return false;
      if (typeFilter === '仅异常') {
        if (s.tone === 'ok') return false;
      } else if (typeFilter !== '全部' && s.type !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.ns.toLowerCase().includes(q) ||
        s.clusterIP.toLowerCase().includes(q) ||
        (s.externalIP ?? '').toLowerCase().includes(q) ||
        s.selector.toLowerCase().includes(q) ||
        formatPortsSummary(s.ports).toLowerCase().includes(q)
      );
    });
  }, [clusterServices, query, selectedNs, typeFilter]);

  const activeSvc =
    visibleServices.find((s) => s.name === selectedName) ??
    clusterServices.find((s) => s.name === selectedName) ??
    visibleServices[0] ??
    clusterServices[0];

  const externalExposedCount = clusterServices.filter(
    (s) => s.type === 'LoadBalancer' || s.type === 'NodePort',
  ).length;
  const totalReadyEndpoints = clusterServices.reduce((acc, s) => acc + s.endpointsReady, 0);
  const totalDeclaredEndpoints = clusterServices.reduce((acc, s) => acc + s.endpointsTotal, 0);
  const brokenServiceCount = clusterServices.filter((s) => s.tone !== 'ok').length;

  const openCreateModal = () => {
    const defaultNs =
      selectedNs !== '全部'
        ? selectedNs
        : activeCluster.namespaces[0]?.name ?? 'default';
    setEditingRow(null);
    setEditorTab('form');
    setFormName('');
    setFormNs(defaultNs);
    setFormType('ClusterIP');
    setFormSelector('app=checkout-api');
    setFormAffinity('None');
    setFormPorts([{ name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 }]);
    setYamlDraft(`apiVersion: v1
kind: Service
metadata:
  name: checkout-api
  namespace: ${defaultNs}
spec:
  type: ClusterIP
  selector:
    app: checkout-api
  ports:
    - name: http
      protocol: TCP
      port: 80
      targetPort: 8080`);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (svc: K8sServiceRow) => {
    setEditingRow(svc);
    setEditorTab('form');
    setFormName(svc.name);
    setFormNs(svc.ns);
    setFormType(svc.type);
    setFormSelector(svc.selector);
    setFormAffinity(svc.sessionAffinity);
    setFormPorts(svc.ports.map((p) => ({ ...p })));
    setYamlDraft(buildServiceYaml(activeCluster.name, activeCluster.endpoint, svc));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      editorTab === 'form'
        ? formName.trim()
        : yamlDraft.match(/name:\s*([^\s\n]+)/)?.[1]?.trim() ?? '';

    if (!resolvedName) {
      setFormError('请填写合法的 Kubernetes Service 名称（DNS-1035 小写字母与连字符）');
      return;
    }

    const sanitizedPorts =
      formPorts.length > 0
        ? formPorts
        : [{ name: 'http', protocol: 'TCP' as const, port: 80, targetPort: 8080 }];

    const nextRev = String(2850000 + Math.floor(Math.random() * 9000));
    const generatedClusterIp =
      formType === 'Headless'
        ? 'None'
        : editingRow?.clusterIP && editingRow.clusterIP !== 'None'
          ? editingRow.clusterIP
          : `10.96.${20 + (services.length % 180)}.${12 + (services.length % 200)}`;
    const externalAddress =
      formType === 'LoadBalancer'
        ? editingRow?.externalIP ?? '172.18.10.96'
        : formType === 'NodePort'
          ? `NodeIP:${sanitizedPorts[0]?.nodePort ?? 31080}`
          : undefined;

    if (editingRow) {
      setServices((prev) =>
        prev.map((item) =>
          item.cluster === activeCluster.id &&
          item.name === editingRow.name &&
          item.ns === editingRow.ns
            ? {
                ...item,
                type: formType,
                clusterIP: generatedClusterIp,
                externalIP: externalAddress,
                ports: sanitizedPorts,
                selector: formSelector.trim() || item.selector,
                sessionAffinity: formAffinity,
                resourceVersion: nextRev,
              }
            : item,
        ),
      );
      setSelectedName(editingRow.name);
      setModalOpen(false);
      onToast(
        `已更新服务 ${editingRow.ns}/${editingRow.name}`,
        `resourceVersion 已推进至 ${nextRev} · ${formatPortsSummary(sanitizedPorts)}`,
      );
      return;
    }

    const created: K8sServiceRow = {
      cluster: activeCluster.id,
      name: resolvedName,
      ns: formNs,
      type: formType,
      clusterIP: generatedClusterIp,
      externalIP: externalAddress,
      ports: sanitizedPorts.map((p) =>
        formType === 'NodePort' && !p.nodePort ? { ...p, nodePort: 31080 } : p,
      ),
      selector: formSelector.trim() || `app=${resolvedName}`,
      sessionAffinity: formAffinity,
      endpointsReady: 2,
      endpointsTotal: 2,
      endpoints: [
        { podName: `${resolvedName}-pod-1`, ip: '10.244.1.91', node: 'worker-01', ready: true },
        { podName: `${resolvedName}-pod-2`, ip: '10.244.2.94', node: 'worker-02', ready: true },
      ],
      workloadName: resolvedName,
      resourceVersion: nextRev,
      state: '健康',
      tone: 'ok',
      diagnosis: `Selector 已匹配到 ${formNs} 命名空间下 2 个就绪 Pod 端点。`,
    };

    setServices((prev) => [created, ...prev]);
    setSelectedName(created.name);
    setModalOpen(false);
    onToast(
      `已在 ${activeCluster.name} 创建 Service/${created.name}`,
      `${created.ns} · ${created.type} (${created.clusterIP})`,
    );
  };

  const buildAuditRecords = (svc: K8sServiceRow): AuditRecord[] => [
    {
      time: '今天 14:22',
      actor: 'Administrator',
      action: '校验 Endpoints 探针状态',
      detail: `${svc.ns}/${svc.name} 当前就绪端点 ${svc.endpointsReady}/${svc.endpointsTotal} (RV ${svc.resourceVersion})`,
      status: svc.state,
    },
    {
      time: '昨天 19:40',
      actor: 'ci-gitops-bot',
      action: '更新端口与 Selector 声明',
      detail: `同步端口映射 ${formatPortsSummary(svc.ports)}，Selector: ${svc.selector}`,
      status: '成功',
    },
    {
      time: '3 天前',
      actor: 'chen.wang',
      action: '创建 Service 资源',
      detail: `在集群 ${activeCluster.name} / ${svc.ns} 下发 ${svc.type} 服务`,
      status: '成功',
    },
  ];

  const namespaceOptions = [
    '全部',
    ...Array.from(
      new Set([
        ...activeCluster.namespaces.map((n) => n.name),
        ...clusterServices.map((s) => s.ns),
      ]),
    ),
  ];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 服务`}
        title="服务发现与端点治理"
        description="管理 ClusterIP、NodePort、LoadBalancer 与 Headless 服务，实时核验 Selector 关联的 Pod Endpoints 就绪链路"
        action="创建服务"
        onAction={openCreateModal}
        onSecondaryAction={(msg) => onToast(msg, `Kubernetes 服务 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onView('k8sIngress')}
          >
            <Globe size={13} />
            <span>查看应用路由 (Ingress)</span>
          </button>
        }
      />

      <MetricCardGrid
        items={[
          {
            label: 'Service 总数',
            value: String(clusterServices.length),
            note: `ClusterIP ${clusterServices.filter((s) => s.type === 'ClusterIP').length} · Headless ${clusterServices.filter((s) => s.type === 'Headless').length}`,
          },
          {
            label: '外部暴露服务',
            value: String(externalExposedCount),
            note: 'LoadBalancer 与 NodePort 入口',
          },
          {
            label: 'Pod 端点就绪',
            value: `${totalReadyEndpoints} / ${totalDeclaredEndpoints}`,
            note:
              totalReadyEndpoints === totalDeclaredEndpoints
                ? '全部关联 Pod 探针通过'
                : `${totalDeclaredEndpoints - totalReadyEndpoints} 个后端端点未就绪`,
            tone: totalReadyEndpoints === totalDeclaredEndpoints ? 'ok' : 'warn',
          },
          {
            label: '空端点 / 异常服务',
            value: String(brokenServiceCount),
            note: brokenServiceCount > 0 ? '存在 0 Endpoints 或降级风险' : '全部服务转发正常',
            tone: brokenServiceCount > 0 ? 'danger' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          activeSvc ? (
            <LegacySideRailPanel
              title="服务端点与流量链路"
              extra={<StatusBadge tone={activeSvc.tone}>{activeSvc.state}</StatusBadge>}
            >
              <div className="mb-3">
                <strong className="block text-[15px] text-[var(--text-primary)] mono">
                  {activeSvc.name}
                </strong>
                <small className="text-[12px] text-[var(--text-muted)]">
                  {activeCluster.name} / {activeSvc.ns} · {activeSvc.type}
                </small>
              </div>

              <div className="flex flex-col gap-1.5 text-[13px] mb-3">
                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[12px] text-[var(--text-muted)]">上游七层路由</span>
                    <strong className="mono text-[13px]">
                      {activeSvc.upstreamIngress ?? '仅集群内东西向调用'}
                    </strong>
                  </div>
                  {activeSvc.upstreamIngress && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-[var(--primary)]"
                      onClick={() => onView('k8sIngress')}
                    >
                      <span>路由</span>
                      <ArrowUpRight size={13} />
                    </button>
                  )}
                </div>

                <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                <div className="p-2.5 rounded-lg bg-[var(--primary-soft)] border border-[#c7d9ff]">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-[var(--primary)] font-semibold">
                      Service ({activeSvc.type})
                    </span>
                    <span className="mono text-[12px] text-[var(--text-secondary)]">
                      RV {activeSvc.resourceVersion}
                    </span>
                  </div>
                  <strong className="block mono text-[13px] mt-0.5">
                    {activeSvc.clusterIP}
                    {activeSvc.externalIP ? ` · ${activeSvc.externalIP}` : ''}
                  </strong>
                  <small className="block mono text-[12px] text-[var(--text-secondary)] mt-0.5">
                    Selector: {activeSvc.selector}
                  </small>
                </div>

                <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] text-[var(--text-muted)]">
                      匹配的 Pod Endpoints
                    </span>
                    <strong className="tabular text-[12px]">
                      {activeSvc.endpointsReady} / {activeSvc.endpointsTotal} Ready
                    </strong>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {activeSvc.endpoints.map((ep) => (
                      <div
                        key={ep.podName}
                        className={`px-2.5 py-1.5 rounded border text-[12px] flex items-center justify-between gap-2 ${
                          ep.ready
                            ? 'bg-[var(--surface)] border-[var(--border-subtle)]'
                            : 'bg-[var(--danger-bg)] border-[var(--danger-border)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <strong className="block mono truncate text-[12px]">
                            {ep.ip}:{activeSvc.ports[0]?.targetPort ?? 8080}
                          </strong>
                          <small className="block text-[11px] text-[var(--text-muted)] truncate">
                            {ep.podName} · {ep.node}
                            {ep.reason ? ` (${ep.reason})` : ''}
                          </small>
                        </div>
                        <StatusBadge tone={ep.ready ? 'ok' : 'danger'}>
                          {ep.ready ? 'Ready' : '摘除'}
                        </StatusBadge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className={`insight-box ${
                  activeSvc.tone === 'danger'
                    ? 'danger'
                    : activeSvc.tone === 'warn'
                      ? ''
                      : 'info'
                }`}
              >
                <strong>端点连通性诊断</strong>
                <p>{activeSvc.diagnosis}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openEditModal(activeSvc)}
                >
                  编辑服务配置
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setYamlPreviewTarget(activeSvc)}
                >
                  查看 YAML
                </button>
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => onView('k8s')}
                >
                  进入工作负载诊断 ({activeSvc.workloadName})
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => setDrawerState({ row: activeSvc, mode: 'audit' })}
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
            placeholder="搜索 Service 名称、ClusterIP、端口或 Selector 标签"
            filterOptions={['全部', 'ClusterIP', 'NodePort', 'LoadBalancer', 'Headless', '仅异常']}
            filterValue={typeFilter}
            onFilterChange={setTypeFilter}
            onReset={() => {
              setQuery('');
              setTypeFilter('全部');
              setSelectedNs('全部');
            }}
            extra={
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className="filter-select"
                  value={selectedNs}
                  onChange={(e) => setSelectedNs(e.target.value)}
                  aria-label="按命名空间筛选服务"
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

          {visibleServices.length === 0 ? (
            <LegacyPageEmpty
              title="没有匹配的 Kubernetes Service"
              description="请尝试调整命名空间、服务类型或搜索关键字，或者直接创建新的服务声明。"
              action={
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setQuery('');
                    setTypeFilter('全部');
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
                  <th>服务名称 / 命名空间</th>
                  <th>类型与地址</th>
                  <th>端口映射</th>
                  <th>就绪端点</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleServices.map((svc) => {
                  const isSelected = activeSvc?.name === svc.name && activeSvc?.ns === svc.ns;
                  return (
                    <tr
                      key={`${svc.ns}-${svc.name}`}
                      onClick={() => setSelectedName(svc.name)}
                      className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="record-badge-icon">
                            <Network size={14} />
                          </span>
                          <div className="min-w-0">
                            <strong className="block mono whitespace-nowrap">{svc.name}</strong>
                            <small className="block mono text-[12px] text-[var(--text-muted)] truncate max-w-[210px]">
                              {svc.ns} · {svc.selector}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge
                            tone={
                              svc.type === 'LoadBalancer'
                                ? 'run'
                                : svc.type === 'NodePort'
                                  ? 'warn'
                                  : 'idle'
                            }
                          >
                            {svc.type}
                          </StatusBadge>
                        </div>
                        <small className="block mono text-[12px] text-[var(--text-secondary)] mt-1 whitespace-nowrap">
                          {svc.externalIP ? `${svc.clusterIP} · ${svc.externalIP}` : svc.clusterIP}
                        </small>
                      </td>
                      <td>
                        <div className="flex flex-col gap-0.5">
                          {svc.ports.map((p) => (
                            <span
                              key={`${p.name}-${p.port}`}
                              className="mono text-[12px] whitespace-nowrap"
                            >
                              {p.nodePort
                                ? `${p.port}:${p.nodePort}→${p.targetPort}/${p.protocol}`
                                : `${p.port}:${p.targetPort}/${p.protocol}`}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="tabular font-semibold whitespace-nowrap">
                        <span className={svc.endpointsReady === 0 ? 'text-[var(--danger)]' : ''}>
                          {svc.endpointsReady} / {svc.endpointsTotal}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge tone={svc.tone}>{svc.state}</StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(svc);
                            }}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setYamlPreviewTarget(svc);
                            }}
                          >
                            YAML
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDrawerState({ row: svc, mode: 'detail' });
                            }}
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[var(--danger)]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRemoveTarget(svc);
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
            ? `编辑 Kubernetes 服务 · ${editingRow.ns}/${editingRow.name}`
            : `创建 Kubernetes 服务 · ${activeCluster.name}`
        }
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})${
          editingRow ? ` · 乐观锁版本 RV ${editingRow.resourceVersion}` : ''
        }`}
        onCancel={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="k8s-service-editor-form" className="btn btn-primary">
              {editingRow ? '保存并同步到集群' : '创建并下发'}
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
            结构化表单配置
          </button>
          <button
            type="button"
            className={`flex-1 ${editorTab === 'yaml' ? 'on-blue' : ''}`}
            onClick={() => setEditorTab('yaml')}
          >
            YAML 清单编辑
          </button>
        </div>

        <form id="k8s-service-editor-form" onSubmit={handleSaveService} className="flex flex-col gap-3">
          {formError && (
            <div className="insight-box danger m-0">
              <p className="text-[var(--danger)]">{formError}</p>
            </div>
          )}

          {editorTab === 'form' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="form-field m-0">
                  <span>Service 名称</span>
                  <input
                    value={formName}
                    disabled={Boolean(editingRow)}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="例如：checkout-api"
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
                  <span>服务暴露类型</span>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as K8sServiceType)}
                  >
                    <option value="ClusterIP">ClusterIP（集群内虚拟 IP）</option>
                    <option value="NodePort">NodePort（节点端口直通）</option>
                    <option value="LoadBalancer">LoadBalancer（外部负载均衡）</option>
                    <option value="Headless">Headless（ClusterIP: None）</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-field m-0">
                  <span>Pod Selector 标签选择器</span>
                  <input
                    className="mono"
                    value={formSelector}
                    onChange={(e) => setFormSelector(e.target.value)}
                    placeholder="例如：app=checkout-api,tier=backend"
                  />
                </label>
                <label className="form-field m-0">
                  <span>会话保持 (SessionAffinity)</span>
                  <select
                    value={formAffinity}
                    onChange={(e) => setFormAffinity(e.target.value as 'None' | 'ClientIP')}
                  >
                    <option value="None">None（默认轮询转发）</option>
                    <option value="ClientIP">ClientIP（按来源 IP 粘性转发）</option>
                  </select>
                </label>
              </div>

              <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
                <div className="flex items-center justify-between mb-2">
                  <strong className="text-[13px]">端口映射规则 (Ports)</strong>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setFormPorts((prev) => [
                        ...prev,
                        {
                          name: `port-${prev.length + 1}`,
                          protocol: 'TCP',
                          port: 8080 + prev.length,
                          targetPort: 8080 + prev.length,
                        },
                      ])
                    }
                  >
                    <Plus size={13} />
                    <span>添加端口</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {formPorts.map((portItem, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-[var(--surface)] p-2 rounded border border-[var(--border-subtle)]"
                    >
                      <input
                        className="col-span-3 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={portItem.name}
                        placeholder="端口名"
                        aria-label="端口名称"
                        onChange={(e) =>
                          setFormPorts((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)),
                          )
                        }
                      />
                      <select
                        className="col-span-2 text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={portItem.protocol}
                        aria-label="协议"
                        onChange={(e) =>
                          setFormPorts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, protocol: e.target.value as 'TCP' | 'UDP' } : p,
                            ),
                          )
                        }
                      >
                        <option value="TCP">TCP</option>
                        <option value="UDP">UDP</option>
                      </select>
                      <input
                        type="number"
                        className="col-span-3 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={portItem.port}
                        placeholder="Service Port"
                        aria-label="服务端口"
                        onChange={(e) =>
                          setFormPorts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, port: Number(e.target.value) || 80 } : p,
                            ),
                          )
                        }
                      />
                      <input
                        type="number"
                        className="col-span-3 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                        value={portItem.targetPort}
                        placeholder="Target Port"
                        aria-label="容器端口"
                        onChange={(e) =>
                          setFormPorts((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, targetPort: Number(e.target.value) || 8080 } : p,
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="col-span-1 btn btn-ghost btn-sm text-[var(--danger)] justify-center"
                        disabled={formPorts.length <= 1}
                        aria-label="删除该端口"
                        onClick={() =>
                          setFormPorts((prev) => prev.filter((_, i) => i !== idx))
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
              <span>Service Manifest YAML</span>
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
          title={`Manifest YAML · Service/${yamlPreviewTarget.name}`}
          subtitle={`${activeCluster.name} / ${yamlPreviewTarget.ns} · 类型：${yamlPreviewTarget.type}`}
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
                  const text = buildServiceYaml(
                    activeCluster.name,
                    activeCluster.endpoint,
                    yamlPreviewTarget,
                  );
                  void navigator.clipboard?.writeText(text);
                  setCopiedYaml(true);
                  window.setTimeout(() => setCopiedYaml(false), 1800);
                  onToast('YAML 已复制', `Service/${yamlPreviewTarget.name} 清单已复制到剪贴板`);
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
            {buildServiceYaml(activeCluster.name, activeCluster.endpoint, yamlPreviewTarget)}
          </pre>
        </LegacyAppModal>
      )}

      {drawerState && (
        <DetailAuditDrawer
          visible
          mode={drawerState.mode}
          title={`Service/${drawerState.row.name}`}
          subtitle={`${activeCluster.name} · 命名空间 ${drawerState.row.ns} · ${drawerState.row.type}`}
          kvList={[
            { label: '所属集群', value: activeCluster.name },
            { label: '命名空间', value: drawerState.row.ns },
            { label: '服务类型', value: drawerState.row.type },
            { label: 'ClusterIP', value: drawerState.row.clusterIP },
            { label: '外部入口地址', value: drawerState.row.externalIP ?? '未开启外部直连' },
            { label: '端口映射', value: formatPortsSummary(drawerState.row.ports) },
            { label: 'Selector 标签', value: drawerState.row.selector },
            { label: '会话保持', value: drawerState.row.sessionAffinity },
            {
              label: 'Endpoints 就绪',
              value: `${drawerState.row.endpointsReady} / ${drawerState.row.endpointsTotal}`,
            },
            { label: 'ResourceVersion', value: drawerState.row.resourceVersion },
          ]}
          relations={[
            ...(drawerState.row.upstreamIngress
              ? [
                  {
                    name: drawerState.row.upstreamIngress,
                    kind: '上游 Ingress 应用路由',
                    status: '已绑定转发',
                  },
                ]
              : []),
            {
              name: drawerState.row.workloadName,
              kind: '关联工作负载',
              status: `${drawerState.row.endpointsReady}/${drawerState.row.endpointsTotal} Ready`,
            },
          ]}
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
          title={`移除服务 Service/${removeTarget.name}`}
          subtitle={`集群 ${activeCluster.name} · 命名空间 ${removeTarget.ns}`}
          requireAck={Boolean(removeTarget.upstreamIngress)}
          ackLabel="我已确认上游 Ingress 或集群内调用方已摘除流量"
          warningText={
            removeTarget.upstreamIngress
              ? `该 Service 当前仍被上游应用路由 ${removeTarget.upstreamIngress} 引用，删除后外部请求将立即返回 503 Service Unavailable。`
              : `删除后集群内 DNS 记录 ${removeTarget.name}.${removeTarget.ns}.svc.cluster.local 与虚拟 IP ${removeTarget.clusterIP} 将立即释放。`
          }
          summaryRows={[
            { label: '所属集群', value: activeCluster.name },
            { label: 'Service 名称', value: `${removeTarget.ns}/${removeTarget.name}` },
            { label: '暴露类型', value: `${removeTarget.type} (${removeTarget.clusterIP})` },
            {
              label: '上游引用',
              value: removeTarget.upstreamIngress ?? '无外部 Ingress 直接绑定',
            },
          ]}
          confirmLabel="确认移除服务"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            setServices((prev) =>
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
              `已从 ${activeCluster.name} 移除 Service/${removeTarget.name}`,
              `命名空间 ${removeTarget.ns} 虚拟 IP 与 Endpoints 绑定已清理`,
            );
            setRemoveTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes 服务清单 · ${activeCluster.name}`}
        columns={serviceExportColumns}
        sampleRows={[
          [
            'coupon-engine',
            'ClusterIP',
            activeCluster.namespaces[0]?.name ?? 'default',
            '10.96.55.12',
            '80->8080/TCP',
            'app=coupon-engine',
            '2 / 2',
            '健康',
          ],
          [
            'partner-webhook-lb',
            'LoadBalancer',
            activeCluster.namespaces[0]?.name ?? 'default',
            '10.96.55.80',
            '443:30444->8443/TCP',
            'app=partner-webhook',
            '3 / 3',
            '健康',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
          const added: K8sServiceRow[] = importedRows.map((cells, idx) => {
            const rawType = cells[1] as K8sServiceType;
            const svcType: K8sServiceType =
              rawType === 'NodePort' || rawType === 'LoadBalancer' || rawType === 'Headless'
                ? rawType
                : 'ClusterIP';
            const name = cells[0] || `svc-${Date.now().toString().slice(-4)}-${idx}`;
            const state = cells[7] || '健康';
            const tone: Tone =
              state.includes('无') || state.includes('异常')
                ? 'danger'
                : state.includes('部分')
                  ? 'warn'
                  : 'ok';
            return {
              cluster: activeCluster.id,
              name,
              type: svcType,
              ns: cells[2] || defaultNs,
              clusterIP: svcType === 'Headless' ? 'None' : cells[3] || `10.96.88.${20 + idx}`,
              ports: [{ name: 'http', protocol: 'TCP', port: 80, targetPort: 8080 }],
              selector: cells[5] || `app=${name}`,
              sessionAffinity: 'None',
              endpointsReady: tone === 'danger' ? 0 : 2,
              endpointsTotal: 2,
              endpoints: [
                {
                  podName: `${name}-pod-1`,
                  ip: `10.244.1.${100 + idx}`,
                  node: 'worker-01',
                  ready: tone !== 'danger',
                },
                {
                  podName: `${name}-pod-2`,
                  ip: `10.244.2.${100 + idx}`,
                  node: 'worker-02',
                  ready: tone === 'ok',
                },
              ],
              workloadName: name,
              resourceVersion: String(2860100 + idx),
              state,
              tone,
              diagnosis: `通过批量清单导入至集群 ${activeCluster.name}。`,
            };
          });

          setServices((prev) => {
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
            `已导入 ${added.length} 个 Service 至 ${activeCluster.name}`,
            mode === 'upsert' ? '同名服务已按最新声明覆盖' : '已追加至当前集群服务清单',
          );
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} Kubernetes 服务清单`}
        columns={serviceExportColumns}
        filteredRows={visibleServices.map((s) => [
          s.name,
          s.type,
          s.ns,
          s.clusterIP,
          formatPortsSummary(s.ports),
          s.selector,
          `${s.endpointsReady} / ${s.endpointsTotal}`,
          s.state,
        ])}
        allRows={clusterServices.map((s) => [
          s.name,
          s.type,
          s.ns,
          s.clusterIP,
          formatPortsSummary(s.ports),
          s.selector,
          `${s.endpointsReady} / ${s.endpointsTotal}`,
          s.state,
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </LegacyPageContainer>
  );
};

export default ServiceList;
