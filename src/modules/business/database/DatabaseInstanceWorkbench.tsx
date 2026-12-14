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
  IconPlus,
  IconRefresh,
  IconStorage,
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
  type DatabaseEngineKind,
  type OpsDatabaseInstanceRecord,
} from '../shared';

export interface DatabaseInstanceWorkbenchProps {
  engine: DatabaseEngineKind;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const ROLE_FILTER_OPTIONS = [
  '全部角色',
  'Primary 主库',
  'Replica 只读从库',
  'Standalone 单机',
];

const ROLE_OPTIONS: OpsDatabaseInstanceRecord['role'][] = [
  'Primary 主库',
  'Replica 只读从库',
  'Standalone 单机',
];

const SELECTED_ROW_CLASS =
  '[&>td]:bg-[color-mix(in_srgb,var(--brand-primary)_10%,var(--panel-bg-solid))]!';
const Row = Grid.Row;
const Col = Grid.Col;

const DatabaseInstanceWorkbench: React.FC<DatabaseInstanceWorkbenchProps> = ({
  engine,
  onView,
  onToast,
}) => {
  const {
    databaseInstances,
    hosts,
    appInfraRefs,
    registerDatabaseInstance,
    updateDatabaseInstance,
    removeDatabaseInstance,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const isMysql = engine === 'MySQL';
  const engineList = useMemo(
    () => databaseInstances.filter((d) => d.engine === engine),
    [databaseInstances, engine],
  );

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('全部角色');
  const [selectedId, setSelectedId] = useState<string>(engineList[0]?.id ?? '');

  // Register independent DB instance modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCluster, setNewCluster] = useState(
    isMysql ? 'mysql-core-ha' : 'pg-core-patroni',
  );
  const [newRole, setNewRole] =
    useState<OpsDatabaseInstanceRecord['role']>('Primary 主库');
  const [newHostIp, setNewHostIp] = useState('');
  const [newPort, setNewPort] = useState(isMysql ? '3306' : '5432');
  const [newVersion, setNewVersion] = useState(isMysql ? '8.4.3' : '16.4');
  const [editDbTarget, setEditDbTarget] = useState<OpsDatabaseInstanceRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return engineList.filter((item) => {
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.clusterName.toLowerCase().includes(q) ||
        item.hostName.toLowerCase().includes(q) ||
        item.hostIp.includes(q);
      const matchR = roleFilter === '全部角色' || item.role === roleFilter;
      return matchQ && matchR;
    });
  }, [engineList, query, roleFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    engineList.find((i) => i.id === selectedId) ??
    filtered[0] ??
    engineList[0];

  const primaryCount = engineList.filter((i) => i.role === 'Primary 主库').length;
  const replicaCount = engineList.filter((i) => i.role === 'Replica 只读从库').length;
  const totalSlow = engineList.reduce((acc, i) => acc + i.slowQueries24h, 0);
  const warnCount = engineList.filter((i) => i.tone !== 'ok').length;

  const activeConsumerApps = useMemo(
    () => (active ? appInfraRefs.filter((r) => r.targetId === active.id) : []),
    [appInfraRefs, active],
  );

  const openCreateModal = () => {
    setNewCluster(isMysql ? 'mysql-core-ha' : 'pg-core-patroni');
    setNewHostIp(hosts[0]?.ip ?? '10.24.8.10');
    setNewPort(isMysql ? '3306' : '5432');
    setNewVersion(isMysql ? '8.4.3' : '16.4');
    setCreateOpen(true);
  };

  const handleRegisterDb = () => {
    const host = hosts.find((h) => h.ip === newHostIp) ?? hosts[0];
    if (!host) return;
    const portNum = Number(newPort) || (isMysql ? 3306 : 5432);
    const created = registerDatabaseInstance({
      name:
        newName.trim() ||
        `${engine.toLowerCase()}-${host.name}-${portNum}`,
      engine,
      version: newVersion.trim(),
      clusterName: newCluster.trim() || `${engine.toLowerCase()}-standalone`,
      role: newRole,
      hostName: host.name,
      hostIp: host.ip,
      port: portNum,
      connections: '24 / 400 (6%)',
      replicationLag:
        newRole === 'Standalone 单机'
          ? '单机无从库'
          : isMysql
            ? '0ms (GTID 同步)'
            : '0B (WAL Streaming)',
      qps: '320 QPS',
      slowQueries24h: 0,
      storageUsed: '42 / 500 GiB',
      backupPolicy: isMysql
        ? '每日 02:30 XtraBackup + Binlog'
        : 'pgBackRest 增量 + WAL 归档',
      exporterEndpoint: `${host.ip}:${isMysql ? '9104' : '9187'}/metrics`,
      owner: 'DBA 团队',
      status: '健康',
      tone: 'ok',
    });
    setSelectedId(created.id);
    setNewName('');
    setCreateOpen(false);
    onToast(
      `已独立纳管 ${engine} 实例「${created.name}」`,
      `${created.hostIp}:${created.port} · 可独立运维，也可供上层应用按需引用`,
    );
  };

  const handleRemoveDb = (inst: OpsDatabaseInstanceRecord) => {
    const refs = appInfraRefs.filter((r) => r.targetId === inst.id);
    if (refs.length > 0) {
      onToast(
        '实例正被上层应用引用，禁止直接移除',
        `请先在「应用管理 → 组件与实例」解除 [${refs.map((r) => r.appName).join(', ')}] 的依赖引用`,
      );
      return;
    }
    removeDatabaseInstance(inst.id);
    onToast(`已移除 ${engine} 实例登记`, `${inst.name} (${inst.hostIp}:${inst.port})`);
  };

  const connUri = active
    ? isMysql
      ? `jdbc:mysql://${active.hostIp}:${active.port}/?useSSL=true&characterEncoding=utf8mb4`
      : `postgresql://${active.hostIp}:${active.port}/postgres?sslmode=require`
    : '';

  const columns: ColumnProps<OpsDatabaseInstanceRecord>[] = [
    {
      title: '实例名称 / 所属集群',
      dataIndex: 'name',
      width: TABLE_COLUMN_WIDTH.lg,
      ellipsis: true,
      render: (_: unknown, item) => (
        <div className="min-w-0">
          <Tooltip content={item.name}>
            <div className="font-medium mono truncate whitespace-nowrap">{item.name}</div>
          </Tooltip>
          <Tooltip content={`集群：${item.clusterName}`}>
            <div className="text-caption text-[var(--text-tertiary)] truncate whitespace-nowrap">
              集群：{item.clusterName}
            </div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '角色 / 版本',
      dataIndex: 'role',
      width: TABLE_COLUMN_WIDTH.md,
      render: (_: unknown, item) => (
        <div className="whitespace-nowrap">
          <Tag size="small" color={item.role === 'Primary 主库' ? 'arcoblue' : 'gray'}>
            {item.role}
          </Tag>
          <div className="mono text-caption text-[var(--text-tertiary)] mt-0.5 whitespace-nowrap">
            v{item.version}
          </div>
        </div>
      ),
    },
    {
      title: '宿主机 : 端口',
      dataIndex: 'hostIp',
      width: 180,
      ellipsis: true,
      render: (_: unknown, item) => (
        <div className="min-w-0">
          <div className="mono whitespace-nowrap">
            {item.hostIp}:{item.port}
          </div>
          <Tooltip content={item.hostName}>
            <div className="text-caption text-[var(--text-tertiary)] truncate whitespace-nowrap">
              {item.hostName}
            </div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '连接池 / 吞吐',
      dataIndex: 'connections',
      width: TABLE_COLUMN_WIDTH.md,
      render: (_: unknown, item) => (
        <div className="tabular whitespace-nowrap">
          <div>{item.connections}</div>
          <div className="text-caption text-[var(--text-tertiary)]">{item.qps}</div>
        </div>
      ),
    },
    {
      title: '复制状态 / 24h 慢查询',
      dataIndex: 'replicationLag',
      width: 200,
      ellipsis: true,
      render: (_: unknown, item) => (
        <div className="min-w-0">
          <Tooltip content={item.replicationLag}>
            <div className="tabular truncate whitespace-nowrap">{item.replicationLag}</div>
          </Tooltip>
          <div
            className={`text-caption tabular whitespace-nowrap ${
              item.slowQueries24h > 20
                ? 'text-[var(--color-warning)] font-semibold'
                : 'text-[var(--text-tertiary)]'
            }`}
          >
            慢 SQL {item.slowQueries24h} 条
          </div>
        </div>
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
              onClick={() =>
                onToast(
                  `${item.name} 探活通过`,
                  `${item.hostIp}:${item.port} 握手正常`,
                )
              }
            >
              探活
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditDbTarget({ ...item })}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => handleRemoveDb(item)}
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
        eyebrow={`数据库服务 / ${engine} 实例（独立有状态数据服务）`}
        title={`${engine} 数据库实例台账`}
        description={
          isMysql
            ? '独立管理虚拟机环境下的 MySQL 主从集群与单机实例（连接池、GTID 复制延迟、慢查询与备份基线），不依附于任何单一业务应用'
            : '独立管理虚拟机环境下的 PostgreSQL / Patroni 高可用实例（WAL 流复制延迟、连接池、慢 SQL 与归档策略），供上层应用按需松耦合引用'
        }
        extra={
          <Space size={8} wrap>
            <Button
              icon={<IconStorage />}
              onClick={() => onView(isMysql ? 'dbPostgres' : 'dbMysql')}
            >
              切换至 {isMysql ? 'PostgreSQL' : 'MySQL'} 实例
            </Button>
            <Button type="primary" icon={<IconPlus />} onClick={openCreateModal}>
              登记 {engine} 实例
            </Button>
          </Space>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${engine} 独立实例`,
            value: `${engineList.length} 个`,
            tone: 'ok',
          },
          {
            label: '高可用拓扑分布',
            value: `${primaryCount} 主 / ${replicaCount} 从`,
          },
          {
            label: '近 24h 慢查询',
            value: `${totalSlow} 条`,
            tone: totalSlow > 20 ? 'warn' : 'ok',
          },
          {
            label: '高负载 / 延迟实例',
            value: `${warnCount} 个`,
            tone: warnCount > 0 ? 'warn' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title={`${engine} 实例运维面板`}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Typography.Text className="text-body-lg font-semibold mono break-all">
                  {active.name}
                </Typography.Text>
                <Tag size="small" className="mono">
                  {engine} {active.version}
                </Tag>
              </div>
              <div className="text-caption text-[var(--text-tertiary)]">
                集群：{active.clusterName} · {active.role}
              </div>

              <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-body-sm m-0">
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
                <dt className="text-[var(--text-tertiary)]">连接池/吞吐</dt>
                <dd className="m-0 tabular min-w-0 break-words">
                  {active.connections} · {active.qps}
                </dd>
                <dt className="text-[var(--text-tertiary)]">主从复制</dt>
                <dd className="m-0 tabular min-w-0 break-words">{active.replicationLag}</dd>
                <dt className="text-[var(--text-tertiary)]">数据盘空间</dt>
                <dd className="m-0 tabular min-w-0 break-words">{active.storageUsed}</dd>
                <dt className="text-[var(--text-tertiary)]">备份策略</dt>
                <dd className="m-0 min-w-0 break-words">{active.backupPolicy}</dd>
                <dt className="text-[var(--text-tertiary)]">Exporter</dt>
                <dd className="m-0 mono text-caption break-all min-w-0">
                  {active.exporterEndpoint}
                </dd>
                <dt className="text-[var(--text-tertiary)]">维护团队</dt>
                <dd className="m-0 min-w-0 break-words">{active.owner}</dd>
              </dl>

              <div>
                <div className="text-caption text-[var(--text-secondary)] mb-1.5">
                  标准连接串 (不含凭据明文)
                </div>
                <div className="p-2 rounded-[var(--radius-md)] bg-[var(--app-bg)] border border-[var(--panel-border)] flex items-center justify-between gap-2">
                  <Tooltip content={connUri}>
                    <code className="mono text-caption text-[var(--text-primary)] truncate min-w-0">
                      {connUri}
                    </code>
                  </Tooltip>
                  <Tooltip content="复制标准连接端点">
                    <Button
                      type="text"
                      size="mini"
                      icon={<IconCopy />}
                      aria-label="复制标准连接端点"
                      onClick={() => onToast('已复制标准连接端点', connUri)}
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
                    当前作为独立数据库运行，暂未被上层应用挂载引用。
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
                  onClick={() =>
                    onToast(
                      `${active.name} 协议探活正常`,
                      `${active.hostIp}:${active.port} SELECT 1 耗时 4ms · ${active.replicationLag}`,
                    )
                  }
                >
                  协议连接探活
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
                  分发 {isMysql ? 'my.cnf' : 'postgresql.conf'}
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
                  慢查询 / 锁诊断
                </Button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder={`搜索 ${engine} 实例名、高可用集群名或宿主机 IP`}
          onKeywordChange={setQuery}
          inlineFilters={
            <Select
              className="w-44"
              value={roleFilter}
              onChange={setRoleFilter}
              options={ROLE_FILTER_OPTIONS}
            />
          }
          hasActiveFilters={Boolean(query) || roleFilter !== '全部角色'}
          onClearAll={() => {
            setQuery('');
            setRoleFilter('全部角色');
          }}
        />

        <AppTable<OpsDatabaseInstanceRecord>
          rowKey="id"
          columns={columns}
          data={filtered}
          pagination={false}
          scroll={{ x: 'max-content' }}
          emptyText={`暂无匹配的 ${engine} 实例`}
          rowClassName={(item) => (active?.id === item.id ? SELECTED_ROW_CLASS : '')}
          onRow={(item) => ({ onClick: () => setSelectedId(item.id) })}
        />
      </PageSplitLayout>

      <AppModal
        visible={createOpen}
        size="md"
        title={`登记独立 ${engine} 数据库实例`}
        onCancel={() => setCreateOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setCreateOpen(false)}
            onSubmit={handleRegisterDb}
            submitText="确认登记实例"
          />
        }
      >
        <div className="text-caption text-[var(--text-secondary)] mb-3">
          数据库实例作为独立基础组件纳管，无需预先关联业务应用或业务域
        </div>
        <Form layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="实例标识名" required>
                <Input
                  className="mono"
                  value={newName}
                  onChange={setNewName}
                  placeholder={
                    isMysql ? '例如：mysql-stock-primary' : '例如：pg-risk-primary'
                  }
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="所属集群标识">
                <Input
                  className="mono"
                  value={newCluster}
                  onChange={setNewCluster}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="高可用拓扑角色" required>
                <Select
                  value={newRole}
                  onChange={(val) =>
                    setNewRole(val as OpsDatabaseInstanceRecord['role'])
                  }
                  options={ROLE_OPTIONS}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="引擎版本">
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
        visible={editDbTarget !== null}
        size="md"
        title={`编辑 ${engine} 实例 · ${editDbTarget?.name ?? ''}`}
        onCancel={() => setEditDbTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditDbTarget(null)}
            onSubmit={() => {
              if (!editDbTarget) return;
              updateDatabaseInstance(editDbTarget.id, {
                name: editDbTarget.name.trim() || editDbTarget.id,
                clusterName: editDbTarget.clusterName.trim(),
                role: editDbTarget.role,
                version: editDbTarget.version.trim(),
                port: Number(editDbTarget.port) || (isMysql ? 3306 : 5432),
                backupPolicy: editDbTarget.backupPolicy.trim(),
                owner: editDbTarget.owner.trim() || 'DBA 团队',
              });
              onToast(`${engine} 实例已更新`, `已保存 ${editDbTarget.name} 配置`);
              setEditDbTarget(null);
            }}
            submitText="保存修改"
          />
        }
      >
        {editDbTarget ? (
          <>
            <div className="text-caption text-[var(--text-secondary)] mb-3 mono">
              宿主机 {editDbTarget.hostIp}:{editDbTarget.port}
            </div>
            <Form layout="vertical">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item label="实例名称" required>
                    <Input
                      className="mono"
                      value={editDbTarget.name}
                      onChange={(val) => setEditDbTarget({ ...editDbTarget, name: val })}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="所属集群">
                    <Input
                      className="mono"
                      value={editDbTarget.clusterName}
                      onChange={(val) =>
                        setEditDbTarget({ ...editDbTarget, clusterName: val })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="拓扑角色">
                    <Select
                      value={editDbTarget.role}
                      onChange={(val) =>
                        setEditDbTarget({
                          ...editDbTarget,
                          role: val as OpsDatabaseInstanceRecord['role'],
                        })
                      }
                      options={ROLE_OPTIONS}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="引擎版本">
                    <Input
                      className="mono"
                      value={editDbTarget.version}
                      onChange={(val) =>
                        setEditDbTarget({ ...editDbTarget, version: val })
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
                      value={editDbTarget.port}
                      onChange={(val) =>
                        setEditDbTarget({
                          ...editDbTarget,
                          port: Number(val) || (isMysql ? 3306 : 5432),
                        })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="维护团队">
                    <Input
                      value={editDbTarget.owner}
                      onChange={(val) =>
                        setEditDbTarget({ ...editDbTarget, owner: val })
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item label="备份策略" className="mb-0">
                <Input
                  value={editDbTarget.backupPolicy}
                  onChange={(val) =>
                    setEditDbTarget({ ...editDbTarget, backupPolicy: val })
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

export default DatabaseInstanceWorkbench;
