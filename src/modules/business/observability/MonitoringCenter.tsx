import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Input,
  Radio,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconDashboard,
  IconDesktop,
  IconExclamationCircle,
  IconPlayArrow,
  IconSearch,
  IconStorage,
  IconThunderbolt,
} from '@arco-design/web-react/icon';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  Sparkline,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface InstalledCompRow {
  name: string;
  role: string;
}

export const MonitoringOverview: React.FC<{
  fixedMode?: 'host' | 'service';
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedMode = 'host', onView, onToast }) => {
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

  const selectedHost = hosts.find((h) => h.ip === observabilityFocus.hostIp) ?? hosts[0];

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

  const effectiveMode = fixedMode;

  const installedCompRows: InstalledCompRow[] = useMemo(
    () =>
      (selectedHost?.installedComponents ?? []).map((comp) => ({
        name: comp,
        role:
          comp === 'otel-obs-agent'
            ? 'Node Exporter :9100 + Promtail :9080'
            : 'systemd 守护运行中',
      })),
    [selectedHost?.installedComponents],
  );

  const installedCompColumns: ColumnProps<InstalledCompRow>[] = [
    {
      title: '已装组件 / 进程',
      dataIndex: 'name',
      width: 196,
      ellipsis: true,
      render: (comp: string) => (
        <Tooltip content={comp}>
          <span className="inline-flex items-center gap-1.5 mono font-medium text-[var(--text-primary)] max-w-full truncate">
            {comp.includes('agent') ? (
              <IconDashboard style={{ color: 'var(--brand-primary)' }} />
            ) : comp.includes('mysql') || comp.includes('redis') ? (
              <IconStorage style={{ color: 'var(--brand-primary)' }} />
            ) : (
              <IconThunderbolt style={{ color: 'var(--brand-primary)' }} />
            )}
            <span className="truncate">{comp}</span>
          </span>
        </Tooltip>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-caption text-[var(--text-secondary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '探针状态',
      width: 128,
      fixed: 'right',
      render: () => <StatusBadge tone="ok">UP · 采集中</StatusBadge>,
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={
          effectiveMode === 'host'
            ? '可观测中心 / 监控与指标 / 主机监控大盘'
            : '可观测中心 / 监控与指标 / 应用 APM 大盘'
        }
        title={
          effectiveMode === 'host'
            ? '主机基础设施实时监控大盘'
            : '业务服务 APM 黄金指标大盘'
        }
        description={
          effectiveMode === 'host'
            ? '聚焦虚拟机与物理机 CPU、内存、磁盘 I/O 与网络时序指标，联动采集探针状态与节点日志'
            : '聚焦业务服务可用性、吞吐量 (RPM)、P95 响应延迟与错误率 (RED 信号)，叠加部署变更标记'
        }
        extra={
          <Space size={8} wrap>
            <Button icon={<IconDesktop />} onClick={() => onView('obsTargets')}>
              采集覆盖 ({hosts.filter((h) => h.monitoringStatus === '采集中').length}/
              {hosts.length})
            </Button>
            <Button
              type="primary"
              icon={<IconDashboard />}
              onClick={() => onView('metrics')}
            >
              PromQL 指标查询
            </Button>
          </Space>
        }
      />

      <Card className="page-panel">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-body-sm font-medium text-[var(--text-secondary)]">
              {effectiveMode === 'host' ? '监控目标主机：' : '观测目标服务：'}
            </span>
            {effectiveMode === 'host' ? (
              <Select
                style={{ width: 340 }}
                value={selectedHost?.ip ?? ''}
                aria-label="选择监控目标主机"
                onChange={(val) => {
                  const h = hosts.find((x) => x.ip === val);
                  if (h) {
                    setObservabilityFocus((prev) => ({
                      ...prev,
                      mode: 'host',
                      hostIp: h.ip,
                      domain: h.domain,
                    }));
                  }
                }}
                options={hosts.map((h) => ({
                  label: `${h.name} (${h.ip}) · ${h.domain} [${h.monitoringStatus ?? '未装采集器'}]`,
                  value: h.ip,
                }))}
              />
            ) : (
              <Select
                style={{ width: 260 }}
                value={observabilityFocus.serviceName}
                aria-label="选择观测目标服务"
                onChange={(val) =>
                  setObservabilityFocus((prev) => ({
                    ...prev,
                    mode: 'service',
                    serviceName: val,
                  }))
                }
                options={availableServices.map((svc) => ({
                  label: `${svc} (prod)`,
                  value: svc,
                }))}
              />
            )}
          </div>

          <Radio.Group
            type="button"
            value={windowLabel}
            aria-label="选择观测时间窗"
            onChange={(val) => setWindowLabel(String(val))}
            options={['最近 15 分钟', '最近 30 分钟', '最近 2 小时']}
          />
        </div>
      </Card>

      {effectiveMode === 'host' && selectedHost ? (
        <>
          {selectedHost.monitoringStatus === '未装采集器' && (
            <div className="p-4 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--color-warning-bg)] flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5">
                <IconExclamationCircle
                  className="shrink-0 mt-0.5"
                  style={{ color: 'var(--color-warning)' }}
                />
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">
                    主机 {selectedHost.name} ({selectedHost.ip}) 尚未安装可观测采集套件
                  </span>
                  <p className="m-0 mt-0.5 text-body-sm text-[var(--text-secondary)]">
                    新导入的 CMDB 主机需安装 otel-obs-agent (Node Exporter + Promtail + OTel)
                    后才可采集实时时序指标与日志。
                  </p>
                </div>
              </div>
              <Space size={8} wrap>
                <Button
                  size="small"
                  type="primary"
                  icon={<IconApps />}
                  onClick={() => {
                    deployComponentToHosts({
                      componentId: 'comp-obs-agent',
                      version: 'v2.6.0',
                      targetIps: [selectedHost.ip],
                      domain:
                        selectedHost.domain === '未关联' ? '订单中心' : selectedHost.domain,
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
                  立即一键安装采集器并开启监控
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    setWorkflowTargetIps([selectedHost.ip]);
                    onView('components');
                  }}
                >
                  去组件商店分批安装
                </Button>
              </Space>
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

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            <Card
              className="page-panel"
              title={
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">
                    主机 CPU / 内存 / 磁盘 IO 时序曲线 · {selectedHost.name} ({selectedHost.ip})
                  </span>
                  <span className="block text-caption font-normal text-[var(--text-secondary)]">
                    {windowLabel} · Prometheus 15s 粒度抓取
                  </span>
                </div>
              }
              extra={
                <Button size="small" onClick={() => onView('metrics')}>
                  在 PromQL 中打开
                </Button>
              }
            >
              <div className="flex items-center gap-4 text-caption text-[var(--text-secondary)] mb-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  />
                  CPU 使用率 ({selectedHost.cpuPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-success)' }}
                  />
                  内存使用率 ({selectedHost.memPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-error)' }}
                  />
                  磁盘使用率 ({selectedHost.diskPct}%)
                </span>
              </div>
              <svg viewBox="0 0 700 210" className="w-full h-52">
                <path
                  d="M40 30H680M40 80H680M40 130H680M40 180H680"
                  stroke="var(--panel-border)"
                  strokeWidth="1"
                />
                <path
                  d="M40 148 C120 142 180 136 250 140 S360 125 430 128 S530 118 680 122"
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="2.5"
                />
                <path
                  d="M40 118 C140 116 240 114 350 110 S490 106 680 104"
                  fill="none"
                  stroke="var(--color-success)"
                  strokeWidth="2.5"
                />
                <path
                  d={
                    selectedHost.diskPct >= 85
                      ? 'M40 52 C220 50 420 46 680 42'
                      : 'M40 162 C220 160 420 158 680 156'
                  }
                  fill="none"
                  stroke="var(--color-error)"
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
                      stroke="var(--brand-primary)"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                    />
                    <text
                      x="546"
                      y="32"
                      fill="var(--brand-primary)"
                      fontSize="12"
                      fontWeight="600"
                    >
                      部署 #{latestDeployJob.id} ({latestDeployJob.service})
                    </text>
                  </>
                )}
              </svg>
            </Card>

            <Card
              className="page-panel"
              title={
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">
                    节点已安装组件与 Exporter 探针
                  </span>
                  <span className="block text-caption font-normal text-[var(--text-secondary)]">
                    归属：{selectedHost.domain} · {selectedHost.batchGroup ?? '未分批'}
                  </span>
                </div>
              }
              extra={
                <Space size={6} wrap>
                  <Button
                    size="small"
                    icon={<IconApps />}
                    onClick={() => {
                      setWorkflowTargetIps([selectedHost.ip]);
                      onView('components');
                    }}
                  >
                    追加部署组件
                  </Button>
                  <Button size="small" onClick={() => onView('logs')}>
                    查看节点日志
                  </Button>
                </Space>
              }
            >
              <AppTable<InstalledCompRow>
                rowKey="name"
                columns={installedCompColumns}
                data={installedCompRows}
                pagination={false}
                emptyText="该主机尚未部署任何软件组件，请点击右上角「追加部署组件」下发。"
                scroll={{ x: 'max-content' }}
              />
              <div className="pt-3 mt-3 border-t border-[var(--panel-border)] flex items-center justify-between gap-2 flex-wrap text-caption">
                <span className="text-[var(--text-secondary)]">
                  承载业务服务实例：
                  {selectedHost.boundServices.length > 0
                    ? selectedHost.boundServices.join(', ')
                    : '暂无'}
                </span>
                <Button
                  type="text"
                  size="mini"
                  icon={<IconPlayArrow />}
                  onClick={() => {
                    setWorkflowTargetIps([selectedHost.ip]);
                    onView('adhoc');
                  }}
                >
                  对该机执行快速诊断命令
                </Button>
              </div>
            </Card>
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

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            <Card
              className="page-panel"
              title={
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">
                    {observabilityFocus.serviceName} 请求与错误率趋势（{windowLabel}）
                  </span>
                  <span className="block text-caption font-normal text-[var(--text-secondary)]">
                    部署任务变更事件已叠加在时间轴
                  </span>
                </div>
              }
              extra={
                <Button size="small" onClick={() => setPinModalOpen(true)}>
                  固定到值班大盘
                </Button>
              }
            >
              <div className="flex items-center gap-4 text-caption text-[var(--text-secondary)] mb-3">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  />
                  请求速率
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: 'var(--color-error)' }}
                  />
                  错误率
                </span>
              </div>
              <svg viewBox="0 0 700 210" className="w-full h-52">
                <path
                  d="M40 30H680M40 80H680M40 130H680M40 180H680"
                  stroke="var(--panel-border)"
                  strokeWidth="1"
                />
                <path
                  d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65 L680 180 L40 180Z"
                  fill="var(--brand-primary-muted)"
                />
                <path
                  d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65"
                  fill="none"
                  stroke="var(--brand-primary)"
                  strokeWidth="2.5"
                />
                <path
                  d={
                    svcMetrics.bad
                      ? 'M40 168 C190 167 310 170 430 164 S495 158 530 110 S570 42 610 58 S650 62 680 70'
                      : 'M40 174 C220 173 420 174 680 173'
                  }
                  fill="none"
                  stroke="var(--color-error)"
                  strokeWidth="2.5"
                />
                <line
                  x1="505"
                  y1="18"
                  x2="505"
                  y2="180"
                  stroke="var(--color-warning)"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <text
                  x="512"
                  y="30"
                  fill="var(--color-warning)"
                  fontSize="12"
                  fontWeight="600"
                >
                  {latestDeployJob
                    ? `#${latestDeployJob.id} ${latestDeployJob.targetVer}`
                    : '发布 v2.7.1'}
                </text>
              </svg>
            </Card>

            <Card
              className="page-panel"
              title={
                <div>
                  <span className="block font-medium text-[var(--text-primary)]">
                    多维信号关联（Metrics · Logs · Traces · Deploy）
                  </span>
                  <span className="block text-caption font-normal text-[var(--text-secondary)]">
                    同一观测时间窗内自动对齐
                  </span>
                </div>
              }
              extra={
                <Button size="small" icon={<IconApps />} onClick={() => onView('topology')}>
                  服务拓扑
                </Button>
              }
            >
              <div className="divide-y divide-[var(--panel-border)]">
                {[
                  {
                    tag: '部署',
                    title: latestDeployJob
                      ? `任务 #${latestDeployJob.id}：${latestDeployJob.service} (${latestDeployJob.targetVer})`
                      : '发布 payment v2.7.1',
                    meta: latestDeployJob?.createdAt ?? '14:20',
                    tone: 'run' as const,
                    view: 'execution' as View,
                    trend: [24, 25, 24, 38, 42, 40],
                    color: 'var(--brand-primary)',
                  },
                  {
                    tag: '告警',
                    title: '支付成功率低于 95% / 磁盘水位告警',
                    meta: '活跃中',
                    tone: 'danger' as const,
                    view: 'alerts' as View,
                    trend: [4, 5, 6, 18, 26, 22],
                    color: 'var(--color-error)',
                  },
                  {
                    tag: '日志',
                    title: '结构化异常与组件启动日志流',
                    meta: 'Loki 实时',
                    tone: 'warn' as const,
                    view: 'logs' as View,
                    trend: [12, 18, 35, 62, 88, 58],
                    color: 'var(--color-warning)',
                  },
                  {
                    tag: '链路',
                    title: 'OTel 分布式调用瀑布图与慢 SQL 定位',
                    meta: 'Tempo 实时',
                    tone: 'ok' as const,
                    view: 'traces' as View,
                    trend: [38, 42, 40, 39, 37, 38],
                    color: 'var(--color-success)',
                  },
                ].map((row) => (
                  <div
                    role="button"
                    tabIndex={0}
                    key={row.tag}
                    onClick={() => onView(row.view)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onView(row.view);
                      }
                    }}
                    className="py-3 px-2 flex items-center gap-3 text-left hover:bg-[var(--panel-muted)] rounded-[var(--radius-sm)] cursor-pointer transition-colors"
                  >
                    <StatusBadge tone={row.tone}>{row.tag}</StatusBadge>
                    <span className="flex-1 text-body-sm font-medium text-[var(--text-primary)] truncate">
                      {row.title}
                    </span>
                    <Sparkline
                      data={row.trend}
                      width={60}
                      height={22}
                      color={row.color}
                      area
                    />
                    <span className="text-caption text-[var(--text-secondary)] tabular shrink-0">
                      {row.meta}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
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
  const focusHost = hosts.find((h) => h.ip === observabilityFocus.hostIp) ?? hosts[0];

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

  const seriesItems = [
    {
      key: 'Series A',
      title: `${focusHost?.name ?? 'ops-prod-01'} (${focusHost?.ip ?? '10.24.6.21'})`,
      val: `${focusHost?.cpuPct ?? 42}%`,
      color: 'var(--brand-primary)',
      trend: [38, 41, 39, 43, 44, focusHost?.cpuPct ?? 42],
    },
    {
      key: 'Series B',
      title: '内存使用水位',
      val: `${focusHost?.memPct ?? 58}%`,
      color: 'var(--color-success)',
      trend: [54, 55, 56, 57, 58, focusHost?.memPct ?? 58],
    },
    {
      key: 'Series C',
      title: '数据盘 /data 水位',
      val: `${focusHost?.diskPct ?? 44}%`,
      color: 'var(--color-error)',
      trend: [42, 42, 43, 43, 44, focusHost?.diskPct ?? 44],
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 指标查询 (PromQL)"
        title="基础设施主机与微服务指标探索"
        description="自动关联 CMDB 主机 Node Exporter 端点与服务指标模板，支持多序列叠加对比与一键转存告警规则"
        extra={
          <Space size={8} wrap>
            {onView && <Button onClick={() => onView('observability')}>返回联合概览</Button>}
            <Button type="primary" onClick={() => setSaveQueryOpen(true)}>
              保存查询模板
            </Button>
          </Space>
        }
      />

      <Card className="page-panel">
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <span className="text-caption text-[var(--text-tertiary)]">快捷指标预设：</span>
          {presets.map((p) => (
            <Button key={p.label} size="small" onClick={() => setPromql(p.expr)}>
              {p.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Tag color="arcoblue" className="mono">
            PromQL
          </Tag>
          <Input
            className="flex-1 min-w-[260px] mono"
            value={promql}
            onChange={(val) => setPromql(val)}
            aria-label="PromQL 查询语句"
            onPressEnter={() =>
              onToast('PromQL 查询已执行', 'prod-prometheus 耗时 18ms · 返回实时时间序列')
            }
          />
          <Button
            type="primary"
            icon={<IconSearch />}
            onClick={() =>
              onToast('PromQL 查询已执行', 'prod-prometheus 耗时 18ms · 返回实时时间序列')
            }
          >
            执行查询
          </Button>
        </div>
      </Card>

      <PageSplitLayout
        rail={
          <SideRailPanel title="时间序列样本">
            <div className="flex flex-col gap-2">
              {seriesItems.map((s) => {
                const isActive = Boolean(visibleSeries[s.key]);
                const toggleSeries = () =>
                  setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }));
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    key={s.key}
                    onClick={toggleSeries}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSeries();
                      }
                    }}
                    className={`p-3 rounded-[var(--radius-md)] border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                      isActive
                        ? 'border-[var(--panel-border-strong)] bg-[var(--panel-bg)]'
                        : 'border-[var(--panel-border)] bg-[var(--panel-muted)] opacity-55'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <span className="block text-body-sm font-medium text-[var(--text-primary)] truncate">
                        {s.title}
                      </span>
                      <span className="block text-caption text-[var(--text-secondary)] mono">
                        {s.key}
                      </span>
                    </div>
                    <Sparkline data={s.trend} width={52} height={22} color={s.color} area />
                    <span className="text-body-sm font-semibold mono tabular text-[var(--text-primary)] shrink-0">
                      {s.val}
                    </span>
                  </div>
                );
              })}
            </div>
          </SideRailPanel>
        }
      >
        <Card className="page-panel">
          <div className="flex items-center justify-between gap-3 mb-3">
            <Tooltip content={promql}>
              <span className="font-medium mono text-[var(--text-primary)] truncate">
                {promql}
              </span>
            </Tooltip>
            <span className="text-caption text-[var(--text-secondary)] shrink-0">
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
                <line
                  x1="48"
                  y1={g.y}
                  x2="720"
                  y2={g.y}
                  stroke="var(--panel-border)"
                  strokeWidth="1"
                />
                <text x="8" y={g.y + 4} fill="var(--text-tertiary)" fontSize="12">
                  {g.label}
                </text>
              </g>
            ))}
            {['14:05', '14:12', '14:20', '14:26', '14:32'].map((t, i) => (
              <text key={t} x={60 + i * 155} y="294" fill="var(--text-tertiary)" fontSize="12">
                {t}
              </text>
            ))}

            {visibleSeries['Series A'] && (
              <path
                d="M48 186 C160 178 260 182 380 175 S490 168 580 172 S650 166 720 170"
                fill="none"
                stroke="var(--brand-primary)"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['Series B'] && (
              <path
                d="M48 148 C200 145 360 142 480 138 S600 136 720 134"
                fill="none"
                stroke="var(--color-success)"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['Series C'] && (
              <path
                d="M48 218 C220 216 380 214 520 212 S640 210 720 208"
                fill="none"
                stroke="var(--color-error)"
                strokeWidth="2.2"
              />
            )}
          </svg>
        </Card>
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
