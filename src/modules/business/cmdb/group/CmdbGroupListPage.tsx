import React, { useMemo, useState } from 'react';
import {
  FolderUp,
  Layers,
  Package,
  Play,
  Plus,
  Server,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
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
  return hosts.filter((h) => {
    const domainOk = grp.domain === '全平台' || h.domain === grp.domain;
    const batchOk = !grp.batchMatch || (h.batchGroup ?? '') === grp.batchMatch;
    const roleOk = !grp.roleMatch || h.role === grp.roleMatch;
    return domainOk && batchOk && roleOk;
  });
}

const CmdbGroupListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, hostGroups, addHostGroup, setWorkflowTargetIps } = useOpsWorkflow();

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('全部类型');
  const [selectedId, setSelectedId] = useState<string>(hostGroups[0]?.id ?? '');

  // Create group modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<OpsHostGroupRecord['kind']>('发布批次分组');
  const [newDomain, setNewDomain] = useState('订单中心');
  const [newBatch, setNewBatch] = useState('第 1 批 · 灰度先行');
  const [newRole, setNewRole] = useState('');
  const [newManualIps, setNewManualIps] = useState<string[]>([]);
  const [newDesc, setNewDesc] = useState('用于组件分批灰度安装与滚动升级范围控制。');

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
        group.domain.toLowerCase().includes(q) ||
        group.ruleExpr.toLowerCase().includes(q);
      const matchK = kindFilter === '全部类型' || group.kind === kindFilter;
      return matchQ && matchK;
    });
  }, [groupsWithMatches, query, kindFilter]);

  const activeEntry =
    filtered.find((x) => x.group.id === selectedId) ??
    groupsWithMatches.find((x) => x.group.id === selectedId) ??
    filtered[0] ??
    groupsWithMatches[0];

  const coveredIpSet = useMemo(() => {
    const s = new Set<string>();
    groupsWithMatches.forEach(({ matched }) => matched.forEach((h) => s.add(h.ip)));
    return s;
  }, [groupsWithMatches]);

  const previewHosts = useMemo(() => {
    const draft: OpsHostGroupRecord = {
      id: 'draft',
      name: newName,
      kind: newKind,
      domain: newDomain,
      ruleExpr: '',
      batchMatch: newKind === '发布批次分组' ? newBatch : undefined,
      roleMatch: newKind === '动态规则分组' && newRole ? newRole : undefined,
      manualIps: newManualIps,
      description: newDesc,
    };
    return matchGroupHosts(draft, hosts);
  }, [newName, newKind, newDomain, newBatch, newRole, newManualIps, newDesc, hosts]);

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      onToast('请填写资产分组名称', '例如：支付中心 · 第 1 批灰度组');
      return;
    }
    const ruleExpr =
      newKind === '静态人工分组'
        ? `手动勾选 ${newManualIps.length} 台主机`
        : newKind === '发布批次分组'
          ? `domain="${newDomain}" AND batch="${newBatch}"`
          : `domain="${newDomain}"${newRole ? ` AND role="${newRole}"` : ''}`;

    const created = addHostGroup({
      name: newName.trim(),
      kind: newKind,
      domain: newDomain,
      ruleExpr,
      batchMatch: newKind === '发布批次分组' ? newBatch : undefined,
      roleMatch: newKind === '动态规则分组' && newRole ? newRole : undefined,
      manualIps: newManualIps,
      description: newDesc.trim() || '自定义主机资产与部署批次分组',
    });
    setSelectedId(created.id);
    setNewName('');
    setCreateOpen(false);
    onToast(
      `已创建资产分组「${created.name}」`,
      `实时匹配 ${previewHosts.length} 台 CMDB 主机，可直接用于分批安装组件`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 资产分组（动态规则与发布分批边界）"
        title="主机分组与发布批次编排"
        description="按业务域、发布批次（第 1 批灰度 / 第 2 批主力）或节点角色自动聚合 CMDB 主机，为下游组件分批安装、配置分发和监控策略提供稳定目标集"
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
            note: `含发布批次组 ${hostGroups.filter((g) => g.kind === '发布批次分组').length} 个`,
          },
          {
            label: '已纳管入组主机',
            value: `${coveredIpSet.size} / ${hosts.length} 台`,
            note: `分组覆盖率 ${Math.round((coveredIpSet.size / Math.max(1, hosts.length)) * 100)}%`,
            tone: 'ok',
          },
          {
            label: '未入组/空闲池机器',
            value: `${Math.max(0, hosts.length - coveredIpSet.size)} 台`,
            note: '在业务域分批划转后自动进入对应批次组',
            tone: hosts.length - coveredIpSet.size > 0 ? 'warn' : 'ok',
          },
          {
            label: '当前选中组主机',
            value: `${activeEntry?.matched.length ?? 0} 台`,
            note: '支持一键整组安装软件组件或采集器',
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          activeEntry ? (
            <SideRailPanel
              title="组内实时匹配主机"
              extra={
                <StatusBadge tone={activeEntry.matched.length > 0 ? 'ok' : 'warn'}>
                  {activeEntry.matched.length} 台命中
                </StatusBadge>
              }
            >
              <h3 className="text-[15px] font-bold mb-1">{activeEntry.group.name}</h3>
              <p className="text-[12px] text-[var(--text-secondary)] mt-0 mb-3">
                {activeEntry.group.description}
              </p>

              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] mono text-[11.5px] mb-3">
                {activeEntry.group.ruleExpr}
              </div>

              <span className="section-micro-label">
                组内主机清单 ({activeEntry.matched.length})
              </span>
              {activeEntry.matched.length === 0 ? (
                <div className="p-3 rounded-lg border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前暂无主机命中此分组规则；可在「业务域 → 资源归属」将主机分批划入。
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-[210px] overflow-y-auto">
                  {activeEntry.matched.map((h) => (
                    <div
                      key={h.ip}
                      className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] flex items-center justify-between text-[12px]"
                    >
                      <div className="min-w-0">
                        <strong className="block mono truncate">{h.name}</strong>
                        <small className="text-[11px] text-[var(--text-muted)]">
                          {h.ip} · 已装 {(h.installedComponents ?? []).length} 个组件
                        </small>
                      </div>
                      <StatusBadge
                        tone={h.monitoringStatus === '采集中' ? 'ok' : 'warn'}
                      >
                        {h.monitoringStatus ?? '未装采集器'}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  disabled={activeEntry.matched.length === 0}
                  onClick={() => {
                    setWorkflowTargetIps(activeEntry.matched.map((h) => h.ip));
                    onView('components');
                  }}
                >
                  <Package size={14} />
                  <span>对此分组批量安装组件 / 采集器</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={activeEntry.matched.length === 0}
                    onClick={() => {
                      setWorkflowTargetIps(activeEntry.matched.map((h) => h.ip));
                      onView('adhoc');
                    }}
                  >
                    <Play size={13} />
                    <span>整组跑命令</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={activeEntry.matched.length === 0}
                    onClick={() => {
                      setWorkflowTargetIps(activeEntry.matched.map((h) => h.ip));
                      onView('filedist');
                    }}
                  >
                    <FolderUp size={13} />
                    <span>整组分发配置</span>
                  </button>
                </div>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索分组名称、所属业务域或匹配表达式"
            filterOptions={['全部类型', '发布批次分组', '动态规则分组', '静态人工分组']}
            filterValue={kindFilter}
            onFilterChange={setKindFilter}
            onReset={() => {
              setQuery('');
              setKindFilter('全部类型');
            }}
          />

          <AppTable>
            <thead>
              <tr>
                <th>分组名称</th>
                <th>分组类型</th>
                <th>所属业务域</th>
                <th>动态匹配规则</th>
                <th>实时命中主机</th>
                <th className="text-right">下游联动操作</th>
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
                      <strong>{group.name}</strong>
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      tone={group.kind === '发布批次分组' ? 'run' : 'ok'}
                    >
                      {group.kind}
                    </StatusBadge>
                  </td>
                  <td>{group.domain}</td>
                  <td className="mono text-[12px] text-[var(--text-secondary)]">
                    {group.ruleExpr}
                  </td>
                  <td className="tabular font-semibold text-[var(--primary)]">
                    {matched.length} 台
                  </td>
                  <td className="text-right">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={matched.length === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setWorkflowTargetIps(matched.map((h) => h.ip));
                          onView('components');
                        }}
                      >
                        按组部署组件
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={matched.length === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setWorkflowTargetIps(matched.map((h) => h.ip));
                          onView('adhoc');
                        }}
                      >
                        跑巡检
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="md"
        title="新建主机资产与发布批次分组"
        subtitle="创建后自动根据规则实时聚合 CMDB 主机，可直接作为组件安装与灰度部署的目标批次"
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="create-cmdb-group-form" className="btn btn-primary">
              保存分组（预计命中 {previewHosts.length} 台）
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
                placeholder="例如：会员中心 · 第 1 批灰度组"
              />
            </label>
            <label className="form-field m-0">
              <span>分组模式 *</span>
              <select
                value={newKind}
                onChange={(e) =>
                  setNewKind(e.target.value as OpsHostGroupRecord['kind'])
                }
              >
                <option value="发布批次分组">发布批次分组（按业务域+批次）</option>
                <option value="动态规则分组">动态规则分组（按业务域+角色）</option>
                <option value="静态人工分组">静态人工勾选分组</option>
              </select>
            </label>
          </div>

          {newKind !== '静态人工分组' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>所属业务域</span>
                <select value={newDomain} onChange={(e) => setNewDomain(e.target.value)}>
                  <option value="订单中心">订单中心</option>
                  <option value="会员中心">会员中心</option>
                  <option value="商品中心">商品中心</option>
                  <option value="全平台">全平台跨域</option>
                </select>
              </label>
              {newKind === '发布批次分组' ? (
                <label className="form-field m-0">
                  <span>匹配发布批次标签</span>
                  <select value={newBatch} onChange={(e) => setNewBatch(e.target.value)}>
                    <option value="第 1 批 · 灰度先行">第 1 批 · 灰度先行</option>
                    <option value="第 2 批 · 生产主力">第 2 批 · 生产主力</option>
                    <option value="第 3 批 · 灾备保底">第 3 批 · 灾备保底</option>
                  </select>
                </label>
              ) : (
                <label className="form-field m-0">
                  <span>匹配角色 (选填)</span>
                  <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                    <option value="">不限角色</option>
                    <option value="api">api</option>
                    <option value="worker">worker</option>
                    <option value="web">web</option>
                    <option value="db">db</option>
                  </select>
                </label>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[180px] overflow-y-auto p-2 rounded-lg border border-[var(--border)]">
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
            <span>分组职责说明</span>
            <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
          </label>

          <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[12px] flex items-center gap-2">
            <Server size={14} className="text-[var(--primary)]" />
            <span>
              实时预览命中主机：
              <strong className="ml-1">{previewHosts.length} 台</strong>
              {previewHosts.length > 0 && (
                <span className="mono ml-1 text-[var(--text-muted)]">
                  ({previewHosts.slice(0, 4).map((h) => h.name).join(', ')})
                </span>
              )}
            </span>
          </div>
        </form>
      </AppModal>
    </PageContainer>
  );
};

export default CmdbGroupListPage;
