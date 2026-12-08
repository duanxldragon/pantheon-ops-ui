import React, { useState } from 'react';
import { PageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../shared';

const TraceExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [selectedTrace, setSelectedTrace] = useState('a84f…291c');

  const traces = [
    {
      id: 'a84f…291c',
      op: 'POST /api/pay',
      dur: '3.42s',
      spansCount: '5 spans',
      state: '错误',
      tone: 'danger',
      spans: [
        ['gateway', 'POST /pay', 0, 100, '3.42s', false],
        ['payment-api', 'validate', 3, 22, '740ms', false],
        ['payment-api', 'charge', 24, 72, '2.46s', false],
        ['mysql', 'acquire connection', 26, 69, '2.40s', true],
        ['mysql', 'INSERT payment', 72, 18, '620ms', false],
      ] as Array<[string, string, number, number, string, boolean]>,
    },
    {
      id: 'b19e…8a72',
      op: 'POST /api/order',
      dur: '2.86s',
      spansCount: '8 spans',
      state: '错误',
      tone: 'danger',
      spans: [
        ['gateway', 'POST /order', 0, 100, '2.86s', false],
        ['order-api', 'create_order', 5, 30, '850ms', false],
        ['payment-api', 'rpc pay', 35, 62, '1.78s', true],
      ] as Array<[string, string, number, number, string, boolean]>,
    },
    {
      id: 'c74a…62f1',
      op: 'GET /api/inventory',
      dur: '840ms',
      spansCount: '4 spans',
      state: '成功',
      tone: 'ok',
      spans: [
        ['gateway', 'GET /inventory', 0, 100, '840ms', false],
        ['inventory', 'query_stock', 12, 74, '620ms', false],
      ] as Array<[string, string, number, number, string, boolean]>,
    },
  ];
  const activeT = traces.find((t) => t.id === selectedTrace) ?? traces[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 链路"
        title="分布式链路追踪"
        description="从请求瀑布图定位慢服务、错误 Span 和跨服务依赖"
        action="新建检索"
        onAction={() => onToast('已重置 Trace 检索条件', '可按服务名、耗时或错误标签过滤')}
        onSecondaryAction={(msg) => onToast(msg, '分布式链路追踪')}
      />

      <div className="split-2-insight" style={{ gridTemplateColumns: '340px minmax(0, 1fr)' }}>
        <aside className="col-left">
          <div className="card-head">
            <strong className="text-[14px]">Trace 结果</strong>
            <span className="text-[12px] text-[#667085] tabular">246 条</span>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {traces.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTrace(t.id)}
                className={`p-3.5 cursor-pointer ${
                  activeT.id === t.id ? 'bg-[#eef4ff]' : 'hover:bg-[#f8fafc]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="mono text-[12px] text-[#667085]">{t.id}</span>
                  <StatusBadge tone={t.tone}>{t.state}</StatusBadge>
                </div>
                <div className="flex items-center justify-between text-[13px]">
                  <strong className="mono">{t.op}</strong>
                  <b className="tabular">{t.dur}</b>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong className="mono">{activeT.op}</strong>
              <small className="tabular">
                Trace {activeT.id} · 总耗时 {activeT.dur}
              </small>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('topology')}>
              查看服务拓扑
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {activeT.spans.map(([svc, op, left, width, dur, isBad]) => (
              <div
                key={op}
                className="p-3.5 grid grid-cols-[110px_150px_1fr_70px] items-center gap-3 text-[13px]"
              >
                <span className="text-[#475467] truncate">{svc}</span>
                <strong className="mono text-[12.5px] truncate">{op}</strong>
                <div className="h-4 bg-[#f1f4f9] rounded relative overflow-hidden">
                  <span
                    className={`absolute top-0 bottom-0 rounded ${
                      isBad ? 'bg-[#d92d20]' : 'bg-[#3b82f6]'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </div>
                <b className="text-right mono text-[12.5px]">{dur}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageContainer>
  );
};

export default TraceExplorer;
