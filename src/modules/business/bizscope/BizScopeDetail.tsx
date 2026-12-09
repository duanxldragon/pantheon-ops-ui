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
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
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

  const idleHosts = useMemo(
    () => hosts.filter((h) => h.domain === '待分配空闲机' || h.status === '待分配'),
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
        batches: `第 1 批灰度 (${batch1Count} 台) → 第 2 批主力 (${batch2Count} 台)`,
        gate: '需生产变更审批 + 金丝雀观察 10m',
        status: '受控运行',
        tone: 'ok' as const,
      },
      {
        code: 'staging',
        name: '预发联调环境 (Staging)',
        hostsCount: domainHosts.filter((h) => h.env === '预发环境').length || 2,
        batches: '单批同步验证',
        gate: '自动镜像基线校验',
        status: '基线一致',
        tone: 'ok' as const,
      },
      {
        code: 'test',
        name: '集成测试环境 (Testing)',
        hostsCount: domainHosts.filter((h) => h.env === '测试环境').length || 1,
        batches: 'CI 持续自动触发',
        gate: '免审批快速迭代',
        status: '活跃',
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
      batchGroup: targetBatch,
    });
    onToast(
      `已划转 ${pickedIdleIps.length} 台主机至「${domainName}」`,
      `环境：${targetEnv} · 批次：${targetBatch}`,
    );
    setPickedIdleIps([]);
    setBindModalOpen(false);
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 业务域详情"
        title={`业务域详情 · ${domainName} (/business/bizscope/${profile.code})`}
        description="对齐 pantheon-ops BizScopeDetail 二级路由页：集中管理业务域环境矩阵、服务目录摘要与受管主机分批绑定/解绑。"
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
              className="btn"
              onClick={() => {
                if (domainHosts.length > 0) {
                  setWorkflowTargetIps(domainHosts.map((h) => h.ip));
                }
                onView('components');
              }}
            >
              <Package size={13} />
              <span>按域部署组件</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setBindModalOpen(true)}
            >
              <Plus size={13} />
              <span>从空闲池绑定主机 ({idleHosts.length})</span>
            </button>
          </div>
        }
      />

      <GovernanceSummaryBar
        metrics={[
          { label: '归属受管主机', value: `${domainHosts.length} 台`, tone: 'ok' },
          {
            label: '生产灰度 / 主力批次',
            value: `${batch1Count} 灰 / ${batch2Count} 主`,
          },
          {
            label: '关联服务实例',
            value: `${domainInstances.length} 个实例`,
          },
          {
            label: '监控探针覆盖',
            value: `${monitoredCount} / ${domainHosts.length} 台`,
            tone: monitoredCount === domainHosts.length ? 'ok' : 'warn',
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
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-2.5 gap-x-4 text-[12.5px]">
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">业务域标识</span>
              <strong className="mono">{profile.code}</strong>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">域负责人</span>
              <span>{profile.owner}</span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">默认部署凭据</span>
              <span className="mono">{profile.defaultCred}</span>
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
                  服务目录与观测摘要 (CatalogScopeSummary)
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
          <span className="text-[13px] font-semibold">下辖环境与灰度分批策略</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onView('environments')}
          >
            管理环境矩阵
          </button>
        </div>
        <AppTable
          data={envSummaryRows}
          rowKey={(r) => r.code}
          columns={[
            {
              key: 'name',
              title: '环境名称 / 编码',
              render: (r) => (
                <div>
                  <strong className="text-[12.5px]">{r.name}</strong>
                  <span className="ml-2 badge badge-neutral mono">{r.code}</span>
                </div>
              ),
            },
            {
              key: 'hostsCount',
              title: '纳管主机',
              width: '100px',
              render: (r) => <span className="mono">{r.hostsCount} 台</span>,
            },
            {
              key: 'batches',
              title: '分批拓扑',
              render: (r) => <span className="text-[12px]">{r.batches}</span>,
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
          <span className="text-[11.5px] text-[var(--text-muted)]">
            未挂载服务实例的主机支持一键解绑退回 CMDB 空闲机池
          </span>
        </div>
        <AppTable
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
                  <div className="mono text-[11.5px] text-[var(--text-muted)]">
                    {r.ip}:{r.sshPort} · {r.os}
                  </div>
                </div>
              ),
            },
            {
              key: 'envBatch',
              title: '环境与发布批次',
              width: '230px',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <span className="badge badge-neutral">{r.env}</span>
                  <select
                    className="select h-7 text-[12px]"
                    value={r.batchGroup ?? '第 1 批 · 灰度先行'}
                    onChange={(e) => {
                      updateHost(r.ip, { batchGroup: e.target.value });
                      onToast(
                        '主机发布批次已调整',
                        `${r.name} 已调整为「${e.target.value}」`,
                      );
                    }}
                  >
                    <option value="第 1 批 · 灰度先行">第 1 批 · 灰度先行</option>
                    <option value="第 2 批 · 生产主力">第 2 批 · 生产主力</option>
                    <option value="独立存储批次">独立存储批次</option>
                  </select>
                </div>
              ),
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

      <AppModal
        visible={bindModalOpen}
        size="lg"
        title={`从 CMDB 空闲机池划转绑定主机 → ${domainName}`}
        onCancel={() => setBindModalOpen(false)}
      >
        <form onSubmit={handleBindIdleHosts} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">目标运行环境</span>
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
            <label className="block space-y-1">
              <span className="text-[12px] font-medium">默认发布批次</span>
              <select
                className="select w-full"
                value={targetBatch}
                onChange={(e) => setTargetBatch(e.target.value)}
              >
                <option value="第 1 批 · 灰度先行">第 1 批 · 灰度先行</option>
                <option value="第 2 批 · 生产主力">第 2 批 · 生产主力</option>
              </select>
            </label>
          </div>

          <div className="rounded border border-[var(--border)] max-h-60 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {idleHosts.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-[var(--text-muted)]">
                当前空闲机池暂无待分配主机，可前往 CMDB 批量导入新交付服务器。
              </div>
            ) : (
              idleHosts.map((h) => {
                const checked = pickedIdleIps.includes(h.ip);
                return (
                  <label
                    key={h.ip}
                    className="flex items-center justify-between px-3 py-2.5 text-[12.5px] cursor-pointer hover:bg-[var(--surface-hover)]"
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

          <div className="flex justify-end gap-2 pt-2">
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
              disabled={idleHosts.length === 0}
            >
              <Link2 size={13} />
              <span>确认划转绑定 ({pickedIdleIps.length})</span>
            </button>
          </div>
        </form>
      </AppModal>
    </PageContainer>
  );
};

export default BizScopeDetail;
