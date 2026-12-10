import React, { useMemo, useState } from 'react';
import { Copy, Edit3, Layers, Plus, Server, Trash2 } from 'lucide-react';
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
  type OpsHostAsset,
  type OpsHostGroupRecord,
} from '../../shared';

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
      return (labels.os_family === 'rocky-9' || h.os.toLowerCase().includes('rocky')) &&
        (!expr.includes('env="prod"') || labels.env === 'prod');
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

  const groupsWithMatches = useMemo(
    () =>
      hostGroups.map((g) => ({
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

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <LegacyPageContainer>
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

      <LegacyPageSplitLayout
        rightRail={
          activeEntry ? (
            <LegacySideRailPanel
              title="分组定义与命中成员"
              extra={
                <StatusBadge tone={activeEntry.matched.length > 0 ? 'ok' : 'idle'}>
                  {activeEntry.matched.length} 台成员
                </StatusBadge>
              }
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-[15px] font-bold m-0">{activeEntry.group.name}</h3>
                <code className="mono text-[11px] text-[var(--text-muted)]">
                  {activeEntry.group.id}
                </code>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] mt-0 mb-3">
                {activeEntry.group.description}
              </p>

              <span className="section-micro-label">标签过滤条件表达式</span>
              <div className="p-2.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-subtle)] mono text-[12px] mb-3">
                {activeEntry.group.ruleExpr}
              </div>

              <span className="section-micro-label">
                实时计算成员列表 ({activeEntry.matched.length})
              </span>
              {activeEntry.matched.length === 0 ? (
                <div className="p-3 rounded border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前暂无主机命中此标签条件。
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto">
                  {activeEntry.matched.map((h) => (
                    <button
                      type="button"
                      key={h.ip}
                      onClick={() => {
                        setActiveHostId(h.id);
                        onView('cmdbHostDetail');
                      }}
                      className="px-2.5 py-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] hover:border-[var(--primary)] flex items-center justify-between text-left text-[12px] transition-colors"
                    >
                      <div className="min-w-0">
                        <strong className="block mono truncate text-[var(--text-primary)]">
                          {h.name}
                        </strong>
                        <small className="text-[11px] text-[var(--text-muted)] mono">
                          {h.ip} · {h.os}
                        </small>
                      </div>
                      <StatusBadge tone={h.tone}>{h.status}</StatusBadge>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="btn btn-sm btn-wide mt-3"
                onClick={() =>
                  onToast(
                    '已复制分组引用标识 (GroupRef)',
                    `${activeEntry.group.id} (${activeEntry.group.name})，可供下游子系统通过只读契约按需引用`,
                  )
                }
              >
                <Copy size={13} />
                <span>复制只读分组引用 ID ({activeEntry.group.id})</span>
              </button>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索分组名称或标签过滤条件表达式"
            filterOptions={['全部类型', '动态规则分组', '静态人工分组']}
            filterValue={kindFilter}
            onFilterChange={setKindFilter}
            onReset={() => {
              setQuery('');
              setKindFilter('全部类型');
            }}
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>分组名称</th>
                <th>分组模式</th>
                <th>标签过滤条件</th>
                <th>实时成员数</th>
                <th>说明</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ group, matched }) => (
                <tr
                  key={group.id}
                  className={activeEntry?.group.id === group.id ? 'selected' : ''}
                  onClick={() => setSelectedId(group.id)}
                >
                  <td>
                    <div className="cell-primary">
                      <span className="record-badge-icon">
                        <Layers size={14} />
                      </span>
                      <div>
                        <strong>{group.name}</strong>
                        <small className="block mono text-[11px] text-[var(--text-muted)]">
                          {group.id}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      tone={group.kind === '动态规则分组' ? 'ok' : 'idle'}
                    >
                      {group.kind}
                    </StatusBadge>
                  </td>
                  <td className="mono text-[12px] text-[var(--text-secondary)]">
                    {group.ruleExpr}
                  </td>
                  <td className="tabular font-semibold text-[var(--primary)]">
                    {matched.length} 台
                  </td>
                  <td className="text-[12px] text-[var(--text-secondary)] max-w-[240px] truncate">
                    {group.description}
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(group.id);
                        }}
                      >
                        查看成员
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditGroup({ ...group });
                        }}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteGroup(group);
                        }}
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
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={createOpen}
        size="md"
        title="新建 CMDB 主机分组"
        subtitle="持久化标签过滤条件表达式，成员列表根据主机当前标签实时计算"
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="create-cmdb-group-form" className="btn btn-primary">
              保存分组（命中 {previewHosts.length} 台）
            </button>
          </>
        }
      >
        <form id="create-cmdb-group-form" onSubmit={handleCreateGroup} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>分组名称 *</span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：生产环境 Ubuntu 节点组"
              />
            </label>
            <label className="form-field m-0">
              <span>分组模式 *</span>
              <select
                value={newKind}
                onChange={(e) =>
                  setNewKind(e.target.value as '动态规则分组' | '静态人工分组')
                }
              >
                <option value="动态规则分组">动态规则分组（按主机标签表达式）</option>
                <option value="静态人工分组">静态人工勾选分组</option>
              </select>
            </label>
          </div>

          {newKind === '动态规则分组' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="form-field m-0">
                <span>标签 env</span>
                <select value={newEnvTag} onChange={(e) => setNewEnvTag(e.target.value)}>
                  <option value="">不限</option>
                  <option value="prod">prod</option>
                  <option value="test">test</option>
                  <option value="common">common</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>标签 os_family</span>
                <select value={newOsTag} onChange={(e) => setNewOsTag(e.target.value)}>
                  <option value="">不限</option>
                  <option value="rocky-9">rocky-9</option>
                  <option value="ubuntu-24">ubuntu-24</option>
                  <option value="debian-12">debian-12</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>标签 role</span>
                <select value={newRoleTag} onChange={(e) => setNewRoleTag(e.target.value)}>
                  <option value="">不限</option>
                  <option value="gateway">gateway</option>
                  <option value="api">api</option>
                  <option value="cache">cache</option>
                  <option value="db">db</option>
                  <option value="compute">compute</option>
                </select>
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[180px] overflow-y-auto p-2 rounded border border-[var(--border)]">
              {hosts.map((h) => (
                <label key={h.ip} className="flex items-center gap-2 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newManualIps.includes(h.ip)}
                    onChange={() =>
                      setNewManualIps((prev) =>
                        prev.includes(h.ip) ? prev.filter((x) => x !== h.ip) : [...prev, h.ip],
                      )
                    }
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span className="mono truncate">
                    {h.name} ({h.ip})
                  </span>
                </label>
              ))}
            </div>
          )}

          <label className="form-field m-0">
            <span>分组说明</span>
            <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
          </label>

          <div className="p-2.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[12px] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Server size={14} className="text-[var(--primary)]" />
              <span>
                实时预览命中：<strong className="ml-0.5">{previewHosts.length} 台</strong>
              </span>
            </span>
            <code className="mono text-[12px] text-[var(--text-secondary)]">
              {builtRuleExpr}
            </code>
          </div>
        </form>
      </LegacyAppModal>

      <LegacyAppModal
        visible={editGroup !== null}
        size="md"
        title="编辑资产分组"
        subtitle={editGroup ? `分组 ID：${editGroup.id}` : ''}
        onCancel={() => setEditGroup(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditGroup(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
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
            >
              保存修改
            </button>
          </>
        }
      >
        {editGroup && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>分组名称 *</span>
                <input
                  value={editGroup.name}
                  onChange={(e) => setEditGroup({ ...editGroup, name: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>分组模式</span>
                <select
                  value={editGroup.kind}
                  onChange={(e) =>
                    setEditGroup({
                      ...editGroup,
                      kind: e.target.value as '动态规则分组' | '静态人工分组',
                    })
                  }
                >
                  <option value="动态规则分组">动态规则分组</option>
                  <option value="静态人工分组">静态人工分组</option>
                </select>
              </label>
            </div>
            <label className="form-field m-0">
              <span>标签过滤条件表达式 *</span>
              <input
                className="mono"
                value={editGroup.ruleExpr}
                onChange={(e) => setEditGroup({ ...editGroup, ruleExpr: e.target.value })}
              />
            </label>
            <label className="form-field m-0">
              <span>分组说明</span>
              <input
                value={editGroup.description}
                onChange={(e) => setEditGroup({ ...editGroup, description: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>

      <LegacyAppModal
        visible={deleteGroup !== null}
        size="sm"
        title="确认删除资产分组"
        subtitle={deleteGroup ? `即将删除分组「${deleteGroup.name} (${deleteGroup.id})」` : ''}
        onCancel={() => setDeleteGroup(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteGroup(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteGroup) return;
                removeHostGroup(deleteGroup.id);
                onToast('已删除资产分组', `分组「${deleteGroup.name}」已移除，不影响主机资产本身`);
                setDeleteGroup(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除资产分组仅移除分组视图定义，不会删除分组下匹配的 CMDB 主机资产。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default CmdbGroupListPage;
