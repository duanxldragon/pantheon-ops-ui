import React, { useMemo, useState } from 'react';
import {
  Activity,
  Database,
  Edit3,
  Package,
  Plus,
  RefreshCw,
  Server,
  Trash2,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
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
  const [selectedDsId, setSelectedDsId] = useState<string>(
    dataSources[0]?.id ?? 'ds-prom',
  );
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

  const activeDs =
    dataSources.find((d) => d.id === selectedDsId) ?? dataSources[0];

  const handleQuickInstallAgent = (ips: string[]) => {
    if (ips.length === 0) return;
    const first = hosts.find((h) => h.ip === ips[0]);
    const job = deployComponentToHosts({
      componentId: 'comp-obs-agent',
      version: 'v2.6.0',
      targetIps: ips,
      domain:
        first && first.domain !== '未关联' ? first.domain : '订单中心',
      env: '生产环境 (prod)',
      strategy: '全量并发快速安装 + Prometheus 自动注册',
      credentialName:
        first?.credentialName || credentials[0]?.name || 'prod-deploy-key',
    });
    onToast(
      `已完成 ${ips.length} 台主机可观测采集套件接入 (#${job.id})`,
      'Node Exporter (:9100) + Promtail (:9080) + OTel (:4317) 已上线并开始回传指标',
    );
  };

  return (
    <LegacyPageContainer>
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
          <div className="head-buttons">
            {tab === 'targets' ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onView('dataSources')}
                >
                  <Database size={14} />
                  <span>观测存储数据源 ({dataSources.length})</span>
                </button>
                {unmonitoredHosts.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      handleQuickInstallAgent(unmonitoredHosts.map((h) => h.ip))
                    }
                  >
                    <Package size={14} />
                    <span>一键补齐未监控主机采集器 ({unmonitoredHosts.length} 台)</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onView('obsTargets')}
                >
                  <Server size={14} />
                  <span>
                    采集探针覆盖 ({monitoredHosts.length}/{hosts.length})
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCreateDsOpen(true)}
                >
                  <Plus size={14} />
                  <span>连接新数据源</span>
                </button>
              </>
            )}
          </div>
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
        <section className="panel">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索 CMDB 主机名、IP 或所属业务域"
            filterOptions={['全部状态', '采集中', '未装采集器', '采集异常']}
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部状态');
            }}
            extra={
              unmonitoredHosts.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps(unmonitoredHosts.map((h) => h.ip));
                    onView('components');
                  }}
                >
                  <Package size={13} />
                  <span>通过组件商店分批安装采集器</span>
                </button>
              ) : undefined
            }
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>CMDB 主机 / IP</th>
                <th>业务域 / 发布批次</th>
                <th>已部署组件与 Exporter</th>
                <th>Prometheus 抓取端点</th>
                <th>采集状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredHosts.map((h) => {
                const mStatus = h.monitoringStatus ?? '未装采集器';
                const comps = h.installedComponents ?? [];
                return (
                  <tr key={h.ip}>
                    <td>
                      <div className="cell-primary">
                        <span className="record-badge-icon">
                          <Server size={14} />
                        </span>
                        <div>
                          <strong className="block text-[13px] mono">{h.name}</strong>
                          <small className="mono text-[12px] text-[var(--text-muted)]">
                            {h.ip} · {h.os}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="block text-[13px]">{h.domain}</span>
                      <small className="text-[12px] text-[var(--text-muted)]">
                        {h.batchGroup ?? '未分批'}
                      </small>
                    </td>
                    <td>
                      {comps.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {comps.map((c) => (
                            <span
                              key={c}
                              className="px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border-subtle)] mono text-[11px]"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">
                          裸机未部署组件
                        </span>
                      )}
                    </td>
                    <td className="mono text-[12px]">
                      {mStatus === '未装采集器'
                        ? '— (等待安装 9100/9080)'
                        : `${h.ip}:9100 /metrics`}
                    </td>
                    <td>
                      <StatusBadge
                        tone={
                          mStatus === '采集中'
                            ? 'ok'
                            : mStatus === '采集异常'
                              ? 'danger'
                              : 'warn'
                        }
                      >
                        {mStatus}
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        {mStatus !== '采集中' ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleQuickInstallAgent([h.ip])}
                          >
                            一键装采集器
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setObservabilityFocus({
                                mode: 'host',
                                domain:
                                  h.domain === '未关联'
                                    ? '订单中心'
                                    : h.domain,
                                hostIp: h.ip,
                                serviceName: h.boundServices[0] || 'order-api',
                              });
                              onView('observability');
                            }}
                          >
                            查看主机监控
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </LegacyAppTable>
        </section>
      ) : (
        <LegacyPageSplitLayout
          rightRail={
            activeDs ? (
              <LegacySideRailPanel
                title="数据源连接与查询探针"
                extra={<StatusBadge tone={activeDs.tone}>{activeDs.status}</StatusBadge>}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Database size={15} className="text-[var(--primary)]" />
                  <strong className="mono text-[14px]">{activeDs.name}</strong>
                </div>
                <dl className="kv-dl">
                  <dt>引擎类型</dt>
                  <dd>{activeDs.kind}</dd>
                  <dt>信号维度</dt>
                  <dd>{activeDs.signal}</dd>
                  <dt>连接地址</dt>
                  <dd className="mono text-[12px] break-all">{activeDs.endpoint}</dd>
                  <dt>认证凭据</dt>
                  <dd className="mono text-[#067647]">Bearer •••••••• (只写保护)</dd>
                  <dt>采集周期</dt>
                  <dd>{activeDs.scrapeInterval}</dd>
                  <dt>查询耗时</dt>
                  <dd className="mono">{activeDs.latencyMs}ms</dd>
                </dl>

                <div className="flex flex-col gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-primary btn-wide"
                    onClick={() =>
                      onToast(
                        `数据源「${activeDs.name}」连通性正常`,
                        `API Ready 探针返回 200 OK · 延迟 ${activeDs.latencyMs}ms`,
                      )
                    }
                  >
                    <RefreshCw size={14} />
                    <span>执行健康与查询测活</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-wide"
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
                    <Activity size={14} />
                    <span>打开对应查询工作台</span>
                  </button>
                </div>
              </LegacySideRailPanel>
            ) : undefined
          }
        >
          <section className="col-main">
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>数据源名称</th>
                  <th>引擎类型</th>
                  <th>观测信号</th>
                  <th>服务端点</th>
                  <th>探针延迟</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {dataSources.map((ds) => (
                  <tr
                    key={ds.id}
                    className={activeDs?.id === ds.id ? 'selected' : ''}
                    onClick={() => setSelectedDsId(ds.id)}
                  >
                    <td className="mono font-semibold">{ds.name}</td>
                    <td>{ds.kind}</td>
                    <td>{ds.signal}</td>
                    <td className="mono text-[12px]">{ds.endpoint}</td>
                    <td className="mono">{ds.latencyMs}ms</td>
                    <td>
                      <StatusBadge tone={ds.tone}>{ds.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            onToast(`数据源 ${ds.name} 测活通过`, `HTTP 200 OK · ${ds.latencyMs}ms`)
                          }
                        >
                          测活
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditDsTarget({ ...ds })}
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={() => setDeleteDsTarget(ds)}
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
          </section>
        </LegacyPageSplitLayout>
      )}

      <ResourceFormModal
        visible={createDsOpen}
        title="连接新可观测存储数据源"
        subtitle="支持接入 Prometheus / VictoriaMetrics / Loki / Tempo HTTP 端点（认证 Token 自动脱敏）"
        submitLabel="测试并保存"
        fields={[
          { name: 'name', label: '数据源标识', required: true, placeholder: '例如：edge-prometheus' },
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
          { name: 'scope', label: '采集范围说明', required: true, defaultValue: '边缘集群与门店网关指标' },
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
          { name: 'name', label: '数据源标识', required: true, defaultValue: editDsTarget?.name ?? '' },
          {
            name: 'kind',
            label: '引擎类型',
            type: 'select',
            options: ['Prometheus', 'VictoriaMetrics', 'Loki', 'Tempo', 'Alertmanager'],
            defaultValue: editDsTarget?.kind ?? 'Prometheus',
            required: true,
          },
          { name: 'endpoint', label: 'HTTP 连接地址', required: true, defaultValue: editDsTarget?.endpoint ?? '' },
          { name: 'scrapeInterval', label: '抓取周期', required: true, defaultValue: editDsTarget?.scrapeInterval ?? '15s' },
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

      <LegacyAppModal
        visible={deleteDsTarget !== null}
        size="sm"
        title="确认删除观测数据源"
        subtitle={deleteDsTarget ? `即将断开数据源「${deleteDsTarget.name}」` : ''}
        onCancel={() => setDeleteDsTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteDsTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteDsTarget) return;
                removeDataSource(deleteDsTarget.id);
                onToast('已删除观测数据源', deleteDsTarget.name);
                setDeleteDsTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除数据源连接仅解除查询与仪表盘路由，不会清理远端时序库中的历史监控数据。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default DataSourceListPage;
