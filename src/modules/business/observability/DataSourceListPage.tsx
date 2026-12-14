import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconDashboard,
  IconDelete,
  IconDesktop,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
  type OpsHostAsset,
  type OpsObservabilityDataSource,
} from '../shared';

const DataSourceListPage: React.FC<{
  fixedTab?: 'targets' | 'backends';
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'backends', onView, onToast }) => {
  const {
    hosts,
    dataSources,
    credentials,
    addDataSource,
    updateDataSource,
    removeDataSource,
    deployComponentToHosts,
    setObservabilityFocus,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const tab = fixedTab;
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [selectedDsId, setSelectedDsId] = useState<string>(dataSources[0]?.id ?? 'ds-prom');
  const [createDsOpen, setCreateDsOpen] = useState(false);
  const [editDsTarget, setEditDsTarget] = useState<OpsObservabilityDataSource | null>(null);
  const [deleteDsTarget, setDeleteDsTarget] = useState<OpsObservabilityDataSource | null>(null);

  const monitoredHosts = useMemo(
    () => hosts.filter((h) => h.monitoringStatus === '采集中'),
    [hosts],
  );
  const unmonitoredHosts = useMemo(
    () => hosts.filter((h) => h.monitoringStatus !== '采集中'),
    [hosts],
  );

  const filteredHosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hosts.filter((h) => {
      const mStatus = h.monitoringStatus ?? '未装采集器';
      const matchQ =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.ip.includes(q) ||
        h.domain.toLowerCase().includes(q);
      const matchS = statusFilter === '全部状态' || mStatus === statusFilter;
      return matchQ && matchS;
    });
  }, [hosts, query, statusFilter]);

  const activeDs = dataSources.find((d) => d.id === selectedDsId) ?? dataSources[0];

  const handleQuickInstallAgent = (ips: string[]) => {
    if (ips.length === 0) return;
    const first = hosts.find((h) => h.ip === ips[0]);
    const job = deployComponentToHosts({
      componentId: 'comp-obs-agent',
      version: 'v2.6.0',
      targetIps: ips,
      domain: first && first.domain !== '未关联' ? first.domain : '订单中心',
      env: '生产环境 (prod)',
      strategy: '全量并发快速安装 + Prometheus 自动注册',
      credentialName: first?.credentialName || credentials[0]?.name || 'prod-deploy-key',
    });
    onToast(
      `已完成 ${ips.length} 台主机可观测采集套件接入 (#${job.id})`,
      'Node Exporter (:9100) + Promtail (:9080) + OTel (:4317) 已上线并开始回传指标',
    );
  };

  const hostColumns: ColumnProps<OpsHostAsset>[] = [
    {
      title: 'CMDB 主机 / IP',
      dataIndex: 'name',
      width: 220,
      ellipsis: true,
      render: (_: unknown, h: OpsHostAsset) => {
        const subText = `${h.ip} · ${h.os}`;
        return (
          <div className="min-w-0">
            <Tooltip content={h.name}>
              <span className="block truncate font-medium mono text-[var(--text-primary)]">
                {h.name}
              </span>
            </Tooltip>
            <Tooltip content={subText}>
              <span className="block truncate mono text-caption text-[var(--text-tertiary)]">
                {subText}
              </span>
            </Tooltip>
          </div>
        );
      },
    },
    {
      title: '业务域 / 发布批次',
      dataIndex: 'domain',
      width: 170,
      ellipsis: true,
      render: (_: unknown, h: OpsHostAsset) => (
        <div className="min-w-0">
          <Tooltip content={h.domain}>
            <span className="block truncate text-[var(--text-primary)]">{h.domain}</span>
          </Tooltip>
          <span className="block truncate text-caption text-[var(--text-tertiary)]">
            {h.batchGroup ?? '未分批'}
          </span>
        </div>
      ),
    },
    {
      title: '已部署组件与 Exporter',
      dataIndex: 'installedComponents',
      width: 260,
      render: (_: unknown, h: OpsHostAsset) => {
        const comps = h.installedComponents ?? [];
        if (comps.length === 0) {
          return <span className="text-caption text-[var(--text-tertiary)]">裸机未部署组件</span>;
        }
        return (
          <Space size={[4, 4]} wrap>
            {comps.map((c) => (
              <Tag key={c} size="small" color="gray" className="mono">
                {c}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Prometheus 抓取端点',
      dataIndex: 'ip',
      width: 210,
      ellipsis: true,
      render: (_: unknown, h: OpsHostAsset) => {
        const mStatus = h.monitoringStatus ?? '未装采集器';
        const endpointText =
          mStatus === '未装采集器' ? '— (等待安装 9100/9080)' : `${h.ip}:9100 /metrics`;
        return (
          <Tooltip content={endpointText}>
            <span className="block truncate mono text-caption text-[var(--text-secondary)]">
              {endpointText}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: '采集状态',
      dataIndex: 'monitoringStatus',
      width: 124,
      render: (_: unknown, h: OpsHostAsset) => {
        const mStatus = h.monitoringStatus ?? '未装采集器';
        return (
          <StatusBadge
            tone={mStatus === '采集中' ? 'ok' : mStatus === '采集异常' ? 'danger' : 'warn'}
          >
            {mStatus}
          </StatusBadge>
        );
      },
    },
    {
      title: '操作',
      width: 152,
      fixed: 'right',
      render: (_: unknown, h: OpsHostAsset) => {
        const mStatus = h.monitoringStatus ?? '未装采集器';
        return mStatus !== '采集中' ? (
          <Button
            type="text"
            size="mini"
            onClick={() => handleQuickInstallAgent([h.ip])}
          >
            安装采集器
          </Button>
        ) : (
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setObservabilityFocus({
                mode: 'host',
                domain: h.domain === '未关联' ? '订单中心' : h.domain,
                hostIp: h.ip,
                serviceName: h.boundServices[0] || 'order-api',
              });
              onView('observability');
            }}
          >
            主机监控
          </Button>
        );
      },
    },
  ];

  const dsColumns: ColumnProps<OpsObservabilityDataSource>[] = [
    {
      title: '数据源名称',
      dataIndex: 'name',
      width: 170,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate mono font-medium text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '引擎类型',
      dataIndex: 'kind',
      width: 140,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '观测信号',
      dataIndex: 'signal',
      width: 132,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '服务端点',
      dataIndex: 'endpoint',
      width: 248,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {val}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '探针延迟',
      dataIndex: 'latencyMs',
      width: 104,
      render: (val: number) => (
        <span className="mono tabular whitespace-nowrap">{val}ms</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 108,
      render: (_: unknown, ds: OpsObservabilityDataSource) => (
        <StatusBadge tone={ds.tone}>{ds.status}</StatusBadge>
      ),
    },
    {
      title: '操作',
      width: 204,
      fixed: 'right',
      render: (_: unknown, ds: OpsObservabilityDataSource) => (
        <div
          className="whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
          role="presentation"
        >
          <Space size={4}>
            <Button
              type="text"
              size="mini"
              onClick={() =>
                onToast(`数据源 ${ds.name} 测活通过`, `HTTP 200 OK · ${ds.latencyMs}ms`)
              }
            >
              测活
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditDsTarget({ ...ds })}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => setDeleteDsTarget(ds)}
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
        eyebrow={
          tab === 'targets'
            ? '可观测中心 / 采集与数据源 / 采集探针覆盖'
            : '可观测中心 / 采集与数据源 / 观测存储数据源'
        }
        title={
          tab === 'targets'
            ? 'CMDB 主机采集探针覆盖矩阵'
            : '观测存储数据源连接治理'
        }
        description={
          tab === 'targets'
            ? '追踪每一台 CMDB 物理机/虚拟机的 Node Exporter、Promtail 与 OTel 采集探针安装覆盖率与指标抓取状态'
            : '统一管理 Prometheus / VictoriaMetrics / Loki / Tempo / Alertmanager 存储后端端点、脱敏凭据与查询探针延迟'
        }
        extra={
          <Space size={8} wrap>
            {tab === 'targets' ? (
              <>
                <Button icon={<IconStorage />} onClick={() => onView('dataSources')}>
                  观测存储数据源 ({dataSources.length})
                </Button>
                {unmonitoredHosts.length > 0 && (
                  <Button
                    type="primary"
                    icon={<IconApps />}
                    onClick={() => handleQuickInstallAgent(unmonitoredHosts.map((h) => h.ip))}
                  >
                    一键补齐未监控主机采集器 ({unmonitoredHosts.length} 台)
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button icon={<IconDesktop />} onClick={() => onView('obsTargets')}>
                  采集探针覆盖 ({monitoredHosts.length}/{hosts.length})
                </Button>
                <Button
                  type="primary"
                  icon={<IconPlus />}
                  onClick={() => setCreateDsOpen(true)}
                >
                  连接新数据源
                </Button>
              </>
            )}
          </Space>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: 'CMDB 监控采集覆盖',
            value: `${monitoredHosts.length} / ${hosts.length} 台`,
            note: `覆盖率 ${Math.round((monitoredHosts.length / Math.max(1, hosts.length)) * 100)}%`,
            tone: unmonitoredHosts.length === 0 ? 'ok' : 'warn',
          },
          {
            label: '待接入采集新主机',
            value: `${unmonitoredHosts.length} 台`,
            note:
              unmonitoredHosts.length > 0
                ? '支持一键下发 Node Exporter + Promtail'
                : '所有主机均已正常抓取指标',
            tone: unmonitoredHosts.length > 0 ? 'warn' : 'ok',
          },
          {
            label: '观测存储数据源',
            value: `${dataSources.length} 个`,
            note: 'Metrics / Logs / Traces 全栈就绪',
            tone: 'ok',
          },
          {
            label: '平均指标抓取延迟',
            value: '15s',
            note: '查询 P95 响应 26ms',
            tone: 'ok',
          },
        ]}
      />

      {tab === 'targets' ? (
        <>
          <SearchToolbar
            keyword={query}
            onKeywordChange={setQuery}
            keywordPlaceholder="搜索 CMDB 主机名、IP 或所属业务域"
            inlineFilters={
              <Select
                style={{ width: 168 }}
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={['全部状态', '采集中', '未装采集器', '采集异常'].map((v) => ({
                  label: v,
                  value: v,
                }))}
              />
            }
            hasActiveFilters={Boolean(query || statusFilter !== '全部状态')}
            onClearAll={() => {
              setQuery('');
              setStatusFilter('全部状态');
            }}
            extra={
              unmonitoredHosts.length > 0 ? (
                <Button
                  size="small"
                  icon={<IconApps />}
                  onClick={() => {
                    setWorkflowTargetIps(unmonitoredHosts.map((h) => h.ip));
                    onView('components');
                  }}
                >
                  通过组件商店分批安装采集器
                </Button>
              ) : undefined
            }
          />

          <Card className="page-panel">
            <AppTable<OpsHostAsset>
              rowKey="ip"
              columns={hostColumns}
              data={filteredHosts}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          </Card>
        </>
      ) : (
        <PageSplitLayout
          rail={
            activeDs ? (
              <SideRailPanel
                title="数据源连接与查询探针"
                extra={<StatusBadge tone={activeDs.tone}>{activeDs.status}</StatusBadge>}
              >
                <div className="flex items-center gap-2 mb-3">
                  <IconStorage style={{ color: 'var(--brand-primary)' }} />
                  <span className="mono font-medium text-[var(--text-primary)]">
                    {activeDs.name}
                  </span>
                </div>
                <dl className="mb-3 flex min-w-0 flex-col gap-1">
                  <dt className="text-caption text-[var(--text-secondary)]">连接地址</dt>
                  <dd className="min-w-0">
                    <Tooltip content={activeDs.endpoint}>
                      <span className="block truncate mono text-caption">{activeDs.endpoint}</span>
                    </Tooltip>
                  </dd>
                </dl>
                <Descriptions
                  column={1}
                  border
                  size="small"
                  data={[
                    { label: '引擎类型', value: activeDs.kind },
                    { label: '信号维度', value: activeDs.signal },
                    {
                      label: '认证凭据',
                      value: (
                        <span
                          className="mono text-caption"
                          style={{ color: 'var(--color-success)' }}
                        >
                          Bearer •••••••• (只写保护)
                        </span>
                      ),
                    },
                    { label: '采集周期', value: activeDs.scrapeInterval },
                    {
                      label: '查询耗时',
                      value: <span className="mono tabular">{activeDs.latencyMs}ms</span>,
                    },
                  ]}
                />

                <div className="flex flex-col gap-2 mt-3">
                  <Button
                    type="primary"
                    long
                    icon={<IconRefresh />}
                    onClick={() =>
                      onToast(
                        `数据源「${activeDs.name}」连通性正常`,
                        `API Ready 探针返回 200 OK · 延迟 ${activeDs.latencyMs}ms`,
                      )
                    }
                  >
                    执行健康与查询测活
                  </Button>
                  <Button
                    long
                    icon={<IconDashboard />}
                    onClick={() =>
                      onView(
                        activeDs.signal.includes('日志')
                          ? 'logs'
                          : activeDs.signal.includes('链路')
                            ? 'traces'
                            : 'metrics',
                      )
                    }
                  >
                    打开对应查询工作台
                  </Button>
                </div>
              </SideRailPanel>
            ) : undefined
          }
        >
          <Card className="page-panel">
            <AppTable<OpsObservabilityDataSource>
              rowKey="id"
              columns={dsColumns}
              data={dataSources}
              pagination={false}
              scroll={{ x: 'max-content' }}
              onRow={(ds) => ({
                onClick: () => setSelectedDsId(ds.id),
                className:
                  activeDs?.id === ds.id
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
            />
          </Card>
        </PageSplitLayout>
      )}

      <ResourceFormModal
        visible={createDsOpen}
        title="连接新可观测存储数据源"
        subtitle="支持接入 Prometheus / VictoriaMetrics / Loki / Tempo HTTP 端点（认证 Token 自动脱敏）"
        submitLabel="测试并保存"
        fields={[
          {
            name: 'name',
            label: '数据源标识',
            required: true,
            placeholder: '例如：edge-prometheus',
          },
          {
            name: 'kind',
            label: '引擎类型',
            type: 'select',
            options: ['Prometheus', 'VictoriaMetrics', 'Loki', 'Tempo', 'Alertmanager'],
            required: true,
          },
          {
            name: 'signal',
            label: '信号维度',
            type: 'select',
            options: ['指标 (Metrics)', '日志 (Logs)', '链路 (Traces)', '告警路由'],
            required: true,
          },
          {
            name: 'endpoint',
            label: 'HTTP 连接地址',
            required: true,
            defaultValue: 'http://prom-edge.pantheon.internal:9090',
          },
          {
            name: 'scope',
            label: '采集范围说明',
            required: true,
            defaultValue: '边缘集群与门店网关指标',
          },
        ]}
        onCancel={() => setCreateDsOpen(false)}
        onSubmit={(vals) => {
          const created = addDataSource({
            name: vals.name.trim(),
            kind: vals.kind as OpsObservabilityDataSource['kind'],
            signal: vals.signal as OpsObservabilityDataSource['signal'],
            endpoint: vals.endpoint.trim(),
            scope: vals.scope.trim(),
            scrapeInterval: '15s',
            latencyMs: 22,
            status: '健康',
            tone: 'ok',
          });
          setSelectedDsId(created.id);
          setCreateDsOpen(false);
          if (tab !== 'backends') {
            onView('dataSources');
          }
          onToast(`已连接数据源「${created.name}」`, `${created.kind} · 探针握手 22ms`);
        }}
      />

      <ResourceFormModal
        visible={editDsTarget !== null}
        title={`编辑观测存储数据源 · ${editDsTarget?.name ?? ''}`}
        subtitle="更新 HTTP 连接端点、信号类型或抓取间隔（认证 Token 保持脱敏保护）"
        submitLabel="保存修改"
        fields={[
          {
            name: 'name',
            label: '数据源标识',
            required: true,
            defaultValue: editDsTarget?.name ?? '',
          },
          {
            name: 'kind',
            label: '引擎类型',
            type: 'select',
            options: ['Prometheus', 'VictoriaMetrics', 'Loki', 'Tempo', 'Alertmanager'],
            defaultValue: editDsTarget?.kind ?? 'Prometheus',
            required: true,
          },
          {
            name: 'endpoint',
            label: 'HTTP 连接地址',
            required: true,
            defaultValue: editDsTarget?.endpoint ?? '',
          },
          {
            name: 'scrapeInterval',
            label: '抓取周期',
            required: true,
            defaultValue: editDsTarget?.scrapeInterval ?? '15s',
          },
        ]}
        onCancel={() => setEditDsTarget(null)}
        onSubmit={(vals) => {
          if (!editDsTarget) return;
          updateDataSource(editDsTarget.id, {
            name: vals.name.trim() || editDsTarget.name,
            kind: vals.kind as OpsObservabilityDataSource['kind'],
            endpoint: vals.endpoint.trim() || editDsTarget.endpoint,
            scrapeInterval: vals.scrapeInterval.trim() || editDsTarget.scrapeInterval,
          });
          onToast('数据源配置已更新', `${vals.name} (${vals.endpoint})`);
          setEditDsTarget(null);
        }}
      />

      <AppModal
        visible={deleteDsTarget !== null}
        size="sm"
        title="确认删除观测数据源"
        onCancel={() => setDeleteDsTarget(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteDsTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteDsTarget) return;
                removeDataSource(deleteDsTarget.id);
                onToast('已删除观测数据源', deleteDsTarget.name);
                setDeleteDsTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        {deleteDsTarget ? (
          <p className="text-body-sm font-medium text-[var(--text-primary)] m-0 mb-2">
            即将断开数据源「{deleteDsTarget.name}」
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          删除数据源连接仅解除查询与仪表盘路由，不会清理远端时序库中的历史监控数据。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default DataSourceListPage;
