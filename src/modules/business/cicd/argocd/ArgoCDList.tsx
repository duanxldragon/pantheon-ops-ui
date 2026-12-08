import React, { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const ArgoCDList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const apps = [
    { name: 'payment-prod', scope: '订单中心 · prod', sync: 'OutOfSync', health: 'Degraded', rev: 'main@9f3c2a1 → prod-k3s/order-prod', diffs: 3 },
    { name: 'order-api-prod', scope: '订单中心 · prod', sync: 'Synced', health: 'Healthy', rev: 'main@4a8c12d → prod-k3s/order-prod', diffs: 0 },
    { name: 'inventory-prod', scope: '商品中心 · prod', sync: 'Synced', health: 'Healthy', rev: 'main@8b1e90a → prod-k3s/inventory', diffs: 0 },
    { name: 'member-staging', scope: '会员中心 · staging', sync: 'OutOfSync', health: 'Healthy', rev: 'release@2d9f411 → staging-k8s/member', diffs: 1 },
  ];
  const [selectedApp, setSelectedApp] = useState('payment-prod');
  const [syncedMap, setSyncedMap] = useState<Record<string, boolean>>({});
  const active = apps.find((a) => a.name === selectedApp) ?? apps[0];
  const isSynced = syncedMap[active.name] || active.sync === 'Synced';

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="ArgoCD / 应用交付"
        title="GitOps 应用交付"
        description="统一查看 Git 期望状态、集群实际状态、同步历史和资源健康"
        action="登记应用"
        onAction={() => onToast('已打开 ArgoCD 应用登记', '可关联 Git 仓库路径与目标集群命名空间')}
        onSecondaryAction={(msg) => onToast(msg, 'GitOps 应用交付')}
      />

      <MetricCardGrid
        items={[
          { label: '应用', value: '24', note: '自动同步 18' },
          { label: 'Synced', value: '21', note: '同步率 87.5%', tone: 'ok' },
          { label: 'OutOfSync', value: '3', note: '包含 1 个生产应用', tone: 'warn' },
          { label: 'Degraded', value: '1', note: 'payment-prod', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">应用列表</div>
            <div className="flex flex-col gap-1.5">
              {apps.map((a) => {
                const appSynced = syncedMap[a.name] || a.sync === 'Synced';
                return (
                  <button
                    type="button"
                    key={a.name}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active.name === a.name
                        ? 'bg-[#eef4ff] border-[#98b9fa]'
                        : 'bg-white border-[#edf1f6] hover:bg-[#f8fafc]'
                    }`}
                    onClick={() => setSelectedApp(a.name)}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      <GitBranch size={14} className="text-[#155eef]" />
                      <strong className="text-[13px]">{a.name}</strong>
                    </div>
                    <small className="block text-[12px] text-[#667085] mb-2">{a.scope}</small>
                    <div className="flex gap-1.5 flex-wrap">
                      <StatusBadge tone={appSynced ? 'ok' : 'warn'}>
                        {appSynced ? 'Synced' : a.sync}
                      </StatusBadge>
                      <StatusBadge tone={a.health === 'Healthy' ? 'ok' : 'danger'}>
                        {a.health}
                      </StatusBadge>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        }
        rightRail={
          <SideRailPanel title="同步计划">
            <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e6ebf2] flex items-center gap-3 mb-3">
              <span className="text-[24px] font-bold text-[#b54708] tabular">
                {isSynced ? 0 : active.diffs}
              </span>
              <div>
                <strong className="block text-[13px]">资源将发生变化</strong>
                <small className="text-[12px] text-[#667085]">新增 0 · 更新 {isSynced ? 0 : active.diffs} · 删除 0</small>
              </div>
            </div>
            {[
              { name: 'Deployment/payment', diff: '镜像 v2.7.0 → v2.7.1' },
              { name: 'ConfigMap/payment-config', diff: '连接池 50 → 80' },
              { name: 'HPA/payment', diff: 'maxReplicas 6 → 10' },
            ].map((c) => (
              <div key={c.name} className="py-2.5 border-b border-[#edf1f6] text-[12.5px]">
                <strong className="block">{c.name}</strong>
                <span className="text-[#667085]">{c.diff}</span>
              </div>
            ))}
            <div className="insight-box mt-4">
              <strong>同步前检查</strong>
              <p>生产应用需要发布负责人批准，健康检查失败时自动停止。</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={() => {
                setSyncedMap((prev) => ({ ...prev, [active.name]: true }));
                onToast(`已审阅并同步 ${active.name}`, '3 项变更正在按健康检查策略滚动更新');
              }}
            >
              审阅并同步
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#edf1f6] flex-wrap">
            <div>
              <h2 className="text-[18px] font-bold m-0">{active.name}</h2>
              <p className="text-[12.5px] text-[#667085] mono m-0 mt-1">{active.rev}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onToast(`已刷新 ${active.name} Git 索引`, '最新 Commit 与集群状态已对齐')}
              >
                刷新状态
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setSyncedMap((prev) => ({ ...prev, [active.name]: true }));
                  onToast(`已触发 ${active.name} 同步`, '目标资源正在向集群下发');
                }}
              >
                {isSynced ? '已触发同步' : '立即同步'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {[
              { title: 'Git Revision', sub: '9f3c2a1 · 14:18', tone: 'ok' },
              { title: '检测变更', sub: isSynced ? '已对齐期望版本' : `${active.diffs} 个资源有差异`, tone: isSynced ? 'ok' : 'warn' },
              { title: '同步状态', sub: isSynced ? '已下发到集群' : '等待同步确认', tone: isSynced ? 'ok' : 'warn' },
              { title: '健康检查', sub: active.health, tone: active.health === 'Healthy' ? 'ok' : 'danger' },
            ].map((s) => (
              <div key={s.title} className="p-3 rounded-lg bg-[#f8fafc] border border-[#e6ebf2]">
                <strong className="block text-[13px] mb-1">{s.title}</strong>
                <StatusBadge tone={s.tone}>{s.sub}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>资源关系树</strong>
                <small>目标版本与集群实际状态</small>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onToast(`Manifest Diff (${active.name})`, 'image: v2.7.0 → v2.7.1, maxReplicas: 6 → 10')}
              >
                查看 Manifest Diff
              </button>
            </div>
            <div className="divide-y divide-[#edf1f6] text-[13px]">
              <div className="p-3.5 flex items-center justify-between">
                <strong>Application / {active.name}</strong>
                <StatusBadge tone={isSynced ? 'ok' : 'warn'}>{isSynced ? 'Synced' : 'OutOfSync'}</StatusBadge>
              </div>
              <div className="p-3.5 pl-8 flex items-center justify-between">
                <span>Deployment / payment</span>
                <StatusBadge tone={active.health === 'Healthy' ? 'ok' : 'danger'}>{active.health}</StatusBadge>
              </div>
              <div className="p-3.5 pl-8 flex items-center justify-between">
                <span>Service / payment</span>
                <StatusBadge tone="ok">Healthy</StatusBadge>
              </div>
              <div className="p-3.5 pl-8 flex items-center justify-between">
                <span>ConfigMap / payment-config</span>
                <StatusBadge tone={isSynced ? 'ok' : 'warn'}>{isSynced ? 'Synced' : 'Modified'}</StatusBadge>
              </div>
            </div>
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default ArgoCDList;
