import React, { useMemo, useState } from 'react';
import {
  Activity,
  Copy,
  Database,
  Edit3,
  FolderUp,
  Play,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageEmpty,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type DatabaseEngineKind,
  type OpsDatabaseInstanceRecord,
} from '../shared';

export interface DatabaseInstanceWorkbenchProps {
  engine: DatabaseEngineKind;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const DatabaseInstanceWorkbench: React.FC<DatabaseInstanceWorkbenchProps> = ({
  engine,
  onView,
  onToast,
}) => {
  const {
    databaseInstances,
    hosts,
    appInfraRefs,
    registerDatabaseInstance,
    updateDatabaseInstance,
    removeDatabaseInstance,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const isMysql = engine === 'MySQL';
  const engineList = useMemo(
    () => databaseInstances.filter((d) => d.engine === engine),
    [databaseInstances, engine],
  );

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('全部角色');
  const [selectedId, setSelectedId] = useState<string>(engineList[0]?.id ?? '');

  // Register independent DB instance modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCluster, setNewCluster] = useState(
    isMysql ? 'mysql-core-ha' : 'pg-core-patroni',
  );
  const [newRole, setNewRole] =
    useState<OpsDatabaseInstanceRecord['role']>('Primary 主库');
  const [newHostIp, setNewHostIp] = useState('');
  const [newPort, setNewPort] = useState(isMysql ? '3306' : '5432');
  const [newVersion, setNewVersion] = useState(isMysql ? '8.4.3' : '16.4');
  const [editDbTarget, setEditDbTarget] = useState<OpsDatabaseInstanceRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return engineList.filter((item) => {
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.clusterName.toLowerCase().includes(q) ||
        item.hostName.toLowerCase().includes(q) ||
        item.hostIp.includes(q);
      const matchR = roleFilter === '全部角色' || item.role === roleFilter;
      return matchQ && matchR;
    });
  }, [engineList, query, roleFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    engineList.find((i) => i.id === selectedId) ??
    filtered[0] ??
    engineList[0];

  const primaryCount = engineList.filter((i) => i.role === 'Primary 主库').length;
  const replicaCount = engineList.filter((i) => i.role === 'Replica 只读从库').length;
  const totalSlow = engineList.reduce((acc, i) => acc + i.slowQueries24h, 0);
  const warnCount = engineList.filter((i) => i.tone !== 'ok').length;

  const activeConsumerApps = useMemo(
    () => (active ? appInfraRefs.filter((r) => r.targetId === active.id) : []),
    [appInfraRefs, active],
  );

  const openCreateModal = () => {
    setNewHostIp(hosts[0]?.ip ?? '10.24.8.10');
    setNewPort(isMysql ? '3306' : '5432');
    setNewVersion(isMysql ? '8.4.3' : '16.4');
    setCreateOpen(true);
  };

  const handleRegisterDb = (e: React.FormEvent) => {
    e.preventDefault();
    const host = hosts.find((h) => h.ip === newHostIp) ?? hosts[0];
    if (!host) return;
    const portNum = Number(newPort) || (isMysql ? 3306 : 5432);
    const created = registerDatabaseInstance({
      name:
        newName.trim() ||
        `${engine.toLowerCase()}-${host.name}-${portNum}`,
      engine,
      version: newVersion.trim(),
      clusterName: newCluster.trim() || `${engine.toLowerCase()}-standalone`,
      role: newRole,
      hostName: host.name,
      hostIp: host.ip,
      port: portNum,
      connections: '24 / 400 (6%)',
      replicationLag:
        newRole === 'Standalone 单机'
          ? '单机无从库'
          : isMysql
            ? '0ms (GTID 同步)'
            : '0B (WAL Streaming)',
      qps: '320 QPS',
      slowQueries24h: 0,
      storageUsed: '42 / 500 GiB',
      backupPolicy: isMysql
        ? '每日 02:30 XtraBackup + Binlog'
        : 'pgBackRest 增量 + WAL 归档',
      exporterEndpoint: `${host.ip}:${isMysql ? '9104' : '9187'}/metrics`,
      owner: 'DBA 团队',
      status: '健康',
      tone: 'ok',
    });
    setSelectedId(created.id);
    setNewName('');
    setCreateOpen(false);
    onToast(
      `已独立纳管 ${engine} 实例「${created.name}」`,
      `${created.hostIp}:${created.port} · 可独立运维，也可供上层应用按需引用`,
    );
  };

  const handleRemoveDb = (inst: OpsDatabaseInstanceRecord) => {
    const refs = appInfraRefs.filter((r) => r.targetId === inst.id);
    if (refs.length > 0) {
      onToast(
        '实例正被上层应用引用，禁止直接移除',
        `请先在「应用管理 → 组件与实例」解除 [${refs.map((r) => r.appName).join(', ')}] 的依赖引用`,
      );
      return;
    }
    removeDatabaseInstance(inst.id);
    onToast(`已移除 ${engine} 实例登记`, `${inst.name} (${inst.hostIp}:${inst.port})`);
  };

  const connUri = active
    ? isMysql
      ? `jdbc:mysql://${active.hostIp}:${active.port}/?useSSL=true&characterEncoding=utf8mb4`
      : `postgresql://${active.hostIp}:${active.port}/postgres?sslmode=require`
    : '';

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={`数据库服务 / ${engine} 实例（独立有状态数据服务）`}
        title={`${engine} 数据库实例台账`}
        description={
          isMysql
            ? '独立管理虚拟机环境下的 MySQL 主从集群与单机实例（连接池、GTID 复制延迟、慢查询与备份基线），不依附于任何单一业务应用'
            : '独立管理虚拟机环境下的 PostgreSQL / Patroni 高可用实例（WAL 流复制延迟、连接池、慢 SQL 与归档策略），供上层应用按需松耦合引用'
        }
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView(isMysql ? 'dbPostgres' : 'dbMysql')}
            >
              <Database size={14} />
              <span>切换至 {isMysql ? 'PostgreSQL' : 'MySQL'} 实例</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openCreateModal}
            >
              <Plus size={14} />
              <span>登记 {engine} 实例</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${engine} 独立实例`,
            value: `${engineList.length} 个`,
            tone: 'ok',
          },
          {
            label: '高可用拓扑分布',
            value: `${primaryCount} 主 / ${replicaCount} 从`,
          },
          {
            label: '近 24h 慢查询',
            value: `${totalSlow} 条`,
            tone: totalSlow > 20 ? 'warn' : 'ok',
          },
          {
            label: '高负载 / 延迟实例',
            value: `${warnCount} 个`,
            tone: warnCount > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
              title={`${engine} 实例运维面板`}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-[15px] font-bold mono m-0">{active.name}</h3>
                <span className="badge badge-neutral mono">
                  {engine} {active.version}
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                集群：{active.clusterName} · {active.role}
              </p>

              <dl className="kv-dl">
                <dt>承载虚拟机</dt>
                <dd>
                  <button
                    type="button"
                    className="mono text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                    onClick={() => {
                      const matched = hosts.find((h) => h.ip === active.hostIp);
                      if (matched) setActiveHostId(matched.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    <Server size={12} />
                    <span>
                      {active.hostName} ({active.hostIp}:{active.port})
                    </span>
                  </button>
                </dd>
                <dt>连接池 / 吞吐</dt>
                <dd className="mono">
                  {active.connections} · {active.qps}
                </dd>
                <dt>主从复制状态</dt>
                <dd className="mono">{active.replicationLag}</dd>
                <dt>数据盘空间</dt>
                <dd className="mono">{active.storageUsed}</dd>
                <dt>备份策略</dt>
                <dd>{active.backupPolicy}</dd>
                <dt>Exporter 采集</dt>
                <dd className="mono text-[12px]">{active.exporterEndpoint}</dd>
                <dt>维护团队</dt>
                <dd>{active.owner}</dd>
              </dl>

              <span className="section-micro-label">标准连接串 (不含凭据明文)</span>
              <div className="p-2 rounded bg-[var(--surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 mb-2">
                <code className="mono text-[11px] truncate">{connUri}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0"
                  onClick={() => onToast('已复制标准连接端点', connUri)}
                >
                  <Copy size={12} />
                </button>
              </div>

              <span className="section-micro-label">
                上层应用只读引用 ({activeConsumerApps.length})
              </span>
              {activeConsumerApps.length === 0 ? (
                <div className="p-2.5 rounded border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前作为独立数据库运行，暂未被上层应用挂载引用。
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeConsumerApps.map((ref) => (
                    <button
                      key={ref.id}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onView('instances')}
                    >
                      {ref.appName} ({ref.purpose})
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      onToast(
                        `${active.name} 协议探活正常`,
                        `${active.hostIp}:${active.port} SELECT 1 耗时 4ms · ${active.replicationLag}`,
                      )
                    }
                  >
                    <RefreshCw size={13} />
                    <span>协议连接探活</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setObservabilityFocus({
                        mode: 'host',
                        domain: '订单中心',
                        hostIp: active.hostIp,
                        serviceName: active.name,
                      });
                      onView('metrics');
                    }}
                  >
                    <Activity size={13} />
                    <span>Exporter 指标</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([active.hostIp]);
                      onView('filedist');
                    }}
                  >
                    <FolderUp size={13} />
                    <span>
                      分发 {isMysql ? 'my.cnf' : 'postgresql.conf'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([active.hostIp]);
                      onView('adhoc');
                    }}
                  >
                    <Play size={13} />
                    <span>慢查询 / 锁诊断</span>
                  </button>
                </div>
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder={`搜索 ${engine} 实例名、高可用集群名或宿主机 IP`}
            filterOptions={[
              '全部角色',
              'Primary 主库',
              'Replica 只读从库',
              'Standalone 单机',
            ]}
            filterValue={roleFilter}
            onFilterChange={setRoleFilter}
            onReset={() => {
              setQuery('');
              setRoleFilter('全部角色');
            }}
          />

          {filtered.length === 0 ? (
            <LegacyPageEmpty
              title={`暂无匹配的 ${engine} 实例`}
              description="数据库实例独立于业务应用存在，可随时绑定任意 CMDB 主机登记纳管"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openCreateModal}
                >
                  登记 {engine} 实例
                </button>
              }
            />
          ) : (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>实例名称 / 所属集群</th>
                  <th>角色 / 版本</th>
                  <th>宿主机 : 端口</th>
                  <th>连接池 / 吞吐</th>
                  <th>复制状态 / 24h 慢查询</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={active?.id === item.id ? 'selected' : ''}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <td>
                      <div className="cell-primary">
                        <span className="record-badge-icon">
                          <Database size={14} />
                        </span>
                        <div>
                          <strong className="mono text-[13px] block">
                            {item.name}
                          </strong>
                          <small className="text-[12px] text-[var(--text-muted)]">
                            集群：{item.clusterName}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          item.role === 'Primary 主库'
                            ? 'badge-info'
                            : 'badge-neutral'
                        }`}
                      >
                        {item.role}
                      </span>
                      <small className="block mono text-[12px] text-[var(--text-muted)] mt-0.5">
                        v{item.version}
                      </small>
                    </td>
                    <td className="mono text-[13px]">
                      {item.hostIp}:{item.port}
                      <small className="block text-[11px] text-[var(--text-muted)]">
                        {item.hostName}
                      </small>
                    </td>
                    <td className="mono text-[12px]">
                      <span className="block">{item.connections}</span>
                      <small className="text-[var(--text-muted)]">{item.qps}</small>
                    </td>
                    <td className="mono text-[12px]">
                      <span className="block">{item.replicationLag}</span>
                      <small
                        className={
                          item.slowQueries24h > 20
                            ? 'text-[#b54708] font-semibold'
                            : 'text-[var(--text-muted)]'
                        }
                      >
                        慢 SQL {item.slowQueries24h} 条
                      </small>
                    </td>
                    <td>
                      <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToast(
                              `${item.name} 探活通过`,
                              `${item.hostIp}:${item.port} 握手正常`,
                            );
                          }}
                        >
                          探活
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditDbTarget({ ...item });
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
                            handleRemoveDb(item);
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
          )}
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={createOpen}
        size="md"
        title={`登记独立 ${engine} 数据库实例`}
        subtitle="数据库实例作为独立基础组件纳管，无需预先关联业务应用或业务域"
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="register-db-form" className="btn btn-primary">
              确认登记实例
            </button>
          </>
        }
      >
        <form id="register-db-form" onSubmit={handleRegisterDb} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>实例标识名 *</span>
              <input
                className="mono"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={
                  isMysql ? '例如：mysql-stock-primary' : '例如：pg-risk-primary'
                }
              />
            </label>
            <label className="form-field m-0">
              <span>所属集群标识</span>
              <input
                className="mono"
                value={newCluster}
                onChange={(e) => setNewCluster(e.target.value)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>高可用拓扑角色 *</span>
              <select
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value as OpsDatabaseInstanceRecord['role'])
                }
              >
                <option value="Primary 主库">Primary 主库</option>
                <option value="Replica 只读从库">Replica 只读从库</option>
                <option value="Standalone 单机">Standalone 单机</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>引擎版本</span>
              <input
                className="mono"
                value={newVersion}
                onChange={(e) => setNewVersion(e.target.value)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="form-field m-0 sm:col-span-2">
              <span>承载 CMDB 主机 *</span>
              <select
                value={newHostIp}
                onChange={(e) => setNewHostIp(e.target.value)}
              >
                {hosts.map((h) => (
                  <option key={h.ip} value={h.ip}>
                    {h.name} ({h.ip}) · {h.cpuCores}C/{h.memGb}G
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field m-0">
              <span>监听端口 *</span>
              <input
                className="mono"
                value={newPort}
                onChange={(e) => setNewPort(e.target.value)}
              />
            </label>
          </div>
        </form>
      </LegacyAppModal>

      <LegacyAppModal
        visible={editDbTarget !== null}
        size="md"
        title={`编辑 ${engine} 实例 · ${editDbTarget?.name ?? ''}`}
        subtitle={editDbTarget ? `宿主机 ${editDbTarget.hostIp}:${editDbTarget.port}` : ''}
        onCancel={() => setEditDbTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditDbTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editDbTarget) return;
                updateDatabaseInstance(editDbTarget.id, {
                  name: editDbTarget.name.trim() || editDbTarget.id,
                  clusterName: editDbTarget.clusterName.trim(),
                  role: editDbTarget.role,
                  version: editDbTarget.version.trim(),
                  port: Number(editDbTarget.port) || (isMysql ? 3306 : 5432),
                  backupPolicy: editDbTarget.backupPolicy.trim(),
                  owner: editDbTarget.owner.trim() || 'DBA 团队',
                });
                onToast(`${engine} 实例已更新`, `已保存 ${editDbTarget.name} 配置`);
                setEditDbTarget(null);
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {editDbTarget && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>实例名称 *</span>
                <input
                  className="mono"
                  value={editDbTarget.name}
                  onChange={(e) => setEditDbTarget({ ...editDbTarget, name: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>所属集群</span>
                <input
                  className="mono"
                  value={editDbTarget.clusterName}
                  onChange={(e) => setEditDbTarget({ ...editDbTarget, clusterName: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>拓扑角色</span>
                <select
                  value={editDbTarget.role}
                  onChange={(e) =>
                    setEditDbTarget({
                      ...editDbTarget,
                      role: e.target.value as OpsDatabaseInstanceRecord['role'],
                    })
                  }
                >
                  <option value="Primary 主库">Primary 主库</option>
                  <option value="Replica 只读从库">Replica 只读从库</option>
                  <option value="Standalone 单机">Standalone 单机</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>引擎版本</span>
                <input
                  className="mono"
                  value={editDbTarget.version}
                  onChange={(e) => setEditDbTarget({ ...editDbTarget, version: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>监听端口</span>
                <input
                  type="number"
                  className="mono"
                  value={editDbTarget.port}
                  onChange={(e) =>
                    setEditDbTarget({ ...editDbTarget, port: Number(e.target.value) || 3306 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>维护团队</span>
                <input
                  value={editDbTarget.owner}
                  onChange={(e) => setEditDbTarget({ ...editDbTarget, owner: e.target.value })}
                />
              </label>
            </div>
            <label className="form-field m-0">
              <span>备份策略</span>
              <input
                value={editDbTarget.backupPolicy}
                onChange={(e) => setEditDbTarget({ ...editDbTarget, backupPolicy: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default DatabaseInstanceWorkbench;
