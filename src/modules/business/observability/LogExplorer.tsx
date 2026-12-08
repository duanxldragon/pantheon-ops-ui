import React, { useState } from 'react';
import { PageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader } from '../shared';

const LogExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [logQuery, setLogQuery] = useState('{service="payment-service", env="prod"} |= "error"');
  const [logLevelFilter, setLogLevelFilter] = useState<'ALL' | 'ERROR' | 'WARN'>('ALL');

  const logLines = [
    { time: '14:32:19.102', level: 'ERROR', pod: 'payment-7d9f', msg: 'failed to acquire db connection after 2400ms' },
    { time: '14:32:18.731', level: 'WARN', pod: 'payment-7d9f', msg: 'connection pool usage reached 100%' },
    { time: '14:32:17.408', level: 'ERROR', pod: 'payment-a81c', msg: 'payment transaction timeout order=92841' },
    { time: '14:32:14.206', level: 'INFO', pod: 'payment-a81c', msg: 'retrying database operation attempt=2' },
  ].filter((l) => (logLevelFilter === 'ALL' ? true : l.level === logLevelFilter));

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 日志"
        title="日志检索与模式分析"
        description="从海量日志中聚合异常模式，并与服务、主机和 Trace 建立上下文"
        action="保存查询"
        onAction={() => onToast('LogQL 查询已保存', logQuery)}
        onSecondaryAction={(msg) => onToast(msg, '日志检索')}
      />

      <div className="query-bar dark-query">
        <span className="query-bar-tag text-[#94a3b8]">LogQL</span>
        <input value={logQuery} onChange={(e) => setLogQuery(e.target.value)} aria-label="LogQL 查询语句" />
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onToast('日志检索完成', `共命中 ${logLines.length} 条示例错误日志`)}
        >
          执行查询
        </button>
      </div>

      <div className="logs-layout">
        <aside className="log-fields">
          <div className="card-head">
            <strong className="text-[13.5px]">日志级别筛选</strong>
          </div>
          {(
            [
              { id: 'ALL', label: '全部日志', count: '4' },
              { id: 'ERROR', label: 'ERROR', count: '2' },
              { id: 'WARN', label: 'WARN', count: '1' },
            ] as const
          ).map((f) => (
            <button
              type="button"
              key={f.id}
              className={`log-field-row ${logLevelFilter === f.id ? 'active' : ''}`}
              onClick={() => setLogLevelFilter(f.id)}
            >
              <strong>{f.label}</strong>
              <span className="tabular">{f.count}</span>
            </button>
          ))}
          <div className="card-head mt-2">
            <strong className="text-[13.5px]">高频字段</strong>
          </div>
          {[
            ['pod', '3 values'],
            ['trace_id', '246 values'],
            ['host', '2 values'],
            ['logger', '8 values'],
          ].map(([k, v]) => (
            <div key={k} className="log-field-row">
              <strong>{k}</strong>
              <span>{v}</span>
            </div>
          ))}
        </aside>

        <section className="min-w-0">
          <div className="log-histogram">
            {[12, 18, 14, 22, 19, 28, 35, 31, 44, 62, 88, 76, 58, 71, 48, 32].map((h, i) => (
              <span key={i} style={{ height: h }} className={i > 8 && i < 13 ? 'hot' : ''} />
            ))}
          </div>
          {logLines.map((l) => (
            <div key={l.time} className={`log-line ${l.level === 'ERROR' ? 'error' : ''}`}>
              <time>{l.time}</time>
              <b>{l.level}</b>
              <span className="text-[#94a3b8]">{l.pod}</span>
              <code>{l.msg}</code>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onView('traces')}
              >
                上下文
              </button>
            </div>
          ))}
        </section>

        <aside className="p-4 border-l border-[#243247]">
          <div className="panel-heading text-white">异常模式</div>
          <strong className="block text-[32px] text-[#ff858d] tabular leading-tight">284</strong>
          <p className="mono text-[13px] text-[#e2e8f0] my-1">connection timeout</p>
          <small className="block text-[12px] text-[#94a3b8] mb-4">
            集中出现在发布 v2.7.1 之后
          </small>
          <button
            type="button"
            className="btn btn-primary btn-wide"
            onClick={() => onView('traces')}
          >
            关联 Trace 链路
          </button>
        </aside>
      </div>
    </PageContainer>
  );
};

export default LogExplorer;
