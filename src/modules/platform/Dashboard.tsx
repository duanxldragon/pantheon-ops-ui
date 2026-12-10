import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { LegacyPageContainer, LegacySparkline } from '../../components';
import type { Overlay, View } from '../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
} from '../business/shared';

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
  const unboundCount = hosts.filter((h) => !h.domain || h.domain === '未关联').length;
  const monitoredCount = hosts.filter((h) => h.monitoringStatus === '采集中').length;
  const [envFilter, setEnvFilter] = useState<'prod' | 'staging'>('prod');
  const [streamFilter, setStreamFilter] = useState<'全部' | '失败' | '执行中'>('全部');

  const streams = [
    { time: '14:31', kind: '部署', name: 'payment-service v2.7.1', state: '部分失败', tone: 'danger', view: 'execution' as View },
    { time: '14:27', kind: 'ArgoCD', name: 'inventory-api 同步', state: '健康', tone: 'ok', view: 'argocd' as View },
    { time: '14:18', kind: '文件分发', name: 'nginx.conf → 24 台主机', state: '执行中', tone: 'run', view: 'filedist' as View },
    { time: '14:06', kind: 'Kubernetes', name: '扩容 order-api 3 → 5', state: '成功', tone: 'ok', view: 'k8s' as View },
  ].filter((s) =>
    streamFilter === '全部'
      ? true
      : streamFilter === '失败'
        ? s.tone === 'danger'
        : s.tone === 'run',
  );

  return (
    <LegacyPageContainer>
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
          { label: '生产服务健康', value: '94.7%', note: '2 个服务需要关注', tone: 'warn' },
          { label: '执行中变更', value: '7', note: '1 个任务部分失败' },
          { label: '活跃告警', value: '12', note: '严重 1 · 警告 11', tone: 'danger' },
          { label: '受管资源', value: '1,284', note: '过去 24h 新增 18' },
        ]}
      />

      <div className="panel p-3 mb-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <strong className="text-[13px]">独立运维能力域（高内聚 · 低耦合按需协同）</strong>
          <span className="text-[12px] text-[var(--text-muted)]">
            各能力域独立自治，通过轻量资源引用与标签按需联动
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {[
            {
              step: 'CMDB 与业务域',
              meta: `主机 ${hosts.length} 台 · 独立未绑域 ${unboundCount} 台`,
              view: 'cmdb' as View,
            },
            {
              step: '数据库与中间件',
              meta: `DB ${databaseInstances.length} · 中间件 ${middlewareInstances.length} 独立实例`,
              view: 'dbMysql' as View,
            },
            {
              step: '应用组装与拓扑',
              meta: `应用进程 ${serviceInstances.length} 个 · 按需引用组件`,
              view: 'applications' as View,
            },
            {
              step: '部署与文件分发',
              meta: `主机交付任务 ${deployJobs.length} 个 · 统一通道`,
              view: 'execution' as View,
            },
            {
              step: 'K8s 与全局可观测',
              meta: `3 集群 · 遥测接入 ${monitoredCount}/${hosts.length} 台`,
              view: 'k8s' as View,
            },
          ].map((item) => (
            <button
              key={item.step}
              type="button"
              onClick={() => onView(item.view)}
              className="py-2.5 px-3 rounded border border-[var(--border)] bg-[var(--surface-subtle)] hover:border-[var(--primary)] text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <strong className="block text-[13px] text-[var(--text-primary)] truncate">
                  {item.step}
                </strong>
                <span className="block mono text-[12px] text-[var(--text-muted)] mt-0.5">
                  {item.meta}
                </span>
              </div>
              <ArrowRight size={13} className="text-[var(--primary)] shrink-0" />
            </button>
          ))}
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>待处理事项</strong>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('alerts')}>
              全部
            </button>
          </div>
          <button
            type="button"
            className="attention-item"
            onClick={() => onView('observability')}
          >
            <StatusBadge tone="danger">严重</StatusBadge>
            <div className="flex-1 min-w-0">
              <strong>订单中心支付成功率下降</strong>
              <small>影响生产 · 3 个实例 · 持续 8 分钟</small>
            </div>
            <span className="attention-action">打开联合诊断 ›</span>
          </button>
          <button
            type="button"
            className="attention-item"
            onClick={() => onView('execution')}
          >
            <StatusBadge tone="run">变更</StatusBadge>
            <div className="flex-1 min-w-0">
              <strong>order-service-prod 部分失败</strong>
              <small>host-02 端口冲突 · 下游步骤已阻塞</small>
            </div>
            <span className="attention-action">查看执行画布 ›</span>
          </button>
          <button
            type="button"
            className="attention-item"
            onClick={() => onView('k8s')}
          >
            <StatusBadge tone="warn">资源</StatusBadge>
            <div className="flex-1 min-w-0">
              <strong>prod 集群存在 4 个未就绪工作负载</strong>
              <small>2 个副本不足 · 2 个镜像拉取异常</small>
            </div>
            <span className="attention-action">进入 K8s 工作台 ›</span>
          </button>
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>服务健康分布</strong>
              <small>生产环境 · 最近 30 分钟</small>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('topology')}>
              运行拓扑
            </button>
          </div>
          <div className="donut-wrap">
            <div className="donut">
              <strong>54</strong>
              <small>服务</small>
            </div>
            <div className="legend-list">
              <div className="legend-row">
                <i className="legend-dot ok" />
                <span>健康</span>
                <b>48</b>
              </div>
              <div className="legend-row">
                <i className="legend-dot run" />
                <span>观察中</span>
                <b>3</b>
              </div>
              <div className="legend-row">
                <i className="legend-dot warn" />
                <span>警告</span>
                <b>2</b>
              </div>
              <div className="legend-row">
                <i className="legend-dot fail" />
                <span>严重</span>
                <b>1</b>
              </div>
            </div>
          </div>
          <LegacySparkline
            values={[42, 56, 48, 63, 58, 70, 66, 73, 61, 78, 72, 83, 79, 68, 74, 65, 57, 71, 69, 62]}
            ariaLabel="最近 20 个时间段错误波动"
          />
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>实时变更流</strong>
              <small>部署、同步与配置操作</small>
            </div>
            <div className="card-head-actions">
              {(['全部', '失败', '执行中'] as const).map((f) => (
                <button
                  type="button"
                  key={f}
                  className={`btn btn-sm ${streamFilter === f ? 'btn-primary' : ''}`}
                  onClick={() => setStreamFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          {streams.map((r) => (
            <div
              key={r.time + r.name}
              className="stream-row cursor-pointer hover:bg-[var(--surface-subtle)]"
              onClick={() => onView(r.view)}
            >
              <time>{r.time}</time>
              <span className="stream-kind">{r.kind}</span>
              <strong className="truncate">{r.name}</strong>
              <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
            </div>
          ))}
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>资源风险地图</strong>
              <small>按业务域聚合 · {envFilter}</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setEnvFilter((e) => (e === 'prod' ? 'staging' : 'prod'))}
            >
              切换至 {envFilter === 'prod' ? 'staging' : 'prod'}
            </button>
          </div>
          <div className="risk-grid">
            {[
              { name: '订单中心', risks: envFilter === 'prod' ? 3 : 1, count: 28 },
              { name: '会员中心', risks: 0, count: 16 },
              { name: '商品中心', risks: 1, count: 21 },
              { name: '履约中心', risks: 2, count: 19 },
              { name: '数据平台', risks: 0, count: 12 },
              { name: '基础中间件', risks: 1, count: 24 },
            ].map((d) => (
              <button
                type="button"
                key={d.name}
                className={`risk-tile ${d.risks >= 3 ? 'hot' : d.risks >= 2 ? 'warm' : ''}`}
                onClick={() => onView('bizscope')}
              >
                <strong>{d.name}</strong>
                <small className="tabular">
                  {d.risks} 项风险 · {d.count} 资源
                </small>
              </button>
            ))}
          </div>
        </section>
      </div>
    </LegacyPageContainer>
  );
};

export default Dashboard;
