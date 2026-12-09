import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  HardDrive,
  Layers,
  Package,
  Play,
  Server,
} from 'lucide-react';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

export const MonitoringOverview: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    deployJobs,
    observabilityFocus,
    setObservabilityFocus,
    setWorkflowTargetIps,
    deployComponentToHosts,
  } = useOpsWorkflow();

  const [windowLabel, setWindowLabel] = useState('最近 30 分钟');
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const selectedHost =
    hosts.find((h) => h.ip === observabilityFocus.hostIp) ?? hosts[0];

  const availableServices = useMemo(() => {
    const names = new Set(['order-api', 'payment-service', 'inventory-service']);
    serviceInstances.forEach((s) => names.add(s.serviceName));
    return Array.from(names);
  }, [serviceInstances]);

  const latestDeployJob = deployJobs[0];
  const isHostMonitored = selectedHost?.monitoringStatus === '采集中';

  const svcMetrics = useMemo(() => {
    if (observabilityFocus.serviceName === 'payment-service') {
      return {
        avail: '98.24%',
        rpm: '2.4k rpm',
        p95: '2.8s',
        err: '18.4%',
        bad: true,
      };
    }
    return {
      avail: '99.98%',
      rpm: '4.8k rpm',
      p95: '38ms',
      err: '0.04%',
      bad: false,
    };
  }, [observabilityFocus.serviceName]);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 统一概览（主机基础设施监控 ⇄ 业务服务 APM）"
        title="基础设施与服务联合可观测工作台"
        description="实时承接 CMDB 新上架并安装采集组件的服务器与微服务实例，在同一时间窗内联动主机 CPU/内存/磁盘指标、服务 RED 黄金信号、日志、链路与部署变更标记"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('dataSources')}
            >
              <Server size={14} />
              <span>采集覆盖 ({hosts.filter((h) => h.monitoringStatus === '采集中').length}/{hosts.length})</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onView('metrics')}
            >
              <Activity size={14} />
              <span>PromQL 深度查询</span>
            </button>
          </div>
        }
      />

      {/* Unified Perspective & Target Switcher */}
      <div className="panel p-3.5 mb-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="segmented">
            <button
              type="button"
              className={`whitespace-nowrap px-3.5 ${observabilityFocus.mode === 'host' ? 'on-blue' : ''}`}
              onClick={() =>
                setObservabilityFocus((prev) => ({ ...prev, mode: 'host' }))
              }
            >
              基础设施主机监控 (Host)
            </button>
            <button
              type="button"
              className={`whitespace-nowrap px-3.5 ${observabilityFocus.mode === 'service' ? 'on-blue' : ''}`}
              onClick={() =>
                setObservabilityFocus((prev) => ({ ...prev, mode: 'service' }))
              }
            >
              业务服务可观测 (APM)
            </button>
          </div>

          {observabilityFocus.mode === 'host' ? (
            <select
              className="filter-select mono"
              value={selectedHost?.ip ?? ''}
              onChange={(e) => {
                const h = hosts.find((x) => x.ip === e.target.value);
                if (h) {
                  setObservabilityFocus((prev) => ({
                    ...prev,
                    hostIp: h.ip,
                    domain: h.domain,
                  }));
                }
              }}
              aria-label="选择监控目标主机"
            >
              {hosts.map((h) => (
                <option key={h.ip} value={h.ip}>
                  {h.name} ({h.ip}) · {h.domain} [{h.monitoringStatus ?? '未装采集器'}]
                </option>
              ))}
            </select>
          ) : (
            <select
              className="filter-select mono"
              value={observabilityFocus.serviceName}
              onChange={(e) =>
                setObservabilityFocus((prev) => ({
                  ...prev,
                  serviceName: e.target.value,
                }))
              }
              aria-label="选择观测目标服务"
            >
              {availableServices.map((svc) => (
                <option key={svc} value={svc}>
                  {svc} (prod)
                </option>
              ))}
            </select>
          )}

          <select
            className="filter-select"
            value={windowLabel}
            onChange={(e) => setWindowLabel(e.target.value)}
            aria-label="选择观测时间窗"
          >
            <option value="最近 15 分钟">最近 15 分钟</option>
            <option value="最近 30 分钟">最近 30 分钟</option>
            <option value="最近 2 小时">最近 2 小时</option>
          </select>
        </div>

        <div className="view-switch" role="tablist">
          <button type="button" className="selected" onClick={() => onView('observability')}>
            概览
          </button>
          <button type="button" onClick={() => onView('metrics')}>
            指标
          </button>
          <button type="button" onClick={() => onView('logs')}>
            日志
          </button>
          <button type="button" onClick={() => onView('traces')}>
            链路
          </button>
          <button type="button" onClick={() => onView('alerts')}>
            告警
          </button>
        </div>
      </div>

      {observabilityFocus.mode === 'host' && selectedHost ? (
        <>
          {selectedHost.monitoringStatus === '未装采集器' && (
            <div className="panel p-4 mb-4 border-[#fedf89] bg-[#fffaeb] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5 text-[#b54708]">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <strong>
                    主机 {selectedHost.name} ({selectedHost.ip}) 尚未安装可观测采集套件
                  </strong>
                  <p className="m-0 mt-0.5 text-[12.5px]">
                    新导入的 CMDB 主机需安装 `otel-obs-agent` (Node Exporter + Promtail + OTel) 后才可采集实时时序指标与日志。
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    deployComponentToHosts({
                      componentId: 'comp-obs-agent',
                      version: 'v2.6.0',
                      targetIps: [selectedHost.ip],
                      domain:
                        selectedHost.domain === '待分配空闲机'
                          ? '订单中心'
                          : selectedHost.domain,
                      env: '生产环境 (prod)',
                      strategy: '单机快速安装采集器',
                      credentialName: selectedHost.credentialName,
                    });
                    onToast(
                      `已为 ${selectedHost.name} 安装并启动观测采集套件`,
                      'Node Exporter (:9100) 与 Promtail (:9080) 已开始上报指标与日志',
                    );
                  }}
                >
                  <Package size={13} />
                  <span>立即一键安装采集器并开启监控</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps([selectedHost.ip]);
                    onView('components');
                  }}
                >
                  去组件商店分批安装
                </button>
              </div>
            </div>
          )}

          <MetricCardGrid
            items={[
              {
                label: `CPU 使用率 (${selectedHost.cpuCores} vCPU)`,
                value: isHostMonitored ? `${selectedHost.cpuPct}%` : '待采集',
                note: `系统：${selectedHost.os}`,
                tone: selectedHost.cpuPct >= 85 ? 'danger' : 'ok',
              },
              {
                label: `内存水位 (${selectedHost.memGb} GiB)`,
                value: isHostMonitored ? `${selectedHost.memPct}%` : '待采集',
                note: `已用 ${Math.round((selectedHost.memGb * selectedHost.memPct) / 100)} GiB`,
                tone: selectedHost.memPct >= 85 ? 'warn' : 'ok',
              },
              {
                label: `数据盘使用率 (${selectedHost.diskGb} GiB)`,
                value: isHostMonitored ? `${selectedHost.diskPct}%` : '待采集',
                note: '/data XFS 挂载卷 · IOPS 正常',
                tone: selectedHost.diskPct >= 85 ? 'danger' : 'ok',
              },
              {
                label: '已部署组件 & 采集状态',
                value: `${(selectedHost.installedComponents ?? []).length} 个组件`,
                note: `${selectedHost.monitoringStatus ?? '未装采集器'} · ${selectedHost.batchGroup ?? '未分批'}`,
                tone: isHostMonitored ? 'ok' : 'warn',
              },
            ]}
          />

          <div className="dashboard-grid">
            <section className="panel">
              <div className="card-head">
                <div className="card-head-title">
                  <strong>
                    主机 CPU / 内存 / 磁盘 IO 时序曲线 · {selectedHost.name} ({selectedHost.ip})
                  </strong>
                  <small>{windowLabel} · Prometheus 15s 粒度抓取</small>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onView('metrics')}
                >
                  在 PromQL 中打开
                </button>
              </div>
              <div className="p-4">
                <div className="flex items-center gap-4 text-[12px] text-[var(--text-secondary)] mb-2">
                  <span>
                    <i className="legend-dot run" />
                    CPU 使用率 ({selectedHost.cpuPct}%)
                  </span>
                  <span>
                    <i className="legend-dot ok" />
                    内存使用率 ({selectedHost.memPct}%)
                  </span>
                  <span>
                    <i className="legend-dot fail" />
                    磁盘使用率 ({selectedHost.diskPct}%)
                  </span>
                </div>
                <svg viewBox="0 0 700 210" className="w-full h-52">
                  <path
                    d="M40 30H680M40 80H680M40 130H680M40 180H680"
                    stroke="#edf1f6"
                    strokeWidth="1"
                  />
                  {/* CPU curve */}
                  <path
                    d="M40 148 C120 142 180 136 250 140 S360 125 430 128 S530 118 680 122"
                    fill="none"
                    stroke="#155eef"
                    strokeWidth="2.5"
                  />
                  {/* Memory curve */}
                  <path
                    d="M40 118 C140 116 240 114 350 110 S490 106 680 104"
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="2.5"
                  />
                  {/* Disk curve */}
                  <path
                    d={
                      selectedHost.diskPct >= 85
                        ? 'M40 52 C220 50 420 46 680 42'
                        : 'M40 162 C220 160 420 158 680 156'
                    }
                    fill="none"
                    stroke="#d92d20"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  {latestDeployJob && (
                    <>
                      <line
                        x1="540"
                        y1="18"
                        x2="540"
                        y2="180"
                        stroke="#155eef"
                        strokeDasharray="4 4"
                        strokeWidth="1.5"
                      />
                      <text x="546" y="32" fill="#155eef" fontSize="11.5" fontWeight="600">
                        部署 #{latestDeployJob.id} ({latestDeployJob.service})
                      </text>
                    </>
                  )}
                </svg>
              </div>
            </section>

            <section className="panel">
              <div className="card-head">
                <div className="card-head-title">
                  <strong>节点已安装组件与 Exporter 探针</strong>
                  <small>归属：{selectedHost.domain} · {selectedHost.batchGroup ?? '未分批'}</small>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([selectedHost.ip]);
                      onView('components');
                    }}
                  >
                    <Package size={12} />
                    <span>追加部署组件</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onView('logs')}
                  >
                    查看节点日志
                  </button>
                </div>
              </div>
              {(selectedHost.installedComponents ?? []).length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">
                  该主机尚未部署任何软件组件，请点击右上角「追加部署组件」下发。
                </div>
              ) : (
                <AppTable>
                  <thead>
                    <tr>
                      <th>已装组件 / 进程</th>
                      <th>角色</th>
                      <th>探针状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedHost.installedComponents ?? []).map((comp) => (
                      <tr key={comp}>
                        <td className="mono font-semibold">
                          {comp.includes('agent') ? (
                            <Activity size={13} className="inline mr-1.5 text-[var(--primary)]" />
                          ) : comp.includes('mysql') || comp.includes('redis') ? (
                            <HardDrive size={13} className="inline mr-1.5 text-[var(--primary)]" />
                          ) : (
                            <Cpu size={13} className="inline mr-1.5 text-[var(--primary)]" />
                          )}
                          {comp}
                        </td>
                        <td className="text-[12px] text-[var(--text-secondary)]">
                          {comp === 'otel-obs-agent'
                            ? 'Node Exporter :9100 + Promtail :9080'
                            : 'systemd 守护运行中'}
                        </td>
                        <td>
                          <StatusBadge tone="ok">UP · 采集中</StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </AppTable>
              )}
              <div className="p-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[12px]">
                <span className="text-[var(--text-muted)]">
                  承载业务服务实例：
                  {selectedHost.boundServices.length > 0
                    ? selectedHost.boundServices.join(', ')
                    : '暂无'}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps([selectedHost.ip]);
                    onView('adhoc');
                  }}
                >
                  <Play size={12} />
                  <span>对该机执行快速诊断命令</span>
                </button>
              </div>
            </section>
          </div>
        </>
      ) : (
        <>
          <MetricCardGrid
            items={[
              {
                label: '服务可用性 (SLO)',
                value: svcMetrics.avail,
                note: '目标 99.95%',
                tone: svcMetrics.bad ? 'danger' : 'ok',
              },
              {
                label: '吞吐请求速率',
                value: svcMetrics.rpm,
                note: '较上一周期 +8.2%',
              },
              {
                label: 'P95 响应延迟',
                value: svcMetrics.p95,
                note: '基线 45ms',
                tone: svcMetrics.bad ? 'danger' : 'ok',
              },
              {
                label: '5xx 错误率',
                value: svcMetrics.err,
                note: '基线 < 0.5%',
                tone: svcMetrics.bad ? 'danger' : 'ok',
              },
            ]}
          />

          <div className="dashboard-grid">
            <section className="panel">
              <div className="card-head">
                <div className="card-head-title">
                  <strong>
                    {observabilityFocus.serviceName} 请求与错误率趋势（{windowLabel}）
                  </strong>
                  <small>部署任务变更事件已叠加在时间轴</small>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPinModalOpen(true)}
                >
                  固定到值班大盘
                </button>
              </div>
              <div className="p-4">
                <div className="flex items-center gap-4 text-[12px] text-[#475467] mb-2">
                  <span>
                    <i className="legend-dot run" />
                    请求速率
                  </span>
                  <span>
                    <i className="legend-dot fail" />
                    错误率
                  </span>
                </div>
                <svg viewBox="0 0 700 210" className="w-full h-52">
                  <path
                    d="M40 30H680M40 80H680M40 130H680M40 180H680"
                    stroke="#edf1f6"
                    strokeWidth="1"
                  />
                  <path
                    d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65 L680 180 L40 180Z"
                    fill="rgba(21,94,239,0.08)"
                  />
                  <path
                    d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65"
                    fill="none"
                    stroke="#155eef"
                    strokeWidth="2.5"
                  />
                  <path
                    d={
                      svcMetrics.bad
                        ? 'M40 168 C190 167 310 170 430 164 S495 158 530 110 S570 42 610 58 S650 62 680 70'
                        : 'M40 174 C220 173 420 174 680 173'
                    }
                    fill="none"
                    stroke="#d92d20"
                    strokeWidth="2.5"
                  />
                  <line
                    x1="505"
                    y1="18"
                    x2="505"
                    y2="180"
                    stroke="#d97706"
                    strokeDasharray="4 4"
                    strokeWidth="1.5"
                  />
                  <text x="512" y="30" fill="#b54708" fontSize="12" fontWeight="600">
                    {latestDeployJob
                      ? `#${latestDeployJob.id} ${latestDeployJob.targetVer}`
                      : '发布 v2.7.1'}
                  </text>
                </svg>
              </div>
            </section>

            <section className="panel">
              <div className="card-head">
                <div className="card-head-title">
                  <strong>多维信号关联（Metrics · Logs · Traces · Deploy）</strong>
                  <small>同一观测时间窗内自动对齐</small>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onView('topology')}
                >
                  <Layers size={13} />
                  <span>服务拓扑</span>
                </button>
              </div>
              <div className="divide-y divide-[#edf1f6]">
                {[
                  {
                    tag: '部署',
                    title: latestDeployJob
                      ? `任务 #${latestDeployJob.id}：${latestDeployJob.service} (${latestDeployJob.targetVer})`
                      : '发布 payment v2.7.1',
                    meta: latestDeployJob?.createdAt ?? '14:20',
                    tone: 'run' as const,
                    view: 'execution' as View,
                  },
                  {
                    tag: '告警',
                    title: '支付成功率低于 95% / 磁盘水位告警',
                    meta: '活跃中',
                    tone: 'danger' as const,
                    view: 'alerts' as View,
                  },
                  {
                    tag: '日志',
                    title: '结构化异常与组件启动日志流',
                    meta: 'Loki 实时',
                    tone: 'warn' as const,
                    view: 'logs' as View,
                  },
                  {
                    tag: '链路',
                    title: 'OTel 分布式调用瀑布图与慢 SQL 定位',
                    meta: 'Tempo 实时',
                    tone: 'ok' as const,
                    view: 'traces' as View,
                  },
                ].map((row) => (
                  <button
                    type="button"
                    key={row.tag}
                    className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#f8fafc] border-0 bg-white cursor-pointer"
                    onClick={() => onView(row.view)}
                  >
                    <StatusBadge tone={row.tone}>{row.tag}</StatusBadge>
                    <strong className="flex-1 text-[13px] truncate">{row.title}</strong>
                    <span className="text-[12px] text-[#667085] tabular">{row.meta}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      <ResourceFormModal
        visible={pinModalOpen}
        title="添加图表到团队仪表盘"
        subtitle="将当前监控趋势卡片固定至运维值班视图"
        submitLabel="固定到仪表盘"
        fields={[
          {
            name: 'panelTitle',
            label: '卡片标题',
            required: true,
            defaultValue: `${observabilityFocus.serviceName} 黄金指标趋势`,
          },
          {
            name: 'dashboard',
            label: '目标仪表盘',
            type: 'select',
            options: ['订单中心生产大盘', '基础设施主机监控面板', '我的个人视图'],
            required: true,
          },
          {
            name: 'refresh',
            label: '默认刷新频率',
            type: 'select',
            options: ['每 15 秒', '每 30 秒', '每 1 分钟'],
            required: true,
          },
        ]}
        onCancel={() => setPinModalOpen(false)}
        onSubmit={(vals) => {
          setPinModalOpen(false);
          onToast(`已固定至「${vals.dashboard}」`, `${vals.panelTitle} · 刷新周期 ${vals.refresh}`);
        }}
      />
    </PageContainer>
  );
};

export const MonitoringCenter: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, observabilityFocus } = useOpsWorkflow();
  const focusHost =
    hosts.find((h) => h.ip === observabilityFocus.hostIp) ?? hosts[0];

  const presets = useMemo(
    () => [
      {
        label: `主机 CPU (${focusHost?.name ?? 'host'})`,
        expr: `100 - (avg by (instance) (irate(node_cpu_seconds_total{mode="idle", instance="${focusHost?.ip ?? '10.24.6.21'}:9100"}[5m])) * 100)`,
      },
      {
        label: `主机可用内存 (${focusHost?.name ?? 'host'})`,
        expr: `(1 - node_memory_MemAvailable_bytes{instance="${focusHost?.ip ?? '10.24.6.21'}:9100"} / node_memory_MemTotal_bytes) * 100`,
      },
      {
        label: '主机 /data 磁盘水位',
        expr: `100 - (node_filesystem_avail_bytes{mountpoint="/data"} / node_filesystem_size_bytes{mountpoint="/data"} * 100)`,
      },
      {
        label: `服务请求状态分布 (${observabilityFocus.serviceName})`,
        expr: `sum(rate(http_requests_total{service="${observabilityFocus.serviceName}"}[5m])) by (status)`,
      },
    ],
    [focusHost, observabilityFocus.serviceName],
  );

  const [promql, setPromql] = useState(presets[0].expr);
  const [visibleSeries, setVisibleSeries] = useState<Record<string, boolean>>({
    'Series A': true,
    'Series B': true,
    'Series C': true,
  });
  const [saveQueryOpen, setSaveQueryOpen] = useState(false);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 指标查询 (PromQL)"
        title="基础设施主机与微服务指标探索"
        description="自动关联 CMDB 主机 Node Exporter 端点与服务指标模板，支持多序列叠加对比与一键转存告警规则"
        extra={
          <div className="head-buttons">
            {onView && (
              <button
                type="button"
                className="btn"
                onClick={() => onView('observability')}
              >
                返回联合概览
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setSaveQueryOpen(true)}
            >
              保存查询模板
            </button>
          </div>
        }
      />

      <div className="flex items-center gap-2 flex-wrap mb-2.5">
        <span className="text-[12px] text-[var(--text-muted)]">快捷指标预设：</span>
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className="btn btn-sm"
            onClick={() => setPromql(p.expr)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="query-bar">
        <span className="query-bar-tag">PromQL</span>
        <input
          value={promql}
          onChange={(e) => setPromql(e.target.value)}
          aria-label="PromQL 查询语句"
        />
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() =>
            onToast('PromQL 查询已执行', 'prod-prometheus 耗时 18ms · 返回实时时间序列')
          }
        >
          执行查询
        </button>
      </div>

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="时间序列样本">
            <div className="flex flex-col gap-2">
              {[
                {
                  key: 'Series A',
                  title: `${focusHost?.name ?? 'ops-prod-01'} (${focusHost?.ip ?? '10.24.6.21'})`,
                  val: `${focusHost?.cpuPct ?? 42}%`,
                  color: '#155eef',
                },
                {
                  key: 'Series B',
                  title: '内存使用水位',
                  val: `${focusHost?.memPct ?? 58}%`,
                  color: '#16a34a',
                },
                {
                  key: 'Series C',
                  title: '数据盘 /data 水位',
                  val: `${focusHost?.diskPct ?? 44}%`,
                  color: '#d92d20',
                },
              ].map((s) => (
                <button
                  type="button"
                  key={s.key}
                  onClick={() =>
                    setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                  }
                  className={`p-3 rounded-lg border text-left flex items-center gap-3 cursor-pointer ${
                    visibleSeries[s.key]
                      ? 'border-[#dce2ec] bg-white'
                      : 'border-[#edf1f6] bg-[#f8fafc] opacity-55'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <strong className="block text-[12.5px] truncate">{s.title}</strong>
                    <small className="text-[11.5px] text-[#667085] mono">{s.key}</small>
                  </div>
                  <b className="text-[13px] mono">{s.val}</b>
                </button>
              ))}
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4">
          <div className="flex items-center justify-between mb-3">
            <strong className="text-[13.5px] mono truncate">{promql}</strong>
            <span className="text-[12px] text-[#667085] shrink-0 ml-2">
              点击右侧序列可切换显隐
            </span>
          </div>

          <svg viewBox="0 0 740 310" className="w-full h-80">
            {[
              { y: 40, label: '100%' },
              { y: 98, label: '75%' },
              { y: 155, label: '50%' },
              { y: 212, label: '25%' },
              { y: 270, label: '0%' },
            ].map((g) => (
              <g key={g.label}>
                <line x1="48" y1={g.y} x2="720" y2={g.y} stroke="#edf1f6" strokeWidth="1" />
                <text x="8" y={g.y + 4} fill="#667085" fontSize="11">
                  {g.label}
                </text>
              </g>
            ))}
            {['14:05', '14:12', '14:20', '14:26', '14:32'].map((t, i) => (
              <text key={t} x={60 + i * 160} y="294" fill="#667085" fontSize="11">
                {t}
              </text>
            ))}

            {visibleSeries['Series A'] && (
              <path
                d="M48 186 C160 178 260 182 380 175 S490 168 580 172 S650 166 720 170"
                fill="none"
                stroke="#155eef"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['Series B'] && (
              <path
                d="M48 148 C200 145 360 142 480 138 S600 136 720 134"
                fill="none"
                stroke="#16a34a"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['Series C'] && (
              <path
                d="M48 218 C220 216 380 214 520 212 S640 210 720 208"
                fill="none"
                stroke="#d92d20"
                strokeWidth="2.2"
              />
            )}
          </svg>
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={saveQueryOpen}
        title="保存 PromQL 指标查询模板"
        subtitle="保存后可在团队监控面板直接复用或一键转化为告警规则"
        submitLabel="保存查询模板"
        fields={[
          {
            name: 'name',
            label: '查询模板名称',
            required: true,
            placeholder: '例如：订单中心新上架主机水位巡检',
          },
          {
            name: 'expr',
            label: 'PromQL 表达式',
            type: 'code',
            defaultValue: promql,
            required: true,
          },
          {
            name: 'group',
            label: '归属面板',
            type: 'select',
            options: ['基础设施主机大盘', '订单中心 SLO 看板', '个人收藏查询'],
            required: true,
          },
        ]}
        onCancel={() => setSaveQueryOpen(false)}
        onSubmit={(vals) => {
          setPromql(vals.expr);
          setSaveQueryOpen(false);
          onToast(`已保存 PromQL 查询「${vals.name}」`, `归属：${vals.group}`);
        }}
      />
    </PageContainer>
  );
};
