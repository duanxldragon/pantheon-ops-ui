import React, { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Radio,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import { IconArrowRight, IconRight } from '@arco-design/web-react/icon';
import { PageContainer, PageEmpty, Sparkline } from '../../components';
import type { Overlay, Tone, View } from '../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
} from '../business/shared';

function activateOnKey(handler: () => void) {
  return (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handler();
    }
  };
}

const ATTENTION_ITEMS: Array<{
  badge: string;
  tone: Tone;
  title: string;
  desc: string;
  actionText: string;
  view: View;
}> = [
  {
    badge: '严重',
    tone: 'danger',
    title: '订单中心支付成功率下降',
    desc: '影响生产 · 3 个实例 · 持续 8 分钟',
    actionText: '联合诊断',
    view: 'observability',
  },
  {
    badge: '变更',
    tone: 'run',
    title: 'order-service-prod 部分失败',
    desc: 'host-02 端口冲突 · 下游步骤已阻塞',
    actionText: '执行画布',
    view: 'execution',
  },
  {
    badge: '资源',
    tone: 'warn',
    title: 'prod 集群存在 4 个未就绪工作负载',
    desc: '2 个副本不足 · 2 个镜像拉取异常',
    actionText: 'K8s 工作台',
    view: 'k8s',
  },
];

const STREAM_ITEMS: Array<{
  time: string;
  kind: string;
  name: string;
  state: string;
  tone: Tone;
  view: View;
}> = [
  {
    time: '14:31',
    kind: '部署',
    name: 'payment-service v2.7.1',
    state: '部分失败',
    tone: 'danger',
    view: 'execution',
  },
  {
    time: '14:27',
    kind: 'ArgoCD',
    name: 'inventory-api 同步',
    state: '健康',
    tone: 'ok',
    view: 'argocd',
  },
  {
    time: '14:18',
    kind: '文件分发',
    name: 'nginx.conf → 24 台主机',
    state: '执行中',
    tone: 'run',
    view: 'filedist',
  },
  {
    time: '14:06',
    kind: 'Kubernetes',
    name: '扩容 order-api 3 → 5',
    state: '成功',
    tone: 'ok',
    view: 'k8s',
  },
];

const SPARKLINE_SERIES = [
  42, 56, 48, 63, 58, 70, 66, 73, 61, 78, 72, 83, 79, 68, 74, 65, 57, 71, 69,
  62,
];

const Dashboard: React.FC<{
  onView: (v: View) => void;
  onOverlay: (v: Overlay) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onOverlay, onToast }) => {
  const {
    hosts,
    deployJobs,
    serviceInstances,
    databaseInstances,
    middlewareInstances,
  } = useOpsWorkflow();
  const unboundCount = hosts.filter(
    (h) => !h.domain || h.domain === '未关联',
  ).length;
  const monitoredCount = hosts.filter(
    (h) => h.monitoringStatus === '采集中',
  ).length;
  const [envFilter, setEnvFilter] = useState<'prod' | 'staging'>('prod');
  const [streamFilter, setStreamFilter] = useState<'全部' | '失败' | '执行中'>(
    '全部',
  );

  const streams = STREAM_ITEMS.filter((s) =>
    streamFilter === '全部'
      ? true
      : streamFilter === '失败'
        ? s.tone === 'danger'
        : s.tone === 'run',
  );

  const capabilityDomains: Array<{
    step: string;
    meta: string;
    view: View;
  }> = [
    {
      step: 'CMDB 与业务域',
      meta: `主机 ${hosts.length} 台 · 独立未绑域 ${unboundCount} 台`,
      view: 'cmdb',
    },
    {
      step: '数据库与中间件',
      meta: `DB ${databaseInstances.length} · 中间件 ${middlewareInstances.length} 独立实例`,
      view: 'dbMysql',
    },
    {
      step: '应用组装与拓扑',
      meta: `应用进程 ${serviceInstances.length} 个 · 按需引用组件`,
      view: 'applications',
    },
    {
      step: '部署与文件分发',
      meta: `主机交付任务 ${deployJobs.length} 个 · 统一通道`,
      view: 'execution',
    },
    {
      step: 'K8s 与全局可观测',
      meta: `3 集群 · 遥测接入 ${monitoredCount}/${hosts.length} 台`,
      view: 'k8s',
    },
  ];

  const riskDomains = [
    { name: '订单中心', risks: envFilter === 'prod' ? 3 : 1, count: 28 },
    { name: '会员中心', risks: 0, count: 16 },
    { name: '商品中心', risks: 1, count: 21 },
    { name: '履约中心', risks: 2, count: 19 },
    { name: '数据平台', risks: 0, count: 12 },
    { name: '基础中间件', risks: 1, count: 24 },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="今日运维态势 · 2026-12-08 14:32"
        title="运维工作台"
        description="优先处理影响用户的异常，追踪正在发生的变更和待确认风险"
        action="发起运维操作"
        onAction={() => onOverlay('quick')}
        onSecondaryAction={(msg) => onToast(msg, '运维工作台')}
      />

      <MetricCardGrid
        items={[
          {
            label: '生产服务健康',
            value: '94.7%',
            note: '2 个服务需要关注',
            tone: 'warn',
          },
          { label: '执行中变更', value: '7', note: '1 个任务部分失败' },
          {
            label: '活跃告警',
            value: '12',
            note: '严重 1 · 警告 11',
            tone: 'danger',
          },
          { label: '受管资源', value: '1,284', note: '过去 24h 新增 18' },
        ]}
      />

      <Card
        bordered
        className="page-panel"
        title="独立运维能力域"
        extra={
          <span className="hidden md:inline text-caption text-[var(--text-tertiary)]">
            高内聚 · 低耦合按需协同，通过轻量资源引用与标签联动
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
          {capabilityDomains.map((item) => (
            <div
              key={item.step}
              role="button"
              tabIndex={0}
              onClick={() => onView(item.view)}
              onKeyDown={activateOnKey(() => onView(item.view))}
              className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] px-3 py-2.5 cursor-pointer transition-colors hover:border-[var(--brand-primary)]"
            >
              <div className="min-w-0">
                <div className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                  {item.step}
                </div>
                <Tooltip content={item.meta}>
                  <div className="mt-0.5 text-caption text-[var(--text-secondary)] tabular truncate">
                    {item.meta}
                  </div>
                </Tooltip>
              </div>
              <IconArrowRight className="text-[var(--brand-primary)] shrink-0" />
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          bordered
          className="page-panel"
          title="待处理事项"
          extra={
            <Button
              type="text"
              size="small"
              onClick={() => onView('alerts')}
            >
              全部
            </Button>
          }
        >
          <div className="flex flex-col divide-y divide-[var(--panel-border)] -my-1">
            {ATTENTION_ITEMS.map((item) => (
              <div
                key={item.title}
                role="button"
                tabIndex={0}
                onClick={() => onView(item.view)}
                onKeyDown={activateOnKey(() => onView(item.view))}
                className="flex items-center gap-3 py-3 px-2 -mx-2 rounded-[var(--radius-md)] cursor-pointer transition-colors hover:bg-[var(--panel-muted)]"
              >
                <StatusBadge tone={item.tone}>{item.badge}</StatusBadge>
                <div className="flex-1 min-w-0">
                  <div className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-caption text-[var(--text-secondary)] truncate">
                    {item.desc}
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-caption text-[var(--brand-primary)] shrink-0">
                  <span className="hidden sm:inline">{item.actionText}</span>
                  <IconRight />
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          bordered
          className="page-panel"
          title="服务健康分布"
          extra={
            <Button size="small" onClick={() => onView('topology')}>
              运行拓扑
            </Button>
          }
        >
          <div className="flex flex-col gap-3">
            <span className="text-caption text-[var(--text-tertiary)]">
              生产环境 · 最近 30 分钟
            </span>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-5">
              <div
                className="w-24 h-24 rounded-full p-2.5 shrink-0 grid place-items-center"
                style={{
                  background:
                    'conic-gradient(var(--color-success) 0% 88.8%, var(--color-info) 88.8% 94.4%, var(--color-warning) 94.4% 98.1%, var(--color-error) 98.1% 100%)',
                }}
              >
                <div className="w-full h-full rounded-full bg-[var(--panel-bg)] flex flex-col items-center justify-center">
                  <span className="text-heading font-semibold text-[var(--text-primary)] tabular leading-none">
                    54
                  </span>
                  <span className="mt-1 text-caption text-[var(--text-secondary)]">
                    服务
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-44 grid grid-cols-2 gap-x-4 gap-y-2">
                <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--panel-muted)] px-2.5 py-1.5">
                  <Badge status="success" text="健康" />
                  <span className="text-body-sm font-semibold tabular text-[var(--text-primary)]">
                    48
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--panel-muted)] px-2.5 py-1.5">
                  <Badge status="processing" text="观察中" />
                  <span className="text-body-sm font-semibold tabular text-[var(--text-primary)]">
                    3
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--panel-muted)] px-2.5 py-1.5">
                  <Badge status="warning" text="警告" />
                  <span className="text-body-sm font-semibold tabular text-[var(--text-primary)]">
                    2
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--panel-muted)] px-2.5 py-1.5">
                  <Badge status="error" text="严重" />
                  <span className="text-body-sm font-semibold tabular text-[var(--text-primary)]">
                    1
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-1 border-t border-[var(--panel-border)]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-caption text-[var(--text-tertiary)]">
                  最近 20 个采样窗口请求异常波动
                </span>
                <span className="text-caption text-[var(--text-secondary)] tabular">
                  峰值 83 / min
                </span>
              </div>
              <Sparkline
                data={SPARKLINE_SERIES}
                width={360}
                height={34}
                className="w-full h-9 block"
                ariaLabel="最近 20 个时间段错误波动"
              />
            </div>
          </div>
        </Card>

        <Card
          bordered
          className="page-panel"
          title="实时变更流"
          extra={
            <Radio.Group
              type="button"
              size="mini"
              value={streamFilter}
              onChange={(val) =>
                setStreamFilter(val as '全部' | '失败' | '执行中')
              }
              options={['全部', '失败', '执行中']}
            />
          }
        >
          {streams.length === 0 ? (
            <PageEmpty description="当前筛选条件下暂无变更事件" />
          ) : (
            <div className="flex flex-col divide-y divide-[var(--panel-border)] -my-1">
              {streams.map((r) => (
                <div
                  key={r.time + r.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => onView(r.view)}
                  onKeyDown={activateOnKey(() => onView(r.view))}
                  className="flex items-center gap-2.5 py-2.5 px-2 -mx-2 rounded-[var(--radius-md)] cursor-pointer transition-colors hover:bg-[var(--panel-muted)]"
                >
                  <span className="text-caption text-[var(--text-tertiary)] tabular shrink-0">
                    {r.time}
                  </span>
                  <Tag size="small" color="gray" className="shrink-0">
                    {r.kind}
                  </Tag>
                  <span className="flex-1 min-w-0 text-body-sm font-medium text-[var(--text-primary)] truncate">
                    {r.name}
                  </span>
                  <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          bordered
          className="page-panel"
          title="资源风险地图"
          extra={
            <Radio.Group
              type="button"
              size="mini"
              value={envFilter}
              onChange={(val) => setEnvFilter(val as 'prod' | 'staging')}
              options={[
                { label: 'prod', value: 'prod' },
                { label: 'staging', value: 'staging' },
              ]}
            />
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {riskDomains.map((d) => {
              const tileSurface =
                d.risks >= 3
                  ? 'border-[var(--danger-border)] bg-[var(--color-error-bg)]'
                  : d.risks >= 1
                    ? 'border-[var(--panel-border)] bg-[var(--color-warning-bg)]'
                    : 'border-[var(--panel-border)] bg-[var(--panel-muted)]';
              const tagColor =
                d.risks >= 3 ? 'red' : d.risks >= 1 ? 'orange' : 'green';

              return (
                <div
                  key={d.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => onView('bizscope')}
                  onKeyDown={activateOnKey(() => onView('bizscope'))}
                  className={`flex flex-col gap-1.5 rounded-[var(--radius-md)] border p-3 cursor-pointer transition-colors hover:border-[var(--brand-primary)] ${tileSurface}`}
                >
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <span className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                      {d.name}
                    </span>
                    <Tag size="small" color={tagColor} className="tabular shrink-0">
                      {d.risks > 0 ? `${d.risks} 风险` : '健康'}
                    </Tag>
                  </div>
                  <span className="text-caption text-[var(--text-secondary)] tabular">
                    受管资源 {d.count} 项
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </PageContainer>
  );
};

export default Dashboard;
