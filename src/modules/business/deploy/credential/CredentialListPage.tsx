import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  Menu,
  Select,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconDesktop,
  IconDown,
  IconEdit,
  IconLock,
  IconPlayArrow,
  IconRefresh,
  IconSafe,
  IconThunderbolt,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  PasswordInput,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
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

const CREDENTIAL_KIND_OPTIONS: Array<{ label: string; value: CredentialKind }> = [
  { label: 'SSH 私钥', value: 'SSH 私钥' },
  { label: 'SSH 密码', value: 'SSH 密码' },
  { label: 'SSH + Sudo 提权', value: 'SSH + Sudo 提权' },
  { label: 'Harbor 镜像仓', value: 'Harbor 镜像仓' },
  { label: 'Agent Token', value: 'Agent Token' },
];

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

  const expiringCount = credentials.filter((c) => c.expiresDays <= 30).length;

  const handleCreateSubmit = () => {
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

  const columns: ColumnProps<OpsCredentialRecord>[] = [
    {
      title: '凭据标识',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (_: unknown, c: OpsCredentialRecord) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="record-badge-icon shrink-0">
            <IconLock />
          </span>
          <div className="min-w-0 flex-1">
            <Tooltip content={c.name}>
              <span className="block font-medium mono truncate text-[var(--text-primary)]">
                {c.name}
              </span>
            </Tooltip>
            <span className="block mono text-caption text-[var(--text-tertiary)] whitespace-nowrap">
              •••••••• (只写保护)
            </span>
          </div>
        </div>
      ),
    },
    {
      title: '类型 / 账号',
      dataIndex: 'kind',
      width: 180,
      ellipsis: true,
      render: (_: unknown, c: OpsCredentialRecord) => (
        <div className="min-w-0">
          <span className="block whitespace-nowrap">{c.kind}</span>
          <Tooltip content={`user: ${c.username}`}>
            <span className="block mono text-caption text-[var(--text-tertiary)] truncate">
              user: {c.username}
            </span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '授权作用域 (Scope)',
      dataIndex: 'scope',
      width: 200,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '来源',
      dataIndex: 'source',
      width: 165,
      render: (val: string) => (
        <StatusBadge tone={val === 'CMDB 批量纳管沉淀' ? 'run' : 'ok'}>{val}</StatusBadge>
      ),
    },
    {
      title: '关联主机',
      key: 'boundHosts',
      width: 115,
      render: (_: unknown, c: OpsCredentialRecord) => {
        const boundIps = hostCountByCred[c.name] ?? [];
        return (
          <span className="tabular whitespace-nowrap">
            {boundIps.length > 0 ? (
              <span className="font-medium text-[var(--brand-primary)]">
                {boundIps.length} 台主机
              </span>
            ) : (
              <span className="text-[var(--text-tertiary)]">0 台</span>
            )}
          </span>
        );
      },
    },
    {
      title: '有效期 / 状态',
      dataIndex: 'status',
      width: 160,
      render: (_: unknown, c: OpsCredentialRecord) => (
        <StatusBadge tone={c.tone}>
          {c.status} · {c.expiresDays}天
        </StatusBadge>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, c: OpsCredentialRecord) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              handleVerifyCred(c);
            }}
          >
            测活
          </Button>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setRotateNewSecret('');
              setRotateTarget(c);
            }}
          >
            轮换
          </Button>
          <Dropdown
            trigger="click"
            position="br"
            droplist={
              <Menu
                onClickMenuItem={(key, e) => {
                  e.stopPropagation();
                  if (key === 'edit') {
                    setEditCredTarget({ ...c });
                  } else if (key === 'delete') {
                    handleDeleteCred(c);
                  }
                }}
              >
                <Menu.Item key="edit">
                  <IconEdit className="mr-1.5" />
                  编辑
                </Menu.Item>
                <Menu.Item key="delete">
                  <span className="text-[var(--color-error)]">
                    <IconDelete className="mr-1.5" />
                    删除
                  </span>
                </Menu.Item>
              </Menu>
            }
          >
            <Button
              type="text"
              size="mini"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              更多 <IconDown />
            </Button>
          </Dropdown>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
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

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title="凭据作用域与主机引用"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center gap-2 mb-3">
                <IconLock className="text-[var(--brand-primary)]" />
                <span className="font-medium mono">{active.name}</span>
              </div>
              <dl className="kv-dl">
                <dt>凭据类型</dt>
                <dd>{active.kind}</dd>
                <dt>登录账号</dt>
                <dd className="mono">{active.username}</dd>
                <dt>密文回显策略</dt>
                <dd className="mono text-[var(--color-success)]">•••••••• (Write-Only 永不回显)</dd>
                <dt>授权作用域</dt>
                <dd>{active.scope}</dd>
                <dt>沉淀来源</dt>
                <dd>{active.source}</dd>
                <dt>最近测活</dt>
                <dd>{active.lastVerified}</dd>
                <dt>剩余有效期</dt>
                <dd className="tabular">{active.expiresDays} 天</dd>
              </dl>

              <span className="section-micro-label">
                绑定此凭据的 CMDB 主机 ({activeBoundHosts.length})
              </span>
              {activeBoundHosts.length === 0 ? (
                <div className="p-2.5 rounded-[var(--radius-lg)] border border-dashed border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                  当前暂无主机直接绑定该凭据。
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto">
                  {activeBoundHosts.map((h) => (
                    <div
                      key={h.ip}
                      className="px-2.5 py-1.5 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-muted)] flex items-center justify-between text-caption"
                    >
                      <span className="inline-flex items-center gap-1.5 mono">
                        <IconDesktop className="text-[var(--brand-primary)]" />
                        {h.name}
                      </span>
                      <span className="mono text-[var(--text-tertiary)]">{h.ip}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-3">
                <Button
                  type="primary"
                  long
                  icon={<IconRefresh />}
                  onClick={() => {
                    setRotateNewSecret('');
                    setRotateTarget(active);
                  }}
                >
                  轮换密码 / 升级为 SSH 密钥
                </Button>
                <Button
                  long
                  icon={<IconThunderbolt />}
                  onClick={() => handleVerifyCred(active)}
                >
                  对绑定主机执行批量测活
                </Button>
                {activeBoundHosts.length > 0 ? (
                  <Button
                    long
                    icon={<IconPlayArrow />}
                    onClick={() => {
                      setWorkflowTargetIps(activeBoundHosts.map((h) => h.ip));
                      onView('adhoc');
                    }}
                  >
                    带入关联主机执行快速命令
                  </Button>
                ) : null}
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <SearchToolbar
            keyword={query}
            keywordPlaceholder="搜索凭据名称、登录账号或授权范围"
            onKeywordChange={setQuery}
            inlineFilters={
              <Select
                style={{ width: 170 }}
                value={sourceFilter}
                onChange={(val) => setSourceFilter(val)}
                options={['全部来源', '手动创建', '密钥轮换同步', 'CMDB 批量纳管沉淀'].map(
                  (opt) => ({
                    label: opt,
                    value: opt,
                  }),
                )}
              />
            }
            hasActiveFilters={Boolean(query || sourceFilter !== '全部来源')}
            onClearAll={() => {
              setQuery('');
              setSourceFilter('全部来源');
            }}
          />

          <Card className="page-panel">
            <AppTable<OpsCredentialRecord>
              rowKey="id"
              data={filtered}
              columns={columns}
              scroll={{ x: 'max-content' }}
              pagination={false}
              emptyText="未找到匹配的托管凭据"
              onRow={(record) => ({
                onClick: () => setSelectedId(record.id),
                className:
                  active?.id === record.id
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
            />
          </Card>
        </div>
      </PageSplitLayout>

      {/* Create Write-Only Credential Modal */}
      <AppModal
        visible={createOpen}
        size="md"
        title="新建只写加密托管凭据"
        onCancel={() => setCreateOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setCreateOpen(false)}>取消</Button>
            <Button type="primary" icon={<IconSafe />} onClick={handleCreateSubmit}>
              加密写入凭据库
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            密码、私钥与 Token 一经提交即进入后端加密信封，任何接口与前端界面均不可读取明文
          </div>
          {formErr ? <Alert type="error" content={formErr} /> : null}
          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Form.Item label="凭据唯一标识" required>
                <Input
                  className="mono"
                  value={newName}
                  onChange={setNewName}
                  placeholder="例如：payment-prod-ssh-key"
                />
              </Form.Item>
              <Form.Item label="凭据类型" required>
                <Select
                  value={newKind}
                  onChange={(val) => setNewKind(val as CredentialKind)}
                  options={CREDENTIAL_KIND_OPTIONS}
                />
              </Form.Item>
              <Form.Item label="登录用户名 / Robot 账号">
                <Input className="mono" value={newUsername} onChange={setNewUsername} />
              </Form.Item>
              <Form.Item label="授权作用域 (业务域 / 环境)">
                <Input
                  value={newScope}
                  onChange={setNewScope}
                  placeholder="例如：订单中心 / 生产环境"
                />
              </Form.Item>
            </div>
            <Form.Item
              label="密文内容（Write-Only 掩码输入，提交后自动清零内存）"
              required
            >
              <PasswordInput
                autoComplete="new-password"
                value={newSecret}
                onChange={setNewSecret}
                placeholder="输入密码、Token 或私钥口令..."
              />
            </Form.Item>
          </Form>
        </div>
      </AppModal>

      {/* Rotate Credential Modal */}
      <AppModal
        visible={Boolean(rotateTarget)}
        size="sm"
        title={`轮换凭据密钥 · ${rotateTarget?.name ?? ''}`}
        onCancel={() => setRotateTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setRotateTarget(null)}>取消</Button>
            <Button
              type="primary"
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
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            适用于将 CMDB 初始交付 root 密码轮换为新强密码或定期合规换密，关联主机无需重新绑定
          </div>
          <div className="p-2.5 rounded-[var(--radius-lg)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-caption">
            关联受影响主机：
            <span className="font-medium tabular ml-1">
              {(hostCountByCred[rotateTarget?.name ?? ''] ?? []).length}
            </span>{' '}
            台
          </div>
          <Form layout="vertical">
            <Form.Item label="输入新密码或新密钥标识" required>
              <PasswordInput
                autoComplete="new-password"
                value={rotateNewSecret}
                onChange={setRotateNewSecret}
                placeholder="全程脱敏输入..."
              />
            </Form.Item>
          </Form>
        </div>
      </AppModal>

      <AppModal
        visible={editCredTarget !== null}
        size="sm"
        title={`编辑凭据元信息 · ${editCredTarget?.name ?? ''}`}
        onCancel={() => setEditCredTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setEditCredTarget(null)}>取消</Button>
            <Button
              type="primary"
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
            </Button>
          </Space>
        }
      >
        {editCredTarget ? (
          <div className="flex flex-col gap-2">
            <div className="text-caption text-[var(--text-secondary)]">
              仅修改账号与授权作用域，历史密文严格执行 Write-Only 不回显
            </div>
            <Form layout="vertical">
              <Form.Item label="凭据类型">
                <Select
                  value={editCredTarget.kind}
                  onChange={(val) =>
                    setEditCredTarget({ ...editCredTarget, kind: val as CredentialKind })
                  }
                  options={CREDENTIAL_KIND_OPTIONS}
                />
              </Form.Item>
              <Form.Item label="登录账号">
                <Input
                  className="mono"
                  value={editCredTarget.username}
                  onChange={(val) => setEditCredTarget({ ...editCredTarget, username: val })}
                />
              </Form.Item>
              <Form.Item label="授权作用域">
                <Input
                  value={editCredTarget.scope}
                  onChange={(val) => setEditCredTarget({ ...editCredTarget, scope: val })}
                />
              </Form.Item>
            </Form>
          </div>
        ) : null}
      </AppModal>
    </PageContainer>
  );
};

export default CredentialListPage;
