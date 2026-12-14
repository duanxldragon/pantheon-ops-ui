import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Space,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconDelete,
  IconDownload,
  IconEdit,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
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
const SELECTED_ROW_CLASS = '[&>td]:bg-[var(--surface-selected)]!';

const HelmPanel: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { clusters, activeCluster } = useK8sClusters();

  const [releases, setReleases] = useState<HelmReleaseItem[]>([
    {
      name: 'payment-stack',
      chart: 'internal/payment',
      scope: 'prod-k3s / order-prod',
      ver: '2.7.1',
      state: '已登记',
      tone: 'ok',
      time: '8 分钟前',
      cluster: 'prod-k3s',
      ns: 'order-prod',
    },
    {
      name: 'observability',
      chart: 'grafana/loki-stack',
      scope: 'prod-k3s / observability',
      ver: '6.18.0',
      state: '已登记',
      tone: 'ok',
      time: '昨天',
      cluster: 'prod-k3s',
      ns: 'observability',
    },
    {
      name: 'ingress-nginx',
      chart: 'ingress-nginx/ingress-nginx',
      scope: 'prod-k3s / ingress-system',
      ver: '4.11.3',
      state: '待核对',
      tone: 'warn',
      time: '3 天前',
      cluster: 'prod-k3s',
      ns: 'ingress-system',
    },
    {
      name: 'edge-mqtt-mesh',
      chart: 'internal/iot-mqtt',
      scope: 'prod-edge / iot-ingest',
      ver: '2.3.1',
      state: '已登记',
      tone: 'ok',
      time: '2 小时前',
      cluster: 'prod-edge',
      ns: 'iot-ingest',
    },
    {
      name: 'staging-canary-suite',
      chart: 'internal/order-canary',
      scope: 'staging-k8s / order-staging',
      ver: '4.14.0-rc2',
      state: '已登记',
      tone: 'ok',
      time: '1 小时前',
      cluster: 'staging-k8s',
      ns: 'order-staging',
    },
    {
      name: 'legacy-app',
      chart: 'internal/legacy',
      scope: 'legacy-prod / default',
      ver: '1.4.2',
      state: '历史导入',
      tone: 'warn',
      time: '12 天前',
      cluster: 'legacy-prod',
      ns: 'default',
    },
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

  const columns: ColumnProps<HelmReleaseItem>[] = [
    {
      title: '发布名称',
      dataIndex: 'name',
      width: 190,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="font-medium text-[var(--text-primary)] block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: 'Chart',
      dataIndex: 'chart',
      width: 220,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '目标范围',
      dataIndex: 'scope',
      width: 210,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '登记版本',
      dataIndex: 'ver',
      width: 120,
      render: (v: string) => <span className="mono whitespace-nowrap">{v}</span>,
    },
    {
      title: '状态',
      dataIndex: 'state',
      width: 112,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.state}</StatusBadge>,
    },
    {
      title: '更新时间',
      dataIndex: 'time',
      width: 112,
      render: (v: string) => <span className="whitespace-nowrap">{v}</span>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, r) => (
        <div className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => {
                setSelectedName(r.name);
                setEditTarget(r);
              }}
            >
              编辑
            </Button>
            <Button type="text" size="mini" onClick={() => onView('k8s')}>
              工作负载
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => setDeleteTarget(r)}
            >
              删除
            </Button>
          </Space>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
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
          <Button
            type={onlyActiveCluster ? 'primary' : 'secondary'}
            onClick={() => setOnlyActiveCluster((v) => !v)}
          >
            {onlyActiveCluster ? `仅看 ${activeCluster.name}` : '已显示全部集群'}
          </Button>
        }
      />

      <Alert
        type="info"
        className="mb-4"
        title="当前为登记模式（Capability Boundary）"
        content="本页面不会直接执行 Helm install、upgrade 或 rollback；运行状态来自本地登记，不应作为集群真实状态证明。"
        action={
          <Button size="small" onClick={() => onView('k8s')}>
            验证 {activeCluster.name} 工作负载
          </Button>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${onlyActiveCluster ? activeCluster.name : '全集群'} 登记发布`,
            value: String(filtered.length),
            note: `平台累计 ${releases.length} 条记录`,
          },
          { label: 'Chart 仓库', value: '3', note: '全部可访问', tone: 'ok' },
          {
            label: '待核对记录',
            value: String(filtered.filter((r) => r.tone !== 'ok').length),
            note: '缺少集群侧验证',
            tone: filtered.some((r) => r.tone !== 'ok') ? 'warn' : 'ok',
          },
          {
            label: '覆盖集群数',
            value: String(clusters.length),
            note: `当前上下文 ${activeCluster.name}`,
          },
        ]}
      />

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel title="登记详情">
              <Typography.Text className="block text-body-lg font-semibold">
                {active.name}
              </Typography.Text>
              <Descriptions
                column={1}
                size="small"
                labelStyle={{ width: 88 }}
                data={[
                  { label: 'Chart', value: <span className="mono">{active.chart}</span> },
                  { label: '目标集群', value: active.cluster },
                  { label: '命名空间', value: active.ns },
                  { label: '登记版本', value: <span className="mono">{active.ver}</span> },
                  { label: '实际执行', value: '未从集群直接执行' },
                ]}
              />
              <Alert
                type="warning"
                title="不要据此判断已部署"
                content="如需验证集群真实资源，请跳转到工作负载或 ArgoCD 应用视图。"
              />
              <div className="flex flex-col gap-2">
                <Button
                  type="primary"
                  long
                  icon={<IconApps />}
                  onClick={() => onView('k8s')}
                >
                  查看集群工作负载
                </Button>
                <Button long icon={<IconEdit />} onClick={() => setEditTarget(active)}>
                  编辑登记信息
                </Button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder="搜索发布名称、Chart 或命名空间"
          onKeywordChange={(v) => {
            setQuery(v);
            setPage(1);
          }}
          hasActiveFilters={Boolean(query.trim())}
          onClearAll={() => {
            setQuery('');
            setPage(1);
          }}
          extra={
            <Space>
              <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                导入
              </Button>
              <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                导出
              </Button>
            </Space>
          }
        />

        <Card className="page-panel">
          <AppTable<HelmReleaseItem>
            rowKey="name"
            columns={columns}
            data={filtered}
            rowClassName={(record) =>
              active?.name === record.name ? `${SELECTED_ROW_CLASS} cursor-pointer` : 'cursor-pointer'
            }
            onRow={(record) => ({
              onClick: () => setSelectedName(record.name),
            })}
            pagination={{
              current: page,
              pageSize: 20,
              total: filtered.length,
              size: 'small',
              showTotal: true,
              onChange: (nextPage) => setPage(nextPage),
            }}
          />
        </Card>
      </PageSplitLayout>

      <DataImportModal
        visible={importOpen}
        title="Helm 发布登记台账"
        columns={helmCols}
        sampleRows={[
          ['redis-sentinel', 'bitnami/redis', 'prod-k3s', 'order-prod', '19.6.4', '已登记'],
          [
            'cert-manager',
            'jetstack/cert-manager',
            'prod-k3s',
            'cert-manager',
            '1.16.1',
            '已登记',
          ],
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
          {
            name: 'name',
            label: '发布名称 (Release)',
            required: true,
            placeholder: '例如：redis-sentinel',
          },
          {
            name: 'chart',
            label: 'Chart 坐标',
            required: true,
            placeholder: '例如：bitnami/redis',
          },
          {
            name: 'cluster',
            label: '目标集群',
            type: 'select',
            options: clusters.map((c) => c.name),
            defaultValue: activeCluster.name,
            required: true,
          },
          {
            name: 'ns',
            label: '命名空间',
            required: true,
            defaultValue: activeCluster.namespaces[0]?.name ?? 'default',
          },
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
          {
            name: 'cluster',
            label: '目标集群',
            type: 'select',
            options: clusters.map((c) => c.name),
            required: true,
          },
          { name: 'ns', label: '命名空间', required: true },
          {
            name: 'state',
            label: '台账核对状态',
            type: 'select',
            options: ['已登记', '待核对', '历史导入'],
            required: true,
          },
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

      <AppModal
        visible={deleteTarget !== null}
        size="sm"
        title="确认删除 Helm 发布登记"
        onCancel={() => setDeleteTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setDeleteTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteTarget) return;
                setReleases((prev) => prev.filter((item) => item.name !== deleteTarget.name));
                onToast('已删除 Helm 发布登记', `${deleteTarget.name} (${deleteTarget.scope})`);
                setDeleteTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteTarget && (
            <Typography.Text className="font-medium">
              即将从登记台账移除「{deleteTarget.name}」
            </Typography.Text>
          )}
          <p className="text-[var(--text-secondary)] m-0">
            本操作仅删除本地 Helm 发布登记记录，不会触发集群侧 helm uninstall。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default HelmPanel;
