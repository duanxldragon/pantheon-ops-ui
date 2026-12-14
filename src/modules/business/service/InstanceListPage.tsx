import React, { useMemo, useState } from 'react';
import {
  Button,
  Form,
  Grid,
  Input,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconDelete,
  IconEdit,
  IconLaunch,
  IconLink,
  IconMindMapping,
  IconObliqueLine,
  IconPlayArrow,
  IconPlus,
  IconSend,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailNote,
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
  type OpsAppInfraRefRecord,
  type OpsServiceInstanceRecord,
} from '../shared';

const APP_FILTER_OPTIONS = ['全部应用', '订单应用', '支付应用', '库存应用', '会员应用'];
const APP_OPTIONS = ['订单应用', '支付应用', '库存应用', '会员应用'];
const SERVICE_NAME_OPTIONS = [
  'order-api',
  'order-worker',
  'payment-service',
  'inventory-service',
];
const REF_CATEGORY_OPTIONS: Array<{
  label: string;
  value: OpsAppInfraRefRecord['category'];
}> = [
  { label: '数据库 (MySQL / PostgreSQL)', value: '数据库' },
  { label: 'Redis 缓存', value: 'Redis 缓存' },
  { label: 'MQ 消息队列 (Kafka / RabbitMQ)', value: 'MQ 消息队列' },
  { label: 'Nginx 网关', value: 'Nginx 网关' },
];

const SELECTED_ROW_CLASS =
  '[&>td]:bg-[color-mix(in_srgb,var(--brand-primary)_10%,var(--panel-bg-solid))]!';
const Row = Grid.Row;
const Col = Grid.Col;

const InstanceListPage: React.FC<{
  fixedTab?: 'process' | 'deps';
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'process', onView, onToast }) => {
  const {
    serviceInstances,
    databaseInstances,
    middlewareInstances,
    appInfraRefs,
    hosts,
    registerServiceInstance,
    updateServiceInstance,
    removeServiceInstance,
    bindAppInfraRef,
    updateAppInfraRef,
    unbindAppInfraRef,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const tab = fixedTab;
  const [query, setQuery] = useState('');
  const [appFilter, setAppFilter] = useState('全部应用');
  const [selectedId, setSelectedId] = useState<string>(serviceInstances[0]?.id ?? '');

  // 1) Register stateless business process instance modal
  const [bindOpen, setBindOpen] = useState(false);
  const [appName, setAppName] = useState('订单应用');
  const [svcName, setSvcName] = useState('order-api');
  const [selectedHostIp, setSelectedHostIp] = useState('');
  const [port, setPort] = useState('8080');
  const [version, setVersion] = useState('v4.12.0');

  // 2) Reference existing independent DB / Middleware instance modal
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refAppName, setRefAppName] = useState('订单应用');
  const [refCategory, setRefCategory] =
    useState<OpsAppInfraRefRecord['category']>('数据库');
  const [refTargetId, setRefTargetId] = useState('');
  const [refPurpose, setRefPurpose] = useState('读写事务主库连接');
  const [editProcTarget, setEditProcTarget] = useState<OpsServiceInstanceRecord | null>(null);
  const [editRefTarget, setEditRefTarget] = useState<OpsAppInfraRefRecord | null>(null);

  const filteredProcesses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return serviceInstances.filter((inst) => {
      const matchQ =
        !q ||
        inst.serviceName.toLowerCase().includes(q) ||
        inst.hostOrPod.toLowerCase().includes(q) ||
        inst.endpoint.toLowerCase().includes(q);
      const matchA = appFilter === '全部应用' || inst.appName === appFilter;
      return matchQ && matchA;
    });
  }, [serviceInstances, query, appFilter]);

  const filteredDeps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return appInfraRefs.filter((ref) => {
      const matchQ =
        !q ||
        ref.targetName.toLowerCase().includes(q) ||
        ref.endpoint.toLowerCase().includes(q) ||
        ref.purpose.toLowerCase().includes(q);
      const matchA = appFilter === '全部应用' || ref.appName === appFilter;
      return matchQ && matchA;
    });
  }, [appInfraRefs, query, appFilter]);

  const active =
    filteredProcesses.find((i) => i.id === selectedId) ??
    serviceInstances.find((i) => i.id === selectedId) ??
    filteredProcesses[0] ??
    serviceInstances[0];

  const driftCount = serviceInstances.filter((i) => i.status === '版本漂移').length;

  // Candidate independent infra instances for the selected category
  const candidateInfraOptions = useMemo(() => {
    if (refCategory === '数据库') {
      return databaseInstances.map((d) => ({
        id: d.id,
        name: d.name,
        endpoint: `${d.hostIp}:${d.port}`,
        meta: `${d.engine} ${d.version} · ${d.role}`,
        targetView: (d.engine === 'MySQL' ? 'dbMysql' : 'dbPostgres') as OpsAppInfraRefRecord['targetView'],
      }));
    }
    const mwKind =
      refCategory === 'Redis 缓存'
        ? 'Redis'
        : refCategory === 'MQ 消息队列'
          ? 'MQ'
          : 'Nginx';
    const targetView: OpsAppInfraRefRecord['targetView'] =
      mwKind === 'Redis' ? 'mwRedis' : mwKind === 'MQ' ? 'mwMq' : 'mwGateway';
    return middlewareInstances
      .filter((m) => m.kind === mwKind)
      .map((m) => ({
        id: m.id,
        name: m.name,
        endpoint: `${m.hostIp}:${m.port}`,
        meta: `${m.engineLabel} ${m.version} · ${m.modeRole}`,
        targetView,
      }));
  }, [refCategory, databaseInstances, middlewareInstances]);

  const openProcessModal = () => {
    setSelectedHostIp(hosts[0]?.ip ?? '');
    setBindOpen(true);
  };

  const openRefModal = () => {
    setRefCategory('数据库');
    setRefTargetId(databaseInstances[0]?.id ?? '');
    setRefModalOpen(true);
  };

  const handleRegisterProcess = () => {
    const targetHost = hosts.find((h) => h.ip === selectedHostIp) ?? hosts[0];
    if (!targetHost) return;
    const baseVerMap: Record<string, string> = {
      'order-api': 'v4.12.0',
      'order-worker': 'v4.12.0',
      'payment-service': 'v2.7.1',
      'inventory-service': 'v3.2.5',
    };
    const baseVer = baseVerMap[svcName] ?? version.trim();
    const isDrift = version.trim() !== baseVer;

    registerServiceInstance(
      {
        serviceName: svcName,
        appName,
        domain: targetHost.domain !== '未关联' ? targetHost.domain : '订单中心',
        carrier: '主机进程 (VM)',
        hostOrPod: targetHost.name,
        endpoint: `${targetHost.ip}:${port.trim() || '8080'}`,
        env: targetHost.env || '生产环境',
        version: version.trim(),
        baselineVersion: baseVer,
        status: isDrift ? '版本漂移' : '健康',
        tone: isDrift ? 'warn' : 'ok',
      },
      targetHost.ip,
    );
    setBindOpen(false);
    onToast(
      `已登记应用业务进程实例：${svcName}`,
      `所属应用：${appName} · 承载主机 ${targetHost.name} (${targetHost.ip}:${port})`,
    );
  };

  const handleBindInfraRef = () => {
    const picked =
      candidateInfraOptions.find((c) => c.id === refTargetId) ??
      candidateInfraOptions[0];
    if (!picked) {
      onToast('请先在对应独立模块登记实例', '当前该类别下暂无已登记的基础组件实例');
      return;
    }
    bindAppInfraRef({
      appName: refAppName,
      category: refCategory,
      targetId: picked.id,
      targetName: picked.name,
      endpoint: picked.endpoint,
      purpose: refPurpose.trim() || '业务依赖引用',
      targetView: picked.targetView,
    });
    setRefModalOpen(false);
    onToast(
      `已为「${refAppName}」关联独立${refCategory}`,
      `${picked.name} (${picked.endpoint}) · 仅建立应用层外键引用，底层实例保持完全独立`,
    );
  };

  const processColumns: ColumnProps<OpsServiceInstanceRecord>[] = [
    {
      title: '业务进程单元',
      dataIndex: 'serviceName',
      width: TABLE_COLUMN_WIDTH.lg,
      ellipsis: true,
      render: (_: unknown, inst) => (
        <div className="min-w-0">
          <Tooltip content={inst.serviceName}>
            <div className="font-medium mono truncate whitespace-nowrap">
              {inst.serviceName}
            </div>
          </Tooltip>
          <Tooltip content={inst.id}>
            <div className="text-caption text-[var(--text-tertiary)] mono truncate whitespace-nowrap">
              {inst.id}
            </div>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '归属业务应用',
      dataIndex: 'appName',
      width: 140,
      render: (val: string) => (
        <span className="font-medium whitespace-nowrap">{val}</span>
      ),
    },
    {
      title: '承载虚拟机',
      dataIndex: 'hostOrPod',
      width: TABLE_COLUMN_WIDTH.md,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '监听端点',
      dataIndex: 'endpoint',
      width: 170,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '版本 (当前 / 基线)',
      dataIndex: 'version',
      width: 180,
      render: (_: unknown, inst) => (
        <div className="mono whitespace-nowrap">
          <span
            className={
              inst.version !== inst.baselineVersion
                ? 'text-[var(--color-warning)] font-semibold'
                : ''
            }
          >
            {inst.version}
          </span>
          <span className="text-[var(--text-tertiary)]">
            {' '}
            / {inst.baselineVersion}
          </span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: TABLE_COLUMN_WIDTH.sm,
      render: (_: unknown, inst) => (
        <div className="whitespace-nowrap">
          <StatusBadge tone={inst.tone}>{inst.status}</StatusBadge>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, inst) => (
        <div
          className="inline-flex items-center whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <Space size={0}>
            {inst.version !== inst.baselineVersion ? (
              <Button
                type="text"
                size="mini"
                onClick={() => onView('execution')}
              >
                升级对齐
              </Button>
            ) : null}
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditProcTarget({ ...inst })}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => {
                removeServiceInstance(inst.id);
                onToast(`已删除业务实例登记 ${inst.serviceName}`, inst.hostOrPod);
              }}
            >
              删除
            </Button>
          </Space>
        </div>
      ),
    },
  ];

  const depsColumns: ColumnProps<OpsAppInfraRefRecord>[] = [
    {
      title: '消费方应用',
      dataIndex: 'appName',
      width: 140,
      render: (val: string) => (
        <span className="font-medium whitespace-nowrap">{val}</span>
      ),
    },
    {
      title: '独立组件类别',
      dataIndex: 'category',
      width: 140,
      render: (val: string) => (
        <Tag size="small" color="arcoblue">
          {val}
        </Tag>
      ),
    },
    {
      title: '被引用的独立实例',
      dataIndex: 'targetName',
      width: TABLE_COLUMN_WIDTH.lg,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="font-medium mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '连接端点',
      dataIndex: 'endpoint',
      width: 170,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '业务依赖用途',
      dataIndex: 'purpose',
      width: TABLE_COLUMN_WIDTH.lg,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="text-[var(--text-secondary)] truncate whitespace-nowrap">
            {val}
          </div>
        </Tooltip>
      ),
    },
    {
      title: '操作（不删除底层实例）',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.wide,
      render: (_: unknown, ref) => (
        <div className="inline-flex items-center whitespace-nowrap">
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => onView(ref.targetView)}
            >
              独立控制台 ›
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditRefTarget({ ...ref })}
            >
              编辑用途
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => {
                unbindAppInfraRef(ref.id);
                onToast(
                  '已删除应用依赖引用',
                  `底层独立实例 ${ref.targetName} 不受影响，仍继续独立运行`,
                );
              }}
            >
              删除引用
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
          tab === 'process'
            ? '应用管理 / 组件与实例 / 业务进程实例'
            : '应用管理 / 组件与实例 / 外部组件引用'
        }
        title={
          tab === 'process'
            ? '应用业务进程实例管理'
            : '应用外部基础组件依赖引用'
        }
        description={
          tab === 'process'
            ? '管理应用自身的无状态业务进程实例（systemd / 宿主机端口），追踪基线版本漂移与升级对齐'
            : '以只读外键引用已独立纳管的数据库、Redis、MQ 与网关实例，组装依赖拓扑且严格保持底层组件独立性'
        }
        extra={
          <Space size={8}>
            <Button icon={<IconMindMapping />} onClick={() => onView('topology')}>
              查看服务依赖图
            </Button>
            {tab === 'process' ? (
              <Button type="primary" icon={<IconPlus />} onClick={openProcessModal}>
                登记业务进程实例
              </Button>
            ) : (
              <Button type="primary" icon={<IconLink />} onClick={openRefModal}>
                引用独立 DB / 中间件
              </Button>
            )}
          </Space>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '应用自身业务进程实例',
            value: `${serviceInstances.length} 个`,
            tone: 'ok',
          },
          {
            label: '版本漂移业务实例',
            value: `${driftCount} 个`,
            tone: driftCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '已引用独立数据库/中间件',
            value: `${appInfraRefs.length} 项`,
            note: `独立池共 DB ${databaseInstances.length} + 中间件 ${middlewareInstances.length} 个实例`,
          },
        ]}
      />

      <PageSplitLayout
        rail={
          tab === 'process' && active ? (
            <SideRailPanel
              title="业务进程实例详情"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <Typography.Text className="block text-body-lg font-semibold mono mb-1">
                {active.serviceName}
              </Typography.Text>
              <div className="text-caption text-[var(--text-tertiary)] mb-3">
                所属应用：{active.appName} · 业务进程 (systemd)
              </div>

              <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-body-sm m-0 mb-3">
                <dt className="text-[var(--text-tertiary)]">承载虚拟机</dt>
                <dd className="m-0 mono min-w-0">{active.hostOrPod}</dd>
                <dt className="text-[var(--text-tertiary)]">监听端点</dt>
                <dd className="m-0 mono min-w-0">{active.endpoint}</dd>
                <dt className="text-[var(--text-tertiary)]">当前运行版本</dt>
                <dd className="m-0 mono min-w-0">{active.version}</dd>
                <dt className="text-[var(--text-tertiary)]">应用基线版本</dt>
                <dd className="m-0 mono min-w-0">{active.baselineVersion}</dd>
              </dl>

              {active.version !== active.baselineVersion ? (
                <SideRailNote
                  tone="warning"
                  className="mb-3"
                  title="检测到业务进程版本漂移"
                  description={`当前实例运行 ${active.version}，落后于基线 ${active.baselineVersion}。`}
                />
              ) : null}

              <div className="flex flex-col gap-2 mt-2">
                <Button
                  type="outline"
                  long
                  icon={<IconSend />}
                  onClick={() => onView('execution')}
                >
                  前往「部署与分发」升级进程
                </Button>
                <Button
                  long
                  icon={<IconPlayArrow />}
                  onClick={() => {
                    const ip = active.endpoint.split(':')[0];
                    setWorkflowTargetIps([ip]);
                    onView('adhoc');
                  }}
                >
                  执行进程 / 端口诊断脚本
                </Button>
                <Button
                  long
                  status="danger"
                  icon={<IconObliqueLine />}
                  onClick={() => {
                    removeServiceInstance(active.id);
                    onToast(`已移除业务进程实例 ${active.id}`, active.serviceName);
                  }}
                >
                  移除业务实例登记
                </Button>
              </div>
            </SideRailPanel>
          ) : (
            <SideRailPanel title="基础组件独立性约束">
              <p className="text-body-sm text-[var(--text-secondary)] mt-0 mb-3 leading-relaxed">
                数据库（MySQL/PG）、缓存（Redis）、消息队列（MQ）与接入网关作为
                <span className="font-medium text-[var(--text-primary)]">独立基础服务</span>
                在各自模块中自治维护；应用层仅保存轻量外键引用以组装依赖拓扑。
              </p>
              <div className="flex flex-col gap-2">
                <Button
                  long
                  className="flex! items-center justify-between text-left"
                  onClick={() => onView('dbMysql')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <IconStorage className="text-[var(--brand-primary)]" />
                    独立数据库服务 ({databaseInstances.length})
                  </span>
                  <IconLaunch className="text-[var(--text-tertiary)]" />
                </Button>
                <Button
                  long
                  className="flex! items-center justify-between text-left"
                  onClick={() => onView('mwRedis')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <IconApps className="text-[var(--brand-primary)]" />
                    独立 Redis 缓存 ({middlewareInstances.filter((m) => m.kind === 'Redis').length})
                  </span>
                  <IconLaunch className="text-[var(--text-tertiary)]" />
                </Button>
                <Button
                  long
                  className="flex! items-center justify-between text-left"
                  onClick={() => onView('mwMq')}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <IconApps className="text-[var(--brand-primary)]" />
                    独立 MQ 消息队列 ({middlewareInstances.filter((m) => m.kind === 'MQ').length})
                  </span>
                  <IconLaunch className="text-[var(--text-tertiary)]" />
                </Button>
              </div>
            </SideRailPanel>
          )
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder={
            tab === 'process'
              ? '搜索业务进程名、宿主机或 IP:端口'
              : '搜索被引用的独立数据库、Redis、MQ 实例名或用途'
          }
          onKeywordChange={setQuery}
          inlineFilters={
            <Select
              className="w-36"
              value={appFilter}
              onChange={setAppFilter}
              options={APP_FILTER_OPTIONS}
            />
          }
          hasActiveFilters={Boolean(query) || appFilter !== '全部应用'}
          onClearAll={() => {
            setQuery('');
            setAppFilter('全部应用');
          }}
        />

        {tab === 'process' ? (
          <AppTable<OpsServiceInstanceRecord>
            rowKey="id"
            columns={processColumns}
            data={filteredProcesses}
            pagination={false}
            scroll={{ x: 'max-content' }}
            emptyText="暂无匹配的业务进程实例"
            rowClassName={(inst) => (active?.id === inst.id ? SELECTED_ROW_CLASS : '')}
            onRow={(inst) => ({ onClick: () => setSelectedId(inst.id) })}
          />
        ) : (
          <AppTable<OpsAppInfraRefRecord>
            rowKey="id"
            columns={depsColumns}
            data={filteredDeps}
            pagination={false}
            scroll={{ x: 'max-content' }}
            emptyText="当前应用暂未引用独立基础组件"
          />
        )}
      </PageSplitLayout>

      {/* Modal 1: Register Application's Own Stateless Business Process Instance */}
      <AppModal
        visible={bindOpen}
        size="md"
        title="登记应用自身业务进程实例"
        onCancel={() => setBindOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setBindOpen(false)}
            onSubmit={handleRegisterProcess}
            submitText="确认登记进程实例"
          />
        }
      >
        <div className="text-caption text-[var(--text-secondary)] mb-3">
          仅登记应用层的无状态业务进程（数据库、Redis、MQ 请在各自独立模块维护后再按需引用）
        </div>
        <Form layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="归属业务应用" required>
                <Select
                  value={appName}
                  onChange={setAppName}
                  options={APP_OPTIONS}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="业务进程名" required>
                <Select
                  value={svcName}
                  onChange={(val) => {
                    setSvcName(val);
                    if (val === 'order-api') {
                      setVersion('v4.12.0');
                      setPort('8080');
                    }
                    if (val === 'order-worker') {
                      setVersion('v4.12.0');
                      setPort('8088');
                    }
                    if (val === 'payment-service') {
                      setVersion('v2.7.1');
                      setPort('8090');
                    }
                    if (val === 'inventory-service') {
                      setVersion('v3.2.5');
                      setPort('8082');
                    }
                  }}
                  options={SERVICE_NAME_OPTIONS}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="承载 CMDB 虚拟机" required>
            <Select
              value={selectedHostIp}
              onChange={setSelectedHostIp}
              options={hosts.map((h) => ({
                label: `${h.name} (${h.ip}) · ${h.os}`,
                value: h.ip,
              }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="监听端口" className="mb-0">
                <Input
                  className="mono"
                  value={port}
                  onChange={setPort}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="当前进程版本" className="mb-0">
                <Input
                  className="mono"
                  value={version}
                  onChange={setVersion}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </AppModal>

      {/* Modal 2: Reference Existing Independent Database / Middleware Instance */}
      <AppModal
        visible={refModalOpen}
        size="md"
        title="关联已独立纳管的数据库 / 中间件实例"
        onCancel={() => setRefModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setRefModalOpen(false)}
            onSubmit={handleBindInfraRef}
            submitText="建立依赖引用"
          />
        }
      >
        <div className="text-caption text-[var(--text-secondary)] mb-3">
          通过外键引用建立应用依赖拓扑，不复制或接管底层数据库、Redis、MQ 实例的独立运维生命周期
        </div>
        <Form layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="消费方业务应用" required>
                <Select
                  value={refAppName}
                  onChange={setRefAppName}
                  options={APP_OPTIONS}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="独立组件类型" required>
                <Select
                  value={refCategory}
                  onChange={(nextCat) => {
                    setRefCategory(nextCat as OpsAppInfraRefRecord['category']);
                    setRefTargetId('');
                  }}
                  options={REF_CATEGORY_OPTIONS}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="选择已独立登记的目标实例" required>
            <Select
              value={refTargetId || candidateInfraOptions[0]?.id || ''}
              onChange={setRefTargetId}
              options={candidateInfraOptions.map((opt) => ({
                label: `${opt.name} (${opt.endpoint}) · ${opt.meta}`,
                value: opt.id,
              }))}
            />
          </Form.Item>

          <Form.Item label="依赖用途说明" className="mb-0">
            <Input
              value={refPurpose}
              onChange={setRefPurpose}
              placeholder="例如：订单主库事务 / 热点库存缓存 / 异步解耦消费"
            />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        visible={editProcTarget !== null}
        size="md"
        title={`编辑业务进程实例 · ${editProcTarget?.serviceName ?? ''}`}
        onCancel={() => setEditProcTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditProcTarget(null)}
            onSubmit={() => {
              if (!editProcTarget) return;
              const isDrift =
                editProcTarget.version.trim() !== editProcTarget.baselineVersion.trim();
              updateServiceInstance(editProcTarget.id, {
                appName: editProcTarget.appName,
                endpoint: editProcTarget.endpoint.trim(),
                version: editProcTarget.version.trim(),
                baselineVersion: editProcTarget.baselineVersion.trim(),
                status: isDrift ? '版本漂移' : '健康',
                tone: isDrift ? 'warn' : 'ok',
              });
              onToast(
                '进程实例已更新',
                `${editProcTarget.serviceName} (${editProcTarget.endpoint})`,
              );
              setEditProcTarget(null);
            }}
            submitText="保存修改"
          />
        }
      >
        {editProcTarget ? (
          <>
            <div className="text-caption text-[var(--text-secondary)] mb-3 mono">
              实例编号 {editProcTarget.id} · {editProcTarget.hostOrPod}
            </div>
            <Form layout="vertical">
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item label="归属应用">
                    <Select
                      value={editProcTarget.appName}
                      onChange={(val) =>
                        setEditProcTarget({ ...editProcTarget, appName: val })
                      }
                      options={APP_OPTIONS}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="监听端点 (IP:Port)">
                    <Input
                      className="mono"
                      value={editProcTarget.endpoint}
                      onChange={(val) =>
                        setEditProcTarget({ ...editProcTarget, endpoint: val })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="当前版本" className="mb-0">
                    <Input
                      className="mono"
                      value={editProcTarget.version}
                      onChange={(val) =>
                        setEditProcTarget({ ...editProcTarget, version: val })
                      }
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="基线版本" className="mb-0">
                    <Input
                      className="mono"
                      value={editProcTarget.baselineVersion}
                      onChange={(val) =>
                        setEditProcTarget({
                          ...editProcTarget,
                          baselineVersion: val,
                        })
                      }
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Form>
          </>
        ) : null}
      </AppModal>

      <AppModal
        visible={editRefTarget !== null}
        size="sm"
        title={`编辑组件依赖用途 · ${editRefTarget?.targetName ?? ''}`}
        onCancel={() => setEditRefTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditRefTarget(null)}
            onSubmit={() => {
              if (!editRefTarget) return;
              updateAppInfraRef(editRefTarget.id, {
                purpose: editRefTarget.purpose.trim() || '业务依赖引用',
                endpoint: editRefTarget.endpoint.trim(),
              });
              onToast(
                '依赖引用已更新',
                `${editRefTarget.appName} -> ${editRefTarget.targetName}`,
              );
              setEditRefTarget(null);
            }}
            submitText="保存修改"
          />
        }
      >
        {editRefTarget ? (
          <>
            <div className="text-caption text-[var(--text-secondary)] mb-3">
              消费方应用：{editRefTarget.appName}
            </div>
            <Form layout="vertical">
              <Form.Item label="连接端点">
                <Input
                  className="mono"
                  value={editRefTarget.endpoint}
                  onChange={(val) =>
                    setEditRefTarget({ ...editRefTarget, endpoint: val })
                  }
                />
              </Form.Item>
              <Form.Item label="依赖用途说明" className="mb-0">
                <Input
                  value={editRefTarget.purpose}
                  onChange={(val) =>
                    setEditRefTarget({ ...editRefTarget, purpose: val })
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

export default InstanceListPage;
