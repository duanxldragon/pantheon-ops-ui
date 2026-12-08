import React, { useState } from 'react';
import {
  AppPagination,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const HelmPanel: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const releases = [
    { name: 'payment-stack', chart: 'internal/payment', scope: 'prod-k3s / order-prod', ver: '2.7.1', state: '已登记', tone: 'ok', time: '8 分钟前', cluster: 'prod-k3s', ns: 'order-prod' },
    { name: 'observability', chart: 'grafana/loki-stack', scope: 'prod-k3s / observability', ver: '6.18.0', state: '已登记', tone: 'ok', time: '昨天', cluster: 'prod-k3s', ns: 'observability' },
    { name: 'ingress-nginx', chart: 'ingress-nginx/ingress-nginx', scope: 'prod-k3s / ingress-system', ver: '4.11.3', state: '待核对', tone: 'warn', time: '3 天前', cluster: 'prod-k3s', ns: 'ingress-system' },
    { name: 'legacy-app', chart: 'internal/legacy', scope: 'legacy-prod / default', ver: '1.4.2', state: '历史导入', tone: 'warn', time: '12 天前', cluster: 'legacy-prod', ns: 'default' },
  ];

  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState('payment-stack');
  const [page, setPage] = useState(1);

  const filtered = releases.filter(
    (r) =>
      !query.trim() ||
      r.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      r.chart.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = filtered.find((r) => r.name === selectedName) ?? filtered[0] ?? releases[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / Helm 发布"
        title="Helm 发布登记"
        description="记录 Chart、目标集群和配置版本；当前仅登记发布信息，不代表已在集群执行安装"
        action="登记发布"
        onAction={() => onToast('已打开 Helm 发布登记', '支持导入 Chart 版本并关联 ArgoCD 或工作负载校验')}
        onSecondaryAction={(msg) => onToast(msg, 'Helm 发布登记')}
      />

      <div className="insight-box info mb-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <strong>当前为登记模式（Capability Boundary）</strong>
          <p>
            本页面不会直接执行 Helm install、upgrade 或 rollback；运行状态来自本地登记，不应作为集群真实状态证明。
          </p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => onView('k8s')}>
          验证集群工作负载
        </button>
      </div>

      <MetricCardGrid
        items={[
          { label: '登记发布', value: '18', note: '覆盖 4 个集群' },
          { label: 'Chart 仓库', value: '3', note: '全部可访问', tone: 'ok' },
          { label: '待核对记录', value: '4', note: '缺少集群侧验证', tone: 'warn' },
          { label: '历史状态', value: '7', note: '保留 storedStatus' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="登记详情">
            <h3 className="text-[16px] font-bold">{active.name}</h3>
            <dl className="kv-dl">
              <dt>Chart</dt>
              <dd className="mono">{active.chart}</dd>
              <dt>目标集群</dt>
              <dd>{active.cluster}</dd>
              <dt>命名空间</dt>
              <dd>{active.ns}</dd>
              <dt>登记版本</dt>
              <dd className="mono">{active.ver}</dd>
              <dt>实际执行</dt>
              <dd>未从集群直接执行</dd>
            </dl>
            <div className="insight-box">
              <strong>不要据此判断已部署</strong>
              <p>如需验证集群真实资源，请跳转到工作负载或 ArgoCD 应用视图。</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide mb-2"
              onClick={() => onView('k8s')}
            >
              查看集群工作负载
            </button>
            <button
              type="button"
              className="btn btn-wide"
              onClick={() => onToast(`已打开 ${active.name} 登记编辑`, '可更新 Chart 版本号或备注')}
            >
              编辑登记信息
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索发布名称、Chart 或命名空间"
            onReset={() => setQuery('')}
          />
          <AppTable>
            <thead>
              <tr>
                <th>发布名称</th>
                <th>Chart</th>
                <th>目标范围</th>
                <th>登记版本</th>
                <th>状态</th>
                <th>更新时间</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.name}
                  className={active.name === r.name ? 'selected' : ''}
                  onClick={() => setSelectedName(r.name)}
                >
                  <td className="font-semibold text-[#151e2e]">{r.name}</td>
                  <td className="mono">{r.chart}</td>
                  <td>{r.scope}</td>
                  <td className="mono">{r.ver}</td>
                  <td>
                    <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                  </td>
                  <td>{r.time}</td>
                </tr>
              ))}
            </tbody>
          </AppTable>
          <AppPagination total={filtered.length} page={page} pageSize={20} onPageChange={setPage} />
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default HelmPanel;
