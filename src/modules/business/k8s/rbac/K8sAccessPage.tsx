import React, { useState } from 'react';
import {
  Button,
  Card,
  Input,
  Space,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconEdit,
  IconPlus,
  IconSafe,
  IconSearch,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, ResourceFormModal, StatusBadge } from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface RoleDef {
  name: string;
  users: number;
  desc: string;
  perms: string[][];
}

interface RoleBindingRow {
  id: string;
  subject: string;
  role: string;
  scope: string;
  ttl: string;
}

interface PermMatrixRow {
  resource: string;
  view: string;
  create: string;
  update: string;
  remove: string;
  extra: string;
  rowIdx: number;
}

const K8sAccessPage: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [roles, setRoles] = useState<RoleDef[]>([
    {
      name: '集群只读',
      users: 18,
      desc: '仅允许查看命名空间与工作负载状态',
      perms: [
        ['Deployment', '✓', '—', '—', '—', '查看 YAML'],
        ['Pod', '✓', '—', '—', '—', '查看日志'],
        ['Secret', '—', '—', '—', '—', '禁止访问'],
      ],
    },
    {
      name: '命名空间运维',
      users: 12,
      desc: '可管理指定命名空间内的全量资源',
      perms: [
        ['Deployment', '✓', '✓', '✓', '✓', '扩缩容、回滚'],
        ['Pod', '✓', '—', '—', '✓', '日志、Exec'],
        ['Secret', '✓', '✓', '✓', '—', '仅元数据'],
      ],
    },
    {
      name: '发布操作员',
      users: 8,
      desc: '可在授权命名空间管理工作负载，不可修改集群级资源',
      perms: [
        ['Deployment', '✓', '✓', '✓', '—', '扩缩容、重启'],
        ['Pod', '✓', '—', '—', '✓', '日志、Exec'],
        ['Service', '✓', '✓', '✓', '—', '—'],
        ['Secret', '仅元数据', '—', '—', '—', '—'],
        ['ClusterRole', '—', '—', '—', '—', '—'],
      ],
    },
    {
      name: '安全审计员',
      users: 4,
      desc: '只读审计集群 RBAC 变更与事件流',
      perms: [
        ['ClusterRole', '✓', '—', '—', '—', '审计导出'],
        ['AuditEvent', '✓', '—', '—', '—', '全量检索'],
      ],
    },
  ]);

  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('发布操作员');
  const [grantOpen, setGrantOpen] = useState(false);
  const [editPermsOpen, setEditPermsOpen] = useState(false);
  const [draftPerms, setDraftPerms] = useState<string[][]>([]);
  const [bindings, setBindings] = useState<RoleBindingRow[]>([
    {
      id: 'rb-1',
      subject: '张伟 (订单研发组)',
      role: '发布操作员',
      scope: `${activeCluster.name} / ${activeCluster.namespaces[0]?.name ?? 'order-prod'}`,
      ttl: '永久有效（常规成员）',
    },
    {
      id: 'rb-2',
      subject: '李明 (支付平台组)',
      role: '命名空间运维',
      scope: `${activeCluster.name} / payment-prod`,
      ttl: '永久有效（常规成员）',
    },
    {
      id: 'rb-3',
      subject: '周楠 (审计组)',
      role: '安全审计员',
      scope: `${activeCluster.name} / 全部命名空间`,
      ttl: '30 天（项目协作者）',
    },
  ]);
  const [editBindingTarget, setEditBindingTarget] = useState<RoleBindingRow | null>(null);

  const active = roles.find((r) => r.name === selectedRole) ?? roles[2];
  const primaryNs = activeCluster.namespaces[0]?.name ?? 'default';
  const scopeOptions =
    activeCluster.namespaces.length > 0
      ? activeCluster.namespaces.map((ns) => `${activeCluster.name} / ${ns.name}`)
      : [`${activeCluster.name} / default`];

  const openPermEditor = () => {
    setDraftPerms(active.perms.map((row) => [...row]));
    setEditPermsOpen(true);
  };

  const toggleDraftCell = (rowIdx: number, colIdx: number) => {
    setDraftPerms((prev) =>
      prev.map((row, r) =>
        r === rowIdx
          ? row.map((cell, c) => (c === colIdx ? (cell === '✓' ? '—' : '✓') : cell))
          : row,
      ),
    );
  };

  const renderPermCell = (cell: string) => {
    if (cell === '✓') {
      return (
        <span className="text-[var(--color-success)] font-semibold whitespace-nowrap">{cell}</span>
      );
    }
    if (cell === '—') {
      return <span className="text-[var(--text-tertiary)] whitespace-nowrap">{cell}</span>;
    }
    return <span className="whitespace-nowrap">{cell}</span>;
  };

  const toMatrixRows = (source: string[][]): PermMatrixRow[] =>
    source.map((row, rowIdx) => ({
      resource: row[0],
      view: row[1],
      create: row[2],
      update: row[3],
      remove: row[4],
      extra: row[5],
      rowIdx,
    }));

  const permColumns: ColumnProps<PermMatrixRow>[] = [
    {
      title: '资源',
      dataIndex: 'resource',
      width: 120,
      render: (v: string) => <span className="font-medium whitespace-nowrap">{v}</span>,
    },
    { title: '查看', dataIndex: 'view', width: 72, render: renderPermCell },
    { title: '创建', dataIndex: 'create', width: 72, render: renderPermCell },
    { title: '更新', dataIndex: 'update', width: 72, render: renderPermCell },
    { title: '删除', dataIndex: 'remove', width: 72, render: renderPermCell },
    {
      title: '特殊操作',
      dataIndex: 'extra',
      width: 140,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="block truncate">{v}</span>
        </Tooltip>
      ),
    },
  ];

  const bindingColumns: ColumnProps<RoleBindingRow>[] = [
    {
      title: '授权主体',
      dataIndex: 'subject',
      width: 180,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="font-medium block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '绑定角色',
      dataIndex: 'role',
      width: 132,
      render: (v: string) => <StatusBadge tone="run">{v}</StatusBadge>,
    },
    {
      title: '集群 / 命名空间范围',
      dataIndex: 'scope',
      width: 220,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono text-caption block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '授权有效期',
      dataIndex: 'ttl',
      width: 176,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      render: (_: unknown, b) => (
        <Space size={0}>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => setEditBindingTarget({ ...b })}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => {
              setBindings((prev) => prev.filter((item) => item.id !== b.id));
              onToast('已回收集群访问授权', `${b.subject} · ${b.scope}`);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const editPermColumns: ColumnProps<PermMatrixRow>[] = [
    {
      title: '资源类型',
      dataIndex: 'resource',
      width: 140,
      render: (v: string) => <span className="font-medium whitespace-nowrap">{v}</span>,
    },
    ...(
      [
        { title: '查看', key: 'view', colIdx: 1 },
        { title: '创建', key: 'create', colIdx: 2 },
        { title: '更新', key: 'update', colIdx: 3 },
        { title: '删除', key: 'remove', colIdx: 4 },
      ] as const
    ).map((col) => ({
      title: col.title,
      dataIndex: col.key,
      width: 92,
      render: (cell: string, row: PermMatrixRow) => (
        <Button
          size="mini"
          type={cell === '✓' ? 'primary' : 'secondary'}
          onClick={() => toggleDraftCell(row.rowIdx, col.colIdx)}
        >
          {cell}
        </Button>
      ),
    })),
    {
      title: '备注',
      dataIndex: 'extra',
      width: 160,
      render: (v: string) => <span className="text-caption text-[var(--text-secondary)]">{v}</span>,
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 访问控制`}
        title="集群访问与权限范围"
        description="以主体、角色和资源范围解释谁能对哪个集群执行什么操作"
        action="授予访问"
        onAction={() => setGrantOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `访问控制 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <PageSplitLayout
        rail={
          <SideRailPanel title="权限来源链路">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-9 h-9 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-semibold grid place-items-center shrink-0">
                张
              </span>
              <div>
                <div className="font-medium">张伟</div>
                <span className="text-caption text-[var(--text-secondary)]">订单研发组</span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 text-body-sm">
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
                用户：张伟
              </div>
              <div className="text-center text-[var(--text-tertiary)]">↓</div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
                用户组：订单研发组
              </div>
              <div className="text-center text-[var(--text-tertiary)]">↓</div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)]">
                角色：{active.name}
              </div>
              <div className="text-center text-[var(--text-tertiary)]">↓</div>
              <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--brand-primary-soft)] border border-[var(--brand-primary)] text-[var(--brand-primary)] font-medium">
                范围：{activeCluster.name} / {primaryNs}
              </div>
            </div>
          </SideRailPanel>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[232px_minmax(0,1fr)] gap-4 items-start">
          <Card className="page-panel" title="主体与角色">
            <Input
              allowClear
              prefix={<IconSearch />}
              value={query}
              onChange={(v) => setQuery(v)}
              placeholder="搜索用户或角色"
              className="mb-3"
            />
            <div className="flex flex-col gap-1">
              {roles
                .filter((r) => !query.trim() || r.name.includes(query.trim()))
                .map((r) => {
                  const isActive = active.name === r.name;
                  return (
                    <Button
                      key={r.name}
                      long
                      type={isActive ? 'primary' : 'secondary'}
                      onClick={() => setSelectedRole(r.name)}
                      className="flex! items-center justify-between text-left"
                    >
                      <Tooltip content={r.name}>
                        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                          <IconSafe className="shrink-0" />
                          <span className="truncate">{r.name}</span>
                        </span>
                      </Tooltip>
                      <Tag size="small" className="tabular shrink-0">
                        {r.users}
                      </Tag>
                    </Button>
                  );
                })}
            </div>
          </Card>

          <Card className="page-panel">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <Typography.Text className="block font-semibold">{active.name}</Typography.Text>
                  <span className="text-caption text-[var(--text-secondary)]">
                    {activeCluster.name} · {active.desc}
                  </span>
                </div>
                <Button size="small" icon={<IconEdit />} onClick={openPermEditor}>
                  编辑权限
                </Button>
              </div>

              <div className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] flex items-center gap-2 flex-wrap text-body-sm">
                <span className="text-[var(--text-secondary)]">当前集群授权范围：</span>
                {activeCluster.namespaces.map((ns) => (
                  <StatusBadge key={ns.name} tone="run">
                    {activeCluster.name} / {ns.name}
                  </StatusBadge>
                ))}
              </div>

              <AppTable<PermMatrixRow>
                rowKey="resource"
                columns={permColumns}
                data={toMatrixRows(active.perms)}
                pagination={false}
              />

              <div className="pt-3 border-t border-[var(--panel-border)]">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div>
                    <Typography.Text className="block font-medium">
                      当前集群授权绑定台账 (RoleBindings · {bindings.length})
                    </Typography.Text>
                    <span className="text-caption text-[var(--text-secondary)]">
                      支持新增授权、调整绑定角色/有效期与回收访问权限
                    </span>
                  </div>
                  <Button
                    type="primary"
                    size="small"
                    icon={<IconPlus />}
                    onClick={() => setGrantOpen(true)}
                  >
                    新增授权绑定
                  </Button>
                </div>
                <AppTable<RoleBindingRow>
                  rowKey="id"
                  columns={bindingColumns}
                  data={bindings}
                  pagination={false}
                />
              </div>
            </div>
          </Card>
        </div>
      </PageSplitLayout>

      <ResourceFormModal
        visible={grantOpen}
        title={`授予集群访问权限 · ${activeCluster.name}`}
        subtitle="基于最小权限原则绑定主体、角色与命名空间边界"
        submitLabel="授予权限"
        fields={[
          {
            name: 'subject',
            label: '授权主体（用户 / 用户组）',
            required: true,
            placeholder: '例如：李明 / 支付平台组',
          },
          {
            name: 'role',
            label: '绑定角色模板',
            type: 'select',
            options: roles.map((r) => r.name),
            required: true,
          },
          {
            name: 'scope',
            label: '目标集群与命名空间',
            type: 'select',
            options: scopeOptions,
            required: true,
          },
          {
            name: 'ttl',
            label: '授权有效期',
            type: 'select',
            options: ['永久有效（常规成员）', '30 天（项目协作者）', '24 小时（紧急值班）'],
            required: true,
          },
        ]}
        onCancel={() => setGrantOpen(false)}
        onSubmit={(vals) => {
          setRoles((prev) =>
            prev.map((r) => (r.name === vals.role ? { ...r, users: r.users + 1 } : r)),
          );
          setBindings((prev) => [
            {
              id: `rb-${Date.now().toString().slice(-4)}`,
              subject: vals.subject.trim(),
              role: vals.role,
              scope: vals.scope,
              ttl: vals.ttl,
            },
            ...prev,
          ]);
          setSelectedRole(vals.role);
          setGrantOpen(false);
          onToast(`已授予 ${vals.subject}「${vals.role}」权限`, `${vals.scope} · ${vals.ttl}`);
        }}
      />

      <ResourceFormModal
        visible={editBindingTarget !== null}
        title={`编辑授权绑定 · ${editBindingTarget?.subject ?? ''}`}
        subtitle="调整绑定角色模板、目标命名空间范围或有效期"
        submitLabel="保存修改"
        fields={[
          {
            name: 'role',
            label: '绑定角色模板',
            type: 'select',
            options: roles.map((r) => r.name),
            defaultValue: editBindingTarget?.role ?? roles[0].name,
            required: true,
          },
          {
            name: 'scope',
            label: '目标集群与命名空间',
            type: 'select',
            options: scopeOptions,
            defaultValue: editBindingTarget?.scope ?? scopeOptions[0],
            required: true,
          },
          {
            name: 'ttl',
            label: '授权有效期',
            type: 'select',
            options: ['永久有效（常规成员）', '30 天（项目协作者）', '24 小时（紧急值班）'],
            defaultValue: editBindingTarget?.ttl ?? '永久有效（常规成员）',
            required: true,
          },
        ]}
        onCancel={() => setEditBindingTarget(null)}
        onSubmit={(vals) => {
          if (!editBindingTarget) return;
          setBindings((prev) =>
            prev.map((item) =>
              item.id === editBindingTarget.id
                ? { ...item, role: vals.role, scope: vals.scope, ttl: vals.ttl }
                : item,
            ),
          );
          onToast('已更新集群访问授权', `${editBindingTarget.subject} -> ${vals.role}`);
          setEditBindingTarget(null);
        }}
      />

      <AppModal
        visible={editPermsOpen}
        size="lg"
        title={`编辑角色权限矩阵 · ${active.name}`}
        onCancel={() => setEditPermsOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setEditPermsOpen(false)}
            onSubmit={() => {
              setRoles((prev) =>
                prev.map((r) => (r.name === active.name ? { ...r, perms: draftPerms } : r)),
              );
              setEditPermsOpen(false);
              onToast(
                `已更新角色「${active.name}」权限矩阵`,
                '权限策略已同步下发至集群 RoleBinding',
              );
            }}
            submitText="保存权限矩阵"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            点击单元格切换对应操作权限，保存后将进入 RBAC 审计轨迹
          </div>
          <AppTable<PermMatrixRow>
            rowKey="resource"
            columns={editPermColumns}
            data={toMatrixRows(draftPerms)}
            pagination={false}
          />
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default K8sAccessPage;
