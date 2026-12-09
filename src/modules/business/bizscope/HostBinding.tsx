import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Layers,
  Package,
  Play,
  RotateCcw,
  Server,
  Upload,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type OpsHostAsset,
} from '../shared';

const HostBinding: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    allocateHostsToDomain,
    recycleHostToIdlePool,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [tab, setTab] = useState<'idle' | 'allocated'>('idle');
  const [domainFilter, setDomainFilter] = useState('全部业务域');
  const [selectedIdleIps, setSelectedIdleIps] = useState<string[]>([]);
  const [focusedIp, setFocusedIp] = useState<string>(hosts[0]?.ip ?? '');

  // Target domain allocation form (with multi-batch staging!)
  const [targetDomain, setTargetDomain] = useState('订单中心');
  const [targetEnv, setTargetEnv] = useState('生产环境');
  const [targetBatch, setTargetBatch] = useState('第 1 批 · 灰度先行');
  const [targetRole, setTargetRole] = useState('api');
  const [targetOwner, setTargetOwner] = useState('订单研发组');

  // Post-allocation workflow handoff banner
  const [recentAllocated, setRecentAllocated] = useState<{
    ips: string[];
    domain: string;
    env: string;
    batch: string;
  } | null>(null);

  // Recycle block alert
  const [recycleBlockedReason, setRecycleBlockedReason] = useState<string | null>(null);

  // Transfer single allocated host modal
  const [transferTarget, setTransferTarget] = useState<OpsHostAsset | null>(null);

  const idleHosts = useMemo(
    () => hosts.filter((h) => h.domain === '待分配空闲机' || h.status === '待分配'),
    [hosts],
  );

  const allocatedHosts = useMemo(
    () => hosts.filter((h) => h.domain !== '待分配空闲机' && h.status !== '待分配'),
    [hosts],
  );

  const filteredAllocated = useMemo(
    () =>
      allocatedHosts.filter(
        (h) => domainFilter === '全部业务域' || h.domain === domainFilter,
      ),
    [allocatedHosts, domainFilter],
  );

  const currentList = tab === 'idle' ? idleHosts : filteredAllocated;
  const focusedHost =
    currentList.find((h) => h.ip === focusedIp) ??
    hosts.find((h) => h.ip === focusedIp) ??
    currentList[0] ??
    hosts[0];

  const toggleIdleSelect = (ip: string) => {
    setSelectedIdleIps((prev) =>
      prev.includes(ip) ? prev.filter((x) => x !== ip) : [...prev, ip],
    );
  };

  const allIdleSelected =
    idleHosts.length > 0 && idleHosts.every((h) => selectedIdleIps.includes(h.ip));

  const handleBatchAllocate = () => {
    const ipsToAllocate =
      selectedIdleIps.length > 0
        ? selectedIdleIps
        : idleHosts.slice(0, 1).map((h) => h.ip);
    if (ipsToAllocate.length === 0) {
      onToast('当前空闲机池为空', '可前往 CMDB 批量导入新交付服务器');
      return;
    }

    allocateHostsToDomain(ipsToAllocate, {
      domain: targetDomain,
      env: targetEnv,
      role: targetRole,
      owner: targetOwner,
      batchGroup: targetBatch,
    });
    setRecentAllocated({
      ips: ipsToAllocate,
      domain: targetDomain,
      env: targetEnv,
      batch: targetBatch,
    });
    setSelectedIdleIps([]);
    setRecycleBlockedReason(null);
    onToast(
      `已分批划转 ${ipsToAllocate.length} 台主机至「${targetDomain}」`,
      `${targetEnv} · ${targetBatch} · 角色 ${targetRole}`,
    );
  };

  const handleRecycleHost = (host: OpsHostAsset) => {
    const res = recycleHostToIdlePool(host.ip);
    if (!res.ok) {
      setRecycleBlockedReason(res.reason || '主机仍存在服务引用，禁止直接回收');
      onToast('下架回收已被安全策略拦截', `${host.name} 仍承载运行中的服务实例`);
      return;
    }
    setRecycleBlockedReason(null);
    onToast(
      `主机 ${host.name} (${host.ip}) 已下架回收到空闲机池`,
      '已解除原业务域授权边界，可重新分配给其他业务线',
    );
  };

  const domains = useMemo(() => {
    const set = new Set<string>(['订单中心', '会员中心', '商品中心']);
    allocatedHosts.forEach((h) => set.add(h.domain));
    return ['全部业务域', ...Array.from(set)];
  }, [allocatedHosts]);

  const hostsWithServicesCount = allocatedHosts.filter(
    (h) => h.boundServices.length > 0,
  ).length;

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 资源归属与上下架生命周期"
        title="空闲机池划转与业务归属工作台"
        description="承接 CMDB 新导入的待分配空闲机，按「业务域 + 环境 + 角色 + 责任团队」完成上架确权；下架回收时自动校验服务实例引用，防止误回收生产承载节点"
        extra={
          <div className="head-buttons">
            {onView && (
              <button
                type="button"
                className="btn"
                onClick={() => onView('cmdb')}
              >
                <Upload size={14} />
                <span>去 CMDB 批量导入新机</span>
              </button>
            )}
            {onView && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onView('instances')}
              >
                <Layers size={14} />
                <span>前往绑定服务实例</span>
              </button>
            )}
          </div>
        }
      />

      <MetricCardGrid
        items={[
          {
            label: '待分配空闲机池',
            value: `${idleHosts.length} 台`,
            note: idleHosts.length > 0 ? '来自 CMDB 初始纳管或回收机器' : '空闲机已全部认领',
            tone: idleHosts.length > 0 ? 'warn' : 'ok',
          },
          {
            label: '已确权业务主机',
            value: `${allocatedHosts.length} 台`,
            note: `归属覆盖率 ${Math.round((allocatedHosts.length / Math.max(1, hosts.length)) * 100)}%`,
            tone: 'ok',
          },
          {
            label: '承载服务实例节点',
            value: `${hostsWithServicesCount} 台`,
            note: '受运行引用保护，禁止直接下架回收',
          },
          {
            label: '空闲可安全回收节点',
            value: `${allocatedHosts.length - hostsWithServicesCount} 台`,
            note: '无运行服务绑定，支持一键退回资源池',
          },
        ]}
      />

      {recentAllocated && (
        <div className="panel p-3.5 mb-4 border-[#abefc6] bg-[#ecfdf3] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-[#067647]">
            <CheckCircle2 size={18} className="shrink-0" />
            <div className="text-[13px]">
              <strong>
                已完成 {recentAllocated.ips.length} 台主机分批上架确权（{recentAllocated.domain} ·{' '}
                {recentAllocated.env} · {recentAllocated.batch}）
              </strong>
              <span className="block text-[12px] mono">
                IP: {recentAllocated.ips.join(', ')}
              </span>
            </div>
          </div>
          {onView && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setWorkflowTargetIps(recentAllocated.ips);
                  onView('components');
                }}
              >
                <Package size={13} />
                <span>下一步：给本批机器安装组件与监控采集器</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onView('instances')}
              >
                <span>挂载到服务实例</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setWorkflowTargetIps(recentAllocated.ips);
                  onView('adhoc');
                }}
              >
                <Play size={13} />
                <span>带入跑初始化脚本</span>
              </button>
            </div>
          )}
        </div>
      )}

      {recycleBlockedReason && (
        <div className="insight-box danger mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <div>
              <strong>下架回收安全拦截（防止生产断流）</strong>
              <p className="m-0 mt-0.5">{recycleBlockedReason}</p>
            </div>
          </div>
          {onView && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onView('instances')}
            >
              <span>前往「服务实例」解绑下线</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}

      <PageSplitLayout
        rightRail={
          focusedHost ? (
            <SideRailPanel
              title="主机归属与引用审查"
              extra={<StatusBadge tone={focusedHost.tone}>{focusedHost.status}</StatusBadge>}
            >
              <h3 className="text-[15px] font-bold mb-2 mono">
                {focusedHost.name} ({focusedHost.ip})
              </h3>
              <dl className="kv-dl">
                <dt>当前业务域</dt>
                <dd>{focusedHost.domain}</dd>
                <dt>所属环境</dt>
                <dd>{focusedHost.env}</dd>
                <dt>节点角色</dt>
                <dd className="mono">{focusedHost.role}</dd>
                <dt>硬件规格</dt>
                <dd className="mono">
                  {focusedHost.cpuCores}C / {focusedHost.memGb}G / {focusedHost.diskGb}G
                </dd>
                <dt>托管凭据</dt>
                <dd className="mono">
                  {focusedHost.credentialName} ({focusedHost.sshUser})
                </dd>
                <dt>责任团队</dt>
                <dd>{focusedHost.owner}</dd>
              </dl>

              <span className="section-micro-label">
                下架回收前置检查（服务引用 {focusedHost.boundServices.length}）
              </span>
              {focusedHost.boundServices.length > 0 ? (
                <div className="p-3 rounded-lg bg-[#fef3f2] border border-[#fecdca] text-[12px] text-[#b42318]">
                  <strong className="block mb-1">不可直接回收到空闲机池</strong>
                  <span>
                    正在运行实例：{focusedHost.boundServices.join(', ')}。须先在服务实例模块摘除流量并解绑。
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#ecfdf3] border border-[#abefc6] text-[12px] text-[#067647]">
                  <strong className="block mb-1">无活跃服务引用</strong>
                  <span>该节点当前未承载服务进程，可安全跨业务域调拨或退回空闲机池。</span>
                </div>
              )}

              {focusedHost.domain !== '待分配空闲机' && (
                <div className="flex flex-col gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => setTransferTarget(focusedHost)}
                  >
                    跨业务域调拨归属
                  </button>
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => handleRecycleHost(focusedHost)}
                  >
                    <RotateCcw size={14} />
                    <span>下架回收到空闲机池</span>
                  </button>
                </div>
              )}
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <div className="card-head flex-wrap gap-3">
            <div className="segmented">
              <button
                type="button"
                className={`whitespace-nowrap px-3.5 ${tab === 'idle' ? 'on-blue' : ''}`}
                onClick={() => setTab('idle')}
              >
                待分配空闲机池 ({idleHosts.length})
              </button>
              <button
                type="button"
                className={`whitespace-nowrap px-3.5 ${tab === 'allocated' ? 'on-blue' : ''}`}
                onClick={() => setTab('allocated')}
              >
                已归属业务主机治理 ({allocatedHosts.length})
              </button>
            </div>

            {tab === 'allocated' && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {domains.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`btn btn-sm ${domainFilter === d ? 'btn-primary' : ''}`}
                    onClick={() => setDomainFilter(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
          </div>

          {tab === 'idle' ? (
            <>
              <div className="mx-4 mt-3 mb-2 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <strong className="text-[13.5px]">
                    空闲机批量上架目标配置（勾选下方空闲机后一键划转）
                  </strong>
                  <span className="text-[12px] text-[var(--text-muted)]">
                    已选 {selectedIdleIps.length} 台空闲主机
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
                  <label className="form-field m-0">
                    <span>目标业务域</span>
                    <select
                      value={targetDomain}
                      onChange={(e) => setTargetDomain(e.target.value)}
                    >
                      <option value="订单中心">订单中心</option>
                      <option value="会员中心">会员中心</option>
                      <option value="商品中心">商品中心</option>
                      <option value="基础设施">基础设施</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>运行环境</span>
                    <select
                      value={targetEnv}
                      onChange={(e) => setTargetEnv(e.target.value)}
                    >
                      <option value="生产环境">生产环境</option>
                      <option value="预发环境">预发环境</option>
                      <option value="测试环境">测试环境</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>发布分批批次</span>
                    <select
                      value={targetBatch}
                      onChange={(e) => setTargetBatch(e.target.value)}
                    >
                      <option value="第 1 批 · 灰度先行">第 1 批 · 灰度先行</option>
                      <option value="第 2 批 · 生产主力">第 2 批 · 生产主力</option>
                      <option value="第 3 批 · 灾备保底">第 3 批 · 灾备保底</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>分层角色</span>
                    <select
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                    >
                      <option value="api">api (接口层)</option>
                      <option value="worker">worker (任务层)</option>
                      <option value="web">web (网关层)</option>
                      <option value="db">db (数据存储)</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>责任团队</span>
                    <input
                      value={targetOwner}
                      onChange={(e) => setTargetOwner(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary h-[36px]"
                    disabled={idleHosts.length === 0}
                    onClick={handleBatchAllocate}
                  >
                    确认分批划转 (
                    {selectedIdleIps.length > 0
                      ? selectedIdleIps.length
                      : Math.min(1, idleHosts.length)}{' '}
                    台)
                  </button>
                </div>
              </div>

              {idleHosts.length === 0 ? (
                <PageEmpty
                  title="空闲机池暂无待分配主机"
                  description="CMDB 中所有主机均已分配到具体业务域；如有新服务器交付，请先在 CMDB 批量导入"
                  action={
                    onView ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onView('cmdb')}
                      >
                        前往 CMDB 批量导入主机
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                <AppTable>
                  <thead>
                    <tr>
                      <th className="w-9">
                        <input
                          type="checkbox"
                          aria-label="全选空闲机"
                          checked={allIdleSelected}
                          onChange={() =>
                            setSelectedIdleIps(
                              allIdleSelected ? [] : idleHosts.map((h) => h.ip),
                            )
                          }
                          className="w-4 h-4 accent-[var(--primary)]"
                        />
                      </th>
                      <th>空闲主机名</th>
                      <th>IP:端口</th>
                      <th>自动采集硬件配置</th>
                      <th>操作系统</th>
                      <th>初始纳管凭据</th>
                      <th className="text-right">单机快捷上架</th>
                    </tr>
                  </thead>
                  <tbody>
                    {idleHosts.map((h) => {
                      const checked = selectedIdleIps.includes(h.ip);
                      return (
                        <tr
                          key={h.ip}
                          className={focusedHost?.ip === h.ip ? 'selected' : ''}
                          onClick={() => setFocusedIp(h.ip)}
                        >
                          <td onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`选择空闲机 ${h.name}`}
                              checked={checked}
                              onChange={() => toggleIdleSelect(h.ip)}
                              className="w-4 h-4 accent-[var(--primary)]"
                            />
                          </td>
                          <td>
                            <div className="cell-primary">
                              <span className="record-badge-icon">
                                <Server size={14} />
                              </span>
                              <strong>{h.name}</strong>
                            </div>
                          </td>
                          <td className="mono">
                            {h.ip}:{h.sshPort}
                          </td>
                          <td className="mono">
                            {h.cpuCores}C / {h.memGb}G / {h.diskGb}G
                          </td>
                          <td>{h.os}</td>
                          <td className="mono text-[12px]">
                            {h.credentialName} ({h.sshUser})
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                allocateHostsToDomain([h.ip], {
                                  domain: targetDomain,
                                  env: targetEnv,
                                  role: targetRole,
                                  owner: targetOwner,
                                  batchGroup: targetBatch,
                                });
                                setRecentAllocated({
                                  ips: [h.ip],
                                  domain: targetDomain,
                                  env: targetEnv,
                                  batch: targetBatch,
                                });
                                onToast(
                                  `已将 ${h.name} 上架至「${targetDomain}」`,
                                  `${targetEnv} · ${targetRole}`,
                                );
                              }}
                            >
                              划入{targetDomain}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </AppTable>
              )}
            </>
          ) : (
            <AppTable>
              <thead>
                <tr>
                  <th>业务主机</th>
                  <th>IP 地址</th>
                  <th>所属业务域 / 环境</th>
                  <th>角色 / 负责人</th>
                  <th>承载服务实例</th>
                  <th>状态</th>
                  <th className="text-right">治理操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredAllocated.map((h) => (
                  <tr
                    key={h.ip}
                    className={focusedHost?.ip === h.ip ? 'selected' : ''}
                    onClick={() => setFocusedIp(h.ip)}
                  >
                    <td>
                      <strong className="block text-[13px]">{h.name}</strong>
                      <small className="mono text-[11.5px] text-[var(--text-muted)]">
                        {h.cpuCores}C/{h.memGb}G · {h.os}
                      </small>
                    </td>
                    <td className="mono">{h.ip}</td>
                    <td>
                      <strong className="block text-[12.5px]">{h.domain}</strong>
                      <small className="text-[11.5px] text-[var(--text-muted)]">
                        {h.env} · {h.batchGroup ?? '第 1 批 · 灰度先行'}
                      </small>
                    </td>
                    <td>
                      <span className="mono text-[12px] block">{h.role}</span>
                      <small className="text-[11.5px] text-[var(--text-muted)]">{h.owner}</small>
                    </td>
                    <td>
                      {h.boundServices.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {h.boundServices.map((s) => (
                            <StatusBadge key={s} tone="run">
                              {s}
                            </StatusBadge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">
                          无绑定实例（可回收）
                        </span>
                      )}
                    </td>
                    <td>
                      <StatusBadge tone={h.tone}>{h.status}</StatusBadge>
                    </td>
                    <td className="text-right">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTransferTarget(h);
                          }}
                        >
                          调拨
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRecycleHost(h);
                          }}
                        >
                          回收到空闲池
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

      <AppModal
        visible={!!transferTarget}
        size="sm"
        title={`跨业务域调拨 · ${transferTarget?.name ?? ''}`}
        subtitle={`${transferTarget?.ip ?? ''} · 原归属：${transferTarget?.domain ?? ''}`}
        onCancel={() => setTransferTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setTransferTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!transferTarget) return;
                allocateHostsToDomain([transferTarget.ip], {
                  domain: targetDomain,
                  env: targetEnv,
                  role: targetRole,
                  owner: targetOwner,
                });
                onToast(
                  `已完成 ${transferTarget.name} 归属调拨`,
                  `新归属：${targetDomain} · ${targetEnv}`,
                );
                setTransferTarget(null);
              }}
            >
              确认调拨
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="form-field m-0">
            <span>新业务域</span>
            <select value={targetDomain} onChange={(e) => setTargetDomain(e.target.value)}>
              <option value="订单中心">订单中心</option>
              <option value="会员中心">会员中心</option>
              <option value="商品中心">商品中心</option>
              <option value="基础设施">基础设施</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>目标环境</span>
            <select value={targetEnv} onChange={(e) => setTargetEnv(e.target.value)}>
              <option value="生产环境">生产环境</option>
              <option value="预发环境">预发环境</option>
              <option value="测试环境">测试环境</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>责任团队</span>
            <input value={targetOwner} onChange={(e) => setTargetOwner(e.target.value)} />
          </label>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default HostBinding;
