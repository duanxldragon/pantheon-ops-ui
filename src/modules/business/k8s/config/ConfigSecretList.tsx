import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  KeyRound,
  Lock,
  Plus,
  Trash2,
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
  BusinessPageHeader,
  ConfirmActionModal,
  MetricCardGrid,
  StatusBadge,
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
        s.secretType.toLowerCase().includes(q)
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <LegacyPageContainer>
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

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel
            title={tab === 'configmap' ? '配置内容与挂载引用' : '密文元数据与脱敏核验'}
            extra={
              tab === 'configmap' && activeCm ? (
                <StatusBadge tone={activeCm.immutable ? 'run' : 'ok'}>
                  {activeCm.immutable ? 'Immutable' : '可热更新'}
                </StatusBadge>
              ) : activeSecret ? (
                <StatusBadge tone={activeSecret.tone}>{activeSecret.state}</StatusBadge>
              ) : undefined
            }
          >
            {tab === 'configmap' && activeCm && (
              <>
                <div className="mb-3">
                  <strong className="block text-[15px] mono">{activeCm.name}</strong>
                  <small className="text-[12px] text-[var(--text-muted)]">
                    {activeCluster.name} / {activeCm.ns} · RV {activeCm.resourceVersion}
                  </small>
                </div>

                <span className="section-micro-label mt-0">挂载消费工作负载</span>
                <div className="flex flex-col gap-1.5 mb-3">
                  {activeCm.mountedWorkloads.length > 0 ? (
                    activeCm.mountedWorkloads.map((wl) => (
                      <button
                        type="button"
                        key={wl}
                        onClick={() => onView('k8s')}
                        className="p-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-between text-left hover:bg-[var(--surface-hover)]"
                      >
                        <span className="mono text-[12px]">{wl}</span>
                        <ArrowUpRight size={13} className="text-[var(--primary)]" />
                      </button>
                    ))
                  ) : (
                    <small className="text-[12px] text-[var(--text-muted)]">
                      暂未被工作负载挂载引用
                    </small>
                  )}
                </div>

                <span className="section-micro-label">配置键值预览 ({Object.keys(activeCm.data).length})</span>
                <div className="flex flex-col gap-2">
                  {Object.entries(activeCm.data).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-lg border border-[var(--border)] overflow-hidden"
                    >
                      <div className="px-2.5 py-1.5 bg-[var(--surface-subtle)] border-b border-[var(--border-subtle)] flex items-center justify-between">
                        <strong className="mono text-[12px]">{k}</strong>
                        <small className="text-[11px] text-[var(--text-muted)]">
                          {v.includes('\n') ? '多行文件' : '环境变量'}
                        </small>
                      </div>
                      <pre className="p-2.5 bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0 max-h-[160px]">
                        {v}
                      </pre>
                    </div>
                  ))}
                </div>

                {!activeCm.immutable && (
                  <button
                    type="button"
                    className="btn btn-primary btn-wide mt-3"
                    onClick={() => openEditCmModal(activeCm)}
                  >
                    编辑配置键值
                  </button>
                )}
              </>
            )}

            {tab === 'secret' && activeSecret && (
              <>
                <div className="mb-3">
                  <strong className="block text-[15px] mono">{activeSecret.name}</strong>
                  <small className="block mono text-[12px] text-[var(--text-muted)]">
                    {activeSecret.ns} · {activeSecret.secretType}
                  </small>
                </div>

                <div className="insight-box info mt-0 mb-3">
                  <strong>最小权限脱敏保护</strong>
                  <p>
                    遵循凭据卫生红线，控制台不回显私钥与口令明文；点击眼睛图标仅展示安全元数据摘要并记录审计。
                  </p>
                </div>

                <div className="flex flex-col gap-2 mb-3">
                  {activeSecret.keys.map((item) => {
                    const rk = `${activeSecret.ns}:${activeSecret.name}:${item.key}`;
                    const shown = Boolean(revealedKeys[rk]);
                    return (
                      <div
                        key={item.key}
                        className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="mono text-[12px]">{item.key}</strong>
                          <div className="flex items-center gap-1.5">
                            <small className="tabular text-[11px] text-[var(--text-muted)]">
                              {item.byteSize} B
                            </small>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                const next = !shown;
                                setRevealedKeys((prev) => ({ ...prev, [rk]: next }));
                                if (next) {
                                  onToast(
                                    '已记录敏感字段摘要查阅审计',
                                    `${activeSecret.ns}/${activeSecret.name} (${item.key})`,
                                  );
                                }
                              }}
                              aria-label={shown ? '隐藏摘要' : '查看安全摘要'}
                            >
                              {shown ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                        </div>
                        <div className="mono text-[12px] text-[var(--text-secondary)] mt-1 break-all">
                          {shown ? item.maskedPreview : '••••••••••••••••••••••••'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <span className="section-micro-label">消费该密文的资源</span>
                <div className="flex flex-col gap-1.5">
                  {activeSecret.mountedWorkloads.map((ref) => (
                    <button
                      type="button"
                      key={ref}
                      onClick={() =>
                        onView(ref.startsWith('Ingress/') ? 'k8sIngress' : 'k8s')
                      }
                      className="p-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-between text-left hover:bg-[var(--surface-hover)]"
                    >
                      <span className="mono text-[12px]">{ref}</span>
                      <ArrowUpRight size={13} className="text-[var(--primary)]" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder={
              tab === 'configmap'
                ? '搜索 ConfigMap 名称、命名空间或配置键名 (如 application.yaml)'
                : '搜索 Secret 名称、命名空间或类型 (tls / Opaque / dockerconfigjson)'
            }
            onReset={() => {
              setQuery('');
              setSelectedNs('全部');
            }}
            extra={
              <select
                className="filter-select"
                value={selectedNs}
                onChange={(e) => setSelectedNs(e.target.value)}
                aria-label="按命名空间筛选配置"
              >
                {namespaceOptions.map((ns) => (
                  <option key={ns} value={ns}>
                    {ns === '全部' ? '命名空间：全部' : `NS: ${ns}`}
                  </option>
                ))}
              </select>
            }
          />

          {tab === 'configmap' ? (
            visibleCms.length === 0 ? (
              <LegacyPageEmpty
                title="没有匹配的 ConfigMap"
                description="请重置筛选条件或新建配置项。"
              />
            ) : (
              <LegacyAppTable>
                <thead>
                  <tr>
                    <th>ConfigMap 名称 / 命名空间</th>
                    <th>包含键 (Keys)</th>
                    <th>挂载消费负载</th>
                    <th>锁定策略</th>
                    <th>最近更新</th>
                    <th className="whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCms.map((cm) => {
                    const isSelected =
                      activeCm?.name === cm.name && activeCm?.ns === cm.ns;
                    const keyNames = Object.keys(cm.data);
                    return (
                      <tr
                        key={`${cm.ns}-${cm.name}`}
                        onClick={() => setSelectedCmName(cm.name)}
                        className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                      >
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span className="record-badge-icon">
                              <FileCode2 size={14} />
                            </span>
                            <div>
                              <strong className="block mono whitespace-nowrap">{cm.name}</strong>
                              <small className="block mono text-[12px] text-[var(--text-muted)]">
                                {cm.ns}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="mono text-[12px]">{keyNames.slice(0, 3).join(', ')}</span>
                          {keyNames.length > 3 && (
                            <small className="ml-1 text-[12px] text-[var(--primary)]">
                              +{keyNames.length - 3}
                            </small>
                          )}
                        </td>
                        <td className="mono text-[12px]">
                          {cm.mountedWorkloads.length > 0
                            ? `${cm.mountedWorkloads[0]}${
                                cm.mountedWorkloads.length > 1
                                  ? ` +${cm.mountedWorkloads.length - 1}`
                                  : ''
                              }`
                            : '未挂载'}
                        </td>
                        <td>
                          <StatusBadge tone={cm.immutable ? 'run' : 'ok'}>
                            {cm.immutable ? 'Immutable' : '可变'}
                          </StatusBadge>
                        </td>
                        <td className="text-[13px] text-[var(--text-muted)] whitespace-nowrap">
                          {cm.updatedAt}
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="table-actions">
                            {!cm.immutable && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditCmModal(cm);
                                }}
                              >
                                编辑
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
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
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-[var(--danger)]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemoveTarget({
                                  kind: 'ConfigMap',
                                  name: cm.name,
                                  ns: cm.ns,
                                  refs: cm.mountedWorkloads,
                                });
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
            )
          ) : visibleSecrets.length === 0 ? (
            <LegacyPageEmpty
              title="没有匹配的 Secret"
              description="请重置筛选条件或创建新的保密字典。"
            />
          ) : (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>Secret 名称 / 命名空间</th>
                  <th>类型 (Type)</th>
                  <th>密文键数量</th>
                  <th>消费引用</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleSecrets.map((sec) => {
                  const isSelected =
                    activeSecret?.name === sec.name && activeSecret?.ns === sec.ns;
                  return (
                    <tr
                      key={`${sec.ns}-${sec.name}`}
                      onClick={() => setSelectedSecretName(sec.name)}
                      className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="record-badge-icon">
                            {sec.secretType === 'kubernetes.io/tls' ? (
                              <Lock size={14} />
                            ) : (
                              <KeyRound size={14} />
                            )}
                          </span>
                          <div>
                            <strong className="block mono whitespace-nowrap">{sec.name}</strong>
                            <small className="block mono text-[12px] text-[var(--text-muted)]">
                              {sec.ns}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className="mono text-[12px] whitespace-nowrap">{sec.secretType}</td>
                      <td className="tabular font-medium">
                        {sec.keys.length} 个 ({sec.keys.map((k) => k.key).join(', ')})
                      </td>
                      <td className="mono text-[12px]">
                        {sec.mountedWorkloads[0] ?? '未绑定'}
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge tone={sec.tone}>{sec.state}</StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditSecretModal(sec);
                            }}
                          >
                            编辑轮换
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setYamlTarget({
                                title: `Secret/${sec.name} (已脱敏)`,
                                yaml: `apiVersion: v1\nkind: Secret\nmetadata:\n  name: ${sec.name}\n  namespace: ${sec.ns}\ntype: ${sec.secretType}\ndata:\n${sec.keys
                                  .map((k) => `  ${k.key}: <REDACTED_${k.byteSize}_BYTES>`)
                                  .join('\n')}`,
                              });
                            }}
                          >
                            脱敏 YAML
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[var(--danger)]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRemoveTarget({
                                kind: 'Secret',
                                name: sec.name,
                                ns: sec.ns,
                                refs: sec.mountedWorkloads,
                              });
                            }}
                          >
                            删除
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
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})`}
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="k8s-cm-secret-form" className="btn btn-primary">
              保存并下发
            </button>
          </>
        }
      >
        <form id="k8s-cm-secret-form" onSubmit={handleSave} className="flex flex-col gap-3">
          {formError && (
            <div className="insight-box danger m-0">
              <p className="text-[var(--danger)]">{formError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="form-field m-0">
              <span>资源名称</span>
              <input
                value={formName}
                disabled={Boolean(editingCm || editingSecret)}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={tab === 'configmap' ? 'app-runtime-config' : 'app-api-secret'}
              />
            </label>
            <label className="form-field m-0">
              <span>所属命名空间</span>
              <select
                value={formNs}
                disabled={Boolean(editingCm || editingSecret)}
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
            {tab === 'configmap' ? (
              <label className="flex items-center gap-2 text-[13px] pt-6 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formImmutable}
                  onChange={(e) => setFormImmutable(e.target.checked)}
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <span>设为不可变 (immutable)</span>
              </label>
            ) : (
              <label className="form-field m-0">
                <span>Secret 类型</span>
                <select
                  value={formSecretType}
                  onChange={(e) => setFormSecretType(e.target.value as K8sSecretType)}
                >
                  <option value="Opaque">Opaque（通用键值密文）</option>
                  <option value="kubernetes.io/tls">kubernetes.io/tls（TLS 证书对）</option>
                  <option value="kubernetes.io/dockerconfigjson">
                    dockerconfigjson（镜像仓凭据）
                  </option>
                </select>
              </label>
            )}
          </div>

          <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
            <div className="flex items-center justify-between mb-2">
              <strong className="text-[13px]">
                {tab === 'configmap' ? '配置项键值 / 配置文件内容' : '只写加密键值（保存后自动掩码脱敏）'}
              </strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  setFormEntries((prev) => [...prev, { k: `KEY_${prev.length + 1}`, v: '' }])
                }
              >
                <Plus size={13} />
                <span>新增键值</span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {formEntries.map((entry, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-start bg-[var(--surface)] p-2 rounded border border-[var(--border-subtle)]"
                >
                  <input
                    className="col-span-4 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                    value={entry.k}
                    placeholder="键名 (Key)"
                    onChange={(e) =>
                      setFormEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, k: e.target.value } : x)),
                      )
                    }
                  />
                  {tab === 'secret' ? (
                    <input
                      type="password"
                      className="col-span-7 mono text-[13px] px-2 py-1.5 border border-[var(--border)] rounded"
                      value={entry.v}
                      placeholder="输入敏感值（只写不回显）"
                      onChange={(e) =>
                        setFormEntries((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, v: e.target.value } : x)),
                        )
                      }
                    />
                  ) : (
                    <textarea
                      rows={entry.v.includes('\n') ? 4 : 1}
                      className="col-span-7 mono text-[12px] px-2 py-1.5 border border-[var(--border)] rounded"
                      value={entry.v}
                      placeholder="配置值或多行 YAML/Properties 内容"
                      onChange={(e) =>
                        setFormEntries((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, v: e.target.value } : x)),
                        )
                      }
                    />
                  )}
                  <button
                    type="button"
                    className="col-span-1 btn btn-ghost btn-sm text-[var(--danger)] justify-center"
                    disabled={formEntries.length <= 1}
                    onClick={() =>
                      setFormEntries((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </form>
      </LegacyAppModal>

      {yamlTarget && (
        <LegacyAppModal
          visible
          size="lg"
          title={`Manifest YAML · ${yamlTarget.title}`}
          subtitle={`集群上下文：${activeCluster.name}`}
          onCancel={() => {
            setYamlTarget(null);
            setCopiedYaml(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(yamlTarget.yaml);
                  setCopiedYaml(true);
                  window.setTimeout(() => setCopiedYaml(false), 1600);
                }}
              >
                {copiedYaml ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedYaml ? '已复制' : '复制 YAML'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setYamlTarget(null)}
              >
                关闭
              </button>
            </>
          }
        >
          <pre className="p-4 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
            {yamlTarget.yaml}
          </pre>
        </LegacyAppModal>
      )}

      {removeTarget && (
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
      )}
    </LegacyPageContainer>
  );
};

export default ConfigSecretList;
