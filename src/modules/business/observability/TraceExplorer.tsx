import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Form,
  InputNumber,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import { IconApps } from '@arco-design/web-react/icon';
import { AppModal, PageContainer, PageEmpty } from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../shared';

type TraceSpanTuple = [string, string, number, number, string, boolean];

interface TraceRecord {
  id: string;
  service: string;
  op: string;
  dur: string;
  durMs: number;
  spansCount: string;
  state: string;
  tone: Tone;
  spans: TraceSpanTuple[];
}

const INITIAL_TRACES: TraceRecord[] = [
  {
    id: 'a84f…291c',
    service: 'payment-api',
    op: 'POST /api/pay',
    dur: '3.42s',
    durMs: 3420,
    spansCount: '5 spans',
    state: '错误',
    tone: 'danger',
    spans: [
      ['gateway', 'POST /pay', 0, 100, '3.42s', false],
      ['payment-api', 'validate', 3, 22, '740ms', false],
      ['payment-api', 'charge', 24, 72, '2.46s', false],
      ['mysql', 'acquire connection', 26, 69, '2.40s', true],
      ['mysql', 'INSERT payment', 72, 18, '620ms', false],
    ],
  },
  {
    id: 'b19e…8a72',
    service: 'order-api',
    op: 'POST /api/order',
    dur: '2.86s',
    durMs: 2860,
    spansCount: '8 spans',
    state: '错误',
    tone: 'danger',
    spans: [
      ['gateway', 'POST /order', 0, 100, '2.86s', false],
      ['order-api', 'create_order', 5, 30, '850ms', false],
      ['payment-api', 'rpc pay', 35, 62, '1.78s', true],
    ],
  },
  {
    id: 'c74a…62f1',
    service: 'inventory',
    op: 'GET /api/inventory',
    dur: '840ms',
    durMs: 840,
    spansCount: '4 spans',
    state: '成功',
    tone: 'ok',
    spans: [
      ['gateway', 'GET /inventory', 0, 100, '840ms', false],
      ['inventory', 'query_stock', 12, 74, '620ms', false],
    ],
  },
];

const TraceExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [selectedTrace, setSelectedTrace] = useState('a84f…291c');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [serviceFilter, setServiceFilter] = useState('全部');
  const [statusFilter, setStatusFilter] = useState<'全部' | '错误' | '成功'>('全部');
  const [minMs, setMinMs] = useState(0);

  const filteredTraces = useMemo(
    () =>
      INITIAL_TRACES.filter((t) => {
        const matchS = serviceFilter === '全部' || t.service === serviceFilter;
        const matchSt = statusFilter === '全部' || t.state === statusFilter;
        const matchD = t.durMs >= minMs;
        return matchS && matchSt && matchD;
      }),
    [serviceFilter, statusFilter, minMs],
  );

  const activeT =
    filteredTraces.find((t) => t.id === selectedTrace) ?? filteredTraces[0] ?? INITIAL_TRACES[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 链路"
        title="分布式链路追踪"
        description="从请求瀑布图定位慢服务、错误 Span 和跨服务依赖"
        action="新建检索"
        onAction={() => setSearchModalOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '分布式链路追踪')}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-4 items-start">
        <Card
          className="page-panel"
          title="Trace 结果"
          extra={
            <span className="text-caption text-[var(--text-secondary)] tabular">
              命中 {filteredTraces.length} 条
            </span>
          }
        >
          {filteredTraces.length === 0 ? (
            <PageEmpty description="当前筛选条件下暂无匹配调用链" />
          ) : (
            <div className="flex flex-col gap-2">
              {filteredTraces.map((t) => {
                const isSelected = activeT.id === t.id;
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    key={t.id}
                    onClick={() => setSelectedTrace(t.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedTrace(t.id);
                      }
                    }}
                    className={`p-3 rounded-[var(--radius-md)] border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--brand-primary-muted)] border-[var(--brand-primary)]'
                        : 'bg-[var(--panel-bg)] border-[var(--panel-border)] hover:bg-[var(--panel-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="mono text-caption text-[var(--text-secondary)]">
                        {t.id}
                      </span>
                      <StatusBadge tone={t.tone}>{t.state}</StatusBadge>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-body-sm">
                      <span className="mono font-medium text-[var(--text-primary)] truncate">
                        {t.op}
                      </span>
                      <span className="tabular font-semibold text-[var(--text-primary)] shrink-0">
                        {t.dur}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-caption text-[var(--text-tertiary)]">
                      <span>{t.service}</span>
                      <span>{t.spansCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card
          className="page-panel"
          title={
            <div className="flex items-center gap-2 flex-wrap">
              <span className="mono font-medium text-[var(--text-primary)]">{activeT.op}</span>
              <Tag size="small" color={activeT.tone === 'danger' ? 'red' : 'green'}>
                {activeT.spansCount}
              </Tag>
            </div>
          }
          extra={
            <Button size="small" icon={<IconApps />} onClick={() => onView('topology')}>
              查看服务拓扑
            </Button>
          }
        >
          <div className="pb-3 mb-1 border-b border-[var(--panel-border)] flex items-center justify-between flex-wrap gap-2 text-caption text-[var(--text-secondary)] tabular">
            <span>
              Trace {activeT.id} · 入口服务 {activeT.service} · 总耗时 {activeT.dur}
            </span>
            <Space size={12}>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                />
                正常 Span
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: 'var(--color-error)' }}
                />
                慢调用 / 异常 Span
              </span>
            </Space>
          </div>

          <div className="divide-y divide-[var(--panel-border)]">
            {activeT.spans.map(([svc, op, left, width, dur, isBad]) => (
              <div
                key={`${svc}-${op}`}
                className="py-3 grid grid-cols-[112px_156px_minmax(120px,1fr)_72px] items-center gap-3 text-body-sm"
              >
                <Tooltip content={svc}>
                  <span className="text-[var(--text-secondary)] truncate">{svc}</span>
                </Tooltip>
                <Tooltip content={op}>
                  <span className="mono font-medium text-[var(--text-primary)] truncate">
                    {op}
                  </span>
                </Tooltip>
                <div className="h-4 bg-[var(--panel-muted)] rounded-[var(--radius-sm)] relative overflow-hidden">
                  <span
                    className="absolute top-0 bottom-0 rounded-[var(--radius-sm)]"
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      backgroundColor: isBad ? 'var(--color-error)' : 'var(--brand-primary)',
                    }}
                  />
                </div>
                <span className="text-right mono font-medium tabular text-[var(--text-primary)]">
                  {dur}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <AppModal
        visible={searchModalOpen}
        size="md"
        title="新建 Trace 链路检索"
        onCancel={() => setSearchModalOpen(false)}
        footer={
          <Space size={8}>
            <Button
              onClick={() => {
                setServiceFilter('全部');
                setStatusFilter('全部');
                setMinMs(0);
                setSearchModalOpen(false);
                onToast('已重置 Trace 检索条件', '显示全部调用链结果');
              }}
            >
              重置条件
            </Button>
            <Button
              type="primary"
              onClick={() => {
                setSearchModalOpen(false);
                onToast(
                  'Trace 检索已更新',
                  `服务=${serviceFilter} · 状态=${statusFilter} · 耗时≥${minMs}ms`,
                );
              }}
            >
              应用检索
            </Button>
          </Space>
        }
      >
        <p className="text-caption text-[var(--text-secondary)] m-0 mb-3">
          按入口服务、调用状态和最小耗时过滤分布式调用链
        </p>
        <Form layout="vertical">
          <Form.Item label="入口或下游服务">
            <Select
              value={serviceFilter}
              onChange={(val) => setServiceFilter(val)}
              options={[
                { label: '全部服务', value: '全部' },
                { label: 'payment-api', value: 'payment-api' },
                { label: 'order-api', value: 'order-api' },
                { label: 'inventory', value: 'inventory' },
              ]}
            />
          </Form.Item>
          <Form.Item label="调用状态筛选">
            <Select
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as '全部' | '错误' | '成功')}
              options={[
                { label: '全部状态', value: '全部' },
                { label: '仅看错误链路 (Error)', value: '错误' },
                { label: '仅看成功链路 (OK)', value: '成功' },
              ]}
            />
          </Form.Item>
          <Form.Item label="最小总耗时阈值 (ms)" className="mb-0">
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              step={100}
              value={minMs}
              onChange={(val) => setMinMs(Math.max(0, Number(val) || 0))}
            />
          </Form.Item>
        </Form>
      </AppModal>
    </PageContainer>
  );
};

export default TraceExplorer;
