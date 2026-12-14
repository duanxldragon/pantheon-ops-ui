import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  Menu,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconBranch,
  IconDelete,
  IconDown,
  IconEdit,
  IconLock,
  IconPlus,
  IconRefresh,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  DateTimeMeta,
  FormModalFooter,
  GovernanceSummaryBar,
  PageContainer,
  PasswordInput,
  SearchToolbar,
  SensitiveText,
} from '../../../../components';
import type { View } from '../../../../core/router/types';

export interface ArgoCDRepositoryRow {
  id: number;
  serverId: number;
  serverName: string;
  name: string;
  repoUrl: string;
  branch: string;
  type: 'git' | 'helm';
  username: string;
  appCount: number;
  status: 'connected' | 'auth_failed';
  createdAt: string;
  createdBy: string;
}

const INITIAL_REPOS: ArgoCDRepositoryRow[] = [
  {
    id: 101,
    serverId: 1,
    serverName: 'argo-prod',
    name: 'platform-gitops-manifests',
    repoUrl: 'https://gitlab.pantheon.internal/platform/gitops.git',
    branch: 'main',
    type: 'git',
    username: 'argocd-bot',
    appCount: 12,
    status: 'connected',
    createdAt: '2026-06-15 10:12:00',
    createdBy: 'admin',
  },
  {
    id: 102,
    serverId: 1,
    serverName: 'argo-prod',
    name: 'order-core-deployments',
    repoUrl: 'https://gitlab.pantheon.internal/order/deployments.git',
    branch: 'release/prod',
    type: 'git',
    username: 'order-release-token',
    appCount: 6,
    status: 'connected',
    createdAt: '2026-07-02 14:30:00',
    createdBy: 'order_ops',
  },
  {
    id: 103,
    serverId: 2,
    serverName: 'argo-staging',
    name: 'pantheon-helm-charts',
    repoUrl: 'https://harbor.pantheon.internal/chartrepo/library',
    branch: '—',
    type: 'helm',
    username: 'robot$harbor-pull',
    appCount: 4,
    status: 'connected',
    createdAt: '2026-08-19 16:05:00',
    createdBy: 'k8s_oncall',
  },
  {
    id: 104,
    serverId: 3,
    serverName: 'argo-legacy',
    name: 'legacy-monolith-config',
    repoUrl: 'https://gitlab.pantheon.internal/legacy/config.git',
    branch: 'master',
    type: 'git',
    username: 'legacy-deploy',
    appCount: 2,
    status: 'auth_failed',
    createdAt: '2025-12-01 09:00:00',
    createdBy: 'admin',
  },
];

export interface ArgoRepoListPageProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

export const ArgoRepoListPage: React.FC<ArgoRepoListPageProps> = ({ onView, onToast }) => {
  const [repos, setRepos] = useState<ArgoCDRepositoryRow[]>(INITIAL_REPOS);
  const [query, setQuery] = useState('');
  const [serverFilter, setServerFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'git' | 'helm'>('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [rotateTarget, setRotateTarget] = useState<ArgoCDRepositoryRow | null>(null);
  const [editRepoTarget, setEditRepoTarget] = useState<ArgoCDRepositoryRow | null>(null);
  const [deleteRepoTarget, setDeleteRepoTarget] = useState<ArgoCDRepositoryRow | null>(null);
  const [formServer, setFormServer] = useState('argo-prod');
  const [formType, setFormType] = useState<'git' | 'helm'>('git');
  const [formName, setFormName] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formBranch, setFormBranch] = useState('main');
  const [formUsername, setFormUsername] = useState('argocd-bot');
  const [formSecret, setFormSecret] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return repos.filter((r) => {
      if (serverFilter !== 'all' && r.serverName !== serverFilter) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.repoUrl.toLowerCase().includes(q) ||
        r.username.toLowerCase().includes(q)
      );
    });
  }, [query, repos, serverFilter, typeFilter]);

  const handleCreateRepo = () => {
    if (!formName.trim() || !formUrl.trim() || !formSecret.trim()) {
      onToast('请补全仓库连接参数', '仓库名称、地址与访问令牌/密码均为必填');
      return;
    }
    const created: ArgoCDRepositoryRow = {
      id: Date.now(),
      serverId: formServer === 'argo-prod' ? 1 : formServer === 'argo-staging' ? 2 : 3,
      serverName: formServer,
      name: formName.trim(),
      repoUrl: formUrl.trim(),
      branch: formType === 'helm' ? '—' : formBranch.trim() || 'main',
      type: formType,
      username: formUsername.trim() || 'git',
      appCount: 0,
      status: 'connected',
      createdAt: '2026-12-09 10:25:00',
      createdBy: 'admin',
    };
    setRepos((prev) => [created, ...prev]);
    setFormName('');
    setFormUrl('');
    setFormSecret('');
    setCreateOpen(false);
    onToast('GitOps 仓库已连接', `${created.name} 已注册至控制面 ${created.serverName}`);
  };

  const columns: ColumnProps<ArgoCDRepositoryRow>[] = [
    {
      title: '仓库名称 / 地址',
      dataIndex: 'name',
      width: 280,
      ellipsis: true,
      render: (_: unknown, repo: ArgoCDRepositoryRow) => (
        <div className="min-w-0">
          <Tooltip content={repo.name}>
            <span className="block truncate font-medium text-[var(--text-primary)]">
              {repo.name}
            </span>
          </Tooltip>
          <Tooltip content={repo.repoUrl}>
            <span className="block truncate mono text-caption text-[var(--text-tertiary)]">
              {repo.repoUrl}
            </span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '所属服务端',
      dataIndex: 'serverName',
      width: 140,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <Tag size="small" color="gray" className="mono">
            {val}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: '类型 / 分支',
      dataIndex: 'type',
      width: 170,
      ellipsis: true,
      render: (_: unknown, repo: ArgoCDRepositoryRow) => (
        <Space size={6} className="whitespace-nowrap">
          {repo.type === 'git' ? (
            <IconBranch style={{ color: 'var(--brand-primary)' }} />
          ) : (
            <IconApps style={{ color: 'var(--color-info)' }} />
          )}
          <Tag size="small" color={repo.type === 'git' ? 'arcoblue' : 'gray'}>
            {repo.type === 'git' ? 'Git' : 'Helm'}
          </Tag>
          <span className="mono text-caption text-[var(--text-tertiary)]">({repo.branch})</span>
        </Space>
      ),
    },
    {
      title: '认证身份与密文',
      dataIndex: 'username',
      width: 180,
      ellipsis: true,
      render: (_: unknown, repo: ArgoCDRepositoryRow) => (
        <div className="min-w-0">
          <Tooltip content={repo.username}>
            <span className="block truncate mono text-caption text-[var(--text-primary)]">
              {repo.username}
            </span>
          </Tooltip>
          <SensitiveText
            value=""
            fallback={
              <span className="block truncate text-caption text-[var(--text-tertiary)]">
                Token 已托管
              </span>
            }
          />
        </div>
      ),
    },
    {
      title: '引用应用',
      dataIndex: 'appCount',
      width: 108,
      render: (val: number) => (
        <span className="tabular font-medium whitespace-nowrap">{val} 个</span>
      ),
    },
    {
      title: '登记信息',
      dataIndex: 'createdAt',
      width: 180,
      render: (_: unknown, repo: ArgoCDRepositoryRow) => (
        <div className="whitespace-nowrap">
          <DateTimeMeta value={repo.createdAt} showRelative={false} />
          <span className="block text-caption text-[var(--text-tertiary)]">
            by {repo.createdBy}
          </span>
        </div>
      ),
    },
    {
      title: '连接状态',
      dataIndex: 'status',
      width: 112,
      render: (status: ArgoCDRepositoryRow['status']) =>
        status === 'connected' ? (
          <Tag color="green">可用</Tag>
        ) : (
          <Tag color="red">认证失败</Tag>
        ),
    },
    {
      title: '操作',
      width: 196,
      fixed: 'right',
      render: (_: unknown, repo: ArgoCDRepositoryRow) => (
        <Space size={4} className="whitespace-nowrap">
          <Button
            type="text"
            size="mini"
            icon={<IconRefresh />}
            onClick={() =>
              onToast(
                repo.status === 'connected'
                  ? '仓库远端引用拉取正常'
                  : '远端鉴权失败 (HTTP 401)',
                repo.status === 'connected'
                  ? `${repo.name} HEAD 校验通过`
                  : `${repo.name} 访问令牌已过期，请点击「轮换凭据」更新`,
              )
            }
          >
            重验
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => setEditRepoTarget({ ...repo })}
          >
            编辑
          </Button>
          <Dropdown
            trigger="click"
            position="br"
            droplist={
              <Menu>
                <Menu.Item
                  key="rotate"
                  onClick={() => {
                    setRotateTarget(repo);
                    setFormSecret('');
                  }}
                >
                  <Space size={6}>
                    <IconLock />
                    <span>轮换凭据</span>
                  </Space>
                </Menu.Item>
                <Menu.Item key="delete" onClick={() => setDeleteRepoTarget(repo)}>
                  <Space size={6} style={{ color: 'var(--color-error)' }}>
                    <IconDelete />
                    <span>删除</span>
                  </Space>
                </Menu.Item>
              </Menu>
            }
          >
            <Button type="text" size="mini">
              更多 <IconDown />
            </Button>
          </Dropdown>
        </Space>
      ),
    },
  ];

  const hasFilters = Boolean(query || serverFilter !== 'all' || typeFilter !== 'all');

  return (
    <PageContainer>
      <GovernanceSummaryBar
        title="GitOps 配置仓库与 Helm 源"
        description="按所属 ArgoCD 控制面管理 Git 与 Helm 仓库连接、只写凭据轮换及关联应用引用。"
        metrics={[
          {
            key: 'total',
            label: '已连接仓库总数',
            value: repos.length,
            description: `Git ${repos.filter((r) => r.type === 'git').length} · Helm ${
              repos.filter((r) => r.type === 'helm').length
            }`,
          },
          {
            key: 'health',
            label: '连接健康率',
            value: `${Math.round(
              (repos.filter((r) => r.status === 'connected').length / Math.max(1, repos.length)) *
                100,
            )}%`,
            description: '定时执行 git ls-remote 校验',
          },
          {
            key: 'expired',
            label: '凭据失效待轮换',
            value: repos.filter((r) => r.status === 'auth_failed').length,
            description: '影响新修订拉取，不影响运行中 Pod',
          },
          {
            key: 'apps',
            label: '关联 GitOps 应用',
            value: repos.reduce((acc, r) => acc + r.appCount, 0),
            description: '跨 3 套控制面实例',
          },
        ]}
        action={
          <Space size={8} wrap>
            <Button onClick={() => onView('argoServers')}>服务端与 CA 管理</Button>
            <Button onClick={() => onView('argocd')}>应用交付工作台</Button>
            <Button type="primary" icon={<IconPlus />} onClick={() => setCreateOpen(true)}>
              连接新仓库
            </Button>
          </Space>
        }
      />

      <SearchToolbar
        keyword={query}
        onKeywordChange={setQuery}
        keywordPlaceholder="搜索仓库别名、Git/Harbor URL 或认证账号…"
        inlineFilters={
          <>
            <Select
              style={{ width: 184 }}
              value={serverFilter}
              onChange={(val) => setServerFilter(val)}
              aria-label="按所属服务端筛选"
              options={[
                { label: '全部 ArgoCD 服务端', value: 'all' },
                { label: 'argo-prod', value: 'argo-prod' },
                { label: 'argo-staging', value: 'argo-staging' },
                { label: 'argo-legacy', value: 'argo-legacy' },
              ]}
            />
            <Select
              style={{ width: 184 }}
              value={typeFilter}
              onChange={(val) => setTypeFilter(val as 'all' | 'git' | 'helm')}
              aria-label="按仓库类型筛选"
              options={[
                { label: '全部类型 (Git + Helm)', value: 'all' },
                { label: 'Git 配置仓库', value: 'git' },
                { label: 'Helm Chart 仓库', value: 'helm' },
              ]}
            />
          </>
        }
        hasActiveFilters={hasFilters}
        onClearAll={() => {
          setQuery('');
          setServerFilter('all');
          setTypeFilter('all');
        }}
      />

      <Card className="page-panel">
        <AppTable<ArgoCDRepositoryRow>
          rowKey="id"
          columns={columns}
          data={filtered}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <AppModal
        visible={createOpen}
        size="lg"
        title="连接 GitOps 配置或 Helm 仓库"
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleCreateRepo}
            submitText="验证凭据并连接"
          />
        }
      >
        <p className="text-caption text-[var(--text-secondary)] m-0 mb-3">
          凭据采用单向只写加密保存，连通性校验通过后生效
        </p>
        <Form layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <Form.Item label="目标 ArgoCD 服务端 (serverId)">
              <Select
                value={formServer}
                onChange={(val) => setFormServer(val)}
                options={[
                  { label: 'argo-prod (生产集群)', value: 'argo-prod' },
                  { label: 'argo-staging (预发集群)', value: 'argo-staging' },
                  { label: 'argo-legacy (存量集群)', value: 'argo-legacy' },
                ]}
              />
            </Form.Item>
            <Form.Item label="仓库协议类型 (type)">
              <Select
                value={formType}
                onChange={(val) => setFormType(val as 'git' | 'helm')}
                options={[
                  { label: 'Git Manifest 仓库', value: 'git' },
                  { label: 'Helm OCI / Chart 仓库', value: 'helm' },
                ]}
              />
            </Form.Item>
            <Form.Item label="仓库标识名 (name)" required>
              <Input
                className="mono"
                value={formName}
                onChange={(val) => setFormName(val)}
                placeholder="payment-gitops-prod"
              />
            </Form.Item>
            <Form.Item label="默认跟踪分支 (branch)">
              <Input
                className="mono"
                disabled={formType === 'helm'}
                value={formType === 'helm' ? '—' : formBranch}
                onChange={(val) => setFormBranch(val)}
              />
            </Form.Item>
            <Form.Item label="仓库地址 (repoUrl)" required className="sm:col-span-2">
              <Input
                className="mono"
                value={formUrl}
                onChange={(val) => setFormUrl(val)}
                placeholder="https://gitlab.pantheon.internal/payment/gitops.git"
              />
            </Form.Item>
            <Form.Item label="认证用户名 (username)">
              <Input
                className="mono"
                value={formUsername}
                onChange={(val) => setFormUsername(val)}
              />
            </Form.Item>
            <Form.Item label="访问令牌 / 密码 (Write-Only)" required>
              <PasswordInput
                value={formSecret}
                onChange={(val) => setFormSecret(val)}
                autoComplete="new-password"
                placeholder="Access Token / Robot Secret"
              />
            </Form.Item>
          </div>
        </Form>
      </AppModal>

      <AppModal
        visible={rotateTarget !== null}
        size="sm"
        title={rotateTarget ? `轮换仓库访问凭据 · ${rotateTarget.name}` : ''}
        onCancel={() => setRotateTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setRotateTarget(null)}
            onSubmit={() => {
              if (!rotateTarget || !formSecret.trim()) {
                onToast('请输入新访问令牌', '凭据密文不能为空');
                return;
              }
              setRepos((prev) =>
                prev.map((r) => (r.id === rotateTarget.id ? { ...r, status: 'connected' } : r)),
              );
              onToast('仓库凭据轮换成功', `${rotateTarget.name} 已恢复连接可用状态`);
              setRotateTarget(null);
              setFormSecret('');
            }}
            submitText="更新凭据并重连"
          />
        }
      >
        {rotateTarget ? (
          <p className="text-caption text-[var(--text-secondary)] mono m-0 mb-3 break-all">
            {rotateTarget.serverName} · {rotateTarget.repoUrl}
          </p>
        ) : null}
        <Form layout="vertical">
          <Form.Item label="输入新 Git / Helm 访问令牌 (Write-Only)" required className="mb-0">
            <PasswordInput
              value={formSecret}
              onChange={(val) => setFormSecret(val)}
              autoComplete="new-password"
              placeholder="输入新签发的 Deploy Token"
            />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        visible={editRepoTarget !== null}
        size="md"
        title={`编辑仓库连接参数 · ${editRepoTarget?.name ?? ''}`}
        onCancel={() => setEditRepoTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditRepoTarget(null)}
            onSubmit={() => {
              if (!editRepoTarget) return;
              setRepos((prev) =>
                prev.map((item) =>
                  item.id === editRepoTarget.id
                    ? {
                        ...item,
                        name: editRepoTarget.name.trim() || item.name,
                        repoUrl: editRepoTarget.repoUrl.trim() || item.repoUrl,
                        branch:
                          editRepoTarget.type === 'helm'
                            ? '—'
                            : editRepoTarget.branch.trim() || 'main',
                        username: editRepoTarget.username.trim() || item.username,
                      }
                    : item,
                ),
              );
              onToast('GitOps 仓库配置已更新', editRepoTarget.name);
              setEditRepoTarget(null);
            }}
            submitText="保存修改"
          />
        }
      >
        <p className="text-caption text-[var(--text-secondary)] m-0 mb-3">
          支持更新分支、URL 与认证用户名（Token 密文保持只写不回显）
        </p>
        {editRepoTarget && (
          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <Form.Item label="仓库标识名">
                <Input
                  className="mono"
                  value={editRepoTarget.name}
                  onChange={(val) => setEditRepoTarget({ ...editRepoTarget, name: val })}
                />
              </Form.Item>
              <Form.Item label="默认分支">
                <Input
                  className="mono"
                  disabled={editRepoTarget.type === 'helm'}
                  value={editRepoTarget.branch}
                  onChange={(val) => setEditRepoTarget({ ...editRepoTarget, branch: val })}
                />
              </Form.Item>
            </div>
            <Form.Item label="仓库地址 (repoUrl)">
              <Input
                className="mono"
                value={editRepoTarget.repoUrl}
                onChange={(val) => setEditRepoTarget({ ...editRepoTarget, repoUrl: val })}
              />
            </Form.Item>
            <Form.Item label="认证用户名" className="mb-0">
              <Input
                className="mono"
                value={editRepoTarget.username}
                onChange={(val) => setEditRepoTarget({ ...editRepoTarget, username: val })}
              />
            </Form.Item>
          </Form>
        )}
      </AppModal>

      <AppModal
        visible={deleteRepoTarget !== null}
        size="sm"
        title="确认断开并删除仓库连接"
        onCancel={() => setDeleteRepoTarget(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteRepoTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteRepoTarget) return;
                setRepos((prev) => prev.filter((item) => item.id !== deleteRepoTarget.id));
                onToast(
                  '已删除 GitOps 仓库连接',
                  `${deleteRepoTarget.name} (${deleteRepoTarget.serverName})`,
                );
                setDeleteRepoTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        {deleteRepoTarget ? (
          <p className="text-body-sm font-medium text-[var(--text-primary)] m-0 mb-2">
            即将移除仓库「{deleteRepoTarget.name}」
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          删除后控制面将注销该仓库连接与托管凭据，请确保关联 GitOps 应用已完成仓库迁移。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default ArgoRepoListPage;
