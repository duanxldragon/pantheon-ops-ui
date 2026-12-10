import React, { useMemo, useState } from 'react';
import { LegacyAppDrawer, LegacyPageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, ResourceFormModal, StatusBadge, useOpsWorkflow } from '../shared';

interface LogLine {
  time: string;
  level: string;
  pod: string;
  msg: string;
  traceId: string;
  logger: string;
}

const LogExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, observabilityFocus } = useOpsWorkflow();
  const [selectedHostFilter, setSelectedHostFilter] = useState<string>('全部节点');
  const [logQuery, setLogQuery] = useState('{domain="订单中心"} |= ""');
  const [logLevelFilter, setLogLevelFilter] = useState<'ALL' | 'ERROR' | 'WARN'>('ALL');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [activeLog, setActiveLog] = useState<LogLine | null>(null);

  const allLogLines = useMemo<LogLine[]>(() => {
    const dynamicHostLogs: LogLine[] = hosts
      .filter((h) => h.monitoringStatus === '采集中')
      .slice(0, 4)
      .map((h, idx) => ({
        time: `14:33:0${9 - idx}.120`,
        level: 'INFO',
        pod: h.name,
        msg: `[promtail@${h.ip}] scraping systemd & ${(h.installedComponents ?? ['otel-obs-agent']).join(', ')} logs cleanly`,
        traceId: `host-${h.ip.split('.').pop()}`,
        logger: 'pantheon.otel.hostagent',
      }));
    const appLogs: LogLine[] = [
      { time: '14:32:19.102', level: 'ERROR', pod: 'payment-7d9f', msg: 'failed to acquire db connection after 2400ms', traceId: 'a84f…291c', logger: 'com.pantheon.pay.PoolManager' },
      { time: '14:32:18.731', level: 'WARN', pod: 'ops-prod-02', msg: '/data disk usage reached 93% watermark', traceId: 'disk-warn-02', logger: 'node_exporter.filesystem' },
      { time: '14:32:17.408', level: 'ERROR', pod: 'payment-a81c', msg: 'payment transaction timeout order=92841', traceId: 'b19e…8a72', logger: 'com.pantheon.pay.PayService' },
    ];
    return [...dynamicHostLogs, ...appLogs];
  }, [hosts]);

  const logLines = allLogLines.filter((l) => {
    const levelOk = logLevelFilter === 'ALL' ? true : l.level === logLevelFilter;
    const hostOk = selectedHostFilter === '全部节点' ? true : l.pod === selectedHostFilter;
    return levelOk && hostOk;
  });

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 日志"
        title="日志检索与模式分析"
        description="从海量日志中聚合异常模式，并与服务、主机和 Trace 建立上下文"
        action="保存查询"
        onAction={() => setSaveModalOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '日志检索')}
      />

      <div className="query-bar dark-query">
        <span className="query-bar-tag text-[#94a3b8]">LogQL</span>
        <select
          className="bg-[#1e293b] text-[#e2e8f0] text-[12px] px-2 py-1 rounded border border-[#334155] mono"
          value={selectedHostFilter}
          onChange={(e) => {
            const v = e.target.value;
            setSelectedHostFilter(v);
            setLogQuery(
              v === '全部节点'
                ? `{domain="${observabilityFocus.domain}"}`
                : `{host="${v}"}`,
            );
          }}
          aria-label="筛选 CMDB 主机日志"
        >
          <option value="全部节点">全部已采集主机/Pod</option>
          {hosts
            .filter((h) => h.monitoringStatus === '采集中')
            .map((h) => (
              <option key={h.ip} value={h.name}>
                {h.name} ({h.ip})
              </option>
            ))}
        </select>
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
            <strong className="text-[14px]">日志级别筛选</strong>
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
            <strong className="text-[14px]">高频字段</strong>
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
            <div
              key={l.time}
              className={`log-line cursor-pointer ${l.level === 'ERROR' ? 'error' : ''}`}
              onClick={() => setActiveLog(l)}
            >
              <time>{l.time}</time>
              <b>{l.level}</b>
              <span className="text-[#94a3b8]">{l.pod}</span>
              <code>{l.msg}</code>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveLog(l);
                }}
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

      <ResourceFormModal
        visible={saveModalOpen}
        title="保存 LogQL 检索视图"
        subtitle="将常用错误关键字过滤与正则提取保存为快捷视图"
        submitLabel="保存日志视图"
        fields={[
          { name: 'name', label: '视图名称', required: true, placeholder: '例如：支付连接池超时专项排查' },
          { name: 'query', label: 'LogQL 查询表达式', type: 'code', defaultValue: logQuery, required: true },
          { name: 'retention', label: '检索归档标签', type: 'select', options: ['生产故障排查', '安全审计追踪', '常规性能分析'], required: true },
        ]}
        onCancel={() => setSaveModalOpen(false)}
        onSubmit={(vals) => {
          setLogQuery(vals.query);
          setSaveModalOpen(false);
          onToast(`已保存日志视图「${vals.name}」`, `分类：${vals.retention}`);
        }}
      />

      <LegacyAppDrawer
        visible={!!activeLog}
        title="结构化日志上下文"
        subtitle={activeLog ? `${activeLog.time} · ${activeLog.pod}` : ''}
        onClose={() => setActiveLog(null)}
        footer={
          <>
            <button type="button" className="btn btn-sm" onClick={() => setActiveLog(null)}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setActiveLog(null);
                onView('traces');
              }}
            >
              跳转 Trace 瀑布图
            </button>
          </>
        }
      >
        {activeLog && (
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <StatusBadge tone={activeLog.level === 'ERROR' ? 'danger' : 'warn'}>
                {activeLog.level}
              </StatusBadge>
              <span className="mono text-[12px] text-[var(--text-secondary)]">trace_id: {activeLog.traceId}</span>
            </div>
            <div className="panel p-3.5">
              <strong className="block text-[13px] mb-2">结构化标签字段</strong>
              <dl className="kv-dl m-0">
                <dt>service</dt>
                <dd>payment-service</dd>
                <dt>env</dt>
                <dd>prod</dd>
                <dt>pod</dt>
                <dd className="mono">{activeLog.pod}</dd>
                <dt>logger</dt>
                <dd className="mono text-[12px]">{activeLog.logger}</dd>
                <dt>trace_id</dt>
                <dd className="mono">{activeLog.traceId}</dd>
              </dl>
            </div>
            <div className="panel p-3.5">
              <strong className="block text-[13px] mb-2">完整原始日志载荷</strong>
              <pre className="p-3 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] whitespace-pre-wrap m-0">
{JSON.stringify(
  {
    ts: activeLog.time,
    level: activeLog.level,
    service: 'payment-service',
    pod: activeLog.pod,
    trace_id: activeLog.traceId,
    logger: activeLog.logger,
    message: activeLog.msg,
  },
  null,
  2,
)}
              </pre>
            </div>
          </div>
        )}
      </LegacyAppDrawer>
    </LegacyPageContainer>
  );
};

export default LogExplorer;
