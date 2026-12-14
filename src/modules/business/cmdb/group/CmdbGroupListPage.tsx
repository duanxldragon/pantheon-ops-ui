import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Select,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconCopy,
  IconDelete,
  IconEdit,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '@pantheon/base-ui';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type OpsHostAsset,
  type OpsHostGroupRecord,
} from '../../shared';

interface GroupWithMatches {
  id: string;
  group: OpsHostGroupRecord;
  matched: OpsHostAsset[];
}

function matchGroupHosts(grp: OpsHostGroupRecord, hosts: OpsHostAsset[]): OpsHostAsset[] {
  if (grp.kind === '静态人工分组') {
    const ipSet = new Set(grp.manualIps);
    return hosts.filter((h) => ipSet.has(h.ip));
  }
  const expr = grp.ruleExpr.toLowerCase();
  return hosts.filter((h) => {
    const labels = h.labels ?? {};
    if (grp.roleMatch) {
      return h.role === grp.roleMatch || h.role === 'cache' || labels.role === grp.roleMatch;
    }
    if (expr.includes('rocky-9')) {
      return (
        (labels.os_family === 'rocky-9' || h.os.toLowerCase().includes('rocky')) &&
        (!expr.includes('env="prod"') || labels.env === 'prod')
      );
    }
    if (expr.includes('env=')) {
      const m = expr.match(/env="([^"]+)"/);
      if (m && labels.env !== m[1]) return false;
    }
    return true;
  });
}

const CmdbGroupListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    hostGroups,
    addHostGroup,
    updateHostGroup,
    removeHostGroup,
    setActiveHostId,
  } = useOpsWorkflow();

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('全部类型');
  const [selectedId, setSelectedId] = useState<string>(hostGroups[0]?.id ?? '');

  // Create group modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<'动态规则分组' | '静态人工分组'>('动态规则分组');
  const [newEnvTag, setNewEnvTag] = useState('prod');
  const [newRoleTag, setNewRoleTag] = useState('');
  const [newOsTag, setNewOsTag] = useState('');
  const [newManualIps, setNewManualIps] = useState<string[]>([]);
  const [newDesc, setNewDesc] = useState('基于 CMDB 标签过滤条件持久化主机集合视图。');
  const [editGroup, setEditGroup] = useState<OpsHostGroupRecord | null>(null);
  const [deleteGroup, setDeleteGroup] = useState<OpsHostGroupRecord | null>(null);

  const groupsWithMatches = useMemo<GroupWithMatches[]>(
    () =>
      hostGroups.map((g) => ({
        id: g.id,
        group: g,
        matched: matchGroupHosts(g, hosts),
      })),
    [hostGroups, hosts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groupsWithMatches.filter(({ group }) => {
      const matchQ =
        !q ||
        group.name.toLowerCase().includes(q) ||
        group.ruleExpr.toLowerCase().includes(q) ||
        group.description.toLowerCase().includes(q);
      const matchKind = kindFilter === '全部类型' || group.kind === kindFilter;
      return matchQ && matchKind;
    });
  }, [groupsWithMatches, query, kindFilter]);

  const activeEntry =
    filtered.find((x) => x.group.id === selectedId) ??
    groupsWithMatches.find((x) => x.group.id === selectedId) ??
    filtered[0] ??
    groupsWithMatches[0];

  const coveredIpSet = useMemo(() => {
    const set = new Set<string>();
    groupsWithMatches.forEach(({ matched }) => matched.forEach((h) => set.add(h.ip)));
    return set;
  }, [groupsWithMatches]);

  const builtRuleExpr = useMemo(() => {
    if (newKind === '静态人工分组') {
      return `静态成员列表 (${newManualIps.length} 台)`;
    }
    const parts: string[] = [];
    if (newEnvTag) parts.push(`env="${newEnvTag}"`);
    if (newOsTag) parts.push(`os_family="${newOsTag}"`);
    if (newRoleTag) parts.push(`role="${newRoleTag}"`);
    return parts.length > 0 ? parts.join(' AND ') : 'env="*"';
  }, [newKind, newEnvTag, newOsTag, newRoleTag, newManualIps]);

  const previewHosts = useMemo(() => {
    if (newKind === '静态人工分组') {
      const s = new Set(newManualIps);
      return hosts.filter((h) => s.has(h.ip));
    }
    return hosts.filter((h) => {
      const l = h.labels ?? {};
      const envOk = !newEnvTag || l.env === newEnvTag;
      const osOk = !newOsTag || l.os_family === newOsTag;
      const roleOk = !newRoleTag || l.role === newRoleTag || h.role === newRoleTag;
      return envOk && osOk && roleOk;
    });
  }, [newKind, newEnvTag, newOsTag, newRoleTag, newManualIps, hosts]);

  const handleCreateGroup = () => {
    const created = addHostGroup({
      name: newName.trim() || `标签分组-${Date.now().toString().slice(-3)}`,
      kind: newKind,
      domain: '全平台',
      ruleExpr: builtRuleExpr,
      roleMatch: newRoleTag || undefined,
      manualIps: newKind === '静态人工分组' ? newManualIps : [],
      description: newDesc.trim(),
    });
    setSelectedId(created.id);
    setCreateOpen(false);
    setNewName('');
    onToast(
      `已创建资产分组「${created.name}」`,
      `分组标识 ${created.id} · 当前实时匹配 ${previewHosts.length} 台主机`,
    );
  };

  const columns: ColumnProps<GroupWithMatches>[] = [
    {
      title: '分组名称',
      dataIndex: 'id',
      width: 240,
      ellipsis: true,
      render: (_: unknown, record) => (
        <Tooltip content={`${record.group.name} (${record.group.id})`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-[var(--radius-md)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] grid place-items-center shrink-0">
              <IconApps />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-[var(--text-primary)] truncate">
                {record.group.name}
              </div>
              <div className="mono text-caption text-[var(--text-tertiary)] truncate">
                {record.group.id}
              </div>
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '分组模式',
      dataIndex: 'kind',
      width: 148,
      render: (_: unknown, record) => (
        <StatusBadge tone={record.group.kind === '动态规则分组' ? 'ok' : 'idle'}>
          {record.group.kind}
        </StatusBadge>
      ),
    },
    {
      title: '标签过滤条件',
      dataIndex: 'ruleExpr',
      width: 240,
      ellipsis: true,
      render: (_: unknown, record) => (
        <Tooltip content={record.group.ruleExpr}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {record.group.ruleExpr}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '实时成员数',
      dataIndex: 'matchedCount',
      width: 112,
      render: (_: unknown, record) => (
        <span className="whitespace-nowrap tabular font-medium text-[var(--brand-primary)]">
          {record.matched.length} 台
        </span>
      ),
    },
    {
      title: '说明',
      dataIndex: 'description',
      width: 240,
      ellipsis: true,
      render: (_: unknown, record) => (
        <Tooltip content={record.group.description}>
          <span className="block truncate text-body-sm text-[var(--text-secondary)]">
            {record.group.description}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 216,
      fixed: 'right',
      render: (_: unknown, record) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(record.group.id);
            }}
          >
            查看成员
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={(e) => {
              e.stopPropagation();
              setEditGroup({ ...record.group });
            }}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={(e) => {
              e.stopPropagation();
              setDeleteGroup(record.group);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 资产分组"
        title="主机分组与标签动态视图"
        description="基于主机标签过滤表达式或静态集合提供可复用的主机分组视图，仅暴露只读分组查询契约 (GroupRef)，不耦合具体部署流程"
        action="新建资产分组"
        onAction={() => {
          setNewManualIps(hosts.slice(0, 2).map((h) => h.ip));
          setCreateOpen(true);
        }}
        onSecondaryAction={(msg) => onToast(msg, '资产分组')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '资产分组总数',
            value: `${hostGroups.length} 个`,
            note: `动态规则组 ${hostGroups.filter((g) => g.kind === '动态规则分组').length} 个`,
          },
          {
            label: '分组命中主机',
            value: `${coveredIpSet.size} / ${hosts.length} 台`,
            tone: 'ok',
          },
          {
            label: '当前选中组成员',
            value: `${activeEntry?.matched.length ?? 0} 台`,
            note: activeEntry ? `GroupRef: ${activeEntry.group.id}` : '',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          activeEntry ? (
            <SideRailPanel
              title="分组定义与命中成员"
              extra={
                <StatusBadge tone={activeEntry.matched.length > 0 ? 'ok' : 'idle'}>
                  {activeEntry.matched.length} 台成员
                </StatusBadge>
              }
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-body font-semibold m-0 text-[var(--text-primary)] truncate">
                  {activeEntry.group.name}
                </h3>
                <code className="mono text-caption text-[var(--text-tertiary)] shrink-0">
                  {activeEntry.group.id}
                </code>
              </div>
              <p className="text-caption text-[var(--text-secondary)] m-0">
                {activeEntry.group.description}
              </p>

              <div>
                <span className="block text-caption font-medium text-[var(--text-tertiary)] mb-1">
                  标签过滤条件表达式
                </span>
                <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] mono text-caption break-all">
                  {activeEntry.group.ruleExpr}
                </div>
              </div>

              <div>
                <span className="block text-caption font-medium text-[var(--text-tertiary)] mb-1.5">
                  实时计算成员列表 ({activeEntry.matched.length})
                </span>
                {activeEntry.matched.length === 0 ? (
                  <div className="p-3 rounded-[var(--radius-md)] border border-dashed border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                    当前暂无主机命中此标签条件。
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto">
                    {activeEntry.matched.map((h) => (
                      <div
                        role="button"
                        tabIndex={0}
                        key={h.ip}
                        onClick={() => {
                          setActiveHostId(h.id);
                          onView('cmdbHostDetail');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveHostId(h.id);
                            onView('cmdbHostDetail');
                          }
                        }}
                        className="px-2.5 py-2 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] hover:border-[var(--brand-primary)] flex items-center justify-between gap-2 text-left text-caption cursor-pointer transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-medium truncate text-[var(--text-primary)]">
                            {h.name}
                          </div>
                          <div className="text-caption text-[var(--text-tertiary)] truncate">
                            <span className="mono">{h.ip}</span> · {h.os}
                          </div>
                        </div>
                        <StatusBadge tone={h.tone}>{h.status}</StatusBadge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <Button
                long
                size="small"
                icon={<IconCopy />}
                onClick={() =>
                  onToast(
                    '已复制分组引用标识 (GroupRef)',
                    `${activeEntry.group.id} (${activeEntry.group.name})，可供下游子系统通过只读契约按需引用`,
                  )
                }
              >
                复制只读分组引用 ID ({activeEntry.group.id})
              </Button>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder="搜索分组名称或标签过滤条件表达式"
          onKeywordChange={setQuery}
          inlineFilters={
            <Select
              style={{ width: 160 }}
              value={kindFilter}
              onChange={(val) => setKindFilter(val)}
              options={[
                { label: '全部类型', value: '全部类型' },
                { label: '动态规则分组', value: '动态规则分组' },
                { label: '静态人工分组', value: '静态人工分组' },
              ]}
            />
          }
          hasActiveFilters={Boolean(query.trim() || kindFilter !== '全部类型')}
          onClearAll={() => {
            setQuery('');
            setKindFilter('全部类型');
          }}
        />

        <Card className="page-panel">
          <AppTable<GroupWithMatches>
            rowKey="id"
            columns={columns}
            data={filtered}
            emptyText="暂无匹配的资产分组"
            scroll={{ x: 'max-content' }}
            pagination={false}
            rowClassName={(record) =>
              activeEntry?.group.id === record.group.id ? 'arco-table-tr-hover' : ''
            }
            onRow={(record) => ({
              onClick: () => setSelectedId(record.group.id),
              style: { cursor: 'pointer' },
            })}
          />
        </Card>
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="md"
        title="新建 CMDB 主机分组"
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleCreateGroup}
            submitText={`保存分组（命中 ${previewHosts.length} 台）`}
          />
        }
      >
        <Form layout="vertical">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Form.Item label="分组名称" required>
              <Input
                value={newName}
                onChange={setNewName}
                placeholder="例如：生产环境 Ubuntu 节点组"
              />
            </Form.Item>
            <Form.Item label="分组模式" required>
              <Select
                value={newKind}
                onChange={(val) => setNewKind(val as '动态规则分组' | '静态人工分组')}
                options={[
                  { label: '动态规则分组（按主机标签表达式）', value: '动态规则分组' },
                  { label: '静态人工勾选分组', value: '静态人工分组' },
                ]}
              />
            </Form.Item>
          </div>

          {newKind === '动态规则分组' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Form.Item label="标签 env">
                <Select
                  value={newEnvTag}
                  onChange={setNewEnvTag}
                  options={[
                    { label: '不限', value: '' },
                    { label: 'prod', value: 'prod' },
                    { label: 'test', value: 'test' },
                    { label: 'common', value: 'common' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="标签 os_family">
                <Select
                  value={newOsTag}
                  onChange={setNewOsTag}
                  options={[
                    { label: '不限', value: '' },
                    { label: 'rocky-9', value: 'rocky-9' },
                    { label: 'ubuntu-24', value: 'ubuntu-24' },
                    { label: 'debian-12', value: 'debian-12' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="标签 role">
                <Select
                  value={newRoleTag}
                  onChange={setNewRoleTag}
                  options={[
                    { label: '不限', value: '' },
                    { label: 'gateway', value: 'gateway' },
                    { label: 'api', value: 'api' },
                    { label: 'cache', value: 'cache' },
                    { label: 'db', value: 'db' },
                    { label: 'compute', value: 'compute' },
                  ]}
                />
              </Form.Item>
            </div>
          ) : (
            <Form.Item label="选择静态成员主机">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[180px] overflow-y-auto p-2.5 rounded-[var(--radius-md)] border border-[var(--panel-border)]">
                {hosts.map((h) => (
                  <Checkbox
                    key={h.ip}
                    checked={newManualIps.includes(h.ip)}
                    onChange={() =>
                      setNewManualIps((prev) =>
                        prev.includes(h.ip) ? prev.filter((x) => x !== h.ip) : [...prev, h.ip],
                      )
                    }
                  >
                    <span className="text-caption">
                      {h.name} (<span className="mono">{h.ip}</span>)
                    </span>
                  </Checkbox>
                ))}
              </div>
            </Form.Item>
          )}

          <Form.Item label="分组说明">
            <Input value={newDesc} onChange={setNewDesc} />
          </Form.Item>

          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-caption flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <IconStorage className="text-[var(--brand-primary)]" />
              <span>
                实时预览命中：<strong className="ml-0.5 tabular">{previewHosts.length} 台</strong>
              </span>
            </span>
            <code className="mono text-caption text-[var(--text-secondary)]">
              {builtRuleExpr}
            </code>
          </div>
        </Form>
      </AppModal>

      <AppModal
        visible={editGroup !== null}
        size="md"
        title={editGroup ? `编辑资产分组 · ${editGroup.id}` : '编辑资产分组'}
        onCancel={() => setEditGroup(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditGroup(null)}
            onSubmit={() => {
              if (!editGroup) return;
              updateHostGroup(editGroup.id, {
                name: editGroup.name.trim() || editGroup.id,
                kind: editGroup.kind,
                ruleExpr: editGroup.ruleExpr.trim() || 'env="*"',
                description: editGroup.description.trim(),
              });
              onToast('分组已更新', `已保存「${editGroup.name}」的分组配置`);
              setEditGroup(null);
            }}
            submitText="保存修改"
          />
        }
      >
        {editGroup && (
          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item label="分组名称" required>
                <Input
                  value={editGroup.name}
                  onChange={(val) => setEditGroup({ ...editGroup, name: val })}
                />
              </Form.Item>
              <Form.Item label="分组模式">
                <Select
                  value={editGroup.kind}
                  onChange={(val) =>
                    setEditGroup({
                      ...editGroup,
                      kind: val as '动态规则分组' | '静态人工分组',
                    })
                  }
                  options={[
                    { label: '动态规则分组', value: '动态规则分组' },
                    { label: '静态人工分组', value: '静态人工分组' },
                  ]}
                />
              </Form.Item>
            </div>
            <Form.Item label="标签过滤条件表达式" required>
              <Input
                className="mono"
                value={editGroup.ruleExpr}
                onChange={(val) => setEditGroup({ ...editGroup, ruleExpr: val })}
              />
            </Form.Item>
            <Form.Item label="分组说明">
              <Input
                value={editGroup.description}
                onChange={(val) => setEditGroup({ ...editGroup, description: val })}
              />
            </Form.Item>
          </Form>
        )}
      </AppModal>

      <AppModal
        visible={deleteGroup !== null}
        size="sm"
        title="确认删除资产分组"
        onCancel={() => setDeleteGroup(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteGroup(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteGroup) return;
                removeHostGroup(deleteGroup.id);
                onToast('已删除资产分组', `分组「${deleteGroup.name}」已移除，不影响主机资产本身`);
                setDeleteGroup(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteGroup ? (
            <p className="text-body font-medium text-[var(--text-primary)] m-0">
              即将删除分组「{deleteGroup.name} (<span className="mono">{deleteGroup.id}</span>)」
            </p>
          ) : null}
          <p className="text-body-sm text-[var(--text-secondary)] m-0">
            删除资产分组仅移除分组视图定义，不会删除分组下匹配的 CMDB 主机资产。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default CmdbGroupListPage;
