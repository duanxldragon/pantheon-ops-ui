import React, { useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppPagination,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface HelmReleaseItem {
  name: string;
  chart: string;
  scope: string;
  ver: string;
  state: string;
  tone: Tone;
  time: string;
  cluster: string;
  ns: string;
}

const helmCols = ['发布名称', 'Chart', '目标集群', '命名空间', '登记版本', '状态'];

const HelmPanel: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { clusters, activeCluster } = useK8sClusters();

  const [releases, setReleases] = useState<HelmReleaseItem[]>([
    { name: 'payment-stack', chart: 'internal/payment', scope: 'prod-k3s / order-prod', ver: '2.7.1', state: '已登记', tone: 'ok', time: '8 分钟前', cluster: 'prod-k3s', ns: 'order-prod' },
    { name: 'observability', chart: 'grafana/loki-stack', scope: 'prod-k3s / observability', ver: '6.18.0', state: '已登记', tone: 'ok', time: '昨天', cluster: 'prod-k3s', ns: 'observability' },
    { name: 'ingress-nginx', chart: 'ingress-nginx/ingress-nginx', scope: 'prod-k3s / ingress-system', ver: '4.11.3', state: '待核对', tone: 'warn', time: '3 天前', cluster: 'prod-k3s', ns: 'ingress-system' },
    { name: 'edge-mqtt-mesh', chart: 'internal/iot-mqtt', scope: 'prod-edge / iot-ingest', ver: '2.3.1', state: '已登记', tone: 'ok', time: '2 小时前', cluster: 'prod-edge', ns: 'iot-ingest' },
    { name: 'staging-canary-suite', chart: 'internal/order-canary', scope: 'staging-k8s / order-staging', ver: '4.14.0-rc2', state: '已登记', tone: 'ok', time: '1 小时前', cluster: 'staging-k8s', ns: 'order-staging' },
    { name: 'legacy-app', chart: 'internal/legacy', scope: 'legacy-prod / default', ver: '1.4.2', state: '历史导入', tone: 'warn', time: '12 天前', cluster: 'legacy-prod', ns: 'default' },
  ]);

  const [query, setQuery] = useState('');
  const [onlyActiveCluster, setOnlyActiveCluster] = useState(true);
  const [selectedName, setSelectedName] = useState('payment-stack');
  const [page, setPage] = useState(1);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<HelmReleaseItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HelmReleaseItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const filtered = releases.filter((r) => {
    if (onlyActiveCluster && r.cluster !== activeCluster.id && r.cluster !== activeCluster.name) {
      return false;
    }
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      r.name.toLowerCase().includes(q) ||
      r.chart.toLowerCase().includes(q) ||
      r.ns.toLowerCase().includes(q)
    );
  });
  const active = filtered.find((r) => r.name === selectedName) ?? filtered[0] ?? releases[0];

  const toExportRows = (list: HelmReleaseItem[]) =>
    list.map((r) => [r.name, r.chart, r.cluster, r.ns, r.ver, r.state]);

  const handleImport = (rows: string[][], mode: 'append' | 'upsert') => {
    const added: HelmReleaseItem[] = rows.map((r) => ({
      name: r[0],
      chart: r[1] || 'internal/service',
      cluster: r[2] || activeCluster.name,
      ns: r[3] || activeCluster.namespaces[0]?.name || 'default',
      scope: `${r[2] || activeCluster.name} / ${r[3] || activeCluster.namespaces[0]?.name || 'default'}`,
      ver: r[4] || '1.0.0',
      state: r[5] || '已登记',
      tone: r[5] === '已登记' ? 'ok' : 'warn',
      time: '刚刚导入',
    }));
    setReleases((prev) => {
      if (mode === 'upsert') {
        const next = [...prev];
        added.forEach((item) => {
          const idx = next.findIndex((x) => x.name === item.name);
          if (idx >= 0) next[idx] = item;
          else next.unshift(item);
        });
        return next;
      }
      return [...added, ...prev];
    });
    if (added[0]) setSelectedName(added[0].name);
    setImportOpen(false);
    onToast(`已导入 ${added.length} 条 Helm 发布记录`, 'Helm 发布台账已同步');
  };

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / Helm 发布`}
        title="Helm 发布登记"
        description="记录 Chart、目标集群和配置版本；当前仅登记发布信息，不代表已在集群执行安装"
        action="登记发布"
        onAction={() => setRegisterOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `Helm 发布登记 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <button
            type="button"
            className={`btn btn-sm ${onlyActiveCluster ? 'btn-primary' : ''}`}
            onClick={() => setOnlyActiveCluster((v) => !v)}
          >
            {onlyActiveCluster ? `仅看 ${activeCluster.name}` : '已显示全部集群'}
          </button>
        }
      />

      <div className="insight-box info mb-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <strong>当前为登记模式（Capability Boundary）</strong>
          <p>
            本页面不会直接执行 Helm install、upgrade 或 rollback；运行状态来自本地登记，不应作为集群真实状态证明。
          </p>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => onView('k8s')}>
          验证 {activeCluster.name} 工作负载
        </button>
      </div>

      <MetricCardGrid
        items={[
          { label: `${onlyActiveCluster ? activeCluster.name : '全集群'} 登记发布`, value: String(filtered.length), note: `平台累计 ${releases.length} 条记录` },
          { label: 'Chart 仓库', value: '3', note: '全部可访问', tone: 'ok' },
          { label: '待核对记录', value: String(filtered.filter((r) => r.tone !== 'ok').length), note: '缺少集群侧验证', tone: filtered.some((r) => r.tone !== 'ok') ? 'warn' : 'ok' },
          { label: '覆盖集群数', value: String(clusters.length), note: `当前上下文 ${activeCluster.name}` },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel title="登记详情">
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
              onClick={() => setEditTarget(active)}
            >
              编辑登记信息
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索发布名称、Chart 或命名空间"
            onReset={() => setQuery('')}
            extra={
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setExportOpen(true)}
                >
                  <Download size={13} />
                  <span>导出</span>
                </button>
              </>
            }
          />
          <LegacyAppTable>
            <thead>
              <tr>
                <th>发布名称</th>
                <th>Chart</th>
                <th>目标范围</th>
                <th>登记版本</th>
                <th>状态</th>
                <th>更新时间</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.name}
                  className={active.name === r.name ? 'selected' : ''}
                  onClick={() => setSelectedName(r.name)}
                >
                  <td className="font-semibold text-[var(--text-primary)]">{r.name}</td>
                  <td className="mono">{r.chart}</td>
                  <td>{r.scope}</td>
                  <td className="mono">{r.ver}</td>
                  <td>
                    <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                  </td>
                  <td>{r.time}</td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedName(r.name);
                          setEditTarget(r);
                        }}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onView('k8s');
                        }}
                      >
                        工作负载
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(r);
                        }}
                      >
                        <Trash2 size={12} />
                        <span>删除</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>
          <LegacyAppPagination total={filtered.length} page={page} pageSize={20} onPageChange={setPage} />
        </section>
      </LegacyPageSplitLayout>

      <DataImportModal
        visible={importOpen}
        title="Helm 发布登记台账"
        columns={helmCols}
        sampleRows={[
          ['redis-sentinel', 'bitnami/redis', 'prod-k3s', 'order-prod', '19.6.4', '已登记'],
          ['cert-manager', 'jetstack/cert-manager', 'prod-k3s', 'cert-manager', '1.16.1', '已登记'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={handleImport}
      />

      <DataExportModal
        visible={exportOpen}
        title="Helm 发布登记台账"
        columns={helmCols}
        filteredRows={toExportRows(filtered)}
        allRows={toExportRows(releases)}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, 'Helm 发布登记')}
      />

      <ResourceFormModal
        visible={registerOpen}
        title="登记 Helm Release 信息"
        subtitle={`仅写入平台发布登记台账 · 默认上下文 ${activeCluster.name}`}
        submitLabel="登记保存"
        fields={[
          { name: 'name', label: '发布名称 (Release)', required: true, placeholder: '例如：redis-sentinel' },
          { name: 'chart', label: 'Chart 坐标', required: true, placeholder: '例如：bitnami/redis' },
          { name: 'cluster', label: '目标集群', type: 'select', options: clusters.map((c) => c.name), defaultValue: activeCluster.name, required: true },
          { name: 'ns', label: '命名空间', required: true, defaultValue: activeCluster.namespaces[0]?.name ?? 'default' },
          { name: 'ver', label: '登记版本号', required: true, defaultValue: '1.0.0' },
        ]}
        onCancel={() => setRegisterOpen(false)}
        onSubmit={(vals) => {
          const item: HelmReleaseItem = {
            name: vals.name.trim(),
            chart: vals.chart.trim(),
            cluster: vals.cluster,
            ns: vals.ns.trim(),
            scope: `${vals.cluster} / ${vals.ns.trim()}`,
            ver: vals.ver.trim(),
            state: '已登记',
            tone: 'ok',
            time: '刚刚',
          };
          setReleases((prev) => [item, ...prev]);
          setSelectedName(item.name);
          setRegisterOpen(false);
          onToast(`已登记 Helm 发布：${item.name}`, `${item.chart} · ${item.ver}`);
        }}
      />

      <ResourceFormModal
        visible={!!editTarget}
        title={`编辑登记信息 · ${editTarget?.name ?? ''}`}
        subtitle="更新登记台账中的 Chart 版本号或状态标注"
        submitLabel="保存更新"
        fields={[
          { name: 'chart', label: 'Chart 坐标', required: true },
          { name: 'ver', label: '登记版本', required: true },
          { name: 'cluster', label: '目标集群', type: 'select', options: clusters.map((c) => c.name), required: true },
          { name: 'ns', label: '命名空间', required: true },
          { name: 'state', label: '台账核对状态', type: 'select', options: ['已登记', '待核对', '历史导入'], required: true },
        ]}
        initialValues={
          editTarget
            ? {
                chart: editTarget.chart,
                ver: editTarget.ver,
                cluster: editTarget.cluster,
                ns: editTarget.ns,
                state: editTarget.state,
              }
            : undefined
        }
        onCancel={() => setEditTarget(null)}
        onSubmit={(vals) => {
          if (!editTarget) return;
          setReleases((prev) =>
            prev.map((r) =>
              r.name === editTarget.name
                ? {
                    ...r,
                    chart: vals.chart.trim(),
                    ver: vals.ver.trim(),
                    cluster: vals.cluster,
                    ns: vals.ns.trim(),
                    scope: `${vals.cluster} / ${vals.ns.trim()}`,
                    state: vals.state,
                    tone: vals.state === '已登记' ? 'ok' : 'warn',
                    time: '刚刚',
                  }
                : r,
            ),
          );
          setEditTarget(null);
          onToast(`已更新 ${editTarget.name} 登记信息`, `版本 ${vals.ver} · ${vals.state}`);
        }}
      />
      <LegacyAppModal
        visible={deleteTarget !== null}
        size="sm"
        title="确认删除 Helm 发布登记"
        subtitle={deleteTarget ? `即将从登记台账移除「${deleteTarget.name}」` : ''}
        onCancel={() => setDeleteTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteTarget) return;
                setReleases((prev) => prev.filter((item) => item.name !== deleteTarget.name));
                onToast('已删除 Helm 发布登记', `${deleteTarget.name} (${deleteTarget.scope})`);
                setDeleteTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          本操作仅删除本地 Helm 发布登记记录，不会触发集群侧 helm uninstall。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default HelmPanel;
