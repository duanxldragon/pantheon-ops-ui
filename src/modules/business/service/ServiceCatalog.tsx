import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import type { Overlay, View } from '../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../shared';

const ServiceCatalog: React.FC<{
  onView: (v: View) => void;
  onOverlay: (v: Overlay) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onOverlay, onToast }) => {
  const services = [
    { name: 'order-api', domain: '订单中心', owner: '订单研发组', tone: 'ok', state: '健康', ver: 'v4.12.0', inst: '4 / 4', avail: '99.96%', p95: '42ms' },
    { name: 'payment-service', domain: '订单中心', owner: '支付平台组', tone: 'danger', state: '严重', ver: 'v2.7.1', inst: '2 / 3', avail: '98.24%', p95: '2.8s' },
    { name: 'inventory-service', domain: '商品中心', owner: '供应链组', tone: 'ok', state: '健康', ver: 'v3.2.5', inst: '3 / 3', avail: '99.99%', p95: '28ms' },
    { name: 'pricing-service', domain: '订单中心', owner: '价格引擎组', tone: 'ok', state: '健康', ver: 'v1.9.0', inst: '2 / 2', avail: '99.95%', p95: '34ms' },
  ];

  const [query, setQuery] = useState('');
  const [selectedSvc, setSelectedSvc] = useState('payment-service');
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  const visibleServices = services.filter(
    (s) => !query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const current = services.find((s) => s.name === selectedSvc) ?? services[1];

  const instances = [
    { id: 'payment-7d9f', kind: 'Kubernetes', loc: 'pod/payment-7d9f', ver: 'v2.7.1', state: '异常', tone: 'danger' },
    { id: 'payment-a81c', kind: 'Kubernetes', loc: 'pod/payment-a81c', ver: 'v2.7.1', state: '健康', tone: 'ok' },
    { id: 'payment-vm-01', kind: '虚拟机', loc: '10.24.6.21:8080', ver: 'v2.7.0', state: '健康', tone: 'ok' },
  ].filter((inst) => (onlyAbnormal ? inst.tone !== 'ok' : true));

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="服务管理 / 服务"
        title="服务管理"
        description="将应用、服务、实例、运行资源和负责人组织成可运营的服务模型"
        action="登记服务"
        onAction={() => onToast('已打开服务登记表单', '支持关联代码仓库、部署模板与 SLO 目标')}
        onSecondaryAction={(msg) => onToast(msg, '服务管理')}
      />

      <MetricCardGrid
        items={[
          { label: '应用', value: '18', note: '覆盖 6 个业务域' },
          { label: '服务', value: '54', note: '生产服务 42' },
          { label: '运行实例', value: '126', note: '健康 119', tone: 'ok' },
          { label: '未纳管实例', value: '7', note: '需要建立服务归属', tone: 'warn' },
        ]}
      />

      <PageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">
              <span>应用与服务</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onToast('新增服务分组', '可归属至指定业务域')}
                aria-label="新增"
              >
                <Plus size={14} />
              </button>
            </div>
            <label className="inline-search-box mb-3">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索应用或服务"
              />
            </label>

            {visibleServices.map((s) => (
              <button
                type="button"
                key={s.name}
                className={`sidebar-list-btn ${current.name === s.name ? 'active' : ''}`}
                onClick={() => setSelectedSvc(s.name)}
              >
                <span className="truncate flex-1">{s.name}</span>
                <StatusBadge tone={s.tone}>{s.state}</StatusBadge>
              </button>
            ))}
          </aside>
        }
        rightRail={
          <SideRailPanel
            title="服务动态"
            extra={
              <button type="button" className="btn btn-sm" onClick={() => onView('observability')}>
                联合观测
              </button>
            }
          >
            <div className="flex flex-col gap-3 mt-2">
              {[
                { time: '14:26', kind: '告警', desc: '支付成功率低于 95%', tone: 'danger' },
                { time: '14:23', kind: 'K8s', desc: 'Pod payment-7d9f 重启', tone: 'warn' },
                { time: '14:20', kind: '部署', desc: '发布 v2.7.1', tone: 'run' },
                { time: '昨天', kind: '变更', desc: '连接池上限 50 → 80', tone: 'ok' },
              ].map((e) => (
                <div key={e.time + e.kind} className="p-2.5 rounded-lg border border-[#edf1f6] text-[12.5px]">
                  <div className="flex items-center justify-between mb-1">
                    <strong>{e.kind}</strong>
                    <time className="text-[11.5px] text-[#667085] mono">{e.time}</time>
                  </div>
                  <span className="text-[#475467]">{e.desc}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-wide mt-4"
              onClick={() => onView('topology')}
            >
              查看完整故障时间线
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="p-4 rounded-xl border border-[#e2e7ef] bg-[#f8fafc]">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-[#155eef] text-white font-bold text-[18px] grid place-items-center">
                  {current.name[0].toUpperCase()}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold m-0">{current.name}</h2>
                    <StatusBadge tone={current.tone}>{current.state}</StatusBadge>
                  </div>
                  <p className="text-[12.5px] text-[#667085] m-0 mt-0.5">
                    {current.domain} · 负责人：{current.owner}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="btn btn-sm" onClick={() => onView('topology')}>
                  打开运行拓扑
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOverlay('deployConfirm')}
                >
                  发起部署
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular">
              <div className="p-3 rounded-lg bg-white border border-[#e6ebf2]">
                <span className="text-[12px] text-[#667085]">生产版本</span>
                <strong className="block text-[17px] mt-1">{current.ver}</strong>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#e6ebf2]">
                <span className="text-[12px] text-[#667085]">实例健康</span>
                <strong className="block text-[17px] mt-1">{current.inst}</strong>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#e6ebf2]">
                <span className="text-[12px] text-[#667085]">可用性</span>
                <strong className="block text-[17px] mt-1">{current.avail}</strong>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#e6ebf2]">
                <span className="text-[12px] text-[#667085]">P95 延迟</span>
                <strong className="block text-[17px] mt-1">{current.p95}</strong>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>生产实例</strong>
                <small>prod · {instances.length} 个实例</small>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
                onClick={() => setOnlyAbnormal((v) => !v)}
              >
                {onlyAbnormal ? '显示全部' : '仅看异常'}
              </button>
            </div>
            <div className="divide-y divide-[#edf1f6]">
              {instances.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="min-w-0">
                    <strong className="block">{r.id}</strong>
                    <small className="text-[12px] text-[#667085] mono">{r.loc}</small>
                  </div>
                  <span className="text-[#475467] hidden sm:inline">{r.kind}</span>
                  <span className="mono">{r.ver}</span>
                  <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onView('instances')}
                  >
                    详情 ›
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default ServiceCatalog;
