import React, { useState } from 'react';
import { Container } from 'lucide-react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const WorkloadList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const namespaces = [
    { name: 'order-prod', status: '3 异常', count: '26 workloads', tone: 'danger' },
    { name: 'payment-prod', status: '1 警告', count: '18 workloads', tone: 'warn' },
    { name: 'inventory-prod', status: '健康', count: '14 workloads', tone: 'ok' },
    { name: 'observability', status: '健康', count: '22 workloads', tone: 'ok' },
  ];

  const workloads = [
    { ns: 'order-prod', name: 'payment-service', kind: 'Deployment', ver: 'v2.7.1', pods: '2 / 3', status: 'CrashLoopBackOff', tone: 'danger', podName: 'payment-7d9f-x8p2', msg: 'Readiness probe 返回 503，容器日志显示数据库连接超时。' },
    { ns: 'order-prod', name: 'order-worker', kind: 'Deployment', ver: 'v4.12.0', pods: '0 / 2', status: '副本不足', tone: 'danger', podName: 'order-worker-5c1a', msg: '节点资源调度不足，Pending 持续 11 分钟。' },
    { ns: 'payment-prod', name: 'settlement-job', kind: 'CronJob', ver: 'v1.9.2', pods: '0 / 1', status: '最近执行失败', tone: 'warn', podName: 'settlement-28841', msg: '上游对账接口返回 504，退出码 1。' },
    { ns: 'inventory-prod', name: 'inventory-sync', kind: 'Deployment', ver: 'v3.2.5', pods: '3 / 3', status: '更新中', tone: 'run', podName: 'inventory-sync-9a2e', msg: '滚动发布正常推进中。' },
  ];

  const [selectedNs, setSelectedNs] = useState('order-prod');
  const [kindFilter, setKindFilter] = useState('全部');
  const [selectedWorkload, setSelectedWorkload] = useState('payment-service');

  const visibleWorkloads = workloads.filter(
    (w) =>
      (selectedNs === '全部' || w.ns === selectedNs || selectedNs === 'order-prod') &&
      (kindFilter === '全部' || w.kind === kindFilter),
  );
  const activeW = workloads.find((w) => w.name === selectedWorkload) ?? workloads[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 工作负载"
        title="集群运行工作台"
        description="从命名空间健康态势进入具体工作负载、Pod、事件和日志"
        action="创建资源"
        onAction={() => onToast('已打开 YAML / 表单创建器', `目标上下文：prod-k3s / ${selectedNs}`)}
        onSecondaryAction={(msg) => onToast(msg, 'Kubernetes 工作负载')}
      />

      <div className="panel p-3.5 mb-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[#667085]">当前集群</span>
            <strong>prod-k3s</strong>
            <StatusBadge tone="ok">连接正常</StatusBadge>
          </div>
          <div>
            <span className="text-[#667085] mr-2">业务域</span>
            <strong>订单中心</strong>
          </div>
          <div>
            <span className="text-[#667085] mr-2">命名空间</span>
            <strong>{selectedNs}</strong>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => onView('clusters')}
        >
          管理集群列表
        </button>
      </div>

      <MetricCardGrid
        items={[
          { label: '工作负载', value: '26', note: '健康 22' },
          { label: 'Pod', value: '68 / 71', note: '3 个未就绪', tone: 'warn' },
          { label: 'CPU 使用率', value: '62%', note: '申请量 148 cores' },
          { label: '异常事件', value: '7', note: '最近 30 分钟', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left">
            <div className="card-head">
              <div className="card-head-title">
                <strong>命名空间健康</strong>
                <small>按异常优先排序</small>
              </div>
            </div>
            <div className="p-2 flex flex-col gap-1">
              {namespaces.map((n) => (
                <button
                  type="button"
                  key={n.name}
                  className={`sidebar-list-btn ${selectedNs === n.name ? 'active' : ''}`}
                  onClick={() => setSelectedNs(n.name)}
                >
                  <div className="flex-1 min-w-0">
                    <strong className="block truncate">{n.name}</strong>
                    <small className="text-[11.5px] text-[#667085]">{n.count}</small>
                  </div>
                  <StatusBadge tone={n.tone}>{n.status}</StatusBadge>
                </button>
              ))}
            </div>
          </aside>
        }
        rightRail={
          <SideRailPanel
            title="异常摘要"
            extra={<StatusBadge tone={activeW.tone}>{activeW.status}</StatusBadge>}
          >
            <h3 className="text-[16px] font-bold mb-1">{activeW.name}</h3>
            <p className="text-[12.5px] text-[#667085] mb-3">
              当前关联对象：{activeW.podName}
            </p>

            <div className="flex flex-col gap-1.5 text-[12.5px] mb-3">
              <div className="p-2.5 rounded-lg bg-[#f8fafc] border border-[#e2e7ef] flex justify-between">
                <span className="text-[#667085]">Deployment</span>
                <strong>{activeW.name}</strong>
              </div>
              <div className="text-center text-[#98a2b3]">↓</div>
              <div className="p-2.5 rounded-lg bg-[#fef3f2] border border-[#fecdca] flex justify-between">
                <span className="text-[#b42318]">Pod</span>
                <strong className="mono">{activeW.podName}</strong>
              </div>
            </div>

            <div className="insight-box danger">
              <strong>诊断说明</strong>
              <p>{activeW.msg}</p>
            </div>

            <div className="flex flex-col gap-2 mt-3">
              <button type="button" className="btn btn-primary btn-wide" onClick={() => onView('topology')}>
                打开资源拓扑
              </button>
              <button type="button" className="btn btn-wide" onClick={() => onView('logs')}>
                查看实时日志
              </button>
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>工作负载</strong>
              <small>{selectedNs} · 点击行查看 Pod 链路诊断</small>
            </div>
            <select
              className="filter-select"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              aria-label="筛选工作负载类型"
            >
              <option value="全部">类型：全部</option>
              <option value="Deployment">Deployment</option>
              <option value="CronJob">CronJob</option>
            </select>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {visibleWorkloads.map((w) => (
              <div
                key={w.name}
                onClick={() => setSelectedWorkload(w.name)}
                className={`p-3.5 flex items-center gap-3 cursor-pointer text-[13px] ${
                  activeW.name === w.name ? 'bg-[#eef4ff]' : 'hover:bg-[#f8fafc]'
                }`}
              >
                <span className="record-badge-icon">
                  <Container size={15} />
                </span>
                <div className="flex-1 min-w-0">
                  <strong className="block">{w.name}</strong>
                  <small className="text-[12px] text-[#667085]">
                    {w.kind} · 镜像 {w.ver}
                  </small>
                </div>
                <div className="text-right mr-2 tabular">
                  <small className="block text-[11.5px] text-[#667085]">副本</small>
                  <b>{w.pods}</b>
                </div>
                <StatusBadge tone={w.tone}>{w.status}</StatusBadge>
              </div>
            ))}
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default WorkloadList;
