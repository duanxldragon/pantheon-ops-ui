import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Database,
  ExternalLink,
  Link2,
  Network,
  Play,
  Plus,
  Rocket,
  Server,
  Unlink,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type OpsAppInfraRefRecord,
} from '../shared';

const InstanceListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    serviceInstances,
    databaseInstances,
    middlewareInstances,
    appInfraRefs,
    hosts,
    registerServiceInstance,
    removeServiceInstance,
    bindAppInfraRef,
    unbindAppInfraRef,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [tab, setTab] = useState<'process' | 'deps'>('process');
  const [query, setQuery] = useState('');
  const [appFilter, setAppFilter] = useState('全部应用');
  const [selectedId, setSelectedId] = useState<string>(serviceInstances[0]?.id ?? '');

  // 1) Register stateless business process instance modal
  const [bindOpen, setBindOpen] = useState(false);
  const [appName, setAppName] = useState('订单应用');
  const [svcName, setSvcName] = useState('order-api');
  const [selectedHostIp, setSelectedHostIp] = useState('');
  const [port, setPort] = useState('8080');
  const [version, setVersion] = useState('v4.12.0');

  // 2) Reference existing independent DB / Middleware instance modal
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refAppName, setRefAppName] = useState('订单应用');
  const [refCategory, setRefCategory] =
    useState<OpsAppInfraRefRecord['category']>('数据库');
  const [refTargetId, setRefTargetId] = useState('');
  const [refPurpose, setRefPurpose] = useState('读写事务主库连接');

  const filteredProcesses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return serviceInstances.filter((inst) => {
      const matchQ =
        !q ||
        inst.serviceName.toLowerCase().includes(q) ||
        inst.hostOrPod.toLowerCase().includes(q) ||
        inst.endpoint.toLowerCase().includes(q);
      const matchA = appFilter === '全部应用' || inst.appName === appFilter;
      return matchQ && matchA;
    });
  }, [serviceInstances, query, appFilter]);

  const filteredDeps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appInfraRefs.filter((ref) => {
      const matchQ =
        !q ||
        ref.targetName.toLowerCase().includes(q) ||
        ref.endpoint.toLowerCase().includes(q) ||
        ref.purpose.toLowerCase().includes(q);
      const matchA = appFilter === '全部应用' || ref.appName === appFilter;
      return matchQ && matchA;
    });
  }, [appInfraRefs, query, appFilter]);

  const active =
    filteredProcesses.find((i) => i.id === selectedId) ??
    serviceInstances.find((i) => i.id === selectedId) ??
    filteredProcesses[0] ??
    serviceInstances[0];

  const driftCount = serviceInstances.filter((i) => i.status === '版本漂移').length;

  // Candidate independent infra instances for the selected category
  const candidateInfraOptions = useMemo(() => {
    if (refCategory === '数据库') {
      return databaseInstances.map((d) => ({
        id: d.id,
        name: d.name,
        endpoint: `${d.hostIp}:${d.port}`,
        meta: `${d.engine} ${d.version} · ${d.role}`,
        targetView: (d.engine === 'MySQL' ? 'dbMysql' : 'dbPostgres') as OpsAppInfraRefRecord['targetView'],
      }));
    }
    const mwKind =
      refCategory === 'Redis 缓存'
        ? 'Redis'
        : refCategory === 'MQ 消息队列'
          ? 'MQ'
          : 'Nginx';
    const targetView: OpsAppInfraRefRecord['targetView'] =
      mwKind === 'Redis' ? 'mwRedis' : mwKind === 'MQ' ? 'mwMq' : 'mwGateway';
    return middlewareInstances
      .filter((m) => m.kind === mwKind)
      .map((m) => ({
        id: m.id,
        name: m.name,
        endpoint: `${m.hostIp}:${m.port}`,
        meta: `${m.engineLabel} ${m.version} · ${m.modeRole}`,
        targetView,
      }));
  }, [refCategory, databaseInstances, middlewareInstances]);

  const openProcessModal = () => {
    setSelectedHostIp(hosts[0]?.ip ?? '');
    setBindOpen(true);
  };

  const openRefModal = () => {
    setRefCategory('数据库');
    setRefTargetId(databaseInstances[0]?.id ?? '');
    setRefModalOpen(true);
  };

  const handleRegisterProcess = (e: React.FormEvent) => {
    e.preventDefault();
    const targetHost = hosts.find((h) => h.ip === selectedHostIp) ?? hosts[0];
    if (!targetHost) return;
    const baseVerMap: Record<string, string> = {
      'order-api': 'v4.12.0',
      'order-worker': 'v4.12.0',
      'payment-service': 'v2.7.1',
      'inventory-service': 'v3.2.5',
    };
    const baseVer = baseVerMap[svcName] ?? version.trim();
    const isDrift = version.trim() !== baseVer;

    registerServiceInstance(
      {
        serviceName: svcName,
        appName,
        domain: targetHost.domain !== '未关联' ? targetHost.domain : '订单中心',
        carrier: '主机进程 (VM)',
        hostOrPod: targetHost.name,
        endpoint: `${targetHost.ip}:${port.trim() || '8080'}`,
        env: targetHost.env || '生产环境',
        version: version.trim(),
        baselineVersion: baseVer,
        status: isDrift ? '版本漂移' : '健康',
        tone: isDrift ? 'warn' : 'ok',
      },
      targetHost.ip,
    );
    setBindOpen(false);
    onToast(
      `已登记应用业务进程实例：${svcName}`,
      `所属应用：${appName} · 承载主机 ${targetHost.name} (${targetHost.ip}:${port})`,
    );
  };

  const handleBindInfraRef = (e: React.FormEvent) => {
    e.preventDefault();
    const picked =
      candidateInfraOptions.find((c) => c.id === refTargetId) ??
      candidateInfraOptions[0];
    if (!picked) {
      onToast('请先在对应独立模块登记实例', '当前该类别下暂无已登记的基础组件实例');
      return;
    }
    bindAppInfraRef({
      appName: refAppName,
      category: refCategory,
      targetId: picked.id,
      targetName: picked.name,
      endpoint: picked.endpoint,
      purpose: refPurpose.trim() || '业务依赖引用',
      targetView: picked.targetView,
    });
    setRefModalOpen(false);
    onToast(
      `已为「${refAppName}」关联独立${refCategory}`,
      `${picked.name} (${picked.endpoint}) · 仅建立应用层外键引用，底层实例保持完全独立`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="应用管理 / 组件与实例（应用层组装与基础组件引用）"
        title="应用业务实例与底层组件组装"
        description="管理应用自身的无状态业务进程实例，并以只读外键引用已独立纳管的数据库、Redis、MQ 与网关实例，严格保持基础组件的独立性"
        extra={
          <div className="head-buttons">
            <button type="button" className="btn" onClick={() => onView('topology')}>
              <Network size={14} />
              <span>查看服务依赖图</span>
            </button>
            <button type="button" className="btn" onClick={openRefModal}>
              <Link2 size={14} />
              <span>引用独立 DB / 中间件</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={openProcessModal}>
              <Plus size={14} />
              <span>登记业务进程实例</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '应用自身业务进程实例',
            value: `${serviceInstances.length} 个`,
            tone: 'ok',
          },
          {
            label: '版本漂移业务实例',
            value: `${driftCount} 个`,
            tone: driftCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '已引用独立数据库/中间件',
            value: `${appInfraRefs.length} 项`,
            note: `独立池共 DB ${databaseInstances.length} + 中间件 ${middlewareInstances.length} 个实例`,
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          tab === 'process' && active ? (
            <SideRailPanel
              title="业务进程实例详情"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <h3 className="text-[15px] font-bold mb-1 mono">{active.serviceName}</h3>
              <p className="text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                所属应用：{active.appName} · 业务进程 (systemd)
              </p>

              <dl className="kv-dl">
                <dt>承载虚拟机</dt>
                <dd className="mono">{active.hostOrPod}</dd>
                <dt>监听端点</dt>
                <dd className="mono">{active.endpoint}</dd>
                <dt>当前运行版本</dt>
                <dd className="mono">{active.version}</dd>
                <dt>应用基线版本</dt>
                <dd className="mono">{active.baselineVersion}</dd>
              </dl>

              {active.version !== active.baselineVersion && (
                <div className="insight-box mb-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <AlertTriangle size={14} />
                    <strong>检测到业务进程版本漂移</strong>
                  </div>
                  <p>
                    当前实例运行 `{active.version}`，落后于基线 `{active.baselineVersion}`。
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => onView('execution')}
                >
                  <Rocket size={14} />
                  <span>前往「部署与分发」升级进程</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => {
                    const ip = active.endpoint.split(':')[0];
                    setWorkflowTargetIps([ip]);
                    onView('adhoc');
                  }}
                >
                  <Play size={14} />
                  <span>执行进程 / 端口诊断脚本</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => {
                    removeServiceInstance(active.id);
                    onToast(`已移除业务进程实例 ${active.id}`, `${active.serviceName}`);
                  }}
                >
                  <Unlink size={14} />
                  <span>移除业务实例登记</span>
                </button>
              </div>
            </SideRailPanel>
          ) : (
            <SideRailPanel title="基础组件独立性约束">
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0 mb-3 leading-relaxed">
                数据库（MySQL/PG）、缓存（Redis）、消息队列（MQ）与接入网关作为<strong>独立基础服务</strong>在各自模块中自治维护；应用层仅保存轻量外键引用以组装依赖拓扑。
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  className="btn btn-sm justify-between"
                  onClick={() => onView('dbMysql')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Database size={13} className="text-[var(--primary)]" />
                    独立数据库服务 ({databaseInstances.length})
                  </span>
                  <ExternalLink size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm justify-between"
                  onClick={() => onView('mwRedis')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu size={13} className="text-[var(--primary)]" />
                    独立 Redis 缓存 ({middlewareInstances.filter((m) => m.kind === 'Redis').length})
                  </span>
                  <ExternalLink size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm justify-between"
                  onClick={() => onView('mwMq')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu size={13} className="text-[var(--primary)]" />
                    独立 MQ 消息队列 ({middlewareInstances.filter((m) => m.kind === 'MQ').length})
                  </span>
                  <ExternalLink size={12} />
                </button>
              </div>
            </SideRailPanel>
          )
        }
      >
        <section className="col-main">
          <div className="card-head flex-wrap gap-2">
            <div className="segmented">
              <button
                type="button"
                className={`whitespace-nowrap px-3.5 ${tab === 'process' ? 'on-blue' : ''}`}
                onClick={() => setTab('process')}
              >
                应用自身业务进程实例 ({serviceInstances.length})
              </button>
              <button
                type="button"
                className={`whitespace-nowrap px-3.5 ${tab === 'deps' ? 'on-blue' : ''}`}
                onClick={() => setTab('deps')}
              >
                引用的独立数据库与中间件 ({appInfraRefs.length})
              </button>
            </div>
          </div>

          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder={
              tab === 'process'
                ? '搜索业务进程名、宿主机或 IP:端口'
                : '搜索被引用的独立数据库、Redis、MQ 实例名或用途'
            }
            filterOptions={['全部应用', '订单应用', '支付应用', '库存应用', '会员应用']}
            filterValue={appFilter}
            onFilterChange={setAppFilter}
            onReset={() => {
              setQuery('');
              setAppFilter('全部应用');
            }}
          />

          {tab === 'process' ? (
            filteredProcesses.length === 0 ? (
              <PageEmpty
                title="暂无匹配的业务进程实例"
                description="登记应用自身的业务进程（如 order-api / payment-service）"
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={openProcessModal}
                  >
                    登记业务进程实例
                  </button>
                }
              />
            ) : (
              <AppTable>
                <thead>
                  <tr>
                    <th>业务进程单元</th>
                    <th>归属业务应用</th>
                    <th>承载虚拟机</th>
                    <th>监听端点</th>
                    <th>版本 (当前 / 基线)</th>
                    <th>状态</th>
                    <th className="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProcesses.map((inst) => (
                    <tr
                      key={inst.id}
                      className={active?.id === inst.id ? 'selected' : ''}
                      onClick={() => setSelectedId(inst.id)}
                    >
                      <td>
                        <div className="cell-primary">
                          <span className="record-badge-icon">
                            <Server size={14} />
                          </span>
                          <div>
                            <strong className="block text-[13px] mono">
                              {inst.serviceName}
                            </strong>
                            <small className="text-[11px] text-[var(--text-muted)] mono">
                              {inst.id}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className="font-medium text-[12.5px]">{inst.appName}</td>
                      <td className="mono text-[12.5px]">{inst.hostOrPod}</td>
                      <td className="mono text-[12.5px]">{inst.endpoint}</td>
                      <td className="mono text-[12.5px]">
                        <span
                          className={
                            inst.version !== inst.baselineVersion
                              ? 'text-[#b54708] font-bold'
                              : ''
                          }
                        >
                          {inst.version}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {' '}
                          / {inst.baselineVersion}
                        </span>
                      </td>
                      <td>
                        <StatusBadge tone={inst.tone}>{inst.status}</StatusBadge>
                      </td>
                      <td className="text-right">
                        <div className="table-actions">
                          {inst.version !== inst.baselineVersion && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onView('execution');
                              }}
                            >
                              升级对齐
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeServiceInstance(inst.id);
                              onToast(`已解除业务实例登记 ${inst.serviceName}`, inst.hostOrPod);
                            }}
                          >
                            解绑
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AppTable>
            )
          ) : filteredDeps.length === 0 ? (
            <PageEmpty
              title="当前应用暂未引用独立基础组件"
              description="可按需引用已在「数据库服务」或「中间件服务」独立纳管的实例"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openRefModal}
                >
                  引用独立 DB / 中间件
                </button>
              }
            />
          ) : (
            <AppTable>
              <thead>
                <tr>
                  <th>消费方应用</th>
                  <th>独立组件类别</th>
                  <th>被引用的独立实例</th>
                  <th>连接端点</th>
                  <th>业务依赖用途</th>
                  <th className="text-right">操作（不删除底层实例）</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeps.map((ref) => (
                  <tr key={ref.id}>
                    <td className="font-semibold text-[12.5px]">{ref.appName}</td>
                    <td>
                      <span className="badge badge-info">{ref.category}</span>
                    </td>
                    <td>
                      <strong className="mono text-[13px]">{ref.targetName}</strong>
                    </td>
                    <td className="mono text-[12px]">{ref.endpoint}</td>
                    <td className="text-[12.5px] text-[var(--text-secondary)]">
                      {ref.purpose}
                    </td>
                    <td className="text-right">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onView(ref.targetView)}
                        >
                          独立组件控制台 ›
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={() => {
                            unbindAppInfraRef(ref.id);
                            onToast(
                              '已解除应用依赖引用',
                              `底层独立实例 ${ref.targetName} 不受影响，仍继续独立运行`,
                            );
                          }}
                        >
                          解除引用
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          )}
        </section>
      </PageSplitLayout>

      {/* Modal 1: Register Application's Own Stateless Business Process Instance */}
      <AppModal
        visible={bindOpen}
        size="md"
        title="登记应用自身业务进程实例"
        subtitle="仅登记应用层的无状态业务进程（数据库、Redis、MQ 请在各自独立模块维护后再按需引用）"
        onCancel={() => setBindOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setBindOpen(false)}>
              取消
            </button>
            <button type="submit" form="bind-process-form" className="btn btn-primary">
              确认登记进程实例
            </button>
          </>
        }
      >
        <form
          id="bind-process-form"
          onSubmit={handleRegisterProcess}
          className="flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>归属业务应用 *</span>
              <select value={appName} onChange={(e) => setAppName(e.target.value)}>
                <option value="订单应用">订单应用</option>
                <option value="支付应用">支付应用</option>
                <option value="库存应用">库存应用</option>
                <option value="会员应用">会员应用</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>业务进程名 *</span>
              <select
                value={svcName}
                onChange={(e) => {
                  const val = e.target.value;
                  setSvcName(val);
                  if (val === 'order-api') { setVersion('v4.12.0'); setPort('8080'); }
                  if (val === 'order-worker') { setVersion('v4.12.0'); setPort('8088'); }
                  if (val === 'payment-service') { setVersion('v2.7.1'); setPort('8090'); }
                  if (val === 'inventory-service') { setVersion('v3.2.5'); setPort('8082'); }
                }}
              >
                <option value="order-api">order-api</option>
                <option value="order-worker">order-worker</option>
                <option value="payment-service">payment-service</option>
                <option value="inventory-service">inventory-service</option>
              </select>
            </label>
          </div>

          <label className="form-field m-0">
            <span>承载 CMDB 虚拟机 *</span>
            <select
              value={selectedHostIp}
              onChange={(e) => setSelectedHostIp(e.target.value)}
            >
              {hosts.map((h) => (
                <option key={h.ip} value={h.ip}>
                  {h.name} ({h.ip}) · {h.os}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>监听端口</span>
              <input
                className="mono"
                value={port}
                onChange={(e) => setPort(e.target.value)}
              />
            </label>
            <label className="form-field m-0">
              <span>当前进程版本</span>
              <input
                className="mono"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              />
            </label>
          </div>
        </form>
      </AppModal>

      {/* Modal 2: Reference Existing Independent Database / Middleware Instance */}
      <AppModal
        visible={refModalOpen}
        size="md"
        title="关联已独立纳管的数据库 / 中间件实例"
        subtitle="通过外键引用建立应用依赖拓扑，不复制或接管底层数据库、Redis、MQ 实例的独立运维生命周期"
        onCancel={() => setRefModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRefModalOpen(false)}>
              取消
            </button>
            <button type="submit" form="bind-infra-ref-form" className="btn btn-primary">
              建立依赖引用
            </button>
          </>
        }
      >
        <form
          id="bind-infra-ref-form"
          onSubmit={handleBindInfraRef}
          className="flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>消费方业务应用 *</span>
              <select value={refAppName} onChange={(e) => setRefAppName(e.target.value)}>
                <option value="订单应用">订单应用</option>
                <option value="支付应用">支付应用</option>
                <option value="库存应用">库存应用</option>
                <option value="会员应用">会员应用</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>独立组件类型 *</span>
              <select
                value={refCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as OpsAppInfraRefRecord['category'];
                  setRefCategory(nextCat);
                  setRefTargetId('');
                }}
              >
                <option value="数据库">数据库 (MySQL / PostgreSQL)</option>
                <option value="Redis 缓存">Redis 缓存</option>
                <option value="MQ 消息队列">MQ 消息队列 (Kafka / RabbitMQ)</option>
                <option value="Nginx 网关">Nginx 网关</option>
              </select>
            </label>
          </div>

          <label className="form-field m-0">
            <span>选择已独立登记的目标实例 *</span>
            <select
              value={refTargetId || candidateInfraOptions[0]?.id || ''}
              onChange={(e) => setRefTargetId(e.target.value)}
            >
              {candidateInfraOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name} ({opt.endpoint}) · {opt.meta}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field m-0">
            <span>依赖用途说明</span>
            <input
              value={refPurpose}
              onChange={(e) => setRefPurpose(e.target.value)}
              placeholder="例如：订单主库事务 / 热点库存缓存 / 异步解耦消费"
            />
          </label>
        </form>
      </AppModal>
    </PageContainer>
  );
};

export default InstanceListPage;
