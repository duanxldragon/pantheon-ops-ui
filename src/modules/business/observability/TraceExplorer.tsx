import React, { useMemo, useState } from 'react';
import { LegacyAppModal, LegacyPageContainer } from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../shared';

const TraceExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [selectedTrace, setSelectedTrace] = useState('a84f…291c');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [serviceFilter, setServiceFilter] = useState('全部');
  const [statusFilter, setStatusFilter] = useState<'全部' | '错误' | '成功'>('全部');
  const [minMs, setMinMs] = useState(0);

  const traces = [
    {
      id: 'a84f…291c',
      service: 'payment-api',
      op: 'POST /api/pay',
      dur: '3.42s',
      durMs: 3420,
      spansCount: '5 spans',
      state: '错误',
      tone: 'danger' as Tone,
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
      service: 'order-api',
      op: 'POST /api/order',
      dur: '2.86s',
      durMs: 2860,
      spansCount: '8 spans',
      state: '错误',
      tone: 'danger' as Tone,
      spans: [
        ['gateway', 'POST /order', 0, 100, '2.86s', false],
        ['order-api', 'create_order', 5, 30, '850ms', false],
        ['payment-api', 'rpc pay', 35, 62, '1.78s', true],
      ] as Array<[string, string, number, number, string, boolean]>,
    },
    {
      id: 'c74a…62f1',
      service: 'inventory',
      op: 'GET /api/inventory',
      dur: '840ms',
      durMs: 840,
      spansCount: '4 spans',
      state: '成功',
      tone: 'ok' as Tone,
      spans: [
        ['gateway', 'GET /inventory', 0, 100, '840ms', false],
        ['inventory', 'query_stock', 12, 74, '620ms', false],
      ] as Array<[string, string, number, number, string, boolean]>,
    },
  ];

  const filteredTraces = useMemo(
    () =>
      traces.filter((t) => {
        const matchS = serviceFilter === '全部' || t.service === serviceFilter;
        const matchSt = statusFilter === '全部' || t.state === statusFilter;
        const matchD = t.durMs >= minMs;
        return matchS && matchSt && matchD;
      }),
    [serviceFilter, statusFilter, minMs],
  );

  const activeT = filteredTraces.find((t) => t.id === selectedTrace) ?? filteredTraces[0] ?? traces[0];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 链路"
        title="分布式链路追踪"
        description="从请求瀑布图定位慢服务、错误 Span 和跨服务依赖"
        action="新建检索"
        onAction={() => setSearchModalOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '分布式链路追踪')}
      />

      <div className="split-2-insight" style={{ gridTemplateColumns: '340px minmax(0, 1fr)' }}>
        <aside className="col-left">
          <div className="card-head">
            <strong className="text-[14px]">Trace 结果</strong>
            <span className="text-[12px] text-[var(--text-secondary)] tabular">
              命中 {filteredTraces.length} 条
            </span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredTraces.map((t) => (
              <div
                key={t.id}
                onClick={() => setSelectedTrace(t.id)}
                className={`p-3.5 cursor-pointer ${
                  activeT.id === t.id ? 'bg-[var(--primary-soft)]' : 'hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="mono text-[12px] text-[var(--text-secondary)]">{t.id}</span>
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
          <div className="divide-y divide-[var(--border-subtle)]">
            {activeT.spans.map(([svc, op, left, width, dur, isBad]) => (
              <div
                key={op}
                className="p-3.5 grid grid-cols-[110px_150px_1fr_70px] items-center gap-3 text-[13px]"
              >
                <span className="text-[var(--text-secondary)] truncate">{svc}</span>
                <strong className="mono text-[13px] truncate">{op}</strong>
                <div className="h-4 bg-[var(--surface-subtle)] rounded relative overflow-hidden">
                  <span
                    className={`absolute top-0 bottom-0 rounded ${
                      isBad ? 'bg-[#d92d20]' : 'bg-[#3b82f6]'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </div>
                <b className="text-right mono text-[13px]">{dur}</b>
              </div>
            ))}
          </div>
        </section>
      </div>

      <LegacyAppModal
        visible={searchModalOpen}
        size="md"
        title="新建 Trace 链路检索"
        subtitle="按入口服务、调用状态和最小耗时过滤分布式调用链"
        onCancel={() => setSearchModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setServiceFilter('全部');
                setStatusFilter('全部');
                setMinMs(0);
                setSearchModalOpen(false);
                onToast('已重置 Trace 检索条件', '显示全部调用链结果');
              }}
            >
              重置条件
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSearchModalOpen(false);
                onToast('Trace 检索已更新', `服务=${serviceFilter} · 状态=${statusFilter} · 耗时≥${minMs}ms`);
              }}
            >
              应用检索
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="form-field m-0">
            <span>入口或下游服务</span>
            <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)}>
              <option value="全部">全部服务</option>
              <option value="payment-api">payment-api</option>
              <option value="order-api">order-api</option>
              <option value="inventory">inventory</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>调用状态筛选</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '全部' | '错误' | '成功')}
            >
              <option value="全部">全部状态</option>
              <option value="错误">仅看错误链路 (Error)</option>
              <option value="成功">仅看成功链路 (OK)</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>最小总耗时阈值 (ms)</span>
            <input
              type="number"
              min={0}
              step={100}
              value={minMs}
              onChange={(e) => setMinMs(Math.max(0, Number(e.target.value) || 0))}
            />
          </label>
        </div>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default TraceExplorer;
