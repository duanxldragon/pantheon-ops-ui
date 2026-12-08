import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../shared';

const HostBinding: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [items, setItems] = useState([
    { name: 'ops-prod-18', kind: '主机', env: '生产环境', rec: '订单中心 / prod', conf: '84%', risk: '高', tone: 'warn' as const, done: false },
    { name: 'payment-cache-02', kind: 'Redis', env: '生产环境', rec: '订单中心 / prod', conf: '96%', risk: '高', tone: 'warn' as const, done: false },
    { name: 'staging-runner-04', kind: '主机', env: '预发环境', rec: '研发效能 / staging', conf: '72%', risk: '中', tone: 'run' as const, done: false },
    { name: 'shared-minio', kind: '对象存储', env: '生产环境', rec: '平台共享域', conf: '冲突', risk: '冲突', tone: 'danger' as const, done: false },
  ]);
  const [selectedName, setSelectedName] = useState('ops-prod-18');
  const active = items.find((i) => i.name === selectedName) ?? items[0];

  const confirmOwnership = (name: string) => {
    setItems((prev) =>
      prev.map((i) => (i.name === name ? { ...i, done: true, risk: '已归属', tone: 'ok' as unknown as 'warn' } : i)),
    );
    onToast(`已完成 ${name} 归属确认`, '已同步更新 CMDB 与权限边界');
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 资源归属"
        title="资源归属工作台"
        description="识别未归属、冲突归属和跨域共享资源，保持权限与变更边界准确"
        action="批量分配"
        onAction={() => onToast('批量分配已就绪', '当前 3 个高置信度资源支持一键确认')}
        onSecondaryAction={(msg) => onToast(msg, '资源归属')}
      />

      <MetricCardGrid
        items={[
          { label: '已归属资源', value: '1,236', note: '覆盖率 96.3%', tone: 'ok' },
          { label: '待认领', value: String(31 - items.filter((i) => i.done).length), note: '生产资源 7', tone: 'warn' },
          { label: '归属冲突', value: '4', note: '被多个业务域声明', tone: 'danger' },
          { label: '共享资源', value: '13', note: '已定义访问边界' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="归属依据">
            <h3 className="text-[16px] font-bold mb-3">{active.name}</h3>
            <div className="flex flex-col gap-2">
              {[
                { tag: '部署', title: '订单服务部署 18 次', desc: '最近一次 2 小时前' },
                { tag: '网络', title: '主要访问 order-db', desc: '流量占比 86%' },
                { tag: '标签', title: 'owner=order-team', desc: '由云平台同步' },
              ].map((ev) => (
                <div key={ev.tag} className="p-3 rounded-lg border border-[#e2e7ef]">
                  <span className="evidence-tag">{ev.tag}</span>
                  <strong className="block text-[13px] mt-1">{ev.title}</strong>
                  <small className="text-[12px] text-[#667085]">{ev.desc}</small>
                </div>
              ))}
            </div>
            <div className="mt-4 p-3 rounded-lg bg-[#eef4ff] border border-[#c7d9ff] flex items-center justify-between">
              <strong className="text-[13px]">{active.rec}</strong>
              <span className="text-[12px] font-semibold text-[#155eef] tabular">
                置信度 {active.conf}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide mt-3"
              disabled={active.done}
              onClick={() => confirmOwnership(active.name)}
            >
              {active.done ? '已完成归属确认' : '确认归属'}
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>待处理资源</strong>
              <small>按风险优先排序</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('智能推荐完成', '已根据最近部署与流量关系计算置信度')}
            >
              重新评估推荐
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {items.map((r) => (
              <div
                key={r.name}
                onClick={() => setSelectedName(r.name)}
                className={`p-4 flex items-center gap-4 cursor-pointer ${
                  active.name === r.name ? 'bg-[#eef4ff]' : 'hover:bg-[#f8fafc]'
                }`}
              >
                <span className="record-badge-icon font-bold">{r.kind[0]}</span>
                <div className="flex-1 min-w-0">
                  <strong className="block text-[13.5px]">{r.name}</strong>
                  <small className="text-[12px] text-[#667085]">
                    {r.kind} · {r.env}
                  </small>
                </div>
                <div className="text-right hidden sm:block">
                  <small className="block text-[11.5px] text-[#667085]">推荐归属</small>
                  <b className="text-[13px]">{r.rec}</b>
                </div>
                <StatusBadge tone={r.done ? 'ok' : r.tone}>{r.risk}</StatusBadge>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={r.done}
                  onClick={(e) => {
                    e.stopPropagation();
                    confirmOwnership(r.name);
                  }}
                >
                  {r.done ? '已处理' : '确认'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default HostBinding;
