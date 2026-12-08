import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { AppTable, PageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../shared';

const BizScopeList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [ownerFilter, setOwnerFilter] = useState('全部');

  const domains = [
    { name: '订单中心', desc: '核心交易域', owner: '王晨', res: 28, svc: 6, risk: 1, health: '95%', note: '生产版本落后预发 1 个版本' },
    { name: '会员中心', desc: '用户与权益', owner: '李明', res: 16, svc: 4, risk: 0, health: '100%', note: '环境版本一致' },
    { name: '商品中心', desc: '商品与库存', owner: '王晨', res: 21, svc: 5, risk: 2, health: '97%', note: '环境版本一致' },
    { name: '履约中心', desc: '物流与履约', owner: '李明', res: 19, svc: 4, risk: 2, health: '91%', note: '生产副本容量低于测试环境' },
  ].filter((d) => {
    const matchQ = !query.trim() || d.name.includes(query.trim()) || d.desc.includes(query.trim());
    const matchO = ownerFilter === '全部' || d.owner === ownerFilter;
    return matchQ && matchO;
  });

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 总览"
        title="业务域与环境全景"
        description="从业务边界查看服务、资源、环境差异和交付状态"
        action="创建业务域"
        onAction={() => onToast('已打开业务域创建向导', '可定义环境链、负责人与资源配额')}
        onSecondaryAction={(msg) => onToast(msg, '业务域')}
      />

      <div className="panel mb-4">
        <div className="search-toolbar border-b-0">
          <label className="search-input-wrap">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索业务域名称或职责"
            />
          </label>
          <div className="segmented">
            <button
              type="button"
              className={viewMode === 'grid' ? 'on-blue' : ''}
              onClick={() => setViewMode('grid')}
            >
              全景视图
            </button>
            <button
              type="button"
              className={viewMode === 'list' ? 'on-blue' : ''}
              onClick={() => setViewMode('list')}
            >
              列表视图
            </button>
          </div>
          <select
            className="filter-select ml-auto"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="筛选负责人"
          >
            <option value="全部">负责人：全部</option>
            <option value="王晨">负责人：王晨</option>
            <option value="李明">负责人：李明</option>
          </select>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {domains.map((d, i) => (
            <section
              key={d.name}
              className={`panel p-4 ${d.risk > 0 && i === 0 ? 'border-[#fecdca]' : ''}`}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="record-badge-icon font-bold">{d.name[0]}</span>
                <div className="flex-1">
                  <h3 className="text-[15px] font-bold m-0">{d.name}</h3>
                  <p className="text-[12px] text-[#667085] m-0">
                    {d.desc} · 负责人 {d.owner}
                  </p>
                </div>
                <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
                  {d.risk > 0 ? `${d.risk} 风险` : '健康'}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-4 gap-2 p-3 rounded-lg bg-[#f8fafc] border border-[#edf1f6] mb-3 tabular">
                <div>
                  <strong className="block text-[16px]">{d.res}</strong>
                  <small className="text-[12px] text-[#667085]">资源</small>
                </div>
                <div>
                  <strong className="block text-[16px]">{d.svc}</strong>
                  <small className="text-[12px] text-[#667085]">服务</small>
                </div>
                <div>
                  <strong className="block text-[16px]">{d.risk}</strong>
                  <small className="text-[12px] text-[#667085]">风险</small>
                </div>
                <div>
                  <strong className="block text-[16px]">{d.health}</strong>
                  <small className="text-[12px] text-[#667085]">健康</small>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#edf1f6]">
                <span className="text-[12.5px] text-[#475467]">{d.note}</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onView('environments')}
                >
                  管理环境 ›
                </button>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="panel mb-4">
          <AppTable>
            <thead>
              <tr>
                <th>业务域</th>
                <th>负责人</th>
                <th>资源数</th>
                <th>服务数</th>
                <th>健康度</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={d.name} onClick={() => onView('environments')}>
                  <td className="font-semibold text-[#151e2e]">{d.name}</td>
                  <td>{d.owner}</td>
                  <td className="tabular">{d.res}</td>
                  <td className="tabular">{d.svc}</td>
                  <td className="tabular">{d.health}</td>
                  <td>
                    <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
                      {d.risk > 0 ? `${d.risk} 风险` : '健康'}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </div>
      )}

      <section className="panel">
        <div className="card-head">
          <div className="card-head-title">
            <strong>环境漂移检测</strong>
            <small>发现环境之间的版本、配置和资源差异</small>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => onView('environments')}>
            进入环境管理
          </button>
        </div>
        <div className="divide-y divide-[#edf1f6]">
          <div className="p-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
            <div>
              <strong className="mr-3">订单中心</strong>
              <span className="mono text-[#475467]">staging (v2.8.0) → prod (v2.7.1)</span>
              <span className="ml-3 text-[#667085]">版本落后 · 配置项差异 3</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('已对比 staging 与 prod 差异', '主要差异：连接池 maxPoolSize 50 → 80')}
            >
              对比差异
            </button>
          </div>
          <div className="p-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
            <div>
              <strong className="mr-3">履约中心</strong>
              <span className="mono text-[#475467]">test (5 实例) → prod (3 实例)</span>
              <span className="ml-3 text-[#667085]">容量差异 · 生产副本低于测试</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('容量比对完成', '建议将 prod 最小副本数由 3 调整为 4')}
            >
              查看容量
            </button>
          </div>
        </div>
      </section>
    </PageContainer>
  );
};

export default BizScopeList;
