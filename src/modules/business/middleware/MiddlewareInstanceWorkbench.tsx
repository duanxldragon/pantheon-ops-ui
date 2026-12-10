import React, { useMemo, useState } from 'react';
import {
  Activity,
  Copy,
  Cpu,
  Edit3,
  FolderUp,
  Globe,
  MessageSquare,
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
  type MiddlewareEngineKind,
  type OpsMiddlewareInstanceRecord,
} from '../shared';

const KIND_CONFIG: Record<
  MiddlewareEngineKind,
  {
    eyebrow: string;
    title: string;
    description: string;
    createBtn: string;
    defaultEngine: string;
    engineOptions: string[];
    roleOptions: string[];
    defaultPort: string;
    defaultConfigPath: string;
    exporterPort: string;
    colMetric1: string;
    colMetric2: string;
    probeLabel: string;
    probeResult: string;
    uriPrefix: string;
  }
> = {
  Redis: {
    eyebrow: '中间件服务 / Redis 缓存（独立内存数据服务）',
    title: 'Redis 缓存服务实例台账',
    description:
      '独立管理虚拟机上的 Redis Sentinel 哨兵、Cluster 分片及单机实例（内存水位、淘汰策略、命中率与持久化），与上层业务应用生命周期完全解耦',
    createBtn: '登记 Redis 实例',
    defaultEngine: 'Redis 7',
    engineOptions: ['Redis 7', 'Valkey 8'],
    roleOptions: ['Sentinel 哨兵主节点', 'Sentinel 哨兵从节点', 'Cluster 分片节点', 'Standalone 独立缓存'],
    defaultPort: '6379',
    defaultConfigPath: '/etc/redis/redis.conf',
    exporterPort: '9121',
    colMetric1: '内存水位 / 淘汰策略',
    colMetric2: '命中率 / 吞吐速率',
    probeLabel: 'PING / INFO 探活',
    probeResult: 'PONG (1.2ms) · role:master · aof_enabled:1',
    uriPrefix: 'redis://',
  },
  MQ: {
    eyebrow: '中间件服务 / MQ 消息队列（独立异步消息总线）',
    title: 'MQ 消息队列实例台账',
    description:
      '独立管理虚拟机环境下的 Kafka KRaft Broker 与 RabbitMQ 节点（Topic/队列规模、消费者组积压 Lag 与吞吐水位），供多个业务应用按需订阅或发布',
    createBtn: '登记 MQ 实例',
    defaultEngine: 'Apache Kafka (KRaft)',
    engineOptions: ['Apache Kafka (KRaft)', 'RabbitMQ', 'RocketMQ Broker'],
    roleOptions: ['Controller + Broker #1', 'Broker 节点', 'Quorum 队列节点'],
    defaultPort: '9092',
    defaultConfigPath: '/etc/kafka/kraft/server.properties',
    exporterPort: '9308',
    colMetric1: 'Topic / 队列规模',
    colMetric2: '消费积压 (Lag) / 吞吐',
    probeLabel: 'Broker 连通与积压巡检',
    probeResult: 'Broker Metadata 正常 · ISR 同步就绪',
    uriPrefix: 'kafka://',
  },
  Nginx: {
    eyebrow: '中间件服务 / Nginx 网关（独立接入与反向代理层）',
    title: 'Nginx / OpenResty 网关实例台账',
    description:
      '独立管理南北向 TLS 接入网关与内网反向代理节点（活跃连接、RPS 吞吐、Upstream 健康度与证书有效期），可一键联动配置文件下发与语法校验',
    createBtn: '登记网关实例',
    defaultEngine: 'Nginx Enterprise',
    engineOptions: ['Nginx Enterprise', 'OpenResty', 'HAProxy'],
    roleOptions: ['南北向 TLS 接入网关', '内网 API 路由网关', 'TCP 四层负载均衡'],
    defaultPort: '443',
    defaultConfigPath: '/etc/nginx/nginx.conf',
    exporterPort: '9113',
    colMetric1: '活跃连接 / 请求速率',
    colMetric2: 'Upstream / TLS 证书',
    probeLabel: 'nginx -t & StubStatus 探活',
    probeResult: 'syntax is ok · test is successful · HTTP 200',
    uriPrefix: 'https://',
  },
};

export interface MiddlewareInstanceWorkbenchProps {
  kind: MiddlewareEngineKind;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const MiddlewareInstanceWorkbench: React.FC<MiddlewareInstanceWorkbenchProps> = ({
  kind,
  onView,
  onToast,
}) => {
  const {
    middlewareInstances,
    hosts,
    appInfraRefs,
    registerMiddlewareInstance,
    updateMiddlewareInstance,
    removeMiddlewareInstance,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const cfg = KIND_CONFIG[kind];
  const list = useMemo(
    () => middlewareInstances.filter((m) => m.kind === kind),
    [middlewareInstances, kind],
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [selectedId, setSelectedId] = useState<string>(list[0]?.id ?? '');

  // Register independent middleware instance modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEngine, setNewEngine] = useState(cfg.defaultEngine);
  const [newRole, setNewRole] = useState(cfg.roleOptions[0]);
  const [newHostIp, setNewHostIp] = useState('');
  const [newPort, setNewPort] = useState(cfg.defaultPort);
  const [newVersion, setNewVersion] = useState(
    kind === 'Redis' ? '7.4.1' : kind === 'MQ' ? '3.8.0' : '1.26.2',
  );
  const [editMwTarget, setEditMwTarget] = useState<OpsMiddlewareInstanceRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((item) => {
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.engineLabel.toLowerCase().includes(q) ||
        item.hostName.toLowerCase().includes(q) ||
        item.hostIp.includes(q);
      const matchS =
        statusFilter === '全部状态' ||
        (statusFilter === '告警/关注' ? item.tone !== 'ok' : item.status === statusFilter);
      return matchQ && matchS;
    });
  }, [list, query, statusFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    list.find((i) => i.id === selectedId) ??
    filtered[0] ??
    list[0];

  const warnCount = list.filter((i) => i.tone !== 'ok').length;
  const activeConsumerApps = useMemo(
    () => (active ? appInfraRefs.filter((r) => r.targetId === active.id) : []),
    [appInfraRefs, active],
  );

  const openCreateModal = () => {
    setNewEngine(cfg.defaultEngine);
    setNewRole(cfg.roleOptions[0]);
    setNewHostIp(hosts[0]?.ip ?? '10.24.6.21');
    setNewPort(cfg.defaultPort);
    setNewVersion(kind === 'Redis' ? '7.4.1' : kind === 'MQ' ? '3.8.0' : '1.26.2');
    setCreateOpen(true);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const host = hosts.find((h) => h.ip === newHostIp) ?? hosts[0];
    if (!host) return;
    const portNum = Number(newPort) || Number(cfg.defaultPort);
    const created = registerMiddlewareInstance({
      name:
        newName.trim() ||
        `${kind.toLowerCase()}-${host.name}-${portNum}`,
      kind,
      engineLabel: newEngine,
      version: newVersion.trim(),
      modeRole: newRole,
      hostName: host.name,
      hostIp: host.ip,
      port: portNum,
      primaryMetricLabel: cfg.colMetric1,
      primaryMetricValue:
        kind === 'Redis'
          ? '2.1 / 16 GiB (volatile-lru)'
          : kind === 'MQ'
            ? '8 Topics · 24 Partitions'
            : '210 conns · 460 rps',
      secondaryMetricLabel: cfg.colMetric2,
      secondaryMetricValue:
        kind === 'Redis'
          ? '99.6% · 5.2k ops/s'
          : kind === 'MQ'
            ? 'Lag 0 msg · 4.1 MB/s'
            : '上游健康 · 证书有效',
      configPath: cfg.defaultConfigPath,
      exporterEndpoint: `${host.ip}:${cfg.exporterPort}/metrics`,
      owner: kind === 'Nginx' ? '基础架构组' : '中间件平台组',
      status: '健康',
      tone: 'ok',
    });
    setSelectedId(created.id);
    setNewName('');
    setCreateOpen(false);
    onToast(
      `已独立纳管 ${kind} 实例「${created.name}」`,
      `${created.hostIp}:${created.port} · 可独立运维，也可供上层应用按需引用`,
    );
  };

  const handleRemove = (inst: OpsMiddlewareInstanceRecord) => {
    const refs = appInfraRefs.filter((r) => r.targetId === inst.id);
    if (refs.length > 0) {
      onToast(
        '中间件实例正被上层应用引用，禁止直接移除',
        `请先在「应用管理 → 组件与实例」解除 [${refs.map((r) => r.appName).join(', ')}] 的依赖引用`,
      );
      return;
    }
    removeMiddlewareInstance(inst.id);
    onToast(`已移除 ${kind} 实例登记`, `${inst.name} (${inst.hostIp}:${inst.port})`);
  };

  const kindIcon =
    kind === 'Redis' ? (
      <Cpu size={14} />
    ) : kind === 'MQ' ? (
      <MessageSquare size={14} />
    ) : (
      <Globe size={14} />
    );

  const endpointUri = active ? `${cfg.uriPrefix}${active.hostIp}:${active.port}` : '';

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={cfg.eyebrow}
        title={cfg.title}
        description={cfg.description}
        action={cfg.createBtn}
        onAction={openCreateModal}
        onSecondaryAction={(msg) => onToast(msg, cfg.title)}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${kind} 独立实例`,
            value: `${list.length} 个`,
            tone: 'ok',
          },
          {
            label: '健康运行实例',
            value: `${list.length - warnCount} 个`,
            tone: 'ok',
          },
          {
            label: '高水位 / 积压关注',
            value: `${warnCount} 个`,
            tone: warnCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '上层应用引用次数',
            value: `${appInfraRefs.filter((r) => list.some((m) => m.id === r.targetId)).length} 处`,
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
              title={`${kind} 实例独立运维面板`}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-[15px] font-bold mono m-0">{active.name}</h3>
                <span className="badge badge-neutral mono">
                  {active.engineLabel} {active.version}
                </span>
              </div>
              <p className="text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                {active.modeRole}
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
                <dt>{active.primaryMetricLabel}</dt>
                <dd className="mono">{active.primaryMetricValue}</dd>
                <dt>{active.secondaryMetricLabel}</dt>
                <dd className="mono">{active.secondaryMetricValue}</dd>
                <dt>主机配置文件</dt>
                <dd className="mono text-[12px]">{active.configPath}</dd>
                <dt>Exporter 采集</dt>
                <dd className="mono text-[12px]">{active.exporterEndpoint}</dd>
                <dt>维护团队</dt>
                <dd>{active.owner}</dd>
              </dl>

              <span className="section-micro-label">接入端点 (Endpoint)</span>
              <div className="p-2 rounded bg-[var(--surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 mb-2">
                <code className="mono text-[12px] truncate">{endpointUri}</code>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm shrink-0"
                  onClick={() => onToast('已复制接入端点', endpointUri)}
                >
                  <Copy size={12} />
                </button>
              </div>

              <span className="section-micro-label">
                上层应用只读引用 ({activeConsumerApps.length})
              </span>
              {activeConsumerApps.length === 0 ? (
                <div className="p-2.5 rounded border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前作为独立中间件运行，暂未被上层业务应用绑定。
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
                      onToast(`${active.name} 探活正常`, cfg.probeResult)
                    }
                  >
                    <RefreshCw size={13} />
                    <span>{cfg.probeLabel}</span>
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
                    <span>分发配置文件</span>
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
                    <span>执行运维诊断</span>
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
            placeholder={`搜索 ${kind} 实例名、引擎类型或宿主机 IP`}
            filterOptions={['全部状态', '健康', '告警/关注']}
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部状态');
            }}
          />

          {filtered.length === 0 ? (
            <LegacyPageEmpty
              title={`暂无匹配的 ${kind} 实例`}
              description="中间件实例独立于业务应用存在，可绑定任意 CMDB 主机登记纳管"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openCreateModal}
                >
                  {cfg.createBtn}
                </button>
              }
            />
          ) : (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>实例名称 / 架构角色</th>
                  <th>引擎版本</th>
                  <th>宿主机 : 端口</th>
                  <th>{cfg.colMetric1}</th>
                  <th>{cfg.colMetric2}</th>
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
                        <span className="record-badge-icon">{kindIcon}</span>
                        <div>
                          <strong className="mono text-[13px] block">
                            {item.name}
                          </strong>
                          <small className="text-[12px] text-[var(--text-muted)]">
                            {item.modeRole}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="text-[13px] font-medium block">
                        {item.engineLabel}
                      </span>
                      <small className="mono text-[12px] text-[var(--text-muted)]">
                        v{item.version}
                      </small>
                    </td>
                    <td className="mono text-[13px]">
                      {item.hostIp}:{item.port}
                      <small className="block text-[11px] text-[var(--text-muted)]">
                        {item.hostName}
                      </small>
                    </td>
                    <td className="mono text-[12px]">{item.primaryMetricValue}</td>
                    <td className="mono text-[12px]">{item.secondaryMetricValue}</td>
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
                            onToast(`${item.name} 探活正常`, cfg.probeResult);
                          }}
                        >
                          探活
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditMwTarget({ ...item });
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
                            handleRemove(item);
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
        title={cfg.createBtn}
        subtitle={`${kind} 实例作为独立基础服务纳管，不强依赖任何上层业务应用`}
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="register-mw-form" className="btn btn-primary">
              确认登记实例
            </button>
          </>
        }
      >
        <form id="register-mw-form" onSubmit={handleRegister} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>实例标识名 *</span>
              <input
                className="mono"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`例如：${kind.toLowerCase()}-core-01`}
              />
            </label>
            <label className="form-field m-0">
              <span>引擎发行版 *</span>
              <select value={newEngine} onChange={(e) => setNewEngine(e.target.value)}>
                {cfg.engineOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>架构模式 / 节点角色 *</span>
              <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                {cfg.roleOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field m-0">
              <span>版本号</span>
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
        visible={editMwTarget !== null}
        size="md"
        title={`编辑 ${kind} 实例 · ${editMwTarget?.name ?? ''}`}
        subtitle={editMwTarget ? `宿主机 ${editMwTarget.hostIp}:${editMwTarget.port}` : ''}
        onCancel={() => setEditMwTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditMwTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editMwTarget) return;
                updateMiddlewareInstance(editMwTarget.id, {
                  name: editMwTarget.name.trim() || editMwTarget.id,
                  engineLabel: editMwTarget.engineLabel,
                  modeRole: editMwTarget.modeRole,
                  version: editMwTarget.version.trim(),
                  port: Number(editMwTarget.port) || Number(cfg.defaultPort),
                  configPath: editMwTarget.configPath.trim(),
                  owner: editMwTarget.owner.trim(),
                });
                onToast(`${kind} 实例已更新`, `已保存 ${editMwTarget.name} 配置`);
                setEditMwTarget(null);
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {editMwTarget && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>实例名称 *</span>
                <input
                  className="mono"
                  value={editMwTarget.name}
                  onChange={(e) => setEditMwTarget({ ...editMwTarget, name: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>引擎发行版</span>
                <select
                  value={editMwTarget.engineLabel}
                  onChange={(e) => setEditMwTarget({ ...editMwTarget, engineLabel: e.target.value })}
                >
                  {cfg.engineOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field m-0">
                <span>架构角色</span>
                <select
                  value={editMwTarget.modeRole}
                  onChange={(e) => setEditMwTarget({ ...editMwTarget, modeRole: e.target.value })}
                >
                  {cfg.roleOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field m-0">
                <span>版本号</span>
                <input
                  className="mono"
                  value={editMwTarget.version}
                  onChange={(e) => setEditMwTarget({ ...editMwTarget, version: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>监听端口</span>
                <input
                  type="number"
                  className="mono"
                  value={editMwTarget.port}
                  onChange={(e) =>
                    setEditMwTarget({ ...editMwTarget, port: Number(e.target.value) || 6379 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>维护团队</span>
                <input
                  value={editMwTarget.owner}
                  onChange={(e) => setEditMwTarget({ ...editMwTarget, owner: e.target.value })}
                />
              </label>
            </div>
            <label className="form-field m-0">
              <span>主机配置文件路径</span>
              <input
                className="mono"
                value={editMwTarget.configPath}
                onChange={(e) => setEditMwTarget({ ...editMwTarget, configPath: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default MiddlewareInstanceWorkbench;
