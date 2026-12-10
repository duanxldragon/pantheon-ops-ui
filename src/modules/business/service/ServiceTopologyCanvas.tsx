import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Database, ExternalLink, Focus, Server, Terminal } from 'lucide-react';
import { LegacyAppDrawer, LegacyPageContainer, ScaledDagStage } from '../../../components';
import type { Overlay, View } from '../../../core/router/types';
import { StatusBadge } from '../shared';

interface TopoNodeDef {
  id: string;
  x: number;
  y: number;
  title: string;
  meta: string;
  layer: 'service' | 'deploy' | 'vmhost' | 'infra';
  state: 'ok' | 'warn' | 'bad';
  cause: string;
}

const topoNodes: TopoNodeDef[] = [
  { id: 'traffic', x: 36, y: 50, title: 'nginx-edge-gw-01', meta: '独立网关 · 10.24.9.41:443', layer: 'service', state: 'ok', cause: '独立 Nginx 接入层平稳，上游转发正常' },
  { id: 'order-api', x: 252, y: 50, title: 'order-api', meta: '应用进程 · v4.12.0', layer: 'service', state: 'ok', cause: '订单应用主进程健康，等待支付响应' },
  { id: 'payment-service', x: 468, y: 158, title: 'payment-service', meta: '应用进程 · 错误 18.4%', layer: 'deploy', state: 'bad', cause: 'v2.7.1 二进制升级后支付接口 5xx 升至 18.4%' },
  { id: 'redis-cache', x: 468, y: 242, title: 'redis-trade-sentinel-m', meta: '独立 Redis · 10.24.6.23:6379', layer: 'infra', state: 'ok', cause: '独立 Redis 哨兵主节点命中率 99.4%' },
  { id: 'mysql-order', x: 700, y: 158, title: 'mysql-trade-primary', meta: '独立 MySQL · 连接池 96%', layer: 'infra', state: 'bad', cause: '独立 MySQL 主库活跃连接 482/500 接近满载' },
  { id: 'inventory-db', x: 700, y: 242, title: 'kafka-trade-broker-02', meta: '独立 Kafka · Lag 16.4k', layer: 'infra', state: 'warn', cause: 'order.paid 消费组存在短暂积压' },
  { id: 'payment-unit', x: 468, y: 342, title: 'payment.service', meta: '2 台承载虚拟机', layer: 'vmhost', state: 'warn', cause: '1 台宿主机实例处于版本漂移与探针告警态' },
  { id: 'vm-prod-02', x: 340, y: 422, title: 'ops-prod-02', meta: '10.24.6.22 · 重启 4 次', layer: 'vmhost', state: 'bad', cause: 'systemd Watchdog 检测到端口 8090 503，连续拉起 4 次' },
  { id: 'vm-prod-01', x: 596, y: 422, title: 'ops-prod-01', meta: '10.24.6.21 · 稳定', layer: 'vmhost', state: 'ok', cause: 'v2.7.0 旧版二进制进程稳定承载流量' },
];

const ServiceTopologyCanvas: React.FC<{
  onView: (v: View) => void;
  onOverlay: (v: Overlay) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onOverlay, onToast }) => {
  const [zoom, setZoom] = useState<number | null>(null);
  const [selectedTopoId, setSelectedTopoId] = useState<string>('payment-service');
  const [focusAbnormal, setFocusAbnormal] = useState(false);
  const [timeWindow, setTimeWindow] = useState('最近 30 分钟');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [runbookOpen, setRunbookOpen] = useState(false);
  const [runbookChecks, setRunbookChecks] = useState<string[]>(['已确认 v2.7.1 发布变更时间与错误拐点吻合']);
  const [layers, setLayers] = useState<Record<string, boolean>>({
    service: true,
    deploy: true,
    vmhost: true,
    infra: true,
  });

  const layerItems = [
    { key: 'service', label: '网关与应用进程', count: 2 },
    { key: 'deploy', label: '变更业务进程', count: 1 },
    { key: 'infra', label: '引用的独立 DB/Redis/MQ', count: 3 },
    { key: 'vmhost', label: '承载虚拟机节点', count: 3 },
  ];

  const activeNode = topoNodes.find((n) => n.id === selectedTopoId) ?? topoNodes[2];
  const isNodeVisible = (n: TopoNodeDef) => layers[n.layer];
  const isNodeDimmed = (n: TopoNodeDef) =>
    focusAbnormal && n.state === 'ok' && n.id !== 'order-api' && n.id !== 'traffic';

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // clipboard fallback
    }
    onToast('已复制诊断命令', cmd);
  };

  return (
    <LegacyPageContainer>
      <div className="page-head">
        <div>
          <div className="eyebrow">应用管理 / 服务依赖图（应用层组装拓扑）</div>
          <h1>
            <span>应用服务与底层组件依赖图</span>
            <StatusBadge tone="danger">告警</StatusBadge>
          </h1>
          <p>站在应用层视角串联业务进程及其按需引用的独立 MySQL、Redis、MQ 与网关实例</p>
        </div>
        <div className="head-buttons">
          <select
            className="filter-select"
            value={timeWindow}
            onChange={(e) => setTimeWindow(e.target.value)}
            aria-label="选择时间窗口"
          >
            <option value="最近 15 分钟">最近 15 分钟</option>
            <option value="最近 30 分钟">最近 30 分钟</option>
            <option value="最近 2 小时">最近 2 小时</option>
          </select>
          <button
            type="button"
            className="btn"
            onClick={() => setRunbookOpen(true)}
          >
            查看运行手册
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOverlay('deployConfirm')}
          >
            发起变更
          </button>
        </div>
      </div>

      <div className="signal-strip">
        <div className="signal-strip-cell critical">
          <span className="signal-strip-val">1</span>
          <div>
            <strong>严重告警</strong>
            <small>支付成功率低于 95%</small>
          </div>
        </div>
        <div className="signal-strip-cell">
          <span className="signal-strip-val">3</span>
          <div>
            <strong>受影响实例</strong>
            <small>集中于 payment-service</small>
          </div>
        </div>
        <div className="signal-strip-cell">
          <span className="signal-strip-val">12m</span>
          <div>
            <strong>最近发布</strong>
            <small>payment-service v2.7.1</small>
          </div>
        </div>
        <div className="signal-strip-cell critical">
          <span className="signal-strip-val">18.4%</span>
          <div>
            <strong>错误率</strong>
            <small>基线 0.8%</small>
          </div>
        </div>
      </div>

      <div className="topology-layout">
        <aside className="context-panel">
          <div className="panel-heading">当前范围</div>
          <div className="scope-card">
            <div>
              <small>业务域</small>
              <strong>订单中心</strong>
            </div>
            <StatusBadge tone="danger">prod</StatusBadge>
          </div>

          <span className="section-micro-label">图层筛选</span>
          {layerItems.map((l) => (
            <button
              type="button"
              key={l.key}
              className="layer-toggle"
              onClick={() => setLayers((prev) => ({ ...prev, [l.key]: !prev[l.key] }))}
            >
              <span className={`toggle-check-box ${layers[l.key] ? 'checked' : ''}`}>
                {layers[l.key] && <Check size={12} />}
              </span>
              <span className="flex-1">{l.label}</span>
              <span className="text-[12px] text-[var(--text-secondary)] tabular">{l.count}</span>
            </button>
          ))}

          <span className="section-micro-label">健康分布</span>
          <div className="flex flex-col gap-2 text-[13px]">
            <div className="flex items-center">
              <i className="legend-dot ok" />
              <span>健康</span>
              <b className="ml-auto tabular">8</b>
            </div>
            <div className="flex items-center">
              <i className="legend-dot warn" />
              <span>警告</span>
              <b className="ml-auto tabular">2</b>
            </div>
            <div className="flex items-center">
              <i className="legend-dot fail" />
              <span>严重</span>
              <b className="ml-auto tabular">1</b>
            </div>
          </div>

          <button
            type="button"
            className="w-full mt-5 p-3 rounded-lg bg-[var(--primary-soft)] border border-[#c7d9ff] flex items-center justify-between text-left"
            onClick={() => setAutoRefresh((v) => !v)}
          >
            <div>
              <strong className="block text-[13px] text-[var(--text-primary)]">自动刷新</strong>
              <small className="block text-[12px] text-[var(--text-secondary)]">
                {autoRefresh ? '每 30 秒同步信号' : '已暂停自动刷新'}
              </small>
            </div>
            <span className="text-[13px] font-semibold text-[#155eef]">
              {autoRefresh ? '开启' : '关闭'}
            </span>
          </button>
        </aside>

        <section className="builder-center">
          <ScaledDagStage
            logicalWidth={900}
            logicalHeight={510}
            zoom={zoom}
            onZoomChange={setZoom}
            toolbarLeft={
              <button
                type="button"
                className={`btn btn-sm ${focusAbnormal ? 'btn-primary' : ''}`}
                onClick={() => setFocusAbnormal((f) => !f)}
              >
                <Focus size={14} />
                <span>{focusAbnormal ? '显示全部链路' : '聚焦异常链路'}</span>
              </button>
            }
          >
            <div className="topo-lane" style={{ top: 24, height: 102 }}>
              <span className="topo-lane-title">入口层</span>
            </div>
            <div className="topo-lane" style={{ top: 136, height: 184 }}>
              <span className="topo-lane-title">服务与存储层</span>
            </div>
            <div className="topo-lane" style={{ top: 330, height: 164 }}>
              <span className="topo-lane-title">运行资源层</span>
            </div>

            <svg className="stage-wires" viewBox="0 0 900 510">
              <defs>
                <marker id="topo-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="#9aa8bc" />
                </marker>
                <marker id="topo-arrow-bad" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,1 L7,4 L0,7 Z" fill="#d92d20" />
                </marker>
              </defs>
              <path d="M196 82 L248 82" markerEnd="url(#topo-arrow)" />
              <path
                d="M412 82 L464 190"
                className="bad"
                markerEnd="url(#topo-arrow-bad)"
              />
              <path
                d="M412 82 L464 274"
                className={focusAbnormal ? 'dim' : ''}
                markerEnd="url(#topo-arrow)"
              />
              {layers.infra && (
                <>
                  <path
                    d="M628 190 L696 190"
                    className="bad"
                    markerEnd="url(#topo-arrow-bad)"
                  />
                  <path
                    d="M628 274 L696 274"
                    className={focusAbnormal ? 'dim' : ''}
                    markerEnd="url(#topo-arrow)"
                  />
                </>
              )}
              {layers.vmhost && (
                <>
                  <path d="M548 222 L548 338" markerEnd="url(#topo-arrow)" />
                  <path d="M548 406 L420 422" className="bad" markerEnd="url(#topo-arrow-bad)" />
                  <path
                    d="M548 406 L676 422"
                    className={focusAbnormal ? 'dim' : ''}
                    markerEnd="url(#topo-arrow)"
                  />
                </>
              )}
            </svg>

            <span className="edge-metric bad" style={{ left: 390, top: 120 }}>
              2.8s · 18.4%
            </span>
            <span className="edge-metric" style={{ left: 640, top: 280 }}>
              12ms
            </span>

            {topoNodes.filter(isNodeVisible).map((n) => (
              <button
                type="button"
                key={n.id}
                className={`topo-node ${n.state} ${
                  selectedTopoId === n.id ? 'selected' : ''
                } ${isNodeDimmed(n) ? 'dimmed' : ''}`}
                style={{ left: n.x, top: n.y }}
                onClick={() => setSelectedTopoId(n.id)}
              >
                <span className="topo-node-icon">
                  {n.layer === 'infra' ? <Database size={15} /> : <Server size={15} />}
                </span>
                <div className="topo-node-body">
                  <strong>{n.title}</strong>
                  <small className="tabular">{n.meta}</small>
                </div>
              </button>
            ))}
          </ScaledDagStage>
        </section>

        <aside className="diagnosis-panel">
          <div className="panel-heading">
            <span>故障诊断</span>
            <StatusBadge tone="ok">置信度 87%</StatusBadge>
          </div>

          <div className="diagnosis-hero">
            <span className="w-8 h-8 rounded-full bg-[#d92d20] text-white grid place-items-center shrink-0">
              <AlertTriangle size={16} />
            </span>
            <div>
              <strong>数据库连接池耗尽</strong>
              <small>{activeNode.title}：{activeNode.cause}</small>
            </div>
          </div>

          <div className="causal-chain">
            {[
              { title: '下发主机软件包 v2.7.1', desc: '14:20 · 12 分钟前', danger: false },
              { title: 'systemd 进程连续重启', desc: '14:23 · ops-prod-02 探针失败', danger: false },
              { title: 'MySQL 连接池达到 100%', desc: '14:25 · 等待连接超时', danger: true },
              { title: '支付错误率升高', desc: '14:26 · 影响 18.4% 请求', danger: true },
            ].map((step) => (
              <div className="causal-step" key={step.title}>
                <span className={`causal-dot ${step.danger ? 'danger' : ''}`} />
                <div>
                  <strong>{step.title}</strong>
                  <small>{step.desc}</small>
                </div>
              </div>
            ))}
          </div>

          <span className="section-micro-label">关键证据</span>
          {[
            { tag: 'MySQL', title: 'mysql-trade-primary 482/500', desc: '跳转独立数据库服务控制台', view: 'dbMysql' as View },
            { tag: 'Kafka', title: 'kafka-trade-broker-02 Lag', desc: '跳转独立 MQ 消息队列控制台', view: 'mwMq' as View },
            { tag: 'Host', title: 'systemd unit restarting', desc: 'ops-prod-02 (10.24.6.22)', view: 'cmdbHostDetail' as View },
          ].map((ev) => (
            <button
              type="button"
              key={ev.tag}
              className="evidence-btn"
              onClick={() => onView(ev.view)}
            >
              <span className="evidence-tag">{ev.tag}</span>
              <div className="flex-1 min-w-0">
                <strong>{ev.title}</strong>
                <small>{ev.desc}</small>
              </div>
              <ExternalLink size={14} className="text-[var(--text-secondary)]" />
            </button>
          ))}

          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOverlay('deployConfirm')}
            >
              回滚到 v2.7.0
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onView('observability')}
            >
              联合诊断
            </button>
          </div>
        </aside>
      </div>

      <div className="incident-timeline">
        <strong className="text-[13px] shrink-0">事件时间线</strong>
        <div className="timeline-track">
          {[
            { label: '14:20 下发 v2.7.1', danger: false },
            { label: '14:23 进程重启', danger: false },
            { label: '14:25 指标突增', danger: true },
            { label: '14:26 告警触发', danger: true },
            { label: '14:32 当前诊断中', danger: false },
          ].map((ev) => (
            <div className={`timeline-node ${ev.danger ? 'danger' : ''}`} key={ev.label}>
              <i />
              <span>{ev.label}</span>
            </div>
          ))}
        </div>
      </div>

      <LegacyAppDrawer
        visible={runbookOpen}
        width="lg"
        title="Runbook · 支付连接池耗尽应急预案"
        subtitle="SOP-PAY-014 · 适用于 payment-service / payment-db 连接数打满"
        onClose={() => setRunbookOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-sm" onClick={() => setRunbookOpen(false)}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setRunbookOpen(false);
                onOverlay('deployConfirm');
              }}
            >
              执行回滚至 v2.7.0
            </button>
          </>
        }
      >
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <div className="insight-box danger m-0">
            <strong>核心止血原则</strong>
            <p className="mt-1">当前 5xx 错误率超过 15% 且连接池持续满载，优先回滚主机软件包至稳定版本 v2.7.0，再排查慢 SQL 或参数变更。</p>
          </div>

          <div className="panel p-3.5">
            <strong className="block text-[13px] mb-2">应急排查核验清单</strong>
            <div className="flex flex-col gap-2">
              {[
                '已确认 v2.7.1 发布变更时间与错误拐点吻合',
                '已检查 mysql-order (10.24.8.10) 活跃线程及长事务锁等待',
                '已保留异常主机 (ops-prod-02) journalctl 现场堆栈日志',
              ].map((step) => (
                <label key={step} className="flex items-start gap-2.5 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
                    checked={runbookChecks.includes(step)}
                    onChange={() =>
                      setRunbookChecks((prev) =>
                        prev.includes(step) ? prev.filter((x) => x !== step) : [...prev, step],
                      )
                    }
                  />
                  <span>{step}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="panel p-3.5">
            <strong className="block text-[13px] mb-2">标准诊断命令</strong>
            <div className="flex flex-col gap-2">
              {[
                { label: '查看 systemd 服务崩溃日志', cmd: 'journalctl -u payment-service.service -n 120 --no-pager' },
                { label: '检查 MySQL 连接池活跃会话', cmd: "mysql -h 10.24.8.10 -e 'SHOW FULL PROCESSLIST;'" },
              ].map((item) => (
                <div key={item.label} className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[12px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Terminal size={13} />
                      {item.label}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => copyCommand(item.cmd)}
                    >
                      <Copy size={13} />
                      复制
                    </button>
                  </div>
                  <code className="block text-[12px] mono text-[var(--text-primary)] break-all">{item.cmd}</code>
                </div>
              ))}
            </div>
          </div>
        </div>
      </LegacyAppDrawer>
    </LegacyPageContainer>
  );
};

export default ServiceTopologyCanvas;
