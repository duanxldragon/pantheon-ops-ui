import React, { useState } from 'react';
import { Edit3, Plus, Search, Shield, Trash2 } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../../components';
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

const K8sAccessPage: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [roles, setRoles] = useState<RoleDef[]>([
    { name: '集群只读', users: 18, desc: '仅允许查看命名空间与工作负载状态', perms: [['Deployment', '✓', '—', '—', '—', '查看 YAML'], ['Pod', '✓', '—', '—', '—', '查看日志'], ['Secret', '—', '—', '—', '—', '禁止访问']] },
    { name: '命名空间运维', users: 12, desc: '可管理指定命名空间内的全量资源', perms: [['Deployment', '✓', '✓', '✓', '✓', '扩缩容、回滚'], ['Pod', '✓', '—', '—', '✓', '日志、Exec'], ['Secret', '✓', '✓', '✓', '—', '仅元数据']] },
    { name: '发布操作员', users: 8, desc: '可在授权命名空间管理工作负载，不可修改集群级资源', perms: [['Deployment', '✓', '✓', '✓', '—', '扩缩容、重启'], ['Pod', '✓', '—', '—', '✓', '日志、Exec'], ['Service', '✓', '✓', '✓', '—', '—'], ['Secret', '仅元数据', '—', '—', '—', '—'], ['ClusterRole', '—', '—', '—', '—', '—']] },
    { name: '安全审计员', users: 4, desc: '只读审计集群 RBAC 变更与事件流', perms: [['ClusterRole', '✓', '—', '—', '—', '审计导出'], ['AuditEvent', '✓', '—', '—', '—', '全量检索']] },
  ]);

  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('发布操作员');
  const [grantOpen, setGrantOpen] = useState(false);
  const [editPermsOpen, setEditPermsOpen] = useState(false);
  const [draftPerms, setDraftPerms] = useState<string[][]>([]);
  const [bindings, setBindings] = useState([
    { id: 'rb-1', subject: '张伟 (订单研发组)', role: '发布操作员', scope: `${activeCluster.name} / ${activeCluster.namespaces[0]?.name ?? 'order-prod'}`, ttl: '永久有效（常规成员）' },
    { id: 'rb-2', subject: '李明 (支付平台组)', role: '命名空间运维', scope: `${activeCluster.name} / payment-prod`, ttl: '永久有效（常规成员）' },
    { id: 'rb-3', subject: '周楠 (审计组)', role: '安全审计员', scope: `${activeCluster.name} / 全部命名空间`, ttl: '30 天（项目协作者）' },
  ]);
  const [editBindingTarget, setEditBindingTarget] = useState<(typeof bindings)[number] | null>(null);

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

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 访问控制`}
        title="集群访问与权限范围"
        description="以主体、角色和资源范围解释谁能对哪个集群执行什么操作"
        action="授予访问"
        onAction={() => setGrantOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `访问控制 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <LegacyPageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">主体与角色</div>
            <label className="inline-search-box mb-3">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索用户或角色"
              />
            </label>
            {roles
              .filter((r) => !query.trim() || r.name.includes(query.trim()))
              .map((r) => (
                <button
                  type="button"
                  key={r.name}
                  className={`sidebar-list-btn ${active.name === r.name ? 'active' : ''}`}
                  onClick={() => setSelectedRole(r.name)}
                >
                  <Shield size={14} />
                  <span>{r.name}</span>
                  <b>{r.users}</b>
                </button>
              ))}
          </aside>
        }
        rightRail={
          <LegacySideRailPanel title="权限来源链路">
            <div className="flex items-center gap-3 mb-4">
              <span className="avatar">张</span>
              <div>
                <strong className="block text-[14px]">张伟</strong>
                <small className="text-[12px] text-[var(--text-secondary)]">订单研发组</small>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 text-[13px]">
              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">用户：张伟</div>
              <div className="text-center text-[var(--text-muted)]">↓</div>
              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">用户组：订单研发组</div>
              <div className="text-center text-[var(--text-muted)]">↓</div>
              <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">角色：{active.name}</div>
              <div className="text-center text-[var(--text-muted)]">↓</div>
              <div className="p-2.5 rounded-lg bg-[var(--primary-soft)] border border-[#c7d9ff] text-[#155eef] font-medium">
                范围：{activeCluster.name} / {primaryNs}
              </div>
            </div>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>{active.name}</strong>
              <small>{activeCluster.name} · {active.desc}</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={openPermEditor}
            >
              编辑权限
            </button>
          </div>

          <div className="p-3 border-b border-[var(--border-subtle)] flex items-center gap-2 flex-wrap text-[13px]">
            <span className="text-[var(--text-secondary)]">当前集群授权范围：</span>
            {activeCluster.namespaces.map((ns) => (
              <StatusBadge key={ns.name} tone="run">
                {activeCluster.name} / {ns.name}
              </StatusBadge>
            ))}
          </div>

          <LegacyAppTable>
            <thead>
              <tr>
                <th>资源</th>
                <th>查看</th>
                <th>创建</th>
                <th>更新</th>
                <th>删除</th>
                <th>特殊操作</th>
              </tr>
            </thead>
            <tbody>
              {active.perms.map((row) => (
                <tr key={row[0]}>
                  <td className="font-semibold text-[var(--text-primary)]">{row[0]}</td>
                  {row.slice(1).map((cell, i) => (
                    <td
                      key={i}
                      className={
                        cell === '✓'
                          ? 'text-[#067647] font-bold'
                          : cell === '—'
                            ? 'text-[var(--text-muted)]'
                            : ''
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>

          <div className="card-head border-t border-[var(--border-subtle)]">
            <div className="card-head-title">
              <strong>当前集群授权绑定台账 (RoleBindings · {bindings.length})</strong>
              <small>支持新增授权、调整绑定角色/有效期与回收访问权限</small>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setGrantOpen(true)}>
              <Plus size={13} />
              <span>新增授权绑定</span>
            </button>
          </div>
          <LegacyAppTable>
            <thead>
              <tr>
                <th>授权主体</th>
                <th>绑定角色</th>
                <th>集群 / 命名空间范围</th>
                <th>授权有效期</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {bindings.map((b) => (
                <tr key={b.id}>
                  <td className="font-semibold">{b.subject}</td>
                  <td>
                    <StatusBadge tone="run">{b.role}</StatusBadge>
                  </td>
                  <td className="mono text-[12px]">{b.scope}</td>
                  <td>{b.ttl}</td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditBindingTarget({ ...b })}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={() => {
                          setBindings((prev) => prev.filter((item) => item.id !== b.id));
                          onToast('已回收集群访问授权', `${b.subject} · ${b.scope}`);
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

      <ResourceFormModal
        visible={grantOpen}
        title={`授予集群访问权限 · ${activeCluster.name}`}
        subtitle="基于最小权限原则绑定主体、角色与命名空间边界"
        submitLabel="授予权限"
        fields={[
          { name: 'subject', label: '授权主体（用户 / 用户组）', required: true, placeholder: '例如：李明 / 支付平台组' },
          { name: 'role', label: '绑定角色模板', type: 'select', options: roles.map((r) => r.name), required: true },
          { name: 'scope', label: '目标集群与命名空间', type: 'select', options: scopeOptions, required: true },
          { name: 'ttl', label: '授权有效期', type: 'select', options: ['永久有效（常规成员）', '30 天（项目协作者）', '24 小时（紧急值班）'], required: true },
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
          { name: 'role', label: '绑定角色模板', type: 'select', options: roles.map((r) => r.name), defaultValue: editBindingTarget?.role ?? roles[0].name, required: true },
          { name: 'scope', label: '目标集群与命名空间', type: 'select', options: scopeOptions, defaultValue: editBindingTarget?.scope ?? scopeOptions[0], required: true },
          { name: 'ttl', label: '授权有效期', type: 'select', options: ['永久有效（常规成员）', '30 天（项目协作者）', '24 小时（紧急值班）'], defaultValue: editBindingTarget?.ttl ?? '永久有效（常规成员）', required: true },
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

      <LegacyAppModal
        visible={editPermsOpen}
        size="lg"
        title={`编辑角色权限矩阵 · ${active.name}`}
        subtitle="点击单元格切换对应操作权限，保存后将进入 RBAC 审计轨迹"
        onCancel={() => setEditPermsOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditPermsOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setRoles((prev) =>
                  prev.map((r) => (r.name === active.name ? { ...r, perms: draftPerms } : r)),
                );
                setEditPermsOpen(false);
                onToast(`已更新角色「${active.name}」权限矩阵`, '权限策略已同步下发至集群 RoleBinding');
              }}
            >
              保存权限矩阵
            </button>
          </>
        }
      >
        <LegacyAppTable>
          <thead>
            <tr>
              <th>资源类型</th>
              <th>查看</th>
              <th>创建</th>
              <th>更新</th>
              <th>删除</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            {draftPerms.map((row, rowIdx) => (
              <tr key={row[0]}>
                <td className="font-semibold">{row[0]}</td>
                {[1, 2, 3, 4].map((colIdx) => (
                  <td key={colIdx}>
                    <button
                      type="button"
                      className={`btn btn-sm ${row[colIdx] === '✓' ? 'btn-primary' : ''}`}
                      onClick={() => toggleDraftCell(rowIdx, colIdx)}
                    >
                      {row[colIdx]}
                    </button>
                  </td>
                ))}
                <td className="text-[12px] text-[var(--text-secondary)]">{row[5]}</td>
              </tr>
            ))}
          </tbody>
        </LegacyAppTable>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default K8sAccessPage;
