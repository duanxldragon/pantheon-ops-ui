import React, { useMemo, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { AppModal, AppTable, PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface NetworkNode {
  type: string;
  val: string;
  tone: Tone;
  state: string;
}

interface NetworkResourceRow {
  cluster: string;
  name: string;
  kind: 'Service' | 'Ingress' | 'PVC' | 'Endpoints';
  ns: string;
  endpoint: string;
  state: string;
  tone: Tone;
}

const ServiceList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);
  const [kindFilter, setKindFilter] = useState('全部');
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [yamlTarget, setYamlTarget] = useState<NetworkResourceRow | null>(null);
  const [removeTarget, setRemoveTarget] = useState<NetworkResourceRow | null>(null);

  const [resources, setResources] = useState<NetworkResourceRow[]>([
    { cluster: 'prod-k3s', name: 'order.example.com', kind: 'Ingress', ns: 'order-prod', endpoint: '443/HTTPS -> order-api:80', state: '健康', tone: 'ok' },
    { cluster: 'prod-k3s', name: 'order-api', kind: 'Service', ns: 'order-prod', endpoint: '10.96.18.42:80 (ClusterIP)', state: '健康', tone: 'ok' },
    { cluster: 'prod-k3s', name: 'payment', kind: 'Service', ns: 'payment-prod', endpoint: '0 / 3 Endpoints 就绪', state: '无可用 Endpoint', tone: 'danger' },
    { cluster: 'prod-k3s', name: 'order-data', kind: 'PVC', ns: 'order-prod', endpoint: '20Gi · local-path (worker-03)', state: 'Bound', tone: 'ok' },
    { cluster: 'prod-k3s', name: 'report-data', kind: 'PVC', ns: 'payment-prod', endpoint: '50Gi · 等待调度绑定', state: 'Pending', tone: 'warn' },
    { cluster: 'prod-k3s', name: 'legacy-api.example.com', kind: 'Ingress', ns: 'order-prod', endpoint: 'TLS 证书 6 天后到期', state: '即将过期', tone: 'warn' },
    { cluster: 'prod-edge', name: 'edge.pos.pantheon.io', kind: 'Ingress', ns: 'edge-gateway', endpoint: '443/HTTPS -> pos-edge-proxy:8080', state: '健康', tone: 'ok' },
    { cluster: 'prod-edge', name: 'mqtt-broker-svc', kind: 'Service', ns: 'iot-ingest', endpoint: '10.102.4.18:1883 (NodePort)', state: '健康', tone: 'ok' },
    { cluster: 'prod-edge', name: 'edge-cache-vol', kind: 'PVC', ns: 'cdn-relay', endpoint: '120Gi · openebs-hostpath', state: 'Bound', tone: 'ok' },
    { cluster: 'staging-k8s', name: 'staging-order.internal', kind: 'Ingress', ns: 'order-staging', endpoint: '80/HTTP -> order-api-canary:80', state: '健康', tone: 'ok' },
    { cluster: 'staging-k8s', name: 'qa-mysql-pvc', kind: 'PVC', ns: 'qa-sandbox', endpoint: '40Gi · nfs-csi', state: 'Bound', tone: 'ok' },
    { cluster: 'legacy-prod', name: 'bill-export-svc', kind: 'Service', ns: 'default', endpoint: '1 / 2 Endpoints 就绪', state: '部分副本未就绪', tone: 'warn' },
    { cluster: 'legacy-prod', name: 'legacy-archive-pvc', kind: 'PVC', ns: 'legacy-billing', endpoint: '500Gi · ceph-rbd', state: 'Bound', tone: 'ok' },
  ]);

  const clusterResources = useMemo(() => {
    const matched = resources.filter((r) => r.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `${activeCluster.name}-svc`,
        kind: 'Service' as const,
        ns: defaultNs,
        endpoint: '10.96.0.10:80 (ClusterIP)',
        state: '健康',
        tone: 'ok' as Tone,
      },
    ];
  }, [resources, activeCluster]);

  const nodes = useMemo<NetworkNode[]>(() => {
    const ingress = clusterResources.find((r) => r.kind === 'Ingress');
    const svc = clusterResources.find((r) => r.kind === 'Service');
    const pvc = clusterResources.find((r) => r.kind === 'PVC');
    const hasWarn = clusterResources.some((r) => r.tone !== 'ok');
    return [
      {
        type: 'Ingress',
        val: ingress?.name ?? `${activeCluster.name}.internal`,
        tone: ingress?.tone ?? 'ok',
        state: ingress?.state ?? '健康',
      },
      {
        type: 'Service',
        val: svc?.name ?? 'core-api:80',
        tone: svc?.tone ?? 'ok',
        state: svc?.state ?? '健康',
      },
      {
        type: 'Endpoints',
        val: `${activeCluster.nodesReady} / ${activeCluster.nodesTotal} ready`,
        tone: hasWarn ? 'warn' : 'ok',
        state: hasWarn ? '警告' : '健康',
      },
      {
        type: 'Storage / PVC',
        val: pvc?.name ?? 'default-data',
        tone: pvc?.tone ?? 'ok',
        state: pvc?.state ?? 'Bound',
      },
    ];
  }, [clusterResources, activeCluster]);

  const visibleResources = clusterResources.filter(
    (r) =>
      (kindFilter === '全部' || r.kind === kindFilter) &&
      (!onlyAbnormal || r.tone !== 'ok'),
  );

  const abnormalResources = clusterResources.filter((r) => r.tone !== 'ok');
  const resourceColumns = ['资源名称', '类型', '命名空间', '端点 / 容量', '状态'];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 网络与存储`}
        title="服务网络与持久化资源"
        description="关联 Service、Ingress、Endpoint、PVC 和实际工作负载，快速发现断链"
        action="创建资源"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `网络与存储 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <MetricCardGrid
        items={[
          { label: 'Services', value: String(clusterResources.filter((r) => r.kind === 'Service').length), note: `所属集群 ${activeCluster.name}`, tone: clusterResources.some((r) => r.kind === 'Service' && r.tone !== 'ok') ? 'warn' : 'ok' },
          { label: 'Ingress', value: String(clusterResources.filter((r) => r.kind === 'Ingress').length), note: `证书余 ${activeCluster.certDaysLeft} 天` },
          { label: 'PVC 存储卷', value: String(clusterResources.filter((r) => r.kind === 'PVC').length), note: `Bound ${clusterResources.filter((r) => r.kind === 'PVC' && r.tone === 'ok').length}` },
          { label: '网络/存储异常', value: String(abnormalResources.length), note: abnormalResources.length > 0 ? '断链或挂载等待' : '全部链路健康', tone: abnormalResources.length > 0 ? 'danger' : 'ok' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel title={`${activeCluster.name} 异常资源`}>
            <div className="flex flex-col gap-2.5">
              {abnormalResources.length > 0 ? (
                abnormalResources.map((x) => (
                  <div key={`${x.kind}-${x.name}`} className="p-3 rounded-lg border border-[#e2e7ef]">
                    <div className="flex items-center justify-between mb-1">
                      <strong className="text-[13px]">{x.kind}/{x.name}</strong>
                      <StatusBadge tone={x.tone}>{x.state}</StatusBadge>
                    </div>
                    <p className="text-[12px] text-[#667085] mb-2">{x.ns} · {x.endpoint}</p>
                    <button type="button" className="btn btn-sm" onClick={() => onView('k8s')}>
                      进入工作负载诊断 ›
                    </button>
                  </div>
                ))
              ) : (
                <div className="insight-box info m-0">
                  <strong>{activeCluster.name} 网络路径健康</strong>
                  <p>当前集群全部 Service、Ingress 与 PVC 声明均处于正常就绪状态。</p>
                </div>
              )}
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-[14px]">{activeCluster.name} / {activeCluster.namespaces[0]?.name ?? 'default'} 网络路径</strong>
              <small className="block text-[12px] text-[#667085]">
                从入口到 Pod 与存储卷的实时资源关系
              </small>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
              onClick={() => setOnlyAbnormal((v) => !v)}
            >
              {onlyAbnormal ? '显示完整链路' : '仅看异常链路'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {nodes
              .filter((n) => (onlyAbnormal ? n.tone !== 'ok' : true))
              .map((n, idx) => (
                <div
                  key={`${n.type}-${n.val}-${idx}`}
                  className="p-4 rounded-xl border border-[#e2e7ef] bg-[#f8fafc] flex flex-col gap-2"
                >
                  <span className="text-[12px] text-[#667085]">{n.type}</span>
                  <strong className="text-[14px] mono truncate">{n.val}</strong>
                  <StatusBadge tone={n.tone}>{n.state}</StatusBadge>
                </div>
              ))}
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>网络与持久化资源清单</strong>
                <small>共 {visibleResources.length} 项声明对象</small>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                  <Download size={13} />
                  <span>导出</span>
                </button>
                <select
                  className="filter-select"
                  value={kindFilter}
                  onChange={(e) => setKindFilter(e.target.value)}
                  aria-label="筛选资源类型"
                >
                  <option value="全部">类型：全部</option>
                  <option value="Service">Service</option>
                  <option value="Ingress">Ingress</option>
                  <option value="PVC">PVC</option>
                </select>
              </div>
            </div>
            <AppTable>
              <thead>
                <tr>
                  <th>资源名称</th>
                  <th>类型</th>
                  <th>命名空间</th>
                  <th>端点 / 容量</th>
                  <th>状态</th>
                  <th className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleResources.map((r) => (
                  <tr key={`${r.kind}-${r.name}`}>
                    <td>
                      <strong className="mono">{r.name}</strong>
                    </td>
                    <td>{r.kind}</td>
                    <td className="mono">{r.ns}</td>
                    <td className="mono text-[12px]">{r.endpoint}</td>
                    <td>
                      <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                    </td>
                    <td className="text-right">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setYamlTarget(r)}
                        >
                          YAML
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onView('k8s')}
                        >
                          诊断
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[#b42318]"
                          onClick={() => setRemoveTarget(r)}
                        >
                          移除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          </div>
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title={`创建网络 / 持久化资源 · ${activeCluster.name}`}
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})`}
        submitLabel="创建并下发"
        fields={[
          { name: 'type', label: '资源类型', type: 'select', options: ['Service', 'Ingress', 'PVC'], required: true },
          { name: 'name', label: '资源名称 / 域名', required: true, placeholder: '例如：payment-svc' },
          {
            name: 'ns',
            label: '目标命名空间',
            type: 'select',
            options: activeCluster.namespaces.length > 0 ? activeCluster.namespaces.map((n) => n.name) : ['default'],
            required: true,
          },
          { name: 'spec', label: '端口 / 容量配置', defaultValue: '8080/TCP -> ClusterIP', required: true },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const kind = (vals.type as NetworkResourceRow['kind']) || 'Service';
          const createdRow: NetworkResourceRow = {
            cluster: activeCluster.id,
            name: vals.name.trim(),
            kind,
            ns: vals.ns,
            endpoint: vals.spec.trim(),
            state: kind === 'PVC' ? 'Bound' : '健康',
            tone: 'ok',
          };
          setResources((prev) => [createdRow, ...prev]);
          setCreateOpen(false);
          onToast(`已在 ${activeCluster.name} 创建 ${kind}/${createdRow.name}`, `${vals.ns} · ${vals.spec}`);
        }}
      />

      {yamlTarget && (
        <AppModal
          visible={true}
          size="lg"
          title={`Manifest YAML · ${yamlTarget.kind}/${yamlTarget.name}`}
          subtitle={`${activeCluster.name} / ${yamlTarget.ns} · 状态：${yamlTarget.state}`}
          onCancel={() => setYamlTarget(null)}
          footer={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setYamlTarget(null)}>
              关闭
            </button>
          }
        >
          <pre className="p-4 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
{`# Cluster Context: ${activeCluster.name} (${activeCluster.endpoint})
apiVersion: ${yamlTarget.kind === 'Ingress' ? 'networking.k8s.io/v1' : 'v1'}
kind: ${yamlTarget.kind}
metadata:
  name: ${yamlTarget.name}
  namespace: ${yamlTarget.ns}
spec:
  endpointOrCapacity: "${yamlTarget.endpoint}"`}
          </pre>
        </AppModal>
      )}

      {removeTarget && (
        <ConfirmActionModal
          visible={true}
          tone="danger"
          title={`移除资源 ${removeTarget.kind}/${removeTarget.name}`}
          subtitle={`集群 ${activeCluster.name} · 移除后将解除当前命名空间路由或存储声明绑定`}
          warningText={`该操作将从 ${activeCluster.name} / ${removeTarget.ns} 删除该声明对象，可能影响上游流量路由或卷挂载。`}
          summaryRows={[
            { label: '所属集群', value: activeCluster.name },
            { label: '资源名称', value: removeTarget.name },
            { label: '所属命名空间', value: removeTarget.ns },
            { label: '端点 / 规格', value: removeTarget.endpoint },
          ]}
          confirmLabel="确认移除"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            setResources((prev) =>
              prev.filter(
                (item) =>
                  item.cluster !== activeCluster.id ||
                  item.name !== removeTarget.name ||
                  item.kind !== removeTarget.kind,
              ),
            );
            onToast(`已从 ${activeCluster.name} 移除 ${removeTarget.kind}/${removeTarget.name}`, `${removeTarget.ns} 声明清单已更新`);
            setRemoveTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`K8s 网络与存储资源 · ${activeCluster.name}`}
        columns={resourceColumns}
        sampleRows={[
          ['checkout-svc', 'Service', activeCluster.namespaces[0]?.name ?? 'default', '10.96.22.14:8080 (ClusterIP)', '健康'],
          ['audit-logs-pvc', 'PVC', activeCluster.namespaces[0]?.name ?? 'default', '100Gi · local-path', 'Bound'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
          const added: NetworkResourceRow[] = importedRows.map((cells) => {
            const rawKind = cells[1];
            const kind: NetworkResourceRow['kind'] =
              rawKind === 'Ingress' || rawKind === 'PVC' || rawKind === 'Endpoints' ? rawKind : 'Service';
            const state = cells[4] || '健康';
            const tone: Tone = state.includes('无') || state.includes('异常') ? 'danger' : state.includes('Pending') || state.includes('过期') ? 'warn' : 'ok';
            return {
              cluster: activeCluster.id,
              name: cells[0] || `res-${Date.now().toString().slice(-4)}`,
              kind,
              ns: cells[2] || defaultNs,
              endpoint: cells[3] || '80/TCP',
              state,
              tone,
            };
          });
          setResources((prev) => {
            if (mode === 'upsert') {
              const keys = new Set(added.map((a) => `${a.cluster}:${a.kind}:${a.name}`));
              return [...added, ...prev.filter((r) => !keys.has(`${r.cluster}:${r.kind}:${r.name}`))];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(`已导入 ${added.length} 项资源至 ${activeCluster.name}`, mode === 'upsert' ? '同主键覆盖更新' : '追加到资源清单');
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} 网络与持久化资源清单`}
        columns={resourceColumns}
        filteredRows={visibleResources.map((r) => [r.name, r.kind, r.ns, r.endpoint, r.state])}
        allRows={clusterResources.map((r) => [r.name, r.kind, r.ns, r.endpoint, r.state])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </PageContainer>
  );
};

export default ServiceList;
