import React, { useMemo, useState } from 'react';
import {
  Button,
  Form,
  Grid,
  Input,
  InputNumber,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconCopy,
  IconDashboard,
  IconDelete,
  IconDesktop,
  IconEdit,
  IconPlayArrow,
  IconRefresh,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
  TABLE_COLUMN_WIDTH,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type MiddlewareEngineKind,
  type OpsMiddlewareInstanceRecord,
} from '../shared';

const KIND_CONFIG: Record<
  MiddlewareEngineKind,
  {
    eyebrow: string;
    title: string;
    description: string;
    createBtn: string;
    defaultEngine: string;
    engineOptions: string[];
    roleOptions: string[];
    defaultPort: string;
    defaultConfigPath: string;
    exporterPort: string;
    colMetric1: string;
    colMetric2: string;
    probeLabel: string;
    probeResult: string;
    uriPrefix: string;
  }
> = {
  Redis: {
    eyebrow: '中间件服务 / Redis 缓存（独立内存数据服务）',
    title: 'Redis 缓存服务实例台账',
    description:
      '独立管理虚拟机上的 Redis Sentinel 哨兵、Cluster 分片及单机实例（内存水位、淘汰策略、命中率与持久化），与上层业务应用生命周期完全解耦',
    createBtn: '登记 Redis 实例',
    defaultEngine: 'Redis 7',
    engineOptions: ['Redis 7', 'Valkey 8'],
    roleOptions: ['Sentinel 哨兵主节点', 'Sentinel 哨兵从节点', 'Cluster 分片节点', 'Standalone 独立缓存'],
    defaultPort: '6379',
    defaultConfigPath: '/etc/redis/redis.conf',
    exporterPort: '9121',
    colMetric1: '内存水位 / 淘汰策略',
    colMetric2: '命中率 / 吞吐速率',
    probeLabel: 'PING / INFO 探活',
    probeResult: 'PONG (1.2ms) · role:master · aof_enabled:1',
    uriPrefix: 'redis://',
  },
  MQ: {
    eyebrow: '中间件服务 / MQ 消息队列（独立异步消息总线）',
    title: 'MQ 消息队列实例台账',
    description:
      '独立管理虚拟机环境下的 Kafka KRaft Broker 与 RabbitMQ 节点（Topic/队列规模、消费者组积压 Lag 与吞吐水位），供多个业务应用按需订阅或发布',
    createBtn: '登记 MQ 实例',
    defaultEngine: 'Apache Kafka (KRaft)',
    engineOptions: ['Apache Kafka (KRaft)', 'RabbitMQ', 'RocketMQ Broker'],
    roleOptions: ['Controller + Broker #1', 'Broker 节点', 'Quorum 队列节点'],
    defaultPort: '9092',
    defaultConfigPath: '/etc/kafka/kraft/server.properties',
    exporterPort: '9308',
    colMetric1: 'Topic / 队列规模',
    colMetric2: '消费积压 (Lag) / 吞吐',
    probeLabel: 'Broker 连通与积压巡检',
    probeResult: 'Broker Metadata 正常 · ISR 同步就绪',
    uriPrefix: 'kafka://',
  },
  Nginx: {
    eyebrow: '中间件服务 / Nginx 网关（独立接入与反向代理层）',
    title: 'Nginx / OpenResty 网关实例台账',
    description:
      '独立管理南北向 TLS 接入网关与内网反向代理节点（活跃连接、RPS 吞吐、Upstream 健康度与证书有效期），可一键联动配置文件下发与语法校验',
    createBtn: '登记网关实例',
    defaultEngine: 'Nginx Enterprise',
    engineOptions: ['Nginx Enterprise', 'OpenResty', 'HAProxy'],
    roleOptions: ['南北向 TLS 接入网关', '内网 API 路由网关', 'TCP 四层负载均衡'],
    defaultPort: '443',
    defaultConfigPath: '/etc/nginx/nginx.conf',
    exporterPort: '9113',
    colMetric1: '活跃连接 / 请求速率',
    colMetric2: 'Upstream / TLS 证书',
    probeLabel: 'nginx -t & StubStatus 探活',
    probeResult: 'syntax is ok · test is successful · HTTP 200',
    uriPrefix: 'https://',
  },
};

const STATUS_FILTER_OPTIONS = ['全部状态', '健康', '告警/关注'];
const SELECTED_ROW_CLASS =
  '[&>td]:bg-[color-mix(in_srgb,var(--brand-primary)_10%,var(--panel-bg-solid))]!';
const Row = Grid.Row;
const Col = Grid.Col;

export interface MiddlewareInstanceWorkbenchProps {
  kind: MiddlewareEngineKind;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const MiddlewareInstanceWorkbench: React.FC<MiddlewareInstanceWorkbenchProps> = ({
  kind,
  onView,
  onToast,
}) => {
  const {
    middlewareInstances,
    hosts,
    appInfraRefs,
    registerMiddlewareInstance,
    updateMiddlewareInstance,
    removeMiddlewareInstance,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const cfg = KIND_CONFIG[kind];
  const list = useMemo(
    () => middlewareInstances.filter((m) => m.kind === kind),
    [middlewareInstances, kind],
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [selectedId, setSelectedId] = useState<string>(list[0]?.id ?? '');

  // Register independent middleware instance modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEngine, setNewEngine] = useState(cfg.defaultEngine);
  const [newRole, setNewRole] = useState(cfg.roleOptions[0]);
  const [newHostIp, setNewHostIp] = useState('');
  const [newPort, setNewPort] = useState(cfg.defaultPort);
  const [newVersion, setNewVersion] = useState(
    kind === 'Redis' ? '7.4.1' : kind === 'MQ' ? '3.8.0' : '1.26.2',
  );
  const [editMwTarget, setEditMwTarget] = useState<OpsMiddlewareInstanceRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((item) => {
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.engineLabel.toLowerCase().includes(q) ||
        item.hostName.toLowerCase().includes(q) ||
        item.hostIp.includes(q);
      const matchS =
        statusFilter === '全部状态' ||
        (statusFilter === '告警/关注' ? item.tone !== 'ok' : item.status === statusFilter);
      return matchQ && matchS;
    });
  }, [list, query, statusFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    list.find((i) => i.id === selectedId) ??
    filtered[0] ??
    list[0];

  const warnCount = list.filter((i) => i.tone !== 'ok').length;
  const activeConsumerApps = useMemo(
    () => (active ? appInfraRefs.filter((r) => r.targetId === active.id) : []),
    [appInfraRefs, active],
  );

  const openCreateModal = () => {
    setNewEngine(cfg.defaultEngine);
    setNewRole(cfg.roleOptions[0]);
    setNewHostIp(hosts[0]?.ip ?? '10.24.6.21');
    setNewPort(cfg.defaultPort);
    setNewVersion(kind === 'Redis' ? '7.4.1' : kind === 'MQ' ? '3.8.0' : '1.26.2');
    setCreateOpen(true);
  };

  const handleRegister = () => {
    const host = hosts.find((h) => h.ip === newHostIp) ?? hosts[0];
    if (!host) return;
    const portNum = Number(newPort) || Number(cfg.defaultPort);
    const created = registerMiddlewareInstance({
      name:
        newName.trim() ||
        `${kind.toLowerCase()}-${host.name}-${portNum}`,
      kind,
      engineLabel: newEngine,
      version: newVersion.trim(),
      modeRole: newRole,
      hostName: host.name,
      hostIp: host.ip,
      port: portNum,
      primaryMetricLabel: cfg.colMetric1,
      primaryMetricValue:
        kind === 'Redis'
          ? '2.1 / 16 GiB (volatile-lru)'
          : kind === 'MQ'
            ? '8 Topics · 24 Partitions'
            : '210 conns · 460 rps',
      secondaryMetricLabel: cfg.colMetric2,
      secondaryMetricValue:
        kind === 'Redis'
          ? '99.6% · 5.2k ops/s'
          : kind === 'MQ'
            ? 'Lag 0 msg · 4.1 MB/s'
            : '上游健康 · 证书有效',
      configPath: cfg.defaultConfigPath,
      exporterEndpoint: `${host.ip}:${cfg.exporterPort}/metrics`,
      owner: kind === 'Nginx' ? '基础架构组' : '中间件平台组',
      status: '健康',
      tone: 'ok',
    });
    setSelectedId(created.id);
    setNewName('');
    setCreateOpen(false);
    onToast(
      `已独立纳管 ${kind} 实例「${created.name}」`,
      `${created.hostIp}:${created.port} · 可独立运维，也可供上层应用按需引用`,
    );
  };

  const handleRemove = (inst: OpsMiddlewareInstanceRecord) => {
    const refs = appInfraRefs.filter((r) => r.targetId === inst.id);
    if (refs.length > 0) {
      onToast(
        '中间件实例正被上层应用引用，禁止直接移除',
        `请先在「应用管理 → 组件与实例」解除 [${refs.map((r) => r.appName).join(', ')}] 的依赖引用`,
      );
      return;
    }
    removeMiddlewareInstance(inst.id);
    onToast(`已移除 ${kind} 实例登记`, `${inst.name} (${inst.hostIp}:${inst.port})`);
  };

  const endpointUri = active ? `${cfg.uriPrefix}${active.hostIp}:${active.port}` : '';

  const columns: ColumnProps<OpsMiddlewareInstanceRecord>[] = [
    {
      title: '实例名称 / 架构角色',
      dataIndex: 'name',
      width: TABLE_COLUMN_WIDTH.lg,
      ellipsis: true,
      render: (_: unknown, item) => (
        <div className="min-w-0">
          <Tooltip content={item.name}>
            <div className="font-medium mono truncate whitespace-nowrap">{item.name}</div>
          </Tooltip>
          <Tooltip content={item.modeRole}>
            <div className="text-caption text-[var(--text-tertiary)] truncate whitespace-nowrap">
              {item.modeRole}
            </div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '引擎版本',
      dataIndex: 'engineLabel',
      width: 210,
      ellipsis: true,
      render: (_: unknown, item) => (
        <Tooltip content={`${item.engineLabel} v${item.version}`}>
          <div className="truncate whitespace-nowrap">
            <span className="font-medium">{item.engineLabel}</span>{' '}
            <span className="mono text-caption text-[var(--text-tertiary)]">
              v{item.version}
            </span>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '宿主机 : 端口',
      dataIndex: 'hostIp',
      width: 200,
      ellipsis: true,
      render: (_: unknown, item) => (
        <Tooltip content={`${item.hostIp}:${item.port} (${item.hostName})`}>
          <div className="truncate whitespace-nowrap">
            <span className="mono">
              {item.hostIp}:{item.port}
            </span>
            <span className="text-caption text-[var(--text-tertiary)]">
              {' '}
              · {item.hostName}
            </span>
          </div>
        </Tooltip>
      ),
    },
    {
      title: cfg.colMetric1,
      dataIndex: 'primaryMetricValue',
      width: 200,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="tabular truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: cfg.colMetric2,
      dataIndex: 'secondaryMetricValue',
      width: 200,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="tabular truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 140,
      render: (_: unknown, item) => (
        <div className="whitespace-nowrap">
          <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, item) => (
        <div
          className="inline-flex items-center whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => onToast(`${item.name} 探活正常`, cfg.probeResult)}
            >
              探活
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditMwTarget({ ...item })}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => handleRemove(item)}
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
        eyebrow={cfg.eyebrow}
        title={cfg.title}
        description={cfg.description}
        action={cfg.createBtn}
        onAction={openCreateModal}
        onSecondaryAction={(msg) => onToast(msg, cfg.title)}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${kind} 独立实例`,
            value: `${list.length} 个`,
            tone: 'ok',
          },
          {
            label: '健康运行实例',
            value: `${list.length - warnCount} 个`,
            tone: 'ok',
          },
          {
            label: '高水位 / 积压关注',
            value: `${warnCount} 个`,
            tone: warnCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '上层应用引用次数',
            value: `${appInfraRefs.filter((r) => list.some((m) => m.id === r.targetId)).length} 处`,
          },
        ]}
      />

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title={`${kind} 实例独立运维面板`}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Typography.Text className="text-body-lg font-semibold mono break-all">
                  {active.name}
                </Typography.Text>
                <Tag size="small" className="mono">
                  {active.engineLabel} {active.version}
                </Tag>
              </div>
              <div className="text-caption text-[var(--text-tertiary)]">
                {active.modeRole}
              </div>

              <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-body-sm m-0">
                <dt className="text-[var(--text-tertiary)]">承载虚拟机</dt>
                <dd className="m-0 min-w-0">
                  <Tooltip content={`${active.hostName} (${active.hostIp}:${active.port})`}>
                    <Button
                      type="text"
                      size="mini"
                      className="px-0! mono max-w-full truncate"
                      icon={<IconDesktop />}
                      onClick={() => {
                        const matched = hosts.find((h) => h.ip === active.hostIp);
                        if (matched) setActiveHostId(matched.id);
                        onView('cmdbHostDetail');
                      }}
                    >
                      {active.hostName} ({active.hostIp}:{active.port})
                    </Button>
                  </Tooltip>
                </dd>
                <dt className="text-[var(--text-tertiary)] break-words">
                  {active.primaryMetricLabel}
                </dt>
                <dd className="m-0 tabular min-w-0 break-words">
                  {active.primaryMetricValue}
                </dd>
                <dt className="text-[var(--text-tertiary)] break-words">
                  {active.secondaryMetricLabel}
                </dt>
                <dd className="m-0 tabular min-w-0 break-words">
                  {active.secondaryMetricValue}
                </dd>
                <dt className="text-[var(--text-tertiary)]">配置文件</dt>
                <dd className="m-0 mono text-caption break-all min-w-0">
                  {active.configPath}
                </dd>
                <dt className="text-[var(--text-tertiary)]">Exporter</dt>
                <dd className="m-0 mono text-caption break-all min-w-0">
                  {active.exporterEndpoint}
                </dd>
                <dt className="text-[var(--text-tertiary)]">维护团队</dt>
                <dd className="m-0 min-w-0 break-words">{active.owner}</dd>
              </dl>

              <div>
                <div className="text-caption text-[var(--text-secondary)] mb-1.5">
                  接入端点 (Endpoint)
                </div>
                <div className="p-2 rounded-[var(--radius-md)] bg-[var(--app-bg)] border border-[var(--panel-border)] flex items-center justify-between gap-2">
                  <Tooltip content={endpointUri}>
                    <code className="mono text-caption text-[var(--text-primary)] truncate min-w-0">
                      {endpointUri}
                    </code>
                  </Tooltip>
                  <Tooltip content="复制接入端点">
                    <Button
                      type="text"
                      size="mini"
                      icon={<IconCopy />}
                      aria-label="复制接入端点"
                      onClick={() => onToast('已复制接入端点', endpointUri)}
                    />
                  </Tooltip>
                </div>
              </div>

              <div>
                <div className="text-caption text-[var(--text-secondary)] mb-1.5">
                  上层应用只读引用 ({activeConsumerApps.length})
                </div>
                {activeConsumerApps.length === 0 ? (
                  <div className="p-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                    当前作为独立中间件运行，暂未被上层业务应用绑定。
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {activeConsumerApps.map((ref) => (
                      <Tooltip key={ref.id} content={`${ref.appName} (${ref.purpose})`}>
                        <Button
                          size="mini"
                          long
                          className="max-w-full truncate text-left"
                          onClick={() => onView('instances')}
                        >
                          {ref.appName} ({ref.purpose})
                        </Button>
                      </Tooltip>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Button
                  type="outline"
                  size="small"
                  long
                  icon={<IconRefresh />}
                  onClick={() => onToast(`${active.name} 探活正常`, cfg.probeResult)}
                >
                  {cfg.probeLabel}
                </Button>
                <Button
                  size="small"
                  long
                  icon={<IconDashboard />}
                  onClick={() => {
                    setObservabilityFocus({
                      mode: 'host',
                      domain: '订单中心',
                      hostIp: active.hostIp,
                      serviceName: active.name,
                    });
                    onView('metrics');
                  }}
                >
                  Exporter 指标
                </Button>
                <Button
                  size="small"
                  long
                  icon={<IconUpload />}
                  onClick={() => {
                    setWorkflowTargetIps([active.hostIp]);
                    onView('filedist');
                  }}
                >
                  分发配置文件
                </Button>
                <Button
                  size="small"
                  long
                  icon={<IconPlayArrow />}
                  onClick={() => {
                    setWorkflowTargetIps([active.hostIp]);
                    onView('adhoc');
                  }}
                >
                  执行运维诊断
                </Button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder={`搜索 ${kind} 实例名、引擎类型或宿主机 IP`}
          onKeywordChange={setQuery}
          inlineFilters={
            <Select
              className="w-36"
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
            />
          }
          hasActiveFilters={Boolean(query) || statusFilter !== '全部状态'}
          onClearAll={() => {
            setQuery('');
            setStatusFilter('全部状态');
          }}
        />

        <AppTable<OpsMiddlewareInstanceRecord>
          rowKey="id"
          columns={columns}
          data={filtered}
          pagination={false}
          scroll={{ x: 'max-content' }}
          emptyText={`暂无匹配的 ${kind} 实例`}
          rowClassName={(item) => (active?.id === item.id ? SELECTED_ROW_CLASS : '')}
          onRow={(item) => ({ onClick: () => setSelectedId(item.id) })}
        />
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="md"
        title={cfg.createBtn}
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleRegister}
            submitText="确认登记实例"
          />
        }
      >
        <div className="text-caption text-[var(--text-secondary)] mb-3">
          {kind} 实例作为独立基础服务纳管，不强依赖任何上层业务应用
        </div>
        <Form layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="实例标识名" required>
                <Input
                  className="mono"
                  value={newName}
                  onChange={setNewName}
                  placeholder={`例如：${kind.toLowerCase()}-core-01`}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="引擎发行版" required>
                <Select
                  value={newEngine}
                  onChange={setNewEngine}
                  options={cfg.engineOptions}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="架构模式 / 节点角色" required>
                <Select
                  value={newRole}
                  onChange={setNewRole}
                  options={cfg.roleOptions}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="版本号">
                <Input
                  className="mono"
                  value={newVersion}
                  onChange={setNewVersion}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={16}>
              <Form.Item label="承载 CMDB 主机" required>
                <Select
                  value={newHostIp}
                  onChange={setNewHostIp}
                  options={hosts.map((h) => ({
                    label: `${h.name} (${h.ip}) · ${h.cpuCores}C/${h.memGb}G`,
                    value: h.ip,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="监听端口" required>
                <Input
                  className="mono"
                  value={newPort}
                  onChange={setNewPort}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </AppModal>

      <AppModal
        visible={editMwTarget !== null}
        size="md"
        title={`编辑 ${kind} 实例 · ${editMwTarget?.name ?? ''}`}
        onCancel={() => setEditMwTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditMwTarget(null)}
            onSubmit={() => {
              if (!editMwTarget) return;
              updateMiddlewareInstance(editMwTarget.id, {
                name: editMwTarget.name.trim() || editMwTarget.id,
                engineLabel: editMwTarget.engineLabel,
                modeRole: editMwTarget.modeRole,
                version: editMwTarget.version.trim(),
                port: Number(editMwTarget.port) || Number(cfg.defaultPort),
                configPath: editMwTarget.configPath.trim(),
                owner: editMwTarget.owner.trim(),
              });
              onToast(`${kind} 实例已更新`, `已保存 ${editMwTarget.name} 配置`);
              setEditMwTarget(null);
            }}
            submitText="保存修改"
          />
        }
      >
        {editMwTarget ? (
          <>
            <div className="text-caption text-[var(--text-secondary)] mb-3 mono">
              宿主机 {editMwTarget.hostIp}:{editMwTarget.port}
            </div>
            <Form layout="vertical">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item label="实例名称" required>
                    <Input
                      className="mono"
                      value={editMwTarget.name}
                      onChange={(val) =>
                        setEditMwTarget({ ...editMwTarget, name: val })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="引擎发行版">
                    <Select
                      value={editMwTarget.engineLabel}
                      onChange={(val) =>
                        setEditMwTarget({ ...editMwTarget, engineLabel: val })
                      }
                      options={cfg.engineOptions}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="架构角色">
                    <Select
                      value={editMwTarget.modeRole}
                      onChange={(val) =>
                        setEditMwTarget({ ...editMwTarget, modeRole: val })
                      }
                      options={cfg.roleOptions}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="版本号">
                    <Input
                      className="mono"
                      value={editMwTarget.version}
                      onChange={(val) =>
                        setEditMwTarget({ ...editMwTarget, version: val })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="监听端口">
                    <InputNumber
                      className="mono w-full"
                      min={1}
                      max={65535}
                      value={editMwTarget.port}
                      onChange={(val) =>
                        setEditMwTarget({
                          ...editMwTarget,
                          port: Number(val) || Number(cfg.defaultPort),
                        })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="维护团队">
                    <Input
                      value={editMwTarget.owner}
                      onChange={(val) =>
                        setEditMwTarget({ ...editMwTarget, owner: val })
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item label="主机配置文件路径" className="mb-0">
                <Input
                  className="mono"
                  value={editMwTarget.configPath}
                  onChange={(val) =>
                    setEditMwTarget({ ...editMwTarget, configPath: val })
                  }
                />
              </Form.Item>
            </Form>
          </>
        ) : null}
      </AppModal>
    </PageContainer>
  );
};

export default MiddlewareInstanceWorkbench;
