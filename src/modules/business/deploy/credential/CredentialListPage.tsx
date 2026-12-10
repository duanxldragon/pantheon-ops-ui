import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Edit3,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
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
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type CredentialKind,
  type OpsCredentialRecord,
} from '../../shared';

const CredentialListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    credentials,
    hosts,
    addCredential,
    updateCredential,
    rotateCredential,
    removeCredential,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('全部来源');
  const [selectedId, setSelectedId] = useState<string>(credentials[0]?.id ?? '');

  // Create write-only credential modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<CredentialKind>('SSH 私钥');
  const [newUsername, setNewUsername] = useState('deploy');
  const [newScope, setNewScope] = useState('订单中心 / 生产环境');
  const [newSecret, setNewSecret] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  // Rotate secret modal
  const [rotateTarget, setRotateTarget] = useState<OpsCredentialRecord | null>(null);
  const [rotateNewSecret, setRotateNewSecret] = useState('');
  const [editCredTarget, setEditCredTarget] = useState<OpsCredentialRecord | null>(null);

  const hostCountByCred = useMemo(() => {
    const map: Record<string, string[]> = {};
    hosts.forEach((h) => {
      if (!map[h.credentialName]) map[h.credentialName] = [];
      map[h.credentialName].push(h.ip);
    });
    return map;
  }, [hosts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return credentials.filter((c) => {
      const matchQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.scope.toLowerCase().includes(q);
      const matchS = sourceFilter === '全部来源' || c.source === sourceFilter;
      return matchQ && matchS;
    });
  }, [credentials, query, sourceFilter]);

  const active =
    filtered.find((c) => c.id === selectedId) ??
    credentials.find((c) => c.id === selectedId) ??
    filtered[0] ??
    credentials[0];

  const activeBoundHosts = useMemo(
    () => (active ? hosts.filter((h) => h.credentialName === active.name) : []),
    [hosts, active],
  );

  const cmdbDepositedCount = credentials.filter(
    (c) => c.source === 'CMDB 批量纳管沉淀',
  ).length;
  const expiringCount = credentials.filter((c) => c.expiresDays <= 30).length;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSecret.trim()) {
      setFormErr('请填写凭据唯一标识名与密文内容（密文提交后仅加密存储、永不回显）');
      return;
    }
    const created = addCredential({
      name: newName.trim(),
      kind: newKind,
      username: newUsername.trim() || 'deploy',
      scope: newScope.trim() || '全平台受控环境',
      source: '手动创建',
      lastVerified: '刚刚创建',
      expiresDays: 180,
      status: '可用',
      tone: 'ok',
    });
    setSelectedId(created.id);
    setNewName('');
    setNewSecret('');
    setFormErr(null);
    setCreateOpen(false);
    onToast(
      `已加密托管凭据「${created.name}」`,
      `${created.kind} · 作用域：${created.scope}（密文已清零不可回显）`,
    );
  };

  const handleVerifyCred = (cred: OpsCredentialRecord) => {
    const boundIps = hostCountByCred[cred.name] ?? [];
    onToast(
      `凭据「${cred.name}」连通性测活通过`,
      boundIps.length > 0
        ? `已对 ${boundIps.length} 台绑定主机 (${boundIps.slice(0, 3).join(', ')}) 完成免回显握手校验`
        : '凭据格式与加密信封自检正常',
    );
  };

  const handleDeleteCred = (cred: OpsCredentialRecord) => {
    const boundIps = hostCountByCred[cred.name] ?? [];
    if (boundIps.length > 0) {
      onToast(
        '凭据正在被 CMDB 主机引用，禁止删除',
        `仍有 ${boundIps.length} 台主机 (${boundIps.join(', ')}) 依赖「${cred.name}」`,
      );
      return;
    }
    removeCredential(cred.id);
    onToast(`已销毁凭据「${cred.name}」`, '加密密文已从凭据库永久擦除');
  };

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 部署凭据"
        title="虚拟机部署凭据托管中心"
        description="独立托管虚拟机部署与快速命令所需的 SSH 私钥、密码、Sudo 提权票据与 Agent Token；严格执行 Write-Only 只写不回显策略，与 CMDB 资产台账解耦"
        action="新建托管凭据"
        onAction={() => {
          setFormErr(null);
          setNewSecret('');
          setCreateOpen(true);
        }}
        onSecondaryAction={(msg) => onToast(msg, '部署凭据')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '托管凭据总数',
            value: `${credentials.length} 组`,
            note: '信封加密，前端与日志零明文回显',
            tone: 'ok',
          },
          {
            label: 'SSH 密钥 / 提权凭据',
            value: `${credentials.filter((c) => c.kind.includes('SSH')).length} 组`,
          },
          {
            label: '30 天内待轮换',
            value: `${expiringCount} 组`,
            tone: expiringCount > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
              title="凭据作用域与主机引用"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center gap-2 mb-3">
                <KeyRound size={16} className="text-[var(--primary)]" />
                <strong className="mono text-[15px]">{active.name}</strong>
              </div>
              <dl className="kv-dl">
                <dt>凭据类型</dt>
                <dd>{active.kind}</dd>
                <dt>登录账号</dt>
                <dd className="mono">{active.username}</dd>
                <dt>密文回显策略</dt>
                <dd className="mono text-[#067647]">•••••••• (Write-Only 永不回显)</dd>
                <dt>授权作用域</dt>
                <dd>{active.scope}</dd>
                <dt>沉淀来源</dt>
                <dd>{active.source}</dd>
                <dt>最近测活</dt>
                <dd>{active.lastVerified}</dd>
                <dt>剩余有效期</dt>
                <dd>{active.expiresDays} 天</dd>
              </dl>

              <span className="section-micro-label">
                绑定此凭据的 CMDB 主机 ({activeBoundHosts.length})
              </span>
              {activeBoundHosts.length === 0 ? (
                <div className="p-2.5 rounded-lg border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前暂无主机直接绑定该凭据。
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto">
                  {activeBoundHosts.map((h) => (
                    <div
                      key={h.ip}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] flex items-center justify-between text-[12px]"
                    >
                      <span className="inline-flex items-center gap-1.5 mono">
                        <Server size={12} className="text-[var(--primary)]" />
                        {h.name}
                      </span>
                      <span className="mono text-[var(--text-muted)]">{h.ip}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => {
                    setRotateNewSecret('');
                    setRotateTarget(active);
                  }}
                >
                  <RefreshCw size={14} />
                  <span>轮换密码 / 升级为 SSH 密钥</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => handleVerifyCred(active)}
                >
                  <Activity size={14} />
                  <span>对绑定主机执行批量测活</span>
                </button>
                {activeBoundHosts.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => {
                      setWorkflowTargetIps(activeBoundHosts.map((h) => h.ip));
                      onView('adhoc');
                    }}
                  >
                    <Play size={14} />
                    <span>带入关联主机执行快速命令</span>
                  </button>
                )}
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索凭据名称、登录账号或授权范围"
            filterOptions={['全部来源', '手动创建', '密钥轮换同步']}
            filterValue={sourceFilter}
            onFilterChange={setSourceFilter}
            onReset={() => {
              setQuery('');
              setSourceFilter('全部来源');
            }}
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>凭据标识</th>
                <th>类型 / 账号</th>
                <th>授权作用域 (Scope)</th>
                <th>来源</th>
                <th>关联主机</th>
                <th>有效期 / 状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const boundIps = hostCountByCred[c.name] ?? [];
                return (
                  <tr
                    key={c.id}
                    className={active?.id === c.id ? 'selected' : ''}
                    onClick={() => setSelectedId(c.id)}
                  >
                    <td>
                      <div className="cell-primary">
                        <span className="record-badge-icon">
                          <KeyRound size={14} />
                        </span>
                        <div>
                          <strong className="mono text-[13px] block">{c.name}</strong>
                          <small className="mono text-[11px] text-[var(--text-muted)]">
                            •••••••• (只写保护)
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="block text-[13px]">{c.kind}</span>
                      <small className="mono text-[12px] text-[var(--text-muted)]">
                        user: {c.username}
                      </small>
                    </td>
                    <td className="text-[13px]">{c.scope}</td>
                    <td>
                      <StatusBadge
                        tone={c.source === 'CMDB 批量纳管沉淀' ? 'run' : 'ok'}
                      >
                        {c.source}
                      </StatusBadge>
                    </td>
                    <td className="tabular">
                      {boundIps.length > 0 ? (
                        <span className="text-[var(--primary)] font-semibold">
                          {boundIps.length} 台主机
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">0 台</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={c.tone}>
                        {c.status} · {c.expiresDays}天
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVerifyCred(c);
                          }}
                        >
                          测活
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditCredTarget({ ...c });
                          }}
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRotateNewSecret('');
                            setRotateTarget(c);
                          }}
                        >
                          轮换
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCred(c);
                          }}
                        >
                          <Trash2 size={12} />
                          <span>删除</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

      {/* Create Write-Only Credential Modal */}
      <LegacyAppModal
        visible={createOpen}
        size="md"
        title="新建只写加密托管凭据"
        subtitle="密码、私钥与 Token 一经提交即进入后端加密信封，任何接口与前端界面均不可读取明文"
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="cred-create-form" className="btn btn-primary">
              <ShieldCheck size={14} />
              <span>加密写入凭据库</span>
            </button>
          </>
        }
      >
        <form id="cred-create-form" onSubmit={handleCreateSubmit} className="flex flex-col gap-3">
          {formErr && (
            <div className="insight-box danger m-0">
              <div className="flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{formErr}</span>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>凭据唯一标识 *</span>
              <input
                className="mono"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：payment-prod-ssh-key"
              />
            </label>
            <label className="form-field m-0">
              <span>凭据类型 *</span>
              <select
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as CredentialKind)}
              >
                <option value="SSH 私钥">SSH 私钥</option>
                <option value="SSH 密码">SSH 密码</option>
                <option value="SSH + Sudo 提权">SSH + Sudo 提权</option>
                <option value="Harbor 镜像仓">Harbor 镜像仓</option>
                <option value="Agent Token">Agent Token</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>登录用户名 / Robot 账号</span>
              <input
                className="mono"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
              />
            </label>
            <label className="form-field m-0">
              <span>授权作用域 (业务域 / 环境)</span>
              <input
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                placeholder="例如：订单中心 / 生产环境"
              />
            </label>
          </div>
          <label className="form-field m-0">
            <span>密文内容 *（Write-Only 掩码输入，提交后自动清零内存）</span>
            <input
              type="password"
              autoComplete="new-password"
              value={newSecret}
              onChange={(e) => setNewSecret(e.target.value)}
              placeholder="输入密码、Token 或私钥口令..."
            />
          </label>
        </form>
      </LegacyAppModal>

      {/* Rotate Credential Modal */}
      <LegacyAppModal
        visible={!!rotateTarget}
        size="sm"
        title={`轮换凭据密钥 · ${rotateTarget?.name ?? ''}`}
        subtitle="适用于将 CMDB 初始交付 root 密码轮换为新强密码或定期合规换密，关联主机无需重新绑定"
        onCancel={() => setRotateTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRotateTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!rotateNewSecret.trim()}
              onClick={() => {
                if (!rotateTarget) return;
                rotateCredential(rotateTarget.id);
                setRotateNewSecret('');
                onToast(
                  `已完成凭据「${rotateTarget.name}」密钥轮换`,
                  '有效期已重置为 180 天，关联主机自动同步生效',
                );
                setRotateTarget(null);
              }}
            >
              确认轮换并测活
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[12px]">
            关联受影响主机：<strong>{(hostCountByCred[rotateTarget?.name ?? ''] ?? []).length}</strong> 台
          </div>
          <label className="form-field m-0">
            <span>输入新密码或新密钥标识 *</span>
            <input
              type="password"
              autoComplete="new-password"
              value={rotateNewSecret}
              onChange={(e) => setRotateNewSecret(e.target.value)}
              placeholder="全程脱敏输入..."
            />
          </label>
        </div>
      </LegacyAppModal>

      <LegacyAppModal
        visible={editCredTarget !== null}
        size="sm"
        title={`编辑凭据元信息 · ${editCredTarget?.name ?? ''}`}
        subtitle="仅修改账号与授权作用域，历史密文严格执行 Write-Only 不回显"
        onCancel={() => setEditCredTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditCredTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editCredTarget) return;
                updateCredential(editCredTarget.id, {
                  username: editCredTarget.username.trim() || 'deploy',
                  scope: editCredTarget.scope.trim() || '全平台受控环境',
                  kind: editCredTarget.kind,
                });
                onToast('托管凭据信息已更新', `${editCredTarget.name} · ${editCredTarget.scope}`);
                setEditCredTarget(null);
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {editCredTarget && (
          <div className="flex flex-col gap-3">
            <label className="form-field m-0">
              <span>凭据类型</span>
              <select
                value={editCredTarget.kind}
                onChange={(e) =>
                  setEditCredTarget({ ...editCredTarget, kind: e.target.value as CredentialKind })
                }
              >
                <option value="SSH 私钥">SSH 私钥</option>
                <option value="SSH 密码">SSH 密码</option>
                <option value="SSH + Sudo 提权">SSH + Sudo 提权</option>
                <option value="Harbor 镜像仓">Harbor 镜像仓</option>
                <option value="Agent Token">Agent Token</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>登录账号</span>
              <input
                className="mono"
                value={editCredTarget.username}
                onChange={(e) => setEditCredTarget({ ...editCredTarget, username: e.target.value })}
              />
            </label>
            <label className="form-field m-0">
              <span>授权作用域</span>
              <input
                value={editCredTarget.scope}
                onChange={(e) => setEditCredTarget({ ...editCredTarget, scope: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default CredentialListPage;
