import React, { useMemo, useState } from 'react';
import { Edit3, GitBranch, KeyRound, Package, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyDateTimeMeta,
  LegacyGovernanceSummaryBar,
  LegacyPageContainer,
  LegacyPasswordInput,
  LegacySearchToolbar,
  LegacySensitiveText,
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

export const ArgoRepoListPage: React.FC<ArgoRepoListPageProps> = ({
  onView,
  onToast,
}) => {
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

  return (
    <LegacyPageContainer
      eyebrow="ArgoCD / 配置与制品仓库"
      title="GitOps 配置仓库与 Helm 源"
      description="按所属 ArgoCD 控制面管理 Git 与 Helm 仓库连接、只写凭据轮换及关联应用引用。"
      actions={
        <>
          <button
            type="button"
            className="btn"
            onClick={() => onView('argoServers')}
          >
            服务端与 CA 管理
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onView('argocd')}
          >
            应用交付工作台
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
          >
            <Plus size={14} />
            <span>连接新仓库</span>
          </button>
        </>
      }
    >
      <LegacyGovernanceSummaryBar
        metrics={[
          {
            label: '已连接仓库总数',
            value: repos.length,
            hint: `Git ${repos.filter((r) => r.type === 'git').length} · Helm ${
              repos.filter((r) => r.type === 'helm').length
            }`,
          },
          {
            label: '连接健康率',
            value: `${Math.round(
              (repos.filter((r) => r.status === 'connected').length / repos.length) * 100,
            )}%`,
            hint: '定时执行 git ls-remote 校验',
            tone: repos.every((r) => r.status === 'connected') ? 'ok' : 'warn',
          },
          {
            label: '凭据失效待轮换',
            value: repos.filter((r) => r.status === 'auth_failed').length,
            hint: '影响新修订拉取，不影响运行中 Pod',
            tone: repos.some((r) => r.status === 'auth_failed') ? 'danger' : 'ok',
          },
          {
            label: '关联 GitOps 应用',
            value: repos.reduce((acc, r) => acc + r.appCount, 0),
            hint: '跨 3 套控制面实例',
          },
        ]}
      />

      <section className="panel">
        <LegacySearchToolbar
          value={query}
          onChange={setQuery}
          placeholder="搜索仓库别名、Git/Harbor URL 或认证账号…"
          filters={
            <>
              <select
                className="filter-select"
                value={serverFilter}
                onChange={(e) => setServerFilter(e.target.value)}
                aria-label="按所属服务端筛选"
              >
                <option value="all">全部 ArgoCD 服务端</option>
                <option value="argo-prod">argo-prod</option>
                <option value="argo-staging">argo-staging</option>
                <option value="argo-legacy">argo-legacy</option>
              </select>
              <select
                className="filter-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'git' | 'helm')}
                aria-label="按仓库类型筛选"
              >
                <option value="all">全部类型 (Git + Helm)</option>
                <option value="git">Git 配置仓库</option>
                <option value="helm">Helm Chart 仓库</option>
              </select>
            </>
          }
        />

        <LegacyAppTable>
          <thead>
            <tr>
              <th>仓库名称 / 地址</th>
              <th>所属服务端</th>
              <th>类型 / 默认分支</th>
              <th>认证身份与密文</th>
              <th>引用应用</th>
              <th>登记信息</th>
              <th>连接状态</th>
              <th className="whitespace-nowrap">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((repo) => (
              <tr key={repo.id}>
                <td>
                  <strong className="text-[13px] block text-[var(--text-primary)]">
                    {repo.name}
                  </strong>
                  <small className="mono text-[12px] text-[var(--text-muted)]">
                    {repo.repoUrl}
                  </small>
                </td>
                <td>
                  <span className="mono text-[12px] px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)]">
                    {repo.serverName}
                  </span>
                </td>
                <td>
                  <div className="inline-flex items-center gap-1.5 text-[13px]">
                    {repo.type === 'git' ? (
                      <GitBranch size={13} className="text-[var(--primary)]" />
                    ) : (
                      <Package size={13} className="text-violet-600" />
                    )}
                    <span className="uppercase font-semibold text-[12px]">
                      {repo.type}
                    </span>
                    <span className="mono text-[12px] text-[var(--text-muted)]">
                      ({repo.branch})
                    </span>
                  </div>
                </td>
                <td>
                  <span className="mono text-[12px] block">{repo.username}</span>
                  <LegacySensitiveText value="" writeOnly label="Token 已托管" />
                </td>
                <td className="tabular font-semibold">{repo.appCount} 个</td>
                <td>
                  <LegacyDateTimeMeta
                    value={repo.createdAt}
                    secondary={`by ${repo.createdBy}`}
                  />
                </td>
                <td>
                  {repo.status === 'connected' ? (
                    <span className="status-chip ok">可用</span>
                  ) : (
                    <span className="status-chip danger">认证失败</span>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  <div className="table-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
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
                      <RefreshCw size={12} />
                      <span>重验</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditRepoTarget({ ...repo })}
                    >
                      <Edit3 size={12} />
                      <span>编辑</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setRotateTarget(repo);
                        setFormSecret('');
                      }}
                    >
                      <KeyRound size={12} />
                      <span>轮换凭据</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-[var(--danger)]"
                      onClick={() => setDeleteRepoTarget(repo)}
                    >
                      <Trash2 size={12} />
                      <span>删除</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </LegacyAppTable>
      </section>

      {/* 连接新仓库弹窗 */}
      <LegacyAppModal
        visible={createOpen}
        title="连接 GitOps 配置或 Helm 仓库"
        subtitle="凭据采用单向只写加密保存，连通性校验通过后生效"
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={handleCreateRepo}>
              验证凭据并连接
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="form-field m-0">
            <span>目标 ArgoCD 服务端 (serverId)</span>
            <select
              value={formServer}
              onChange={(e) => setFormServer(e.target.value)}
            >
              <option value="argo-prod">argo-prod (生产集群)</option>
              <option value="argo-staging">argo-staging (预发集群)</option>
              <option value="argo-legacy">argo-legacy (存量集群)</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>仓库协议类型 (type)</span>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value as 'git' | 'helm')}
            >
              <option value="git">Git Manifest 仓库</option>
              <option value="helm">Helm OCI / Chart 仓库</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>仓库标识名 (name) *</span>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="payment-gitops-prod"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
            />
          </label>
          <label className="form-field m-0">
            <span>默认跟踪分支 (branch)</span>
            <input
              type="text"
              disabled={formType === 'helm'}
              value={formType === 'helm' ? '—' : formBranch}
              onChange={(e) => setFormBranch(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
            />
          </label>
          <label className="form-field sm:col-span-2 m-0">
            <span>仓库地址 (repoUrl) *</span>
            <input
              type="text"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://gitlab.pantheon.internal/payment/gitops.git"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
            />
          </label>
          <label className="form-field m-0">
            <span>认证用户名 (username)</span>
            <input
              type="text"
              value={formUsername}
              onChange={(e) => setFormUsername(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
            />
          </label>
          <label className="form-field m-0">
            <span>访问令牌 / 密码 (Write-Only) *</span>
            <LegacyPasswordInput
              value={formSecret}
              onChange={setFormSecret}
              autoComplete="new-password"
              placeholder="Access Token / Robot Secret"
            />
          </label>
        </div>
      </LegacyAppModal>

      {/* 轮换凭据弹窗 */}
      <LegacyAppModal
        visible={rotateTarget !== null}
        size="sm"
        title={rotateTarget ? `轮换仓库访问凭据 · ${rotateTarget.name}` : ''}
        subtitle={rotateTarget ? `${rotateTarget.serverName} · ${rotateTarget.repoUrl}` : undefined}
        onCancel={() => setRotateTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRotateTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!rotateTarget || !formSecret.trim()) {
                  onToast('请输入新访问令牌', '凭据密文不能为空');
                  return;
                }
                setRepos((prev) =>
                  prev.map((r) =>
                    r.id === rotateTarget.id ? { ...r, status: 'connected' } : r,
                  ),
                );
                onToast('仓库凭据轮换成功', `${rotateTarget.name} 已恢复连接可用状态`);
                setRotateTarget(null);
                setFormSecret('');
              }}
            >
              更新凭据并重连
            </button>
          </>
        }
      >
        <label className="form-field m-0">
          <span>输入新 Git / Helm 访问令牌 (Write-Only) *</span>
          <LegacyPasswordInput
            value={formSecret}
            onChange={setFormSecret}
            autoComplete="new-password"
            placeholder="输入新签发的 Deploy Token"
          />
        </label>
      </LegacyAppModal>
      <LegacyAppModal
        visible={editRepoTarget !== null}
        size="md"
        title={`编辑仓库连接参数 · ${editRepoTarget?.name ?? ''}`}
        subtitle="支持更新分支、URL 与认证用户名（Token 密文保持只写不回显）"
        onCancel={() => setEditRepoTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditRepoTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editRepoTarget) return;
                setRepos((prev) =>
                  prev.map((item) =>
                    item.id === editRepoTarget.id
                      ? {
                          ...item,
                          name: editRepoTarget.name.trim() || item.name,
                          repoUrl: editRepoTarget.repoUrl.trim() || item.repoUrl,
                          branch: editRepoTarget.type === 'helm' ? '—' : editRepoTarget.branch.trim() || 'main',
                          username: editRepoTarget.username.trim() || item.username,
                        }
                      : item,
                  ),
                );
                onToast('GitOps 仓库配置已更新', editRepoTarget.name);
                setEditRepoTarget(null);
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {editRepoTarget && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>仓库标识名</span>
                <input
                  className="mono"
                  value={editRepoTarget.name}
                  onChange={(e) => setEditRepoTarget({ ...editRepoTarget, name: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>默认分支</span>
                <input
                  className="mono"
                  disabled={editRepoTarget.type === 'helm'}
                  value={editRepoTarget.branch}
                  onChange={(e) => setEditRepoTarget({ ...editRepoTarget, branch: e.target.value })}
                />
              </label>
            </div>
            <label className="form-field m-0">
              <span>仓库地址 (repoUrl)</span>
              <input
                className="mono"
                value={editRepoTarget.repoUrl}
                onChange={(e) => setEditRepoTarget({ ...editRepoTarget, repoUrl: e.target.value })}
              />
            </label>
            <label className="form-field m-0">
              <span>认证用户名</span>
              <input
                className="mono"
                value={editRepoTarget.username}
                onChange={(e) => setEditRepoTarget({ ...editRepoTarget, username: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>

      <LegacyAppModal
        visible={deleteRepoTarget !== null}
        size="sm"
        title="确认断开并删除仓库连接"
        subtitle={deleteRepoTarget ? `即将移除仓库「${deleteRepoTarget.name}」` : ''}
        onCancel={() => setDeleteRepoTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteRepoTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteRepoTarget) return;
                setRepos((prev) => prev.filter((item) => item.id !== deleteRepoTarget.id));
                onToast('已删除 GitOps 仓库连接', `${deleteRepoTarget.name} (${deleteRepoTarget.serverName})`);
                setDeleteRepoTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除后控制面将注销该仓库连接与托管凭据，请确保关联 GitOps 应用已完成仓库迁移。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ArgoRepoListPage;
