import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Layers,
  Link2,
  Network,
  Package,
  Plus,
  Unlink,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyGovernanceSummaryBar,
  LegacyPageContainer,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

const BIZ_DOMAIN_PROFILES: Record<
  string,
  { code: string; owner: string; sla: string; defaultCred: string; desc: string }
> = {
  订单中心: {
    code: 'biz-order-core',
    owner: '王晨 (订单研发组)',
    sla: 'Tier-0 (99.99%)',
    defaultCred: 'prod-deploy-key',
    desc: '核心交易下单、履约锁库与支付结算协同域',
  },
  会员中心: {
    code: 'biz-member-growth',
    owner: '李明 (会员研发组)',
    sla: 'Tier-1 (99.95%)',
    defaultCred: 'init-delivery-batch-pass',
    desc: '用户身份体系、积分等级与营销权益域',
  },
  商品中心: {
    code: 'biz-catalog-sku',
    owner: '王晨 (商品架构组)',
    sla: 'Tier-1 (99.95%)',
    defaultCred: 'prod-deploy-key',
    desc: 'SPU/SKU 主数据与价格库存快照域',
  },
  履约中心: {
    code: 'biz-fulfillment',
    owner: '李明 (供应链组)',
    sla: 'Tier-1 (99.90%)',
    defaultCred: 'prod-deploy-key',
    desc: '仓配调度、运单路由与签收回调域',
  },
};

export interface BizScopeDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const BizScopeDetail: React.FC<BizScopeDetailProps> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    activeBizDomain,
    setActiveBizDomain,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
    allocateHostsToDomain,
    recycleHostToIdlePool,
    updateHost,
  } = useOpsWorkflow();

  const domainName = BIZ_DOMAIN_PROFILES[activeBizDomain]
    ? activeBizDomain
    : '订单中心';
  const profile = BIZ_DOMAIN_PROFILES[domainName];

  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [pickedIdleIps, setPickedIdleIps] = useState<string[]>([]);
  const [targetBatch, setTargetBatch] = useState('第 1 批 · 灰度先行');
  const [targetEnv, setTargetEnv] = useState('生产环境');

  const domainHosts = useMemo(
    () => hosts.filter((h) => h.domain === domainName),
    [hosts, domainName],
  );

  const unboundHosts = useMemo(
    () => hosts.filter((h) => !h.domain || h.domain === '未关联' || h.domain === '待分配空闲机'),
    [hosts],
  );

  const domainInstances = useMemo(
    () => serviceInstances.filter((s) => s.domain === domainName),
    [serviceInstances, domainName],
  );

  const batch1Count = domainHosts.filter((h) =>
    (h.batchGroup ?? '').includes('1'),
  ).length;
  const batch2Count = domainHosts.filter((h) =>
    (h.batchGroup ?? '').includes('2'),
  ).length;
  const monitoredCount = domainHosts.filter(
    (h) => h.monitoringStatus === '采集中',
  ).length;

  const envSummaryRows = useMemo(
    () => [
      {
        code: 'prod',
        name: '生产环境 (Production)',
        hostsCount: domainHosts.filter((h) => h.env === '生产环境').length,
        gate: '需生产变更审计上下文',
        status: '启用',
        tone: 'ok' as const,
      },
      {
        code: 'staging',
        name: '预发环境 (Staging)',
        hostsCount: domainHosts.filter((h) => h.env === '预发环境').length,
        gate: '标准角色鉴权',
        status: '启用',
        tone: 'ok' as const,
      },
      {
        code: 'test',
        name: '测试环境 (Testing)',
        hostsCount: domainHosts.filter((h) => h.env === '测试环境').length,
        gate: '开发与测试团队可见',
        status: '启用',
        tone: 'ok' as const,
      },
    ],
    [domainHosts, batch1Count, batch2Count],
  );

  const handleBindIdleHosts = (e: React.FormEvent) => {
    e.preventDefault();
    if (pickedIdleIps.length === 0) {
      onToast('请勾选待绑定主机', '至少从空闲池选择 1 台主机划转入当前业务域');
      return;
    }
    allocateHostsToDomain(pickedIdleIps, {
      domain: domainName,
      env: targetEnv,
      role: 'api',
      owner: profile.owner,
    });
    onToast(
      `已关联 ${pickedIdleIps.length} 台主机至「${domainName}」`,
      `环境：${targetEnv}（仅写入归属引用快照，不修改 CMDB 硬件标签）`,
    );
    setPickedIdleIps([]);
    setBindModalOpen(false);
  };

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 业务域详情"
        title={`业务域详情 · ${domainName}`}
        description="维护当前业务域的责任人、环境定义与主机关联快照；解绑主机仅释放归属引用，不影响 CMDB 主机独立运行。"
        extra={
          <div className="head-buttons">
            <button type="button" className="btn" onClick={() => onView('bizscope')}>
              <ArrowLeft size={13} />
              <span>返回业务域列表</span>
            </button>
            <select
              className="select"
              aria-label="切换业务域"
              value={domainName}
              onChange={(e) => setActiveBizDomain(e.target.value)}
            >
              {Object.keys(BIZ_DOMAIN_PROFILES).map((name) => (
                <option key={name} value={name}>
                  {name} ({BIZ_DOMAIN_PROFILES[name].code})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setBindModalOpen(true)}
            >
              <Plus size={13} />
              <span>关联未绑域主机 ({unboundHosts.length})</span>
            </button>
          </div>
        }
      />

      <LegacyGovernanceSummaryBar
        metrics={[
          { label: '已关联 CMDB 主机', value: `${domainHosts.length} 台`, tone: 'ok' },
          {
            label: '业务域编码',
            value: profile.code,
          },
          {
            label: '域内主机服务实例',
            value: `${domainInstances.length} 个实例`,
          },
          {
            label: '当前可关联独立主机',
            value: `${unboundHosts.length} 台`,
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 mb-3">
        <div className="card p-4 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <Layers size={14} className="text-[var(--primary)]" />
              <span className="text-[13px] font-semibold">业务域契约与负责人信息</span>
            </div>
            <span className="badge badge-info mono">{profile.sla}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-2.5 gap-x-4 text-[13px]">
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">业务域标识</span>
              <strong className="mono">{profile.code}</strong>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">域负责人</span>
              <span>{profile.owner}</span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">数据范围状态</span>
              <span>Active (按域隔离)</span>
            </div>
            <div className="col-span-2 md:col-span-3">
              <span className="block text-[11px] text-[var(--text-muted)]">业务职责边界</span>
              <span>{profile.desc}</span>
            </div>
          </div>
        </div>

        <div className="card p-4 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <Network size={14} className="text-[var(--primary)]" />
                <span className="text-[13px] font-semibold">
                  服务目录与运行摘要
                </span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center mb-3">
              <div className="rounded bg-[var(--surface-subtle)] border border-[var(--border)] p-2">
                <div className="text-[11px] text-[var(--text-muted)]">受管应用</div>
                <strong className="text-[15px] mono">2</strong>
              </div>
              <div className="rounded bg-[var(--surface-subtle)] border border-[var(--border)] p-2">
                <div className="text-[11px] text-[var(--text-muted)]">微服务数</div>
                <strong className="text-[15px] mono">4</strong>
              </div>
              <div className="rounded bg-[var(--surface-subtle)] border border-[var(--border)] p-2">
                <div className="text-[11px] text-[var(--text-muted)]">运行实例</div>
                <strong className="text-[15px] mono">{domainInstances.length}</strong>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-sm flex-1"
              onClick={() => onView('services')}
            >
              查看服务目录
            </button>
            <button
              type="button"
              className="btn btn-sm flex-1"
              onClick={() => onView('topology')}
            >
              查看运行拓扑
            </button>
            <button
              type="button"
              className="btn btn-sm flex-1"
              onClick={() => {
                setObservabilityFocus((prev) => ({
                  ...prev,
                  domain: domainName,
                  hostIp: domainHosts[0]?.ip ?? prev.hostIp,
                }));
                onView('observability');
              }}
            >
              <Activity size={12} />
              <span>域可观测</span>
            </button>
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
          <span className="text-[13px] font-semibold">域内环境矩阵</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onView('environments')}
          >
            管理环境矩阵
          </button>
        </div>
        <LegacyAppTable
          data={envSummaryRows}
          rowKey={(r) => r.code}
          columns={[
            {
              key: 'name',
              title: '环境名称 / 编码',
              render: (r) => (
                <div>
                  <strong className="text-[13px]">{r.name}</strong>
                  <span className="ml-2 badge badge-neutral mono">{r.code}</span>
                </div>
              ),
            },
            {
              key: 'hostsCount',
              title: '关联主机数',
              width: '120px',
              render: (r) => <span className="mono">{r.hostsCount} 台</span>,
            },
            {
              key: 'gate',
              title: '发布准入门禁',
              render: (r) => (
                <span className="text-[12px] text-[var(--text-secondary)]">
                  {r.gate}
                </span>
              ),
            },
            {
              key: 'status',
              title: '状态',
              width: '110px',
              render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
            },
          ]}
        />
      </div>

      <div className="card">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
          <span className="text-[13px] font-semibold">
            已绑定受管主机 ({domainHosts.length})
          </span>
          <span className="text-[12px] text-[var(--text-muted)]">
            未挂载服务实例的主机支持一键解绑退回 CMDB 空闲机池
          </span>
        </div>
        <LegacyAppTable
          data={domainHosts}
          rowKey={(r) => r.id}
          emptyText="当前业务域暂未绑定主机，点击右上角「从空闲池绑定主机」即可划入。"
          columns={[
            {
              key: 'name',
              title: '主机名 / IP',
              render: (r) => (
                <div>
                  <button
                    type="button"
                    className="font-semibold text-[var(--primary)] hover:underline mono"
                    onClick={() => {
                      setActiveHostId(r.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    {r.name}
                  </button>
                  <div className="mono text-[12px] text-[var(--text-muted)]">
                    {r.ip}:{r.sshPort} · {r.os}
                  </div>
                </div>
              ),
            },
            {
              key: 'envBatch',
              title: '关联环境',
              width: '140px',
              render: (r) => <span className="badge badge-neutral">{r.env}</span>,
            },
            {
              key: 'spec',
              title: '规格与水位',
              render: (r) => (
                <span className="mono text-[12px]">
                  {r.cpuCores}C/{r.memGb}G · CPU {r.cpuPct}% · 盘 {r.diskPct}%
                </span>
              ),
            },
            {
              key: 'services',
              title: '承载服务',
              render: (r) =>
                r.boundServices.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {r.boundServices.map((s) => (
                      <span key={s} className="badge badge-info mono">
                        {s}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[12px] text-[var(--text-muted)]">无活跃实例</span>
                ),
            },
            {
              key: 'status',
              title: '状态',
              width: '100px',
              render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
            },
            {
              key: 'action',
              title: '操作',
              width: '150px',
              align: 'right',
              render: (r) => (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setActiveHostId(r.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    主机详情
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-[var(--danger)]"
                    onClick={() => {
                      const res = recycleHostToIdlePool(r.ip);
                      if (!res.ok) {
                        onToast('解绑受保护拦截', res.reason ?? '请先下线承载服务实例');
                      } else {
                        onToast('主机已解绑退回空闲池', `${r.name} (${r.ip}) 已释放归属`);
                      }
                    }}
                  >
                    <Unlink size={12} />
                    <span>解绑</span>
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <LegacyAppModal
        visible={bindModalOpen}
        size="lg"
        title={`关联未绑域 CMDB 主机 → ${domainName}`}
        onCancel={() => setBindModalOpen(false)}
      >
        <form onSubmit={handleBindIdleHosts} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium">归属运行环境</span>
            <select
              className="select w-full"
              value={targetEnv}
              onChange={(e) => setTargetEnv(e.target.value)}
            >
              <option value="生产环境">生产环境</option>
              <option value="预发环境">预发环境</option>
              <option value="测试环境">测试环境</option>
            </select>
          </label>

          <div className="rounded border border-[var(--border)] max-h-60 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {unboundHosts.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-[var(--text-muted)]">
                当前暂无未关联业务域的主机。
              </div>
            ) : (
              unboundHosts.map((h) => {
                const checked = pickedIdleIps.includes(h.ip);
                return (
                  <label
                    key={h.ip}
                    className="flex items-center justify-between px-3 py-2.5 text-[13px] cursor-pointer hover:bg-[var(--surface-hover)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPickedIdleIps((prev) =>
                            checked
                              ? prev.filter((ip) => ip !== h.ip)
                              : [...prev, h.ip],
                          )
                        }
                      />
                      <div>
                        <strong className="mono">{h.name}</strong>
                        <span className="ml-2 mono text-[var(--text-muted)]">
                          ({h.ip})
                        </span>
                      </div>
                    </div>
                    <span className="mono text-[12px] text-[var(--text-secondary)]">
                      {h.cpuCores}C / {h.memGb}G · {h.os}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex justify-start gap-2 pt-2">
            <button
              type="button"
              className="btn"
              onClick={() => setBindModalOpen(false)}
            >
              取消
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={unboundHosts.length === 0}
            >
              <Link2 size={13} />
              <span>确认关联 ({pickedIdleIps.length})</span>
            </button>
          </div>
        </form>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default BizScopeDetail;
