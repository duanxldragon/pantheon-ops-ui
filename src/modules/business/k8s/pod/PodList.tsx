import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Dropdown,
  Input,
  Menu,
  Select,
  Space,
  Tabs,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconCheck,
  IconCode,
  IconCommand,
  IconCopy,
  IconDownload,
  IconFile,
  IconMore,
  IconRotateLeft,
  IconThunderbolt,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppDrawer,
  AppTable,
  PageContainer,
  SearchToolbar,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

export type PodDiagnosticTab = 'logs' | 'exec' | 'events' | 'yaml';

export interface PodEventItem {
  type: 'Normal' | 'Warning';
  reason: string;
  age: string;
  from: string;
  message: string;
}

export interface K8sPodRow {
  cluster: string;
  ns: string;
  name: string;
  ownerKind: 'Deployment' | 'StatefulSet' | 'DaemonSet' | 'CronJob' | 'StaticPod';
  ownerName: string;
  readyContainers: number;
  totalContainers: number;
  containers: string[];
  status: string;
  tone: Tone;
  restarts: number;
  lastRestartAgo?: string;
  node: string;
  podIP: string;
  cpuUsage: string;
  memUsage: string;
  age: string;
  logs: string[];
  prevLogs?: string[];
  events: PodEventItem[];
}

const INITIAL_PODS: K8sPodRow[] = [
  {
    cluster: 'prod-k3s',
    ns: 'order-prod',
    name: 'payment-service-7d9f8b6c4-x8p2k',
    ownerKind: 'Deployment',
    ownerName: 'payment-service',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['payment-service'],
    status: 'CrashLoopBackOff',
    tone: 'danger',
    restarts: 14,
    lastRestartAgo: '42s ago',
    node: 'worker-01',
    podIP: '10.244.1.53',
    cpuUsage: '185m',
    memUsage: '412Mi',
    age: '2h18m',
    logs: [
      '2026-12-09T12:18:04Z INFO  booting payment-service v2.7.1 (pid=1)',
      '2026-12-09T12:18:09Z WARN  dialing mysql-payment.payment-prod.svc:3306 timeout (attempt 1/3)',
      '2026-12-09T12:18:14Z ERROR pool acquire failed: dial tcp 10.96.44.90:3306: i/o timeout',
      '2026-12-09T12:18:15Z FATAL readiness healthcheck failed with HTTP 503, exiting code 1',
    ],
    prevLogs: [
      '2026-12-09T12:16:50Z ERROR previous container instance crashed: upstream ledger connection refused',
      '2026-12-09T12:16:51Z FATAL panic recovered in settlement bootstrap, exit status 2',
    ],
    events: [
      {
        type: 'Warning',
        reason: 'BackOff',
        age: '24s',
        from: 'kubelet, worker-01',
        message:
          'Back-off restarting failed container payment-service in pod payment-service-7d9f8b6c4-x8p2k',
      },
      {
        type: 'Warning',
        reason: 'Unhealthy',
        age: '1m',
        from: 'kubelet, worker-01',
        message: 'Readiness probe failed: HTTP probe failed with statuscode: 503',
      },
      {
        type: 'Normal',
        reason: 'Pulled',
        age: '2h',
        from: 'kubelet, worker-01',
        message:
          'Container image "harbor.pantheon.io/order/payment-service:v2.7.1" already present on machine',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'kube-system',
    name: 'calico-node-8vmxn',
    ownerKind: 'DaemonSet',
    ownerName: 'calico-node',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['calico-node', 'install-cni', 'mount-bpffs'],
    status: 'Init:1/3',
    tone: 'warn',
    restarts: 0,
    node: 'worker-06',
    podIP: '10.24.0.16',
    cpuUsage: '42m',
    memUsage: '96Mi',
    age: '56s',
    logs: [
      '2026-12-09T12:19:12Z INFO  [install-cni] CNI二进制与 10-calico.conflist 写入 /etc/cni/net.d 完成',
      '2026-12-09T12:19:28Z INFO  [mount-bpffs] 正在挂载 BPF 文件系统并校验节点 BGP 邻居连通性...',
    ],
    events: [
      {
        type: 'Normal',
        reason: 'Started',
        age: '32s',
        from: 'kubelet, worker-06',
        message: 'Started init container mount-bpffs',
      },
      {
        type: 'Normal',
        reason: 'Scheduled',
        age: '56s',
        from: 'default-scheduler',
        message: 'Successfully assigned kube-system/calico-node-8vmxn to worker-06',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'kube-system',
    name: 'haproxy-k8s-cl-worker12',
    ownerKind: 'StaticPod',
    ownerName: 'node-static-manifest',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['haproxy'],
    status: 'Error',
    tone: 'danger',
    restarts: 36,
    lastRestartAgo: '16m ago',
    node: 'worker-12',
    podIP: '10.24.0.22',
    cpuUsage: '18m',
    memUsage: '64Mi',
    age: '119m',
    logs: [
      '[ALERT] (1) : parsing [/etc/haproxy/haproxy.cfg:48] : server apiserver-03 SSL verify failed',
      '[WARNING] (1) : All upstream kube-apiserver backends marked DOWN on local proxy 127.0.0.1:6443',
    ],
    prevLogs: [
      '[ALERT] Fatal configuration check failure: /etc/haproxy/certs/ca.crt permission denied',
    ],
    events: [
      {
        type: 'Warning',
        reason: 'BackOff',
        age: '16m',
        from: 'kubelet, worker-12',
        message: 'Static pod haproxy exited with code 1 (restarts: 36)',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'order-prod',
    name: 'order-worker-5c1a9f4b-m2n7',
    ownerKind: 'Deployment',
    ownerName: 'order-worker',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['order-worker'],
    status: 'Pending',
    tone: 'warn',
    restarts: 0,
    node: '未分配节点',
    podIP: '—',
    cpuUsage: '0m',
    memUsage: '0Mi',
    age: '11m',
    logs: ['容器尚未启动：当前处于 Pending 队列等待满足 CPU/内存 requests 的可调度节点。'],
    events: [
      {
        type: 'Warning',
        reason: 'FailedScheduling',
        age: '45s',
        from: 'default-scheduler',
        message:
          "0/12 nodes are available: 3 Insufficient memory, 9 node(s) didn't match Pod's node affinity/selector.",
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'order-prod',
    name: 'redis-cluster-v1-0',
    ownerKind: 'StatefulSet',
    ownerName: 'redis-cluster-v1',
    readyContainers: 1,
    totalContainers: 1,
    containers: ['redis'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'worker-02',
    podIP: '10.244.2.40',
    cpuUsage: '210m',
    memUsage: '1.4Gi',
    age: '34h',
    logs: [
      '1:M 09 Dec 2026 12:00:01.112 * Background RDB transfer terminated with success',
      '1:M 09 Dec 2026 12:15:00.044 * Cluster state is ok: 16384 slots assigned',
    ],
    events: [
      {
        type: 'Normal',
        reason: 'Started',
        age: '34h',
        from: 'kubelet, worker-02',
        message: 'Started container redis',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'order-prod',
    name: 'order-api-6d8f9c7b-a12c',
    ownerKind: 'Deployment',
    ownerName: 'order-api',
    readyContainers: 2,
    totalContainers: 2,
    containers: ['order-api', 'envoy-sidecar'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'worker-01',
    podIP: '10.244.1.18',
    cpuUsage: '340m',
    memUsage: '620Mi',
    age: '19h',
    logs: [
      '2026-12-09T12:19:40Z INFO  GET /api/v1/orders/summary 200 7.4ms trace_id=7a91e04b',
      '2026-12-09T12:19:44Z INFO  POST /api/v1/orders/checkout 200 14.2ms trace_id=9c3120fa',
    ],
    events: [
      {
        type: 'Normal',
        reason: 'Started',
        age: '19h',
        from: 'kubelet, worker-01',
        message: 'Started container order-api and envoy-sidecar',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'kube-system',
    name: 'calico-kube-controllers-849bd9b44c-tlv8s',
    ownerKind: 'Deployment',
    ownerName: 'calico-kube-controllers',
    readyContainers: 1,
    totalContainers: 1,
    containers: ['calico-kube-controllers'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'worker-01',
    podIP: '10.244.1.4',
    cpuUsage: '38m',
    memUsage: '88Mi',
    age: '45h',
    logs: ['2026-12-09 12:18:00.120 [INFO][1] main.go 118: Ready to reconcile network policies'],
    events: [
      {
        type: 'Normal',
        reason: 'Started',
        age: '45h',
        from: 'kubelet, worker-01',
        message: 'Started container calico-kube-controllers',
      },
    ],
  },
  {
    cluster: 'prod-k3s',
    ns: 'kube-system',
    name: 'coredns-5f4f5d4d4d-blzqg',
    ownerKind: 'Deployment',
    ownerName: 'coredns',
    readyContainers: 1,
    totalContainers: 1,
    containers: ['coredns'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'worker-02',
    podIP: '10.244.2.3',
    cpuUsage: '55m',
    memUsage: '74Mi',
    age: '45h',
    logs: ['[INFO] plugin/ready: Still ready, serving cluster.local DNS queries (QPS=1,420)'],
    events: [
      {
        type: 'Normal',
        reason: 'Started',
        age: '45h',
        from: 'kubelet, worker-02',
        message: 'Started container coredns',
      },
    ],
  },
  {
    cluster: 'prod-edge',
    ns: 'iot-ingest',
    name: 'mqtt-broker-relay-3d12-c9k1',
    ownerKind: 'Deployment',
    ownerName: 'mqtt-broker-relay',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['mqtt-relay'],
    status: 'Running',
    tone: 'warn',
    restarts: 5,
    lastRestartAgo: '21s ago',
    node: 'edge-07',
    podIP: '10.246.7.19',
    cpuUsage: '140m',
    memUsage: '260Mi',
    age: '44h',
    logs: ['2026-12-09T12:19:30Z WARN  upstream cloud tunnel RTT spike 380ms, readiness degraded'],
    events: [
      {
        type: 'Warning',
        reason: 'Unhealthy',
        age: '21s',
        from: 'kubelet, edge-07',
        message: 'Readiness probe failed: MQTTbroker pingack timeout',
      },
    ],
  },
  {
    cluster: 'prod-edge',
    ns: 'edge-gateway',
    name: 'pos-edge-proxy-8f21-1',
    ownerKind: 'DaemonSet',
    ownerName: 'pos-edge-proxy',
    readyContainers: 1,
    totalContainers: 1,
    containers: ['pos-proxy'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'edge-01',
    podIP: '10.246.1.20',
    cpuUsage: '95m',
    memUsage: '150Mi',
    age: '6d',
    logs: ['2026-12-09T12:19:50Z INFO  store POS terminal heartbeat synced (48 active terminals)'],
    events: [],
  },
  {
    cluster: 'staging-k8s',
    ns: 'order-staging',
    name: 'order-api-canary-7a11-1',
    ownerKind: 'Deployment',
    ownerName: 'order-api-canary',
    readyContainers: 1,
    totalContainers: 1,
    containers: ['order-api'],
    status: 'Running',
    tone: 'ok',
    restarts: 0,
    node: 'stg-node-01',
    podIP: '10.245.1.16',
    cpuUsage: '80m',
    memUsage: '280Mi',
    age: '5h',
    logs: ['2026-12-09T12:10:00Z INFO  staging canary suite passed 142 contract assertions'],
    events: [],
  },
  {
    cluster: 'legacy-prod',
    ns: 'default',
    name: 'bill-export-19ab-evicted',
    ownerKind: 'Deployment',
    ownerName: 'bill-export-legacy',
    readyContainers: 0,
    totalContainers: 1,
    containers: ['bill-exporter'],
    status: 'Evicted',
    tone: 'danger',
    restarts: 2,
    lastRestartAgo: '32m ago',
    node: 'legacy-node-04',
    podIP: '—',
    cpuUsage: '0m',
    memUsage: '0Mi',
    age: '8h',
    logs: ['Pod 被节点 kubelet 驱逐：The node had condition: [DiskPressure].'],
    events: [
      {
        type: 'Warning',
        reason: 'Evicted',
        age: '32m',
        from: 'kubelet, legacy-node-04',
        message: 'The node was low on resource: ephemeral-storage.',
      },
    ],
  },
];

function buildPodYaml(clusterName: string, pod: K8sPodRow): string {
  return `# Cluster: ${clusterName}
apiVersion: v1
kind: Pod
metadata:
  name: ${pod.name}
  namespace: ${pod.ns}
  ownerReferences:
    - kind: ${pod.ownerKind}
      name: ${pod.ownerName}
spec:
  nodeName: ${pod.node}
  containers:
${pod.containers
  .map(
    (c) => `    - name: ${c}
      image: harbor.pantheon.io/${pod.ns}/${c}:latest
      resources:
        requests:
          cpu: "${pod.cpuUsage}"
          memory: "${pod.memUsage}"`,
  )
  .join('\n')}
status:
  phase: ${pod.status}
  podIP: "${pod.podIP}"`;
}

const podExportCols = [
  '命名空间',
  'Pod 名称',
  '所属控制器',
  'Ready',
  '状态',
  '重启次数',
  '所在节点',
  'Pod IP',
  '运行时长',
];

const PodList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();
  const [pods, setPods] = useState<K8sPodRow[]>(INITIAL_PODS);

  const [quickView, setQuickView] = useState<'all' | 'abnormal' | 'restarts' | 'system'>('all');
  const [selectedNs, setSelectedNs] = useState('全部');
  const [ownerFilter, setOwnerFilter] = useState('全部');
  const [query, setQuery] = useState('');

  const [drawerState, setDrawerState] = useState<{
    pod: K8sPodRow;
    tab: PodDiagnosticTab;
  } | null>(null);
  const [activeContainer, setActiveContainer] = useState('');
  const [showPrevCrashLog, setShowPrevCrashLog] = useState(false);
  const [execCmd, setExecCmd] = useState('');
  const [execOutputLines, setExecOutputLines] = useState<string[]>([]);
  const [copiedYaml, setCopiedYaml] = useState(false);

  const [restartTarget, setRestartTarget] = useState<K8sPodRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const clusterPods = useMemo(() => {
    const matched = pods.filter((p) => p.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        ns: defaultNs,
        name: `${activeCluster.name}-ingress-controller-7b4d9-x2k`,
        ownerKind: 'Deployment' as const,
        ownerName: `${activeCluster.name}-ingress-controller`,
        readyContainers: 1,
        totalContainers: 1,
        containers: ['controller'],
        status: 'Running',
        tone: 'ok' as Tone,
        restarts: 0,
        node: 'node-01',
        podIP: '10.244.0.11',
        cpuUsage: '75m',
        memUsage: '160Mi',
        age: '3h',
        logs: [`2026-12-09T12:19:00Z INFO  ingress controller ready on ${activeCluster.name}`],
        events: [],
      },
    ];
  }, [pods, activeCluster]);

  useEffect(() => {
    setSelectedNs('全部');
    setOwnerFilter('全部');
    setQuery('');
    setQuickView('all');
  }, [activeCluster.id]);

  const namespaceOptions = useMemo(
    () => [
      '全部',
      ...Array.from(
        new Set([
          ...activeCluster.namespaces.map((n) => n.name),
          ...clusterPods.map((p) => p.ns),
        ]),
      ),
    ],
    [activeCluster, clusterPods],
  );

  const visiblePods = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterPods.filter((p) => {
      if (selectedNs !== '全部' && p.ns !== selectedNs) return false;
      if (ownerFilter !== '全部' && p.ownerKind !== ownerFilter) return false;
      if (
        quickView === 'abnormal' &&
        p.tone === 'ok' &&
        p.readyContainers === p.totalContainers
      ) {
        return false;
      }
      if (quickView === 'restarts' && p.restarts === 0) return false;
      if (
        quickView === 'system' &&
        p.ns !== 'kube-system' &&
        p.ns !== 'observability'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.ns.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q) ||
        p.node.toLowerCase().includes(q) ||
        p.podIP.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q)
      );
    });
  }, [clusterPods, query, selectedNs, ownerFilter, quickView]);

  const openPodDiagnostic = (pod: K8sPodRow, tab: PodDiagnosticTab) => {
    setActiveContainer(pod.containers[0] ?? 'main');
    setShowPrevCrashLog(false);
    setExecOutputLines([
      `# Connected to ${activeCluster.name} / ${pod.ns} / ${pod.name} (container: ${pod.containers[0] ?? 'main'})`,
      `/app # uname -a`,
      `Linux ${pod.name} 6.1.82-pantheon-k8s #1 SMP x86_64 GNU/Linux`,
    ]);
    setExecCmd('');
    setDrawerState({ pod, tab });
  };

  const runSimulatedExec = (command: string) => {
    const trimmed = command.trim();
    if (!trimmed || !drawerState) return;
    const p = drawerState.pod;
    let reply = `[exec] command completed (exit 0)`;
    if (trimmed.startsWith('ps')) {
      reply = `PID   USER     TIME  COMMAND\n  1   app      0:14  /usr/local/bin/${p.containers[0]} --port=8080\n 48   app      0:00  /bin/sh`;
    } else if (trimmed.includes('netstat') || trimmed.includes('ss')) {
      reply = `Proto Local Address          Foreign Address        State\ntcp   0.0.0.0:8080           0.0.0.0:*              LISTEN\ntcp   ${p.podIP}:48912      10.96.0.10:53          ESTABLISHED`;
    } else if (trimmed.includes('df')) {
      reply = `Filesystem      Size  Used Avail Use% Mounted on\noverlay         100G   38G   62G  38% /\ntmpfs            64M     0   64M   0% /dev`;
    } else if (trimmed.includes('resolv.conf')) {
      reply = `search ${p.ns}.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.96.0.10\noptions ndots:5`;
    } else if (trimmed.startsWith('env')) {
      reply = `KUBERNETES_SERVICE_HOST=10.96.0.1\nPOD_NAMESPACE=${p.ns}\nPOD_NAME=${p.name}\nPOD_IP=${p.podIP}\nNODE_NAME=${p.node}`;
    }
    setExecOutputLines((prev) => [...prev, `/app # ${trimmed}`, reply]);
    setExecCmd('');
  };

  const resetAllFilters = () => {
    setQuery('');
    setOwnerFilter('全部');
    setSelectedNs('全部');
    setQuickView('all');
  };

  const abnormalPodsCount = clusterPods.filter(
    (p) => p.tone !== 'ok' || p.readyContainers < p.totalContainers,
  ).length;
  const highRestartPodsCount = clusterPods.filter((p) => p.restarts > 0).length;
  const totalRestartsSum = clusterPods.reduce((s, p) => s + p.restarts, 0);
  const runningReadyCount = clusterPods.filter(
    (p) => p.status === 'Running' && p.readyContainers === p.totalContainers,
  ).length;

  const columns: ColumnProps<K8sPodRow>[] = [
    {
      title: '命名空间',
      dataIndex: 'ns',
      width: 140,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Pod 名称 / 所属控制器',
      dataIndex: 'name',
      width: 280,
      ellipsis: true,
      render: (_: unknown, pod) => (
        <div className="min-w-0">
          <Tooltip content={pod.name}>
            <div className="font-medium mono text-[var(--text-primary)] truncate">{pod.name}</div>
          </Tooltip>
          <Tooltip content={`${pod.ownerKind}/${pod.ownerName}`}>
            <div className="mono text-caption text-[var(--text-tertiary)] truncate">
              {pod.ownerKind}/{pod.ownerName}
            </div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '就绪 (READY)',
      key: 'ready',
      width: 112,
      render: (_: unknown, pod) => {
        const allReady = pod.readyContainers === pod.totalContainers;
        return (
          <span
            className={`tabular font-medium whitespace-nowrap ${
              allReady ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'
            }`}
          >
            {pod.readyContainers}/{pod.totalContainers}
          </span>
        );
      },
    },
    {
      title: '状态 (STATUS)',
      dataIndex: 'status',
      width: 164,
      render: (_: unknown, pod) => <StatusBadge tone={pod.tone}>{pod.status}</StatusBadge>,
    },
    {
      title: '重启次数',
      dataIndex: 'restarts',
      width: 148,
      render: (_: unknown, pod) =>
        pod.restarts > 0 ? (
          <span
            className={`mono whitespace-nowrap ${
              pod.restarts >= 10
                ? 'text-[var(--color-error)] font-semibold'
                : 'text-[var(--color-warning)] font-medium'
            }`}
          >
            {pod.restarts}
            {pod.lastRestartAgo ? ` (${pod.lastRestartAgo})` : ''}
          </span>
        ) : (
          <span className="mono text-[var(--text-tertiary)] whitespace-nowrap">0</span>
        ),
    },
    {
      title: '所在节点',
      dataIndex: 'node',
      width: 136,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Pod IP',
      dataIndex: 'podIP',
      width: 132,
      render: (v: string) => <span className="mono whitespace-nowrap">{v}</span>,
    },
    {
      title: 'CPU / 内存',
      key: 'usage',
      width: 132,
      render: (_: unknown, pod) => (
        <span className="mono text-caption text-[var(--text-secondary)] whitespace-nowrap">
          {pod.cpuUsage} / {pod.memUsage}
        </span>
      ),
    },
    {
      title: '运行时长',
      dataIndex: 'age',
      width: 100,
      render: (v: string) => <span className="mono whitespace-nowrap">{v}</span>,
    },
    {
      title: '排障操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, pod) => (
        <div className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Space size={0}>
            <Button type="text" size="mini" onClick={() => openPodDiagnostic(pod, 'logs')}>
              日志
            </Button>
            <Button type="text" size="mini" onClick={() => openPodDiagnostic(pod, 'exec')}>
              终端
            </Button>
            <Dropdown
              trigger="click"
              position="br"
              droplist={
                <Menu
                  onClickMenuItem={(key) => {
                    if (key === 'events') openPodDiagnostic(pod, 'events');
                    if (key === 'yaml') openPodDiagnostic(pod, 'yaml');
                    if (key === 'restart') setRestartTarget(pod);
                  }}
                >
                  <Menu.Item key="events">
                    <IconThunderbolt className="mr-1" />
                    K8s 事件
                  </Menu.Item>
                  <Menu.Item key="yaml">
                    <IconCode className="mr-1" />
                    查看 YAML
                  </Menu.Item>
                  <Menu.Item key="restart" className="text-[var(--color-error)]">
                    <IconRotateLeft className="mr-1" />
                    驱逐重建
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

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 容器组 (Pods)`}
        title="容器组排障工作台 (Pods)"
        description="全宽对齐 kubectl get pods -A -o wide 运维排障习惯，直击容器就绪比、初始化卡点、高频重启、实时日志与 Web Shell"
        action="查看控制器负载"
        onAction={() => onView('k8s')}
        onSecondaryAction={(msg) => onToast(msg, `容器组排障 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <Button icon={<IconApps />} onClick={() => onView('k8sConfig')}>
            配置与密文
          </Button>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '当前集群 Pods',
            value: String(clusterPods.length),
            note: `就绪运行 ${runningReadyCount} · 覆盖 ${namespaceOptions.length - 1} 个命名空间`,
          },
          {
            label: '未就绪 / 异常 Pod',
            value: String(abnormalPodsCount),
            note:
              abnormalPodsCount > 0
                ? '含 CrashLoop / Error / Init / Pending'
                : '全部容器探针通过',
            tone: abnormalPodsCount > 0 ? 'danger' : 'ok',
          },
          {
            label: '发生重启的 Pod',
            value: String(highRestartPodsCount),
            note: `累计重启 ${totalRestartsSum} 次`,
            tone: highRestartPodsCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '系统守护容器组',
            value: String(
              clusterPods.filter((p) => p.ns === 'kube-system' || p.ns === 'observability')
                .length,
            ),
            note: 'CNI 网络 / CoreDNS / 节点代理',
          },
        ]}
      />

      <SearchToolbar
        keyword={query}
        keywordPlaceholder="搜索 Pod 名称、命名空间、所在节点 (worker)、Pod IP 或状态"
        onKeywordChange={setQuery}
        inlineFilters={
          <>
            <Select
              style={{ width: 184 }}
              value={selectedNs}
              onChange={(v: string) => setSelectedNs(v)}
              aria-label="按命名空间筛选 Pod"
              options={namespaceOptions.map((ns) => ({
                label: ns === '全部' ? '全部命名空间 (-A)' : `NS: ${ns}`,
                value: ns,
              }))}
            />
            <Select
              style={{ width: 152 }}
              value={ownerFilter}
              onChange={(v: string) => setOwnerFilter(v)}
              aria-label="按控制器类型筛选 Pod"
              options={['全部', 'Deployment', 'StatefulSet', 'DaemonSet', 'StaticPod'].map(
                (opt) => ({
                  label: opt === '全部' ? '全部控制器' : opt,
                  value: opt,
                }),
              )}
            />
          </>
        }
        hasActiveFilters={Boolean(
          query.trim() ||
            selectedNs !== '全部' ||
            ownerFilter !== '全部' ||
            quickView !== 'all',
        )}
        onClearAll={resetAllFilters}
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

      <Card className="page-panel mt-4">
        <Tabs
          activeTab={quickView}
          onChange={(k) => setQuickView(k as 'all' | 'abnormal' | 'restarts' | 'system')}
        >
          <Tabs.TabPane key="all" title={`全部容器组 (${clusterPods.length})`} />
          <Tabs.TabPane key="abnormal" title={`异常 / 未就绪 (${abnormalPodsCount})`} />
          <Tabs.TabPane
            key="restarts"
            title={`存在重启 Restarts > 0 (${highRestartPodsCount})`}
          />
          <Tabs.TabPane key="system" title="系统命名空间 (kube-system)" />
        </Tabs>

        <AppTable<K8sPodRow>
          rowKey={(pod) => `${pod.ns}-${pod.name}`}
          columns={columns}
          data={visiblePods}
          pagination={false}
          rowClassName={() => 'cursor-pointer'}
          onRow={(pod) => ({
            onClick: () => openPodDiagnostic(pod, 'logs'),
          })}
          emptyText={
            <div className="flex flex-col items-center gap-2">
              <span>当前筛选条件下没有匹配的 Pod 容器组，可尝试切换为「全部命名空间 (-A)」或清空筛选。</span>
              <Button size="small" onClick={resetAllFilters}>
                重置全部筛选
              </Button>
            </div>
          }
        />
      </Card>

      {drawerState && (
        <AppDrawer
          visible={true}
          size="lg"
          title={`Pod 排障台 · ${drawerState.pod.name}`}
          onCancel={() => setDrawerState(null)}
          footer={
            <Space>
              <Button
                status="danger"
                icon={<IconRotateLeft />}
                onClick={() => {
                  const target = drawerState.pod;
                  setDrawerState(null);
                  setRestartTarget(target);
                }}
              >
                驱逐并由控制器重建
              </Button>
              <Button type="primary" onClick={() => setDrawerState(null)}>
                关闭排障抽屉
              </Button>
            </Space>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="text-caption text-[var(--text-secondary)]">
              {activeCluster.name} / {drawerState.pod.ns} · 节点 {drawerState.pod.node} · IP{' '}
              {drawerState.pod.podIP} · 状态 {drawerState.pod.status}
            </div>

            <Tabs
              activeTab={drawerState.tab}
              onChange={(k) => setDrawerState({ ...drawerState, tab: k as PodDiagnosticTab })}
            >
              <Tabs.TabPane
                key="logs"
                title={
                  <span>
                    <IconFile className="mr-1" />
                    容器日志 (Logs)
                  </span>
                }
              />
              <Tabs.TabPane
                key="exec"
                title={
                  <span>
                    <IconCommand className="mr-1" />
                    Web 终端 (Exec)
                  </span>
                }
              />
              <Tabs.TabPane
                key="events"
                title={
                  <span>
                    <IconThunderbolt className="mr-1" />
                    K8s 事件 ({drawerState.pod.events.length})
                  </span>
                }
              />
              <Tabs.TabPane key="yaml" title="YAML 清单" />
            </Tabs>

            {drawerState.tab === 'logs' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-body-sm text-[var(--text-secondary)]">目标容器</span>
                    <Select
                      style={{ width: 200 }}
                      value={activeContainer}
                      onChange={(v: string) => setActiveContainer(v)}
                      options={drawerState.pod.containers.map((c) => ({
                        label: c,
                        value: c,
                      }))}
                    />
                  </div>
                  {drawerState.pod.restarts > 0 && (
                    <Checkbox
                      checked={showPrevCrashLog}
                      onChange={(checked) => setShowPrevCrashLog(Boolean(checked))}
                    >
                      查看上一次崩溃实例日志 (--previous)
                    </Checkbox>
                  )}
                </div>

                <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] border border-[var(--shell-sider-border)] mono text-caption leading-relaxed overflow-x-auto m-0 min-h-[300px]">
                  {(showPrevCrashLog && drawerState.pod.prevLogs
                    ? drawerState.pod.prevLogs
                    : drawerState.pod.logs
                  ).join('\n')}
                </pre>
              </>
            )}

            {drawerState.tab === 'exec' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-body-sm text-[var(--text-secondary)]">
                    快捷诊断指令（容器：<span className="font-medium mono">{activeContainer}</span>）
                  </span>
                  <Space size={6} wrap>
                    {['ps aux', 'netstat -tunlp', 'df -h', 'cat /etc/resolv.conf', 'env'].map(
                      (preset) => (
                        <Button
                          size="mini"
                          key={preset}
                          className="mono"
                          onClick={() => runSimulatedExec(preset)}
                        >
                          {preset}
                        </Button>
                      ),
                    )}
                  </Space>
                </div>

                <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] border border-[var(--shell-sider-border)] mono text-caption leading-relaxed overflow-x-auto m-0 min-h-[260px]">
                  {execOutputLines.join('\n')}
                </pre>

                <div className="flex items-center gap-2">
                  <Input
                    className="flex-1 mono"
                    value={execCmd}
                    onChange={(v) => setExecCmd(v)}
                    onPressEnter={() => runSimulatedExec(execCmd)}
                    placeholder="输入容器内诊断命令并回车，例如 ps aux 或 env..."
                  />
                  <Button type="primary" onClick={() => runSimulatedExec(execCmd)}>
                    发送执行
                  </Button>
                </div>
              </>
            )}

            {drawerState.tab === 'events' && (
              <div className="flex flex-col gap-2">
                {drawerState.pod.events.length === 0 ? (
                  <Alert
                    type="info"
                    title="最近 1 小时无异常警告事件"
                    content="Pod 处于稳态运行期，Kubelet 探针与 CNI 网络心跳均正常。"
                  />
                ) : (
                  drawerState.pod.events.map((ev, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-[var(--radius-md)] border ${
                        ev.type === 'Warning'
                          ? 'bg-[var(--color-error-bg)] border-[var(--danger-border)]'
                          : 'bg-[var(--panel-muted)] border-[var(--panel-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <StatusBadge tone={ev.type === 'Warning' ? 'danger' : 'ok'}>
                            {ev.type}
                          </StatusBadge>
                          <span className="font-medium mono text-body-sm">{ev.reason}</span>
                        </div>
                        <span className="mono text-caption text-[var(--text-tertiary)]">
                          {ev.age} · {ev.from}
                        </span>
                      </div>
                      <p className="text-body-sm text-[var(--text-secondary)] m-0 mt-1">
                        {ev.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerState.tab === 'yaml' && (
              <>
                <div className="flex justify-end">
                  <Button
                    size="small"
                    icon={copiedYaml ? <IconCheck /> : <IconCopy />}
                    onClick={() => {
                      const text = buildPodYaml(activeCluster.name, drawerState.pod);
                      void navigator.clipboard?.writeText(text);
                      setCopiedYaml(true);
                      window.setTimeout(() => setCopiedYaml(false), 1600);
                      onToast('Pod YAML 已复制', drawerState.pod.name);
                    }}
                  >
                    {copiedYaml ? '已复制' : '复制 YAML'}
                  </Button>
                </div>
                <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] border border-[var(--shell-sider-border)] mono text-caption leading-relaxed overflow-x-auto m-0">
                  {buildPodYaml(activeCluster.name, drawerState.pod)}
                </pre>
              </>
            )}
          </div>
        </AppDrawer>
      )}

      {restartTarget && (
        <ConfirmActionModal
          visible
          tone="warn"
          title={`驱逐并重建 Pod · ${restartTarget.name}`}
          subtitle={`集群 ${activeCluster.name} · 控制器 ${restartTarget.ownerKind}/${restartTarget.ownerName}`}
          warningText={
            restartTarget.ownerKind === 'StaticPod'
              ? '该 Pod 为节点级 StaticPod（由宿主机 /etc/kubernetes/manifests 托管），删除镜像副本后将由节点 kubelet 原地拉起。'
              : `删除当前异常 Pod 后，上游控制器 ${restartTarget.ownerKind}/${restartTarget.ownerName} 将立即调度创建全新容器实例。`
          }
          summaryRows={[
            { label: '命名空间', value: restartTarget.ns },
            {
              label: '当前状态',
              value: `${restartTarget.status} (重启 ${restartTarget.restarts} 次)`,
            },
            { label: '所在节点', value: restartTarget.node },
          ]}
          confirmLabel="确认驱逐重建"
          onCancel={() => setRestartTarget(null)}
          onConfirm={() => {
            const newSuffix = Math.random().toString(36).slice(2, 7);
            const basePrefix = restartTarget.name.replace(/-[a-z0-9]{4,6}$/, '');
            const recreatedName = `${basePrefix}-${newSuffix}`;
            setPods((prev) =>
              prev.map((p) =>
                p.cluster === activeCluster.id &&
                p.ns === restartTarget.ns &&
                p.name === restartTarget.name
                  ? {
                      ...p,
                      name: recreatedName,
                      readyContainers: p.totalContainers,
                      status: 'Running',
                      tone: 'ok',
                      restarts: 0,
                      lastRestartAgo: undefined,
                      node: p.node === '未分配节点' ? 'worker-02' : p.node,
                      podIP: p.podIP === '—' ? '10.244.2.98' : p.podIP,
                      age: '刚刚',
                      logs: [
                        `2026-12-09T12:25:00Z INFO  container started cleanly on ${recreatedName}`,
                      ],
                      events: [
                        {
                          type: 'Normal',
                          reason: 'Started',
                          age: '刚刚',
                          from: 'kubelet',
                          message: `Recreated pod ${recreatedName} passed readiness checks`,
                        },
                      ],
                    }
                  : p,
              ),
            );
            onToast(
              `已重建容器组 ${restartTarget.ns}/${recreatedName}`,
              '新副本已拉起并通过 Readiness 探针校验',
            );
            setRestartTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes 容器组快照导入 · ${activeCluster.name}`}
        columns={podExportCols}
        sampleRows={[
          [
            activeCluster.namespaces[0]?.name ?? 'default',
            'checkout-worker-8b4d-k9p2',
            'Deployment/checkout-worker',
            '1/1',
            'Running',
            '0',
            'worker-02',
            '10.244.2.77',
            '4h',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(rows) => {
          const fallbackNs = activeCluster.namespaces[0]?.name ?? 'default';
          const added: K8sPodRow[] = rows.map((r, i) => ({
            cluster: activeCluster.id,
            ns: r[0] || fallbackNs,
            name: r[1] || `pod-imported-${i}`,
            ownerKind: 'Deployment',
            ownerName: (r[2] || 'app').split('/').pop() || 'app',
            readyContainers: 1,
            totalContainers: 1,
            containers: ['main'],
            status: r[4] || 'Running',
            tone: (r[4] || 'Running') === 'Running' ? 'ok' : 'warn',
            restarts: parseInt(r[5] || '0', 10) || 0,
            node: r[6] || 'worker-01',
            podIP: r[7] || '10.244.1.99',
            cpuUsage: '50m',
            memUsage: '128Mi',
            age: r[8] || '1h',
            logs: ['Container imported and running'],
            events: [],
          }));
          setPods((prev) => [...added, ...prev]);
          setImportOpen(false);
          onToast(`已导入 ${added.length} 条 Pod 快照`, activeCluster.name);
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} 容器组 (Pods) 清单`}
        columns={podExportCols}
        filteredRows={visiblePods.map((p) => [
          p.ns,
          p.name,
          `${p.ownerKind}/${p.ownerName}`,
          `${p.readyContainers}/${p.totalContainers}`,
          p.status,
          p.lastRestartAgo ? `${p.restarts} (${p.lastRestartAgo})` : String(p.restarts),
          p.node,
          p.podIP,
          p.age,
        ])}
        allRows={clusterPods.map((p) => [
          p.ns,
          p.name,
          `${p.ownerKind}/${p.ownerName}`,
          `${p.readyContainers}/${p.totalContainers}`,
          p.status,
          p.lastRestartAgo ? `${p.restarts} (${p.lastRestartAgo})` : String(p.restarts),
          p.node,
          p.podIP,
          p.age,
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(s) => onToast('导出成功', s)}
      />
    </PageContainer>
  );
};

export default PodList;
