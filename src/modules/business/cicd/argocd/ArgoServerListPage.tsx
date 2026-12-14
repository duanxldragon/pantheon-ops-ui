import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  Input,
  Radio,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconCheckCircle,
  IconDelete,
  IconEdit,
  IconExclamationCircle,
  IconPlus,
  IconRefresh,
  IconSafe,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  DateTimeMeta,
  FormModalFooter,
  GovernanceRailPanel,
  GovernanceRailToggleButton,
  GovernanceSummaryBar,
  PageContainer,
  PageSplitLayout,
  PasswordInput,
  SearchToolbar,
  SensitiveText,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { useGovernanceRail } from '../../../../hooks/usePermission';

export interface ArgoCDServerRow {
  id: number;
  name: string;
  clusterId: string;
  endpoint: string;
  version: string;
  installed: boolean;
  hasCaCert: boolean;
  status: 'healthy' | 'tls_error' | 'unreachable';
  managedApps: number;
  lastChecked: string;
  createdAt: string;
  createdBy: string;
}

const INITIAL_SERVERS: ArgoCDServerRow[] = [
  {
    id: 1,
    name: 'argo-prod',
    clusterId: 'prod-k3s',
    endpoint: 'https://argocd.prod.internal:8443',
    version: 'v3.1.7',
    installed: true,
    hasCaCert: true,
    status: 'healthy',
    managedApps: 14,
    lastChecked: '2026-12-09 10:15:02',
    createdAt: '2026-06-12 11:00:00',
    createdBy: 'admin',
  },
  {
    id: 2,
    name: 'argo-staging',
    clusterId: 'staging-k8s',
    endpoint: 'https://argocd.stg.internal:8443',
    version: 'v3.1.7',
    installed: true,
    hasCaCert: false,
    status: 'healthy',
    managedApps: 7,
    lastChecked: '2026-12-09 10:14:40',
    createdAt: '2026-07-04 15:20:00',
    createdBy: 'k8s_oncall',
  },
  {
    id: 3,
    name: 'argo-legacy',
    clusterId: 'legacy-prod',
    endpoint: 'https://argocd.old.internal:443',
    version: 'v2.12.6',
    installed: false,
    hasCaCert: true,
    status: 'tls_error',
    managedApps: 3,
    lastChecked: '2026-12-09 10:08:11',
    createdAt: '2025-11-19 09:30:00',
    createdBy: 'admin',
  },
];

type CaCertTriState = 'keep' | 'clear' | 'replace';

export interface ArgoServerListPageProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

export const ArgoServerListPage: React.FC<ArgoServerListPageProps> = ({ onView, onToast }) => {
  const rail = useGovernanceRail(true);
  const [servers, setServers] = useState<ArgoCDServerRow[]>(INITIAL_SERVERS);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>(INITIAL_SERVERS[2].id);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ArgoCDServerRow | null>(null);
  const [deleteServerTarget, setDeleteServerTarget] = useState<ArgoCDServerRow | null>(null);
  const [formName, setFormName] = useState('');
  const [formCluster, setFormCluster] = useState('prod-k3s');
  const [formEndpoint, setFormEndpoint] = useState('');
  const [formToken, setFormToken] = useState('');
  const [caMode, setCaMode] = useState<CaCertTriState>('keep');
  const [caPem, setCaPem] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.clusterId.toLowerCase().includes(q) ||
        s.endpoint.toLowerCase().includes(q),
    );
  }, [query, servers]);

  const activeServer = servers.find((s) => s.id === selectedId) || filtered[0] || servers[0];

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormCluster('prod-edge');
    setFormEndpoint('https://argocd.edge.internal:8443');
    setFormToken('');
    setCaMode('replace');
    setCaPem('');
    setModalOpen(true);
  };

  const openEdit = (srv: ArgoCDServerRow) => {
    setEditing(srv);
    setFormName(srv.name);
    setFormCluster(srv.clusterId);
    setFormEndpoint(srv.endpoint);
    setFormToken('');
    setCaMode(srv.hasCaCert ? 'keep' : 'clear');
    setCaPem('');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!formName.trim() || !formEndpoint.trim()) {
      onToast('请填写服务端名称与 API Endpoint', '名称与 HTTPS 地址不能为空');
      return;
    }
    if (!editing && !formToken.trim()) {
      onToast('请填写Bearer Auth Token', '新建服务端必须提供 Write-Only 访问令牌');
      return;
    }
    if (caMode === 'replace' && !caPem.trim()) {
      onToast('请粘贴 PEM 格式 CA 证书束', '选择「替换新 PEM 证书」时内容不能为空');
      return;
    }

    const nextHasCa = caMode === 'keep' ? Boolean(editing?.hasCaCert) : caMode === 'replace';

    if (editing) {
      setServers((prev) =>
        prev.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                name: formName.trim(),
                clusterId: formCluster,
                endpoint: formEndpoint.trim(),
                hasCaCert: nextHasCa,
                status: 'healthy',
                lastChecked: '刚刚 (TLS 已复验)',
              }
            : s,
        ),
      );
      onToast(
        'ArgoCD 服务端配置已更新',
        `${formName.trim()} 证书信任链 (${caMode}) 与连接已生效`,
      );
    } else {
      const created: ArgoCDServerRow = {
        id: Date.now(),
        name: formName.trim(),
        clusterId: formCluster,
        endpoint: formEndpoint.trim(),
        version: 'v3.1.7',
        installed: true,
        hasCaCert: nextHasCa,
        status: 'healthy',
        managedApps: 0,
        lastChecked: '刚刚',
        createdAt: '2026-12-09 10:20:00',
        createdBy: 'admin',
      };
      setServers((prev) => [created, ...prev]);
      setSelectedId(created.id);
      onToast('ArgoCD 服务端已纳管', `${created.name} 已通过 /test 连通性校验`);
    }
    setModalOpen(false);
  };

  const handleTestServer = (srv: ArgoCDServerRow) => {
    setServers((prev) =>
      prev.map((item) => (item.id === srv.id ? { ...item, lastChecked: '刚刚 (RTT 19ms)' } : item)),
    );
    onToast(
      srv.status === 'healthy' ? '连通性探测通过' : 'TLS 证书信任校验告警',
      srv.status === 'healthy'
        ? `POST /argocd/servers/${srv.id}/test → ${srv.version} 握手正常`
        : `${srv.name} 私有 CA 证书即将过期或 SAN 不匹配，请点击「编辑」替换 PEM`,
    );
  };

  const columns: ColumnProps<ArgoCDServerRow>[] = [
    {
      title: '服务端名称',
      dataIndex: 'name',
      width: 170,
      ellipsis: true,
      render: (_: unknown, srv: ArgoCDServerRow) => (
        <div className="min-w-0">
          <Tooltip content={srv.name}>
            <span className="block truncate font-medium text-[var(--text-primary)]">
              {srv.name}
            </span>
          </Tooltip>
          <span className="block truncate text-caption text-[var(--text-tertiary)]">
            {srv.installed ? '平台托管组件' : '外部存量接入'}
          </span>
        </div>
      ),
    },
    {
      title: '宿主集群',
      dataIndex: 'clusterId',
      width: 140,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate mono">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Endpoint & 版本',
      dataIndex: 'endpoint',
      width: 240,
      ellipsis: true,
      render: (_: unknown, srv: ArgoCDServerRow) => (
        <div className="min-w-0">
          <Tooltip content={srv.endpoint}>
            <span className="block truncate mono text-caption text-[var(--text-primary)]">
              {srv.endpoint}
            </span>
          </Tooltip>
          <span className="block truncate mono text-caption text-[var(--text-tertiary)]">
            ArgoCD {srv.version}
          </span>
        </div>
      ),
    },
    {
      title: 'TLS 信任模式',
      dataIndex: 'hasCaCert',
      width: 148,
      render: (hasCaCert: boolean) =>
        hasCaCert ? (
          <Tag color="green" icon={<IconSafe />}>
            私有 CA PEM
          </Tag>
        ) : (
          <Tag color="gray">系统根证书库</Tag>
        ),
    },
    {
      title: '受管应用',
      dataIndex: 'managedApps',
      width: 108,
      render: (val: number) => (
        <span className="tabular font-medium whitespace-nowrap">{val} 个</span>
      ),
    },
    {
      title: '最近探测',
      dataIndex: 'lastChecked',
      width: 180,
      render: (_: unknown, srv: ArgoCDServerRow) => (
        <div className="whitespace-nowrap">
          <DateTimeMeta value={srv.lastChecked} showRelative={false} />
          <span className="block text-caption text-[var(--text-tertiary)]">by {srv.createdBy}</span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 116,
      render: (status: ArgoCDServerRow['status']) =>
        status === 'healthy' ? (
          <Tag color="green" icon={<IconCheckCircle />}>
            健康
          </Tag>
        ) : (
          <Tag color="red" icon={<IconExclamationCircle />}>
            证书异常
          </Tag>
        ),
    },
    {
      title: '操作',
      width: 204,
      fixed: 'right',
      render: (_: unknown, srv: ArgoCDServerRow) => (
        <div
          className="whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <Space size={4}>
            <Button type="text" size="mini" onClick={() => handleTestServer(srv)}>
              探测
            </Button>
            <Button type="text" size="mini" icon={<IconEdit />} onClick={() => openEdit(srv)}>
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => setDeleteServerTarget(srv)}
            >
              删除
            </Button>
          </Space>
        </div>
      ),
    },
  ];

  const caRadioOptions = useMemo(() => {
    const base = [
      { label: '使用系统信任库', value: 'clear' },
      { label: '上传新 PEM 证书', value: 'replace' },
    ];
    return editing?.hasCaCert ? [{ label: '保持已存 CA', value: 'keep' }, ...base] : base;
  }, [editing?.hasCaCert]);

  return (
    <PageContainer>
      <GovernanceSummaryBar
        title="ArgoCD 服务端与 CA 证书信任"
        description="纳管多套 ArgoCD 控制面连接端点、只写访问令牌与私有 CA 证书束。"
        metrics={[
          {
            key: 'servers',
            label: '受管控制面',
            value: servers.length,
            description: '绑定 K8s 宿主集群',
          },
          {
            key: 'apps',
            label: '受管 GitOps 应用',
            value: servers.reduce((acc, s) => acc + s.managedApps, 0),
            description: '跨生产与预发集群',
          },
          {
            key: 'ca',
            label: '私有 CA 证书托管',
            value: servers.filter((s) => s.hasCaCert).length,
            description: '三态 PEM 证书束控制',
          },
          {
            key: 'abnormal',
            label: 'TLS / 连接异常',
            value: servers.filter((s) => s.status !== 'healthy').length,
            description: servers.some((s) => s.status !== 'healthy')
              ? 'argo-legacy 待更新 CA'
              : '全部握手正常',
          },
        ]}
        action={
          <Space size={8} wrap>
            <Button onClick={() => onView('argoRepos')}>仓库连接管理</Button>
            <Button onClick={() => onView('argocd')}>返回应用交付</Button>
            <GovernanceRailToggleButton expanded={rail.expanded} onToggle={rail.toggle}>
              TLS 诊断栏
            </GovernanceRailToggleButton>
            <Button type="primary" icon={<IconPlus />} onClick={openCreate}>
              登记服务端
            </Button>
          </Space>
        }
      />

      <PageSplitLayout
        rail={
          rail.expanded && activeServer ? (
            <GovernanceRailPanel
              title={`控制面检视 · ${activeServer.name}`}
              onClose={rail.close}
              closeText="收起"
              noteTitle="三态 CA 证书契约 (keep / clear / replace)"
              noteDescription="真实后端不回显已存 CA 原文与 authToken；编辑时默认「保持已存 CA」，也可显式清空回退系统根证书或上传新 PEM。"
              noteTone={activeServer.status !== 'healthy' ? 'warning' : 'neutral'}
            >
              <div className="flex flex-col gap-2.5 text-body-sm">
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
                  <span className="text-caption text-[var(--text-tertiary)] block">
                    API Endpoint
                  </span>
                  <span className="mono text-caption font-medium text-[var(--text-primary)] break-all">
                    {activeServer.endpoint}
                  </span>
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex justify-between items-center">
                  <span className="text-[var(--text-secondary)]">宿主 K8s 集群</span>
                  <span className="mono font-medium text-[var(--text-primary)]">
                    {activeServer.clusterId}
                  </span>
                </div>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex justify-between items-center">
                  <span className="text-[var(--text-secondary)]">控制面凭据</span>
                  <SensitiveText
                    value=""
                    fallback={
                      <Tag size="small" color="gray">
                        Bearer Token 已加密
                      </Tag>
                    }
                  />
                </div>
                {activeServer.status !== 'healthy' && (
                  <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-error-bg)] border border-[var(--panel-border)] flex items-start gap-2">
                    <IconExclamationCircle
                      className="shrink-0 mt-0.5"
                      style={{ color: 'var(--color-error)' }}
                    />
                    <div className="text-caption text-[var(--text-primary)]">
                      <span className="font-medium">证书告警：</span>
                      服务端自签证书将在 6 天内到期，点击下方按钮替换新 PEM 即可恢复健康。
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="small"
                    icon={<IconRefresh />}
                    onClick={() => handleTestServer(activeServer)}
                  >
                    POST /test 探测
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    icon={<IconEdit />}
                    onClick={() => openEdit(activeServer)}
                  >
                    编辑 / 轮换 CA
                  </Button>
                </div>
              </div>
            </GovernanceRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          onKeywordChange={setQuery}
          keywordPlaceholder="搜索服务端名称、绑定集群 ID 或 Endpoint 地址…"
          hasActiveFilters={Boolean(query)}
          onClearAll={() => setQuery('')}
        />

        <Card className="page-panel">
          <AppTable<ArgoCDServerRow>
            rowKey="id"
            columns={columns}
            data={filtered}
            pagination={false}
            scroll={{ x: 'max-content' }}
            onRow={(srv) => ({
              onClick: () => setSelectedId(srv.id),
              className:
                srv.id === activeServer?.id
                  ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                  : 'cursor-pointer',
            })}
          />
        </Card>
      </PageSplitLayout>

      <AppModal
        visible={modalOpen}
        size="lg"
        title={editing ? `编辑 ArgoCD 服务端 · ${editing.name}` : '登记 ArgoCD 服务端控制面'}
        onCancel={() => setModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setModalOpen(false)}
            onSubmit={handleSave}
            submitText="保存并探测连接"
          />
        }
      >
        <p className="text-caption text-[var(--text-secondary)] m-0 mb-3">
          访问令牌与私有 CA 证书均加密保存，不回显明文
        </p>
        <Form layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item label="服务端标识名称 (name)" required>
              <Input
                className="mono"
                value={formName}
                onChange={(val) => setFormName(val)}
                placeholder="例如：argo-prod-edge"
              />
            </Form.Item>
            <Form.Item label="绑定 K8s 集群 (clusterId)" required>
              <Select
                value={formCluster}
                onChange={(val) => setFormCluster(val)}
                options={[
                  { label: 'prod-k3s (生产核心)', value: 'prod-k3s' },
                  { label: 'prod-edge (边缘网关)', value: 'prod-edge' },
                  { label: 'staging-k8s (预发集群)', value: 'staging-k8s' },
                  { label: 'legacy-prod (存量集群)', value: 'legacy-prod' },
                ]}
              />
            </Form.Item>
          </div>

          <Form.Item label="API Endpoint (HTTPS)" required>
            <Input
              className="mono"
              value={formEndpoint}
              onChange={(val) => setFormEndpoint(val)}
              placeholder="https://argocd.prod.internal:8443"
            />
          </Form.Item>

          <Form.Item
            label={`控制面访问令牌 (authToken · Write-Only)${editing ? ' (留空保持原密文)' : ''}`}
            required={!editing}
          >
            <PasswordInput
              value={formToken}
              onChange={(val) => setFormToken(val)}
              autoComplete="new-password"
              placeholder={
                editing
                  ? '已托管密文，仅在需要轮换 Token 时输入新值'
                  : '粘贴 ArgoCD Project / Account Bearer Token'
              }
            />
          </Form.Item>

          <Form.Item
            label="私有 TLS CA 证书束策略 (三态 caCert 控制)"
            extra={
              caMode === 'keep'
                ? '不改动现有私有根证书'
                : caMode === 'clear'
                  ? '使用公网/标准签发系统根证书库'
                  : '上传自签或企业内网私有 CA PEM 证书束'
            }
          >
            <Radio.Group
              type="button"
              value={caMode}
              options={caRadioOptions}
              onChange={(val) => setCaMode(val as CaCertTriState)}
            />
          </Form.Item>

          {caMode === 'replace' && (
            <Form.Item label="PEM 格式根证书束 (-----BEGIN CERTIFICATE-----)" required className="mb-0">
              <Input.TextArea
                rows={4}
                className="mono"
                value={caPem}
                onChange={(val) => setCaPem(val)}
                placeholder={
                  '-----BEGIN CERTIFICATE-----\nMIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw...\n-----END CERTIFICATE-----'
                }
              />
            </Form.Item>
          )}
        </Form>
      </AppModal>

      <AppModal
        visible={deleteServerTarget !== null}
        size="sm"
        title="确认解绑并删除 ArgoCD 服务端"
        onCancel={() => setDeleteServerTarget(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteServerTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteServerTarget) return;
                setServers((prev) => prev.filter((item) => item.id !== deleteServerTarget.id));
                onToast(
                  '已删除 ArgoCD 服务端',
                  `${deleteServerTarget.name} 托管凭据与 CA 证书已擦除`,
                );
                setDeleteServerTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        {deleteServerTarget ? (
          <p className="text-body-sm font-medium text-[var(--text-primary)] m-0 mb-2 break-all">
            即将解绑控制面「{deleteServerTarget.name} ({deleteServerTarget.endpoint})」
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          解绑仅从平台注销该 ArgoCD 控制面连接及托管令牌，不会卸载宿主集群中的 ArgoCD 组件。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default ArgoServerListPage;
