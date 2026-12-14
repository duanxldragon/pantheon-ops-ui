import React, { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Select,
  Space,
  Switch,
  Tag,
} from '@arco-design/web-react';
import {
  IconCommand,
  IconCopy,
  IconDesktop,
  IconExclamationCircleFill,
  IconLaunch,
  IconScan,
  IconStorage,
} from '@arco-design/web-react/icon';
import { AppDrawer, PageContainer, ScaledDagStage } from '../../../components';
import type { Overlay, View } from '../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../shared';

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

const TIME_WINDOW_OPTIONS = ['最近 15 分钟', '最近 30 分钟', '最近 2 小时'];

const SIGNAL_CELLS = [
  { val: '1', label: '严重告警', sub: '支付成功率低于 95%', critical: true },
  { val: '3', label: '受影响实例', sub: '集中于 payment-service', critical: false },
  { val: '12m', label: '最近发布', sub: 'payment-service v2.7.1', critical: false },
  { val: '18.4%', label: '错误率', sub: '基线 0.8%', critical: true },
];

const RUNBOOK_STEPS = [
  '已确认 v2.7.1 发布变更时间与错误拐点吻合',
  '已检查 mysql-order (10.24.8.10) 活跃线程及长事务锁等待',
  '已保留异常主机 (ops-prod-02) journalctl 现场堆栈日志',
];

const RUNBOOK_COMMANDS = [
  {
    label: '查看 systemd 服务崩溃日志',
    cmd: 'journalctl -u payment-service.service -n 120 --no-pager',
  },
  {
    label: '检查 MySQL 连接池活跃会话',
    cmd: "mysql -h 10.24.8.10 -e 'SHOW FULL PROCESSLIST;'",
  },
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
  const [runbookChecks, setRunbookChecks] = useState<string[]>([
    '已确认 v2.7.1 发布变更时间与错误拐点吻合',
  ]);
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
    <PageContainer>
      <BusinessPageHeader
        eyebrow="应用管理 / 服务依赖图（应用层组装拓扑）"
        title="应用服务与底层组件依赖图"
        badge={<StatusBadge tone="danger">告警</StatusBadge>}
        description="站在应用层视角串联业务进程及其按需引用的独立 MySQL、Redis、MQ 与网关实例"
        extra={
          <Space size={8} wrap>
            <Select
              className="w-36"
              value={timeWindow}
              onChange={setTimeWindow}
              aria-label="选择时间窗口"
              options={TIME_WINDOW_OPTIONS}
            />
            <Button onClick={() => setRunbookOpen(true)}>查看运行手册</Button>
            <Button type="primary" onClick={() => onOverlay('deployConfirm')}>
              发起变更
            </Button>
          </Space>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)] mb-3.5 divide-y lg:divide-y-0 lg:divide-x divide-[var(--panel-border)]">
        {SIGNAL_CELLS.map((cell) => (
          <div key={cell.label} className="flex items-center gap-3 px-4 py-3">
            <span
              className={`text-heading font-semibold tabular ${
                cell.critical ? 'text-[var(--color-error)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {cell.val}
            </span>
            <div className="min-w-0">
              <div className="text-body-sm font-medium text-[var(--text-primary)]">
                {cell.label}
              </div>
              <div className="text-caption text-[var(--text-tertiary)] truncate">
                {cell.sub}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="topology-layout">
        <aside className="context-panel">
          <div className="font-medium text-body mb-2.5">当前范围</div>
          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--app-bg)] border border-[var(--panel-border)] flex items-center justify-between gap-2 mb-4">
            <div>
              <div className="text-caption text-[var(--text-tertiary)]">业务域</div>
              <div className="font-medium">订单中心</div>
            </div>
            <StatusBadge tone="danger">prod</StatusBadge>
          </div>

          <div className="text-caption text-[var(--text-secondary)] mb-2">图层筛选</div>
          <div className="flex flex-col gap-1.5 mb-4">
            {layerItems.map((l) => (
              <div
                key={l.key}
                className="flex items-center justify-between gap-2 py-1 px-1.5 rounded-[var(--radius-md)] hover:bg-[var(--app-bg)]"
              >
                <Checkbox
                  checked={layers[l.key]}
                  onChange={(checked) =>
                    setLayers((prev) => ({ ...prev, [l.key]: Boolean(checked) }))
                  }
                >
                  <span className="text-body-sm">{l.label}</span>
                </Checkbox>
                <span className="text-caption text-[var(--text-tertiary)] tabular">
                  {l.count}
                </span>
              </div>
            ))}
          </div>

          <div className="text-caption text-[var(--text-secondary)] mb-2">健康分布</div>
          <div className="flex flex-col gap-2 text-body-sm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--color-success)] shrink-0" />
              <span>健康</span>
              <span className="ml-auto font-medium tabular">8</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--color-warning)] shrink-0" />
              <span>警告</span>
              <span className="ml-auto font-medium tabular">2</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--color-error)] shrink-0" />
              <span>严重</span>
              <span className="ml-auto font-medium tabular">1</span>
            </div>
          </div>

          <div className="mt-5 p-3 rounded-[var(--radius-md)] bg-[var(--brand-primary-muted)] border border-[var(--panel-border)] flex items-center justify-between gap-2">
            <div>
              <div className="text-body-sm font-medium text-[var(--text-primary)]">
                自动刷新
              </div>
              <div className="text-caption text-[var(--text-secondary)]">
                {autoRefresh ? '每 30 秒同步信号' : '已暂停自动刷新'}
              </div>
            </div>
            <Switch
              size="small"
              checked={autoRefresh}
              onChange={setAutoRefresh}
              aria-label="自动刷新"
            />
          </div>
        </aside>

        <section className="builder-center">
          <ScaledDagStage
            logicalWidth={900}
            logicalHeight={510}
            zoom={zoom}
            onZoomChange={setZoom}
            toolbarLeft={
              <Button
                size="small"
                type={focusAbnormal ? 'outline' : 'secondary'}
                icon={<IconScan />}
                onClick={() => setFocusAbnormal((f) => !f)}
              >
                {focusAbnormal ? '显示全部链路' : '聚焦异常链路'}
              </Button>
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
                <marker
                  id="topo-arrow"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--text-tertiary)" />
                </marker>
                <marker
                  id="topo-arrow-bad"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--color-error)" />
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
              <div
                role="button"
                tabIndex={0}
                key={n.id}
                className={`topo-node cursor-pointer ${n.state} ${
                  selectedTopoId === n.id ? 'selected' : ''
                } ${isNodeDimmed(n) ? 'dimmed' : ''}`}
                style={{ left: n.x, top: n.y }}
                onClick={() => setSelectedTopoId(n.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedTopoId(n.id);
                  }
                }}
              >
                <span className="topo-node-icon">
                  {n.layer === 'infra' ? <IconStorage /> : <IconDesktop />}
                </span>
                <div className="topo-node-body">
                  <div className="text-body-sm font-semibold truncate">{n.title}</div>
                  <div className="text-caption text-[var(--text-tertiary)] tabular truncate">
                    {n.meta}
                  </div>
                </div>
              </div>
            ))}
          </ScaledDagStage>
        </section>

        <aside className="diagnosis-panel">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="font-medium text-body">故障诊断</span>
            <StatusBadge tone="ok">置信度 87%</StatusBadge>
          </div>

          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-error-bg)] border border-[var(--danger-border)] flex items-start gap-2.5">
            <span className="w-7 h-7 rounded-full bg-[var(--color-error)] text-[var(--brand-on-primary)] grid place-items-center shrink-0 mt-0.5">
              <IconExclamationCircleFill />
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-[var(--text-primary)]">
                数据库连接池耗尽
              </div>
              <div className="text-caption text-[var(--text-secondary)] mt-0.5">
                {activeNode.title}：{activeNode.cause}
              </div>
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
                  <div className="text-body-sm font-medium">{step.title}</div>
                  <div className="text-caption text-[var(--text-tertiary)]">{step.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-caption text-[var(--text-secondary)] mb-2">关键证据</div>
          <div className="flex flex-col gap-1.5">
            {[
              { tag: 'MySQL', title: 'mysql-trade-primary 482/500', desc: '跳转独立数据库服务控制台', view: 'dbMysql' as View },
              { tag: 'Kafka', title: 'kafka-trade-broker-02 Lag', desc: '跳转独立 MQ 消息队列控制台', view: 'mwMq' as View },
              { tag: 'Host', title: 'systemd unit restarting', desc: 'ops-prod-02 (10.24.6.22)', view: 'cmdbHostDetail' as View },
            ].map((ev) => (
              <Button
                key={ev.tag}
                long
                onClick={() => onView(ev.view)}
                className="h-auto! py-2! px-2.5! flex! items-center gap-2.5 text-left"
              >
                <Tag size="small" color="arcoblue" className="shrink-0">
                  {ev.tag}
                </Tag>
                <div className="flex-1 min-w-0">
                  <div className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                    {ev.title}
                  </div>
                  <div className="text-caption text-[var(--text-tertiary)] truncate">
                    {ev.desc}
                  </div>
                </div>
                <IconLaunch className="text-[var(--text-tertiary)] shrink-0" />
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-3">
            <Button
              type="outline"
              status="danger"
              size="small"
              onClick={() => onOverlay('deployConfirm')}
            >
              回滚到 v2.7.0
            </Button>
            <Button size="small" onClick={() => onView('observability')}>
              联合诊断
            </Button>
          </div>
        </aside>
      </div>

      <div className="incident-timeline">
        <span className="text-body-sm font-semibold shrink-0">事件时间线</span>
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

      <AppDrawer
        visible={runbookOpen}
        size="md"
        title="Runbook · 支付连接池耗尽应急预案"
        onCancel={() => setRunbookOpen(false)}
        footer={
          <Space size={8}>
            <Button onClick={() => setRunbookOpen(false)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setRunbookOpen(false);
                onOverlay('deployConfirm');
              }}
            >
              执行回滚至 v2.7.0
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="text-caption text-[var(--text-tertiary)]">
            SOP-PAY-014 · 适用于 payment-service / payment-db 连接数打满
          </div>

          <Alert
            type="error"
            title="核心止血原则"
            content="当前 5xx 错误率超过 15% 且连接池持续满载，优先回滚主机软件包至稳定版本 v2.7.0，再排查慢 SQL 或参数变更。"
          />

          <div className="rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-3.5">
            <div className="text-body-sm font-semibold mb-2.5">应急排查核验清单</div>
            <div className="flex flex-col gap-2.5">
              {RUNBOOK_STEPS.map((step) => (
                <Checkbox
                  key={step}
                  checked={runbookChecks.includes(step)}
                  onChange={() =>
                    setRunbookChecks((prev) =>
                      prev.includes(step)
                        ? prev.filter((x) => x !== step)
                        : [...prev, step],
                    )
                  }
                >
                  <span className="text-body-sm">{step}</span>
                </Checkbox>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-3.5">
            <div className="text-body-sm font-semibold mb-2.5">标准诊断命令</div>
            <div className="flex flex-col gap-2.5">
              {RUNBOOK_COMMANDS.map((item) => (
                <div
                  key={item.label}
                  className="p-2.5 rounded-[var(--radius-md)] bg-[var(--app-bg)] border border-[var(--panel-border)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-caption font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                      <IconCommand />
                      {item.label}
                    </span>
                    <Button
                      type="text"
                      size="mini"
                      icon={<IconCopy />}
                      onClick={() => copyCommand(item.cmd)}
                    >
                      复制
                    </Button>
                  </div>
                  <code className="block text-caption mono text-[var(--text-primary)] break-all">
                    {item.cmd}
                  </code>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AppDrawer>
    </PageContainer>
  );
};

export default ServiceTopologyCanvas;
