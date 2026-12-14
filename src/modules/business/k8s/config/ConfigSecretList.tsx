import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconCheck,
  IconCopy,
  IconDelete,
  IconEdit,
  IconFile,
  IconLaunch,
  IconLock,
  IconPlus,
  IconSafe,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SensitiveText,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  MetricCardGrid,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

export type ConfigTab = 'configmap' | 'secret';
export type K8sSecretType =
  | 'Opaque'
  | 'kubernetes.io/tls'
  | 'kubernetes.io/dockerconfigjson';

export interface K8sConfigMapItem {
  cluster: string;
  name: string;
  ns: string;
  data: Record<string, string>;
  mountedWorkloads: string[];
  immutable: boolean;
  updatedAt: string;
  resourceVersion: string;
}

export interface K8sSecretItem {
  cluster: string;
  name: string;
  ns: string;
  secretType: K8sSecretType;
  keys: Array<{ key: string; maskedPreview: string; byteSize: number }>;
  mountedWorkloads: string[];
  certDaysLeft?: number;
  updatedAt: string;
  resourceVersion: string;
  tone: Tone;
  state: string;
}

const SELECTED_ROW_CLASS = '[&>td]:bg-[var(--brand-primary-muted)]!';

function toneToTagColor(tone: Tone): string {
  if (tone === 'ok') return 'green';
  if (tone === 'warn') return 'orange';
  if (tone === 'danger') return 'red';
  if (tone === 'run') return 'arcoblue';
  return 'gray';
}

const INITIAL_CONFIGMAPS: K8sConfigMapItem[] = [
  {
    cluster: 'prod-k3s',
    name: 'order-api-config',
    ns: 'order-prod',
    data: {
      'application.yaml': `server:\n  port: 8080\n  gracefulShutdown: 25s\nredis:\n  clusterNodes: redis-cluster-v1-0.order-prod.svc:6379\nfeatureFlags:\n  idempotentCheckout: true\n  maxBatchSize: 200`,
      LOG_LEVEL: 'INFO',
      TZ: 'Asia/Shanghai',
    },
    mountedWorkloads: ['Deployment/order-api', 'Deployment/order-worker'],
    immutable: false,
    updatedAt: '25 分钟前',
    resourceVersion: '2849301',
  },
  {
    cluster: 'prod-k3s',
    name: 'payment-gateway-endpoints',
    ns: 'payment-prod',
    data: {
      UPSTREAM_TIMEOUT_MS: '3500',
      RETRY_MAX_ATTEMPTS: '2',
      SETTLEMENT_BATCH_CRON: '0 */30 * * * *',
    },
    mountedWorkloads: ['Deployment/payment-service', 'CronJob/settlement-job'],
    immutable: false,
    updatedAt: '2 小时前',
    resourceVersion: '2848110',
  },
  {
    cluster: 'prod-k3s',
    name: 'coredns-custom',
    ns: 'kube-system',
    data: {
      'pantheon.server': `pantheon.internal:53 {\n  errors\n  cache 30\n  forward . 10.24.0.2\n}`,
    },
    mountedWorkloads: ['Deployment/coredns'],
    immutable: true,
    updatedAt: '12 天前',
    resourceVersion: '2610042',
  },
  {
    cluster: 'prod-edge',
    name: 'mqtt-relay-rules',
    ns: 'iot-ingest',
    data: {
      'acl.conf': 'topic readwrite pos/store/+/telemetry\ntopic read pos/broadcast/#',
      MAX_INFLIGHT_MESSAGES: '4096',
    },
    mountedWorkloads: ['Deployment/mqtt-broker-relay'],
    immutable: false,
    updatedAt: '昨天',
    resourceVersion: '939501',
  },
  {
    cluster: 'staging-k8s',
    name: 'order-staging-env',
    ns: 'order-staging',
    data: {
      LOG_LEVEL: 'DEBUG',
      MOCK_PAYMENT_CHANNEL: 'true',
    },
    mountedWorkloads: ['Deployment/order-api-canary'],
    immutable: false,
    updatedAt: '1 小时前',
    resourceVersion: '518244',
  },
];

const INITIAL_SECRETS: K8sSecretItem[] = [
  {
    cluster: 'prod-k3s',
    name: 'tls-pantheon-wildcard',
    ns: 'order-prod',
    secretType: 'kubernetes.io/tls',
    keys: [
      { key: 'tls.crt', maskedPreview: '-----BEGIN CERTIFICATE----- (CN=*.pantheon.io)', byteSize: 3842 },
      { key: 'tls.key', maskedPreview: '[RSA-2048 PRIVATE KEY REDACTED]', byteSize: 1704 },
    ],
    mountedWorkloads: ['Ingress/order-gateway-ing', 'Ingress/order-canary-ing'],
    certDaysLeft: 214,
    updatedAt: '18 天前',
    resourceVersion: '2790112',
    tone: 'ok',
    state: '有效 (余 214 天)',
  },
  {
    cluster: 'prod-k3s',
    name: 'tls-legacy-partner-2026',
    ns: 'order-prod',
    secretType: 'kubernetes.io/tls',
    keys: [
      { key: 'tls.crt', maskedPreview: '-----BEGIN CERTIFICATE----- (CN=legacy-api.pantheon.io)', byteSize: 2190 },
      { key: 'tls.key', maskedPreview: '[ECDSA PRIVATE KEY REDACTED]', byteSize: 302 },
    ],
    mountedWorkloads: ['Ingress/legacy-partner-ing'],
    certDaysLeft: 6,
    updatedAt: '359 天前',
    resourceVersion: '2104882',
    tone: 'warn',
    state: '即将过期 (余 6 天)',
  },
  {
    cluster: 'prod-k3s',
    name: 'payment-db-credentials',
    ns: 'payment-prod',
    secretType: 'Opaque',
    keys: [
      { key: 'DB_HOST', maskedPreview: 'mysql-payment.payment-prod.svc.cluster.local', byteSize: 44 },
      { key: 'DB_USER', maskedPreview: 'svc_payment_rw', byteSize: 14 },
      { key: 'DB_PASSWORD_REF', maskedPreview: '[ENCRYPTED SECRET · 32 BYTES]', byteSize: 32 },
    ],
    mountedWorkloads: ['Deployment/payment-service'],
    updatedAt: '3 天前',
    resourceVersion: '2830194',
    tone: 'ok',
    state: '已挂载加密',
  },
  {
    cluster: 'prod-k3s',
    name: 'harbor-registry-pull',
    ns: 'order-prod',
    secretType: 'kubernetes.io/dockerconfigjson',
    keys: [
      { key: '.dockerconfigjson', maskedPreview: '{"auths":{"harbor.pantheon.io":{"auth":"[REDACTED]"}}}', byteSize: 186 },
    ],
    mountedWorkloads: ['ServiceAccount/default (imagePullSecrets)'],
    updatedAt: '30 天前',
    resourceVersion: '2712008',
    tone: 'ok',
    state: '镜像拉取可用',
  },
  {
    cluster: 'prod-edge',
    name: 'tls-edge-pos',
    ns: 'edge-gateway',
    secretType: 'kubernetes.io/tls',
    keys: [
      { key: 'tls.crt', maskedPreview: '-----BEGIN CERTIFICATE----- (CN=edge.pos.pantheon.io)', byteSize: 3410 },
      { key: 'tls.key', maskedPreview: '[PRIVATE KEY REDACTED]', byteSize: 1704 },
    ],
    mountedWorkloads: ['Ingress/edge-pos-gateway-ing'],
    certDaysLeft: 142,
    updatedAt: '40 天前',
    resourceVersion: '910022',
    tone: 'ok',
    state: '有效 (余 142 天)',
  },
];

function renderKeyTagGroup(keys: string[], countPrefix?: string) {
  if (keys.length === 0) {
    return <span className="text-[var(--text-tertiary)]">-</span>;
  }
  const tooltipText = `${countPrefix ? `${countPrefix}：` : ''}${keys.join(', ')}`;
  return (
    <Tooltip content={tooltipText}>
      <div className="flex items-center gap-1 whitespace-nowrap">
        {countPrefix ? (
          <span className="tabular text-caption text-[var(--text-secondary)] shrink-0 mr-0.5">
            {countPrefix}
          </span>
        ) : null}
        {keys.slice(0, 2).map((k) => (
          <Tag key={k} size="small">
            <span className="inline-block max-w-[68px] truncate align-bottom mono">{k}</span>
          </Tag>
        ))}
        {keys.length > 2 ? (
          <Tag size="small" color="arcoblue">
            +{keys.length - 2}
          </Tag>
        ) : null}
      </div>
    </Tooltip>
  );
}

const ConfigSecretList: React.FC<{
  fixedTab?: ConfigTab;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'configmap', onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const tab: ConfigTab = fixedTab;
  const [configMaps, setConfigMaps] = useState<K8sConfigMapItem[]>(INITIAL_CONFIGMAPS);
  const [secrets, setSecrets] = useState<K8sSecretItem[]>(INITIAL_SECRETS);

  const [query, setQuery] = useState('');
  const [selectedNs, setSelectedNs] = useState('全部');
  const [selectedCmName, setSelectedCmName] = useState('order-api-config');
  const [selectedSecretName, setSelectedSecretName] = useState('tls-pantheon-wildcard');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [editingCm, setEditingCm] = useState<K8sConfigMapItem | null>(null);
  const [editingSecret, setEditingSecret] = useState<K8sSecretItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formNs, setFormNs] = useState('default');
  const [formImmutable, setFormImmutable] = useState(false);
  const [formSecretType, setFormSecretType] = useState<K8sSecretType>('Opaque');
  const [formEntries, setFormEntries] = useState<Array<{ k: string; v: string }>>([
    { k: 'APP_ENV', v: 'production' },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const [yamlTarget, setYamlTarget] = useState<{ title: string; yaml: string } | null>(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{
    kind: 'ConfigMap' | 'Secret';
    name: string;
    ns: string;
    refs: string[];
  } | null>(null);

  const clusterCms = useMemo(() => {
    const matched = configMaps.filter((c) => c.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `${activeCluster.name}-global-cm`,
        ns: defaultNs,
        data: { CLUSTER_NAME: activeCluster.name, LOG_FORMAT: 'json' },
        mountedWorkloads: [`Deployment/${activeCluster.name}-ingress-controller`],
        immutable: false,
        updatedAt: '1 小时前',
        resourceVersion: '100412',
      },
    ];
  }, [configMaps, activeCluster]);

  const clusterSecrets = useMemo(() => {
    const matched = secrets.filter((s) => s.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `tls-${activeCluster.name}`,
        ns: defaultNs,
        secretType: 'kubernetes.io/tls' as const,
        keys: [
          { key: 'tls.crt', maskedPreview: '-----BEGIN CERTIFICATE-----', byteSize: 2048 },
          { key: 'tls.key', maskedPreview: '[PRIVATE KEY REDACTED]', byteSize: 1704 },
        ],
        mountedWorkloads: [`Ingress/${activeCluster.name}-default-ing`],
        certDaysLeft: activeCluster.certDaysLeft,
        updatedAt: '7 天前',
        resourceVersion: '100450',
        tone: activeCluster.certDaysLeft <= 45 ? ('warn' as Tone) : ('ok' as Tone),
        state: `有效 (余 ${activeCluster.certDaysLeft} 天)`,
      },
    ];
  }, [secrets, activeCluster]);

  useEffect(() => {
    setQuery('');
    setSelectedNs('全部');
    setRevealedKeys({});
    setSelectedCmName(clusterCms[0]?.name ?? '');
    setSelectedSecretName(clusterSecrets[0]?.name ?? '');
  }, [activeCluster.id]);

  const namespaceOptions = useMemo(
    () => [
      '全部',
      ...Array.from(
        new Set([
          ...activeCluster.namespaces.map((n) => n.name),
          ...clusterCms.map((c) => c.ns),
          ...clusterSecrets.map((s) => s.ns),
        ]),
      ),
    ],
    [activeCluster, clusterCms, clusterSecrets],
  );

  const visibleCms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterCms.filter((c) => {
      if (selectedNs !== '全部' && c.ns !== selectedNs) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.ns.toLowerCase().includes(q) ||
        Object.keys(c.data).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [clusterCms, query, selectedNs]);

  const visibleSecrets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterSecrets.filter((s) => {
      if (selectedNs !== '全部' && s.ns !== selectedNs) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.ns.toLowerCase().includes(q) ||
        s.secretType.toLowerCase().includes(q) ||
        s.keys.some((k) => k.key.toLowerCase().includes(q))
      );
    });
  }, [clusterSecrets, query, selectedNs]);

  const activeCm =
    visibleCms.find((c) => c.name === selectedCmName) ??
    clusterCms.find((c) => c.name === selectedCmName) ??
    visibleCms[0] ??
    clusterCms[0];
  const activeSecret =
    visibleSecrets.find((s) => s.name === selectedSecretName) ??
    clusterSecrets.find((s) => s.name === selectedSecretName) ??
    visibleSecrets[0] ??
    clusterSecrets[0];

  const expiringTlsCount = clusterSecrets.filter(
    (s) => s.certDaysLeft !== undefined && s.certDaysLeft <= 14,
  ).length;
  const totalConfigKeys = clusterCms.reduce(
    (acc, c) => acc + Object.keys(c.data).length,
    0,
  );

  const openCreateModal = () => {
    const defaultNs =
      selectedNs !== '全部'
        ? selectedNs
        : activeCluster.namespaces[0]?.name ?? 'default';
    setEditingCm(null);
    setEditingSecret(null);
    setFormName('');
    setFormNs(defaultNs);
    setFormImmutable(false);
    setFormSecretType('Opaque');
    setFormEntries(
      tab === 'configmap'
        ? [
            { k: 'LOG_LEVEL', v: 'INFO' },
            { k: 'CACHE_TTL_SECONDS', v: '300' },
          ]
        : [{ k: 'API_ENDPOINT', v: 'https://internal-gateway.pantheon.io' }],
    );
    setFormError(null);
    setCreateOpen(true);
  };

  const openEditCmModal = (cm: K8sConfigMapItem) => {
    setEditingSecret(null);
    setEditingCm(cm);
    setFormName(cm.name);
    setFormNs(cm.ns);
    setFormImmutable(cm.immutable);
    setFormEntries(Object.entries(cm.data).map(([k, v]) => ({ k, v })));
    setFormError(null);
    setCreateOpen(true);
  };

  const openEditSecretModal = (sec: K8sSecretItem) => {
    setEditingCm(null);
    setEditingSecret(sec);
    setFormName(sec.name);
    setFormNs(sec.ns);
    setFormSecretType(sec.secretType);
    setFormEntries(sec.keys.map((item) => ({ k: item.key, v: '' })));
    setFormError(null);
    setCreateOpen(true);
  };

  const handleSave = () => {
    const cleanName = formName.trim();
    if (!cleanName) {
      setFormError('请填写资源名称');
      return;
    }
    const validEntries = formEntries.filter((x) => x.k.trim());
    if (validEntries.length === 0) {
      setFormError('请至少保留 1 项有效的 Key 键值配置');
      return;
    }

    if (tab === 'configmap') {
      const nextData: Record<string, string> = {};
      validEntries.forEach((item) => {
        nextData[item.k.trim()] = item.v;
      });

      if (editingCm) {
        setConfigMaps((prev) =>
          prev.map((c) =>
            c.cluster === activeCluster.id && c.name === editingCm.name && c.ns === editingCm.ns
              ? {
                  ...c,
                  data: nextData,
                  immutable: formImmutable,
                  updatedAt: '刚刚',
                  resourceVersion: String(Number(c.resourceVersion) + 1),
                }
              : c,
          ),
        );
        setCreateOpen(false);
        onToast(`已更新 ConfigMap/${editingCm.name}`, `共 ${validEntries.length} 个配置键已生效`);
        return;
      }

      const createdCm: K8sConfigMapItem = {
        cluster: activeCluster.id,
        name: cleanName,
        ns: formNs,
        data: nextData,
        mountedWorkloads: [],
        immutable: formImmutable,
        updatedAt: '刚刚',
        resourceVersion: '2859100',
      };
      setConfigMaps((prev) => [createdCm, ...prev]);
      setSelectedCmName(createdCm.name);
      setCreateOpen(false);
      onToast(`已在 ${activeCluster.name} 创建 ConfigMap/${createdCm.name}`, formNs);
      return;
    }

    if (editingSecret) {
      setSecrets((prev) =>
        prev.map((s) =>
          s.cluster === activeCluster.id && s.name === editingSecret.name && s.ns === editingSecret.ns
            ? {
                ...s,
                secretType: formSecretType,
                keys: validEntries.map((x) => ({
                  key: x.k.trim(),
                  maskedPreview: `[ENCRYPTED · ${x.v.length || 32} BYTES]`,
                  byteSize: x.v.length || 32,
                })),
                certDaysLeft: formSecretType === 'kubernetes.io/tls' ? 365 : s.certDaysLeft,
                updatedAt: '刚刚',
                resourceVersion: String(Number(s.resourceVersion) + 1),
                tone: 'ok',
                state: formSecretType === 'kubernetes.io/tls' ? '有效 (余 365 天)' : '已轮换加密',
              }
            : s,
        ),
      );
      setEditingSecret(null);
      setCreateOpen(false);
      onToast(`已轮换更新 Secret/${editingSecret.name}`, '新密文已按只写模式脱敏落库');
      return;
    }

    const createdSecret: K8sSecretItem = {
      cluster: activeCluster.id,
      name: cleanName,
      ns: formNs,
      secretType: formSecretType,
      keys: validEntries.map((x) => ({
        key: x.k.trim(),
        maskedPreview: `[ENCRYPTED · ${x.v.length || 16} BYTES]`,
        byteSize: x.v.length || 16,
      })),
      mountedWorkloads: [],
      certDaysLeft: formSecretType === 'kubernetes.io/tls' ? 365 : undefined,
      updatedAt: '刚刚',
      resourceVersion: '2859200',
      tone: 'ok',
      state: '已加密落库',
    };
    setSecrets((prev) => [createdSecret, ...prev]);
    setSelectedSecretName(createdSecret.name);
    setCreateOpen(false);
    onToast(
      `已在 ${activeCluster.name} 创建 Secret/${createdSecret.name}`,
      `${formNs} · 敏感值已按只写模式脱敏存储`,
    );
  };

  const cmColumns: ColumnProps<K8sConfigMapItem>[] = [
    {
      title: 'ConfigMap 名称 / 命名空间',
      dataIndex: 'name',
      width: 184,
      render: (_: unknown, cm) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-[var(--radius-md)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] grid place-items-center shrink-0">
            <IconFile />
          </span>
          <div className="min-w-0">
            <Tooltip content={cm.name}>
              <div className="font-medium truncate">{cm.name}</div>
            </Tooltip>
            <Tooltip content={cm.ns}>
              <div className="text-caption text-[var(--text-tertiary)] truncate">{cm.ns}</div>
            </Tooltip>
          </div>
        </div>
      ),
    },
    {
      title: '包含键 (Keys)',
      key: 'keys',
      width: 220,
      render: (_: unknown, cm) => renderKeyTagGroup(Object.keys(cm.data)),
    },
    {
      title: '挂载消费负载',
      key: 'mountedWorkloads',
      width: 160,
      ellipsis: true,
      render: (_: unknown, cm) => {
        const summary =
          cm.mountedWorkloads.length > 0
            ? `${cm.mountedWorkloads[0]}${
                cm.mountedWorkloads.length > 1 ? ` +${cm.mountedWorkloads.length - 1}` : ''
              }`
            : '未挂载';
        return (
          <Tooltip content={cm.mountedWorkloads.join(', ') || '未挂载'}>
            <span className="block truncate mono text-caption">{summary}</span>
          </Tooltip>
        );
      },
    },
    {
      title: '锁定策略',
      dataIndex: 'immutable',
      width: 92,
      render: (immutable: boolean) => (
        <Tag size="small" color={immutable ? 'arcoblue' : 'green'}>
          {immutable ? 'Immutable' : '可变'}
        </Tag>
      ),
    },
    {
      title: '最近更新',
      dataIndex: 'updatedAt',
      width: 88,
      render: (updatedAt: string) => (
        <span className="whitespace-nowrap text-[var(--text-secondary)]">{updatedAt}</span>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      render: (_: unknown, cm) => (
        <div
          className="inline-flex items-center gap-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          {!cm.immutable ? (
            <Button
              type="text"
              size="mini"
              className="px-1.5!"
              onClick={() => openEditCmModal(cm)}
            >
              编辑
            </Button>
          ) : null}
          <Button
            type="text"
            size="mini"
            className="px-1.5!"
            onClick={() => {
              const yamlLines = Object.entries(cm.data)
                .map(([k, v]) =>
                  v.includes('\n')
                    ? `  ${k}: |\n${v
                        .split('\n')
                        .map((l) => `    ${l}`)
                        .join('\n')}`
                    : `  ${k}: "${v}"`,
                )
                .join('\n');
              setYamlTarget({
                title: `ConfigMap/${cm.name}`,
                yaml: `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: ${cm.name}\n  namespace: ${cm.ns}\nimmutable: ${cm.immutable}\ndata:\n${yamlLines}`,
              });
            }}
          >
            YAML
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            className="px-1.5!"
            onClick={() =>
              setRemoveTarget({
                kind: 'ConfigMap',
                name: cm.name,
                ns: cm.ns,
                refs: cm.mountedWorkloads,
              })
            }
          >
            移除
          </Button>
        </div>
      ),
    },
  ];

  const secretColumns: ColumnProps<K8sSecretItem>[] = [
    {
      title: 'Secret 名称 / 命名空间',
      dataIndex: 'name',
      width: 188,
      render: (_: unknown, sec) => (
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-[var(--radius-md)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] grid place-items-center shrink-0">
            {sec.secretType === 'kubernetes.io/tls' ? <IconLock /> : <IconSafe />}
          </span>
          <div className="min-w-0">
            <Tooltip content={sec.name}>
              <div className="font-medium truncate">{sec.name}</div>
            </Tooltip>
            <Tooltip content={sec.ns}>
              <div className="text-caption text-[var(--text-tertiary)] truncate">{sec.ns}</div>
            </Tooltip>
          </div>
        </div>
      ),
    },
    {
      title: '类型 (Type)',
      dataIndex: 'secretType',
      width: 148,
      ellipsis: true,
      render: (secretType: string) => (
        <Tooltip content={secretType}>
          <span className="block truncate mono text-caption">{secretType}</span>
        </Tooltip>
      ),
    },
    {
      title: '密文键数量',
      key: 'keys',
      width: 224,
      render: (_: unknown, sec) =>
        renderKeyTagGroup(
          sec.keys.map((k) => k.key),
          `${sec.keys.length} 个`,
        ),
    },
    {
      title: '消费引用',
      key: 'mountedWorkloads',
      width: 152,
      ellipsis: true,
      render: (_: unknown, sec) => {
        const summary =
          sec.mountedWorkloads.length > 0
            ? `${sec.mountedWorkloads[0]}${
                sec.mountedWorkloads.length > 1 ? ` +${sec.mountedWorkloads.length - 1}` : ''
              }`
            : '未绑定';
        return (
          <Tooltip content={sec.mountedWorkloads.join(', ') || '未绑定'}>
            <span className="block truncate mono text-caption">{summary}</span>
          </Tooltip>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'state',
      width: 140,
      render: (_: unknown, sec) => (
        <Tag size="small" color={toneToTagColor(sec.tone)}>
          {sec.state}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: 184,
      render: (_: unknown, sec) => (
        <div
          className="inline-flex items-center gap-1 whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="text"
            size="mini"
            className="px-1.5!"
            onClick={() => openEditSecretModal(sec)}
          >
            编辑轮换
          </Button>
          <Button
            type="text"
            size="mini"
            className="px-1.5!"
            onClick={() =>
              setYamlTarget({
                title: `Secret/${sec.name} (已脱敏)`,
                yaml: `apiVersion: v1\nkind: Secret\nmetadata:\n  name: ${sec.name}\n  namespace: ${sec.ns}\ntype: ${sec.secretType}\ndata:\n${sec.keys
                  .map((k) => `  ${k.key}: <REDACTED_${k.byteSize}_BYTES>`)
                  .join('\n')}`,
              })
            }
          >
            YAML
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            className="px-1.5!"
            onClick={() =>
              setRemoveTarget({
                kind: 'Secret',
                name: sec.name,
                ns: sec.ns,
                refs: sec.mountedWorkloads,
              })
            }
          >
            删除
          </Button>
        </div>
      ),
    },
  ];

  const formNamespaceOptions = useMemo(
    () =>
      (activeCluster.namespaces.length > 0
        ? activeCluster.namespaces.map((n) => n.name)
        : ['default']
      ).map((ns) => ({ label: ns, value: ns })),
    [activeCluster],
  );

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={
          tab === 'configmap'
            ? `Kubernetes / ${activeCluster.name} / 配置与密文 / 配置项`
            : `Kubernetes / ${activeCluster.name} / 配置与密文 / 保密字典`
        }
        title={
          tab === 'configmap'
            ? '配置项治理 (ConfigMaps)'
            : '保密字典与 TLS 证书治理 (Secrets)'
        }
        description={
          tab === 'configmap'
            ? '管理应用环境变量与多行配置文件挂载，支持配置语法预览、挂载工作负载反查与不可变防误改保护'
            : '管理 Opaque 敏感参数、镜像凭据与 TLS 证书密文；敏感值全程只写脱敏保护并支持证书到期巡检'
        }
        action={tab === 'configmap' ? '创建 ConfigMap' : '创建 Secret'}
        onAction={openCreateModal}
        onSecondaryAction={(msg) => onToast(msg, `配置与密文 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '配置项 (ConfigMaps)',
            value: String(clusterCms.length),
            note: `累计托管 ${totalConfigKeys} 个配置键`,
          },
          {
            label: '保密字典 (Secrets)',
            value: String(clusterSecrets.length),
            note: `TLS 证书 ${clusterSecrets.filter((s) => s.secretType === 'kubernetes.io/tls').length} · 镜像凭据 ${clusterSecrets.filter((s) => s.secretType === 'kubernetes.io/dockerconfigjson').length}`,
          },
          {
            label: '不可变锁定配置',
            value: String(clusterCms.filter((c) => c.immutable).length),
            note: 'immutable: true 防误改保护',
          },
          {
            label: '即将过期 TLS 密文',
            value: String(expiringTlsCount),
            note: expiringTlsCount > 0 ? '14 天内到期，需轮换证书' : '全部证书有效期充足',
            tone: expiringTlsCount > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel
            title={tab === 'configmap' ? '配置内容与挂载引用' : '密文元数据与脱敏核验'}
            extra={
              tab === 'configmap' && activeCm ? (
                <Tag size="small" color={activeCm.immutable ? 'arcoblue' : 'green'}>
                  {activeCm.immutable ? 'Immutable' : '可热更新'}
                </Tag>
              ) : activeSecret ? (
                <Tag size="small" color={toneToTagColor(activeSecret.tone)}>
                  {activeSecret.state}
                </Tag>
              ) : undefined
            }
          >
            {tab === 'configmap' && activeCm ? (
              <>
                <div className="mb-3">
                  <Typography.Text className="block text-body-lg font-semibold">
                    {activeCm.name}
                  </Typography.Text>
                  <span className="text-caption text-[var(--text-tertiary)]">
                    {activeCluster.name} / {activeCm.ns} · RV {activeCm.resourceVersion}
                  </span>
                </div>

                <div className="text-caption font-medium text-[var(--text-secondary)] mb-1.5">
                  挂载消费工作负载
                </div>
                <div className="flex flex-col gap-1.5 mb-3">
                  {activeCm.mountedWorkloads.length > 0 ? (
                    activeCm.mountedWorkloads.map((wl) => (
                      <Button
                        key={wl}
                        long
                        size="small"
                        onClick={() => onView('k8s')}
                        className="flex! items-center justify-between text-left"
                      >
                        <span className="mono text-caption truncate">{wl}</span>
                        <IconLaunch className="text-[var(--brand-primary)] shrink-0" />
                      </Button>
                    ))
                  ) : (
                    <span className="text-caption text-[var(--text-tertiary)]">
                      暂未被工作负载挂载引用
                    </span>
                  )}
                </div>

                <div className="text-caption font-medium text-[var(--text-secondary)] mb-1.5">
                  配置键值预览 ({Object.keys(activeCm.data).length})
                </div>
                <div className="flex flex-col gap-2">
                  {Object.entries(activeCm.data).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-[var(--radius-md)] border border-[var(--panel-border)] overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[var(--panel-muted)] border-b border-[var(--panel-border)] flex items-center justify-between gap-2">
                        <span className="font-medium mono text-caption truncate">{k}</span>
                        <Tag size="small" color="gray">
                          {v.includes('\n') ? '多行文件' : '环境变量'}
                        </Tag>
                      </div>
                      <pre className="p-2.5 bg-[var(--panel-bg)] text-[var(--text-primary)] mono text-caption leading-relaxed overflow-x-auto m-0 max-h-40">
                        {v}
                      </pre>
                    </div>
                  ))}
                </div>

                {!activeCm.immutable ? (
                  <Button
                    type="primary"
                    long
                    icon={<IconEdit />}
                    className="mt-3"
                    onClick={() => openEditCmModal(activeCm)}
                  >
                    编辑配置键值
                  </Button>
                ) : null}
              </>
            ) : null}

            {tab === 'secret' && activeSecret ? (
              <>
                <div className="mb-3">
                  <Typography.Text className="block text-body-lg font-semibold">
                    {activeSecret.name}
                  </Typography.Text>
                  <span className="block mono text-caption text-[var(--text-tertiary)]">
                    {activeSecret.ns} · {activeSecret.secretType}
                  </span>
                </div>

                <Alert
                  type="info"
                  showIcon
                  className="mb-3"
                  title="最小权限脱敏保护"
                  content="遵循凭据卫生红线，控制台不回显私钥与口令明文；点击眼睛图标仅展示安全元数据摘要并记录审计。"
                />

                <div className="flex flex-col gap-2 mb-3">
                  {activeSecret.keys.map((item) => {
                    const rk = `${activeSecret.ns}:${activeSecret.name}:${item.key}`;
                    const shown = Boolean(revealedKeys[rk]);
                    return (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-medium mono text-caption truncate">{item.key}</span>
                          <span className="tabular text-caption text-[var(--text-tertiary)] shrink-0">
                            {item.byteSize} B
                          </span>
                        </div>
                        <div
                          onClickCapture={(e) => {
                            const target = e.target as HTMLElement | null;
                            if (target?.closest('.sensitive-text__toggle')) {
                              const next = !shown;
                              setRevealedKeys((prev) => ({ ...prev, [rk]: next }));
                              if (next) {
                                onToast(
                                  '已记录敏感字段摘要查阅审计',
                                  `${activeSecret.ns}/${activeSecret.name} (${item.key})`,
                                );
                              }
                            }
                          }}
                        >
                          <SensitiveText
                            key={rk}
                            value={item.maskedPreview}
                            type="generic"
                            className="mono text-caption text-[var(--text-secondary)] break-all"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="text-caption font-medium text-[var(--text-secondary)] mb-1.5">
                  消费该密文的资源
                </div>
                <div className="flex flex-col gap-1.5">
                  {activeSecret.mountedWorkloads.length > 0 ? (
                    activeSecret.mountedWorkloads.map((ref) => (
                      <Button
                        key={ref}
                        long
                        size="small"
                        onClick={() =>
                          onView(ref.startsWith('Ingress/') ? 'k8sIngress' : 'k8s')
                        }
                        className="flex! items-center justify-between text-left"
                      >
                        <span className="mono text-caption truncate">{ref}</span>
                        <IconLaunch className="text-[var(--brand-primary)] shrink-0" />
                      </Button>
                    ))
                  ) : (
                    <span className="text-caption text-[var(--text-tertiary)]">
                      暂无资源绑定引用
                    </span>
                  )}
                </div>
              </>
            ) : null}
          </SideRailPanel>
        }
      >
        <SearchToolbar
          keyword={query}
          onKeywordChange={setQuery}
          keywordPlaceholder={
            tab === 'configmap'
              ? '搜索 ConfigMap 名称、命名空间或配置键名 (如 application.yaml)'
              : '搜索 Secret 名称、命名空间或类型 (tls / Opaque / dockerconfigjson)'
          }
          inlineFilters={
            <Select
              className="w-48"
              value={selectedNs}
              onChange={setSelectedNs}
              aria-label="按命名空间筛选配置"
              options={namespaceOptions.map((ns) => ({
                label: ns === '全部' ? '命名空间：全部' : `NS: ${ns}`,
                value: ns,
              }))}
            />
          }
          hasActiveFilters={Boolean(query) || selectedNs !== '全部'}
          onClearAll={() => {
            setQuery('');
            setSelectedNs('全部');
          }}
        />

        <Card className="page-panel" bodyStyle={{ padding: '12px 14px' }}>
          {tab === 'configmap' ? (
            <AppTable<K8sConfigMapItem>
              rowKey={(cm) => `${cm.ns}-${cm.name}`}
              columns={cmColumns}
              data={visibleCms}
              pagination={false}
              scroll={{ x: 'max-content' }}
              emptyText="没有匹配的 ConfigMap，请重置筛选条件或新建配置项。"
              rowClassName={(cm) =>
                activeCm?.name === cm.name && activeCm?.ns === cm.ns ? SELECTED_ROW_CLASS : ''
              }
              onRow={(cm) => ({
                onClick: () => setSelectedCmName(cm.name),
                className: 'cursor-pointer',
              })}
            />
          ) : (
            <AppTable<K8sSecretItem>
              rowKey={(sec) => `${sec.ns}-${sec.name}`}
              columns={secretColumns}
              data={visibleSecrets}
              pagination={false}
              scroll={{ x: 'max-content' }}
              emptyText="没有匹配的 Secret，请重置筛选条件或创建新的保密字典。"
              rowClassName={(sec) =>
                activeSecret?.name === sec.name && activeSecret?.ns === sec.ns
                  ? SELECTED_ROW_CLASS
                  : ''
              }
              onRow={(sec) => ({
                onClick: () => setSelectedSecretName(sec.name),
                className: 'cursor-pointer',
              })}
            />
          )}
        </Card>
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="lg"
        title={
          editingCm
            ? `编辑 ConfigMap · ${editingCm.ns}/${editingCm.name}`
            : editingSecret
              ? `编辑轮换 Secret · ${editingSecret.ns}/${editingSecret.name}`
              : tab === 'configmap'
                ? `创建 ConfigMap · ${activeCluster.name}`
                : `创建 Secret 保密字典 · ${activeCluster.name}`
        }
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleSave}
            submitText="保存并下发"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            目标集群：{activeCluster.name} ({activeCluster.version})
          </div>

          {formError ? <Alert type="error" showIcon content={formError} /> : null}

          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Form.Item label="资源名称" required className="mb-0!">
                <Input
                  value={formName}
                  disabled={Boolean(editingCm || editingSecret)}
                  onChange={setFormName}
                  placeholder={tab === 'configmap' ? 'app-runtime-config' : 'app-api-secret'}
                />
              </Form.Item>
              <Form.Item label="所属命名空间" required className="mb-0!">
                <Select
                  value={formNs}
                  disabled={Boolean(editingCm || editingSecret)}
                  onChange={setFormNs}
                  options={formNamespaceOptions}
                />
              </Form.Item>
              {tab === 'configmap' ? (
                <Form.Item label="防误改锁定" className="mb-0!">
                  <div className="h-8 flex items-center">
                    <Checkbox checked={formImmutable} onChange={setFormImmutable}>
                      设为不可变 (immutable)
                    </Checkbox>
                  </div>
                </Form.Item>
              ) : (
                <Form.Item label="Secret 类型" className="mb-0!">
                  <Select
                    value={formSecretType}
                    onChange={(v) => setFormSecretType(v as K8sSecretType)}
                    options={[
                      { label: 'Opaque（通用键值密文）', value: 'Opaque' },
                      { label: 'kubernetes.io/tls（TLS 证书对）', value: 'kubernetes.io/tls' },
                      {
                        label: 'dockerconfigjson（镜像仓凭据）',
                        value: 'kubernetes.io/dockerconfigjson',
                      },
                    ]}
                  />
                </Form.Item>
              )}
            </div>
          </Form>

          <div className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-body-sm">
                {tab === 'configmap'
                  ? '配置项键值 / 配置文件内容'
                  : '只写加密键值（保存后自动掩码脱敏）'}
              </span>
              <Button
                size="small"
                icon={<IconPlus />}
                onClick={() =>
                  setFormEntries((prev) => [...prev, { k: `KEY_${prev.length + 1}`, v: '' }])
                }
              >
                新增键值
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              {formEntries.map((entry, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-start bg-[var(--panel-bg)] p-2 rounded-[var(--radius-md)] border border-[var(--panel-border)]"
                >
                  <div className="col-span-4">
                    <Input
                      className="mono"
                      value={entry.k}
                      placeholder="键名 (Key)"
                      onChange={(val) =>
                        setFormEntries((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, k: val } : x)),
                        )
                      }
                    />
                  </div>
                  <div className="col-span-7">
                    {tab === 'secret' ? (
                      <Input.Password
                        className="mono"
                        value={entry.v}
                        placeholder="输入敏感值（只写不回显）"
                        onChange={(val) =>
                          setFormEntries((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, v: val } : x)),
                          )
                        }
                      />
                    ) : (
                      <Input.TextArea
                        className="mono text-caption"
                        autoSize={{ minRows: entry.v.includes('\n') ? 3 : 1, maxRows: 6 }}
                        value={entry.v}
                        placeholder="配置值或多行 YAML/Properties 内容"
                        onChange={(val) =>
                          setFormEntries((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, v: val } : x)),
                          )
                        }
                      />
                    )}
                  </div>
                  <div className="col-span-1 flex justify-center">
                    <Button
                      type="text"
                      status="danger"
                      size="small"
                      icon={<IconDelete />}
                      disabled={formEntries.length <= 1}
                      aria-label="删除该键值"
                      onClick={() =>
                        setFormEntries((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AppModal>

      <AppModal
        visible={Boolean(yamlTarget)}
        size="lg"
        title={yamlTarget ? `Manifest YAML · ${yamlTarget.title}` : 'Manifest YAML'}
        onCancel={() => {
          setYamlTarget(null);
          setCopiedYaml(false);
        }}
        footer={
          <Space>
            <Button
              icon={copiedYaml ? <IconCheck /> : <IconCopy />}
              onClick={() => {
                if (!yamlTarget) return;
                void navigator.clipboard?.writeText(yamlTarget.yaml);
                setCopiedYaml(true);
                window.setTimeout(() => setCopiedYaml(false), 1600);
              }}
            >
              {copiedYaml ? '已复制' : '复制 YAML'}
            </Button>
            <Button type="primary" onClick={() => setYamlTarget(null)}>
              关闭
            </Button>
          </Space>
        }
      >
        {yamlTarget ? (
          <div className="flex flex-col gap-2">
            <div className="text-caption text-[var(--text-secondary)]">
              集群上下文：{activeCluster.name}
            </div>
            <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-[var(--text-primary)] mono text-caption leading-relaxed overflow-x-auto m-0">
              {yamlTarget.yaml}
            </pre>
          </div>
        ) : null}
      </AppModal>

      {removeTarget ? (
        <ConfirmActionModal
          visible
          tone="danger"
          title={`移除 ${removeTarget.kind}/${removeTarget.name}`}
          subtitle={`${activeCluster.name} / ${removeTarget.ns}`}
          requireAck={removeTarget.refs.length > 0}
          ackLabel="我已确认消费该配置/密文的工作负载或路由已完成解绑"
          warningText={
            removeTarget.refs.length > 0
              ? `当前仍有 ${removeTarget.refs.join('、')} 挂载引用该对象，删除后相关 Pod 重启或网关热加载将失败。`
              : `将从 ${activeCluster.name} / ${removeTarget.ns} 永久移除该声明对象。`
          }
          summaryRows={[
            { label: '命名空间', value: removeTarget.ns },
            { label: '对象名称', value: `${removeTarget.kind}/${removeTarget.name}` },
            {
              label: '引用方',
              value: removeTarget.refs.join(', ') || '无活跃挂载',
            },
          ]}
          confirmLabel="确认移除"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            if (removeTarget.kind === 'ConfigMap') {
              setConfigMaps((prev) =>
                prev.filter(
                  (c) =>
                    !(
                      c.cluster === activeCluster.id &&
                      c.name === removeTarget.name &&
                      c.ns === removeTarget.ns
                    ),
                ),
              );
            } else {
              setSecrets((prev) =>
                prev.filter(
                  (s) =>
                    !(
                      s.cluster === activeCluster.id &&
                      s.name === removeTarget.name &&
                      s.ns === removeTarget.ns
                    ),
                ),
              );
            }
            onToast(`已移除 ${removeTarget.kind}/${removeTarget.name}`, removeTarget.ns);
            setRemoveTarget(null);
          }}
        />
      ) : null}
    </PageContainer>
  );
};

export default ConfigSecretList;
