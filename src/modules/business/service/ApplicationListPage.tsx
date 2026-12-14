import React, { useMemo, useState } from 'react';
import {
  Button,
  Dropdown,
  Menu,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconBranch,
  IconDashboard,
  IconDelete,
  IconEdit,
  IconMindMapping,
  IconMore,
  IconSend,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
  TABLE_COLUMN_WIDTH,
} from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface BusinessAppRecord {
  id: string;
  name: string;
  code: string;
  domain: string;
  owner: string;
  repo: string;
  tier: 'T0 核心交易' | 'T1 重要业务' | 'T2 支撑服务';
  sloTarget: string;
  primaryService: string;
  services: string[];
  prodVersion: string;
  status: string;
  tone: Tone;
}

const INITIAL_APPS: BusinessAppRecord[] = [
  {
    id: 'app-order',
    name: '订单应用',
    code: 'order-center-app',
    domain: '订单中心',
    owner: '订单研发组',
    repo: 'git@git.pantheon.internal:order/order-platform.git',
    tier: 'T0 核心交易',
    sloTarget: '99.95%',
    primaryService: 'order-api',
    services: ['order-api', 'pricing-service', 'order-worker'],
    prodVersion: 'v4.12.0',
    status: '运行正常',
    tone: 'ok',
  },
  {
    id: 'app-pay',
    name: '支付应用',
    code: 'payment-gateway-app',
    domain: '订单中心',
    owner: '支付平台组',
    repo: 'git@git.pantheon.internal:order/payment-gateway.git',
    tier: 'T0 核心交易',
    sloTarget: '99.99%',
    primaryService: 'payment-service',
    services: ['payment-service', 'channel-router'],
    prodVersion: 'v2.7.1',
    status: '存在版本漂移/告警',
    tone: 'danger',
  },
  {
    id: 'app-inv',
    name: '库存应用',
    code: 'inventory-core-app',
    domain: '商品中心',
    owner: '供应链组',
    repo: 'git@git.pantheon.internal:catalog/inventory-core.git',
    tier: 'T1 重要业务',
    sloTarget: '99.95%',
    primaryService: 'inventory-service',
    services: ['inventory-service', 'stock-sync'],
    prodVersion: 'v3.2.5',
    status: '运行正常',
    tone: 'ok',
  },
  {
    id: 'app-member',
    name: '会员应用',
    code: 'member-loyalty-app',
    domain: '会员中心',
    owner: '会员研发组',
    repo: 'git@git.pantheon.internal:member/member-loyalty.git',
    tier: 'T1 重要业务',
    sloTarget: '99.90%',
    primaryService: 'member-api',
    services: ['member-api', 'points-worker'],
    prodVersion: 'v3.8.2',
    status: '运行正常',
    tone: 'ok',
  },
];

const DOMAIN_OPTIONS = ['全部业务域', '订单中心', '商品中心', '会员中心'];
const SELECTED_ROW_CLASS =
  '[&>td]:bg-[color-mix(in_srgb,var(--brand-primary)_10%,var(--panel-bg-solid))]!';

const ApplicationListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    appInfraRefs,
    setObservabilityFocus,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [apps, setApps] = useState<BusinessAppRecord[]>(INITIAL_APPS);
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('全部业务域');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_APPS[0].id);
  const [createOpen, setCreateOpen] = useState(false);
  const [editAppTarget, setEditAppTarget] = useState<BusinessAppRecord | null>(null);
  const [deleteAppTarget, setDeleteAppTarget] = useState<BusinessAppRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((a) => {
      const matchQ =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.owner.toLowerCase().includes(q);
      const matchD = domainFilter === '全部业务域' || a.domain === domainFilter;
      return matchQ && matchD;
    });
  }, [apps, query, domainFilter]);

  const active =
    filtered.find((a) => a.id === selectedId) ??
    apps.find((a) => a.id === selectedId) ??
    filtered[0] ??
    apps[0];

  const instancesByApp = useMemo(() => {
    const map: Record<string, typeof serviceInstances> = {};
    apps.forEach((a) => {
      map[a.name] = serviceInstances.filter(
        (inst) => inst.appName === a.name || a.services.includes(inst.serviceName),
      );
    });
    return map;
  }, [apps, serviceInstances]);

  const activeInstances = active ? instancesByApp[active.name] ?? [] : [];
  const activeRefs = active ? appInfraRefs.filter((r) => r.appName === active.name) : [];

  const openObservability = (app: BusinessAppRecord) => {
    setObservabilityFocus((prev) => ({
      ...prev,
      mode: 'service',
      domain: app.domain,
      serviceName: app.primaryService,
    }));
    onView('observability');
  };

  const columns: ColumnProps<BusinessAppRecord>[] = [
    {
      title: '应用名称 / 编码',
      dataIndex: 'name',
      width: TABLE_COLUMN_WIDTH.lg,
      render: (_: unknown, app) => (
        <div className="min-w-0">
          <div className="font-medium truncate">{app.name}</div>
          <Tooltip content={`${app.code} · ${app.owner}`}>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              <span className="mono">{app.code}</span> · {app.owner}
            </div>
          </Tooltip>
        </div>
      ),
    },
    { title: '所属业务域', dataIndex: 'domain', width: TABLE_COLUMN_WIDTH.sm },
    {
      title: '重要性等级 / SLO',
      dataIndex: 'tier',
      width: TABLE_COLUMN_WIDTH.md,
      render: (_: unknown, app) => (
        <div>
          <div className="whitespace-nowrap">{app.tier}</div>
          <div className="text-caption text-[var(--text-tertiary)] tabular">SLO {app.sloTarget}</div>
        </div>
      ),
    },
    {
      title: '微服务 / 运行实例',
      dataIndex: 'services',
      width: TABLE_COLUMN_WIDTH.md,
      render: (_: unknown, app) => (
        <span className="tabular whitespace-nowrap">
          {app.services.length} 服务 ·{' '}
          <span className="text-[var(--brand-primary)] font-medium">
            {(instancesByApp[app.name] ?? []).length} 实例
          </span>
        </span>
      ),
    },
    {
      title: '生产版本',
      dataIndex: 'prodVersion',
      width: TABLE_COLUMN_WIDTH.code,
      render: (v: string) => <span className="mono whitespace-nowrap">{v}</span>,
    },
    {
      title: '健康状态',
      dataIndex: 'status',
      width: TABLE_COLUMN_WIDTH.lg,
      render: (_: unknown, app) => <StatusBadge tone={app.tone}>{app.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, app) => (
        <div className="inline-flex items-center" onClick={(e) => e.stopPropagation()}>
          <Space size={0}>
            <Button type="text" size="mini" onClick={() => onView('instances')}>
              实例
            </Button>
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditAppTarget({ ...app })}
            >
              编辑
            </Button>
            <Dropdown
              trigger="click"
              position="br"
              droplist={
                <Menu
                  onClickMenuItem={(key) => {
                    if (key === 'observe') openObservability(app);
                    if (key === 'delete') setDeleteAppTarget(app);
                  }}
                >
                  <Menu.Item key="observe">
                    <IconDashboard className="mr-1" />
                    观测
                  </Menu.Item>
                  <Menu.Item key="delete" className="text-[var(--color-error)]">
                    <IconDelete className="mr-1" />
                    删除
                  </Menu.Item>
                </Menu>
              }
            >
              <Button type="text" size="mini" icon={<IconMore />}>
                更多
              </Button>
            </Dropdown>
          </Space>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="应用管理 / 应用列表（应用层抽象）"
        title="业务应用台账"
        description="作为上层应用抽象，定义应用的业务进程单元，并通过轻量引用按需关联已独立纳管的数据库、Redis、MQ 与网关实例"
        action="登记新应用"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '应用列表')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '业务应用总数',
            value: `${apps.length} 个`,
          },
          {
            label: '应用业务进程实例',
            value: `${serviceInstances.length} 个`,
            tone: 'ok',
          },
          {
            label: '引用独立数据/中间件',
            value: `${appInfraRefs.length} 处`,
            note: '仅保留外键依赖引用，不侵入底层组件独立性',
          },
          {
            label: '告警 / 漂移应用',
            value: `${apps.filter((a) => a.tone !== 'ok').length} 个`,
            tone: apps.some((a) => a.tone !== 'ok') ? 'danger' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title="应用架构与交付联动"
              extra={<StatusBadge tone={active.tone}>{active.tier}</StatusBadge>}
            >
              <div className="mb-3">
                <Typography.Text className="block text-body-lg font-semibold">
                  {active.name}
                </Typography.Text>
                <span className="mono text-caption text-[var(--text-tertiary)]">{active.code}</span>
              </div>

              <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 text-body-sm m-0 mb-3">
                <dt className="text-[var(--text-tertiary)]">归属业务域</dt>
                <dd className="m-0 min-w-0">{active.domain}</dd>
                <dt className="text-[var(--text-tertiary)]">责任团队</dt>
                <dd className="m-0 min-w-0">{active.owner}</dd>
                <dt className="text-[var(--text-tertiary)]">SLO 目标</dt>
                <dd className="m-0 tabular min-w-0">{active.sloTarget}</dd>
                <dt className="text-[var(--text-tertiary)]">生产基线版本</dt>
                <dd className="m-0 mono min-w-0">{active.prodVersion}</dd>
                <dt className="text-[var(--text-tertiary)]">代码仓库</dt>
                <dd className="m-0 mono text-caption break-all min-w-0">
                  <IconBranch className="mr-1" />
                  {active.repo}
                </dd>
              </dl>

              <div className="text-caption text-[var(--text-secondary)] mb-2">
                应用业务进程单元 ({active.services.length}) · 实例 ({activeInstances.length})
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {active.services.map((svc) => (
                  <Button key={svc} size="mini" className="mono" onClick={() => onView('instances')}>
                    {svc}
                  </Button>
                ))}
              </div>

              <div className="text-caption text-[var(--text-secondary)] mb-2">
                引用的独立数据库与中间件 ({activeRefs.length})
              </div>
              <div className="flex flex-col gap-1.5 mb-3">
                {activeRefs.length === 0 ? (
                  <div className="p-2 rounded-[var(--radius-md)] border border-dashed border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                    暂未关联独立基础组件，可在「组件与实例」按需挂载引用。
                  </div>
                ) : (
                  activeRefs.map((ref) => (
                    <Button
                      key={ref.id}
                      long
                      onClick={() => onView(ref.targetView)}
                      className="flex! items-center justify-between text-left"
                    >
                      <span className="min-w-0 truncate">
                        <Tag size="small" className="mr-1.5">
                          {ref.category}
                        </Tag>
                        <span className="mono">{ref.targetName}</span>
                      </span>
                      <span className="text-caption text-[var(--brand-primary)] shrink-0">
                        独立控制台 ›
                      </span>
                    </Button>
                  ))
                )}
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <Button
                  type="primary"
                  long
                  icon={<IconSend />}
                  onClick={() => {
                    const domainIps = hosts
                      .filter((h) => h.domain === active.domain)
                      .map((h) => h.ip);
                    if (domainIps.length > 0) setWorkflowTargetIps(domainIps);
                    onView('components');
                  }}
                >
                  向该应用所属主机部署制品/组件
                </Button>
                <Button
                  long
                  icon={<IconDashboard />}
                  onClick={() => {
                    const firstHost = hosts.find((h) => h.domain === active.domain);
                    setObservabilityFocus({
                      mode: 'service',
                      domain: active.domain,
                      hostIp: firstHost?.ip ?? hosts[0]?.ip ?? '10.24.6.21',
                      serviceName: active.primaryService,
                    });
                    onView('observability');
                  }}
                >
                  打开应用可观测黄金指标 (RED)
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button size="small" icon={<IconApps />} onClick={() => onView('instances')}>
                    实例列表
                  </Button>
                  <Button size="small" icon={<IconMindMapping />} onClick={() => onView('topology')}>
                    调用拓扑
                  </Button>
                </div>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder="搜索应用名称、应用编码或负责研发团队"
          onKeywordChange={setQuery}
          inlineFilters={
            <Select
              className="w-36"
              value={domainFilter}
              onChange={setDomainFilter}
              options={DOMAIN_OPTIONS}
            />
          }
          hasActiveFilters={Boolean(query) || domainFilter !== '全部业务域'}
          onClearAll={() => {
            setQuery('');
            setDomainFilter('全部业务域');
          }}
        />

        <AppTable<BusinessAppRecord>
          rowKey="id"
          columns={columns}
          data={filtered}
          pagination={false}
          scroll={{ x: 'max-content' }}
          rowClassName={(app) => (active?.id === app.id ? SELECTED_ROW_CLASS : '')}
          onRow={(app) => ({ onClick: () => setSelectedId(app.id) })}
        />
      </PageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title="登记新业务应用"
        subtitle="绑定业务域、核心保障等级与默认主服务标识"
        submitLabel="完成登记"
        fields={[
          { name: 'name', label: '应用名称', required: true, placeholder: '例如：清结算应用' },
          { name: 'code', label: '应用英文编码', required: true, placeholder: '例如：settlement-core-app' },
          {
            name: 'domain',
            label: '归属业务域',
            type: 'select',
            options: ['订单中心', '商品中心', '会员中心'],
            required: true,
          },
          {
            name: 'tier',
            label: '保障等级',
            type: 'select',
            options: ['T0 核心交易', 'T1 重要业务', 'T2 支撑服务'],
            required: true,
          },
          { name: 'owner', label: '责任团队', required: true, defaultValue: '清结算研发组' },
          { name: 'primaryService', label: '核心入口服务名', required: true, defaultValue: 'settlement-api' },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const item: BusinessAppRecord = {
            id: `app-${Date.now().toString().slice(-4)}`,
            name: vals.name.trim(),
            code: vals.code.trim(),
            domain: vals.domain,
            owner: vals.owner.trim(),
            repo: `git@git.pantheon.internal:${vals.code.trim()}.git`,
            tier: vals.tier as BusinessAppRecord['tier'],
            sloTarget: vals.tier === 'T0 核心交易' ? '99.99%' : '99.95%',
            primaryService: vals.primaryService.trim(),
            services: [vals.primaryService.trim()],
            prodVersion: 'v1.0.0',
            status: '运行正常',
            tone: 'ok',
          };
          setApps((prev) => [item, ...prev]);
          setSelectedId(item.id);
          setCreateOpen(false);
          onToast(`已登记业务应用「${item.name}」`, `${item.domain} · ${item.tier}`);
        }}
      />
      <ResourceFormModal
        visible={editAppTarget !== null}
        title={`编辑业务应用 · ${editAppTarget?.name ?? ''}`}
        subtitle={`应用编码：${editAppTarget?.code ?? ''}`}
        submitLabel="保存修改"
        fields={[
          { name: 'name', label: '应用名称', required: true, defaultValue: editAppTarget?.name ?? '' },
          {
            name: 'domain',
            label: '归属业务域',
            type: 'select',
            options: ['订单中心', '商品中心', '会员中心'],
            defaultValue: editAppTarget?.domain ?? '订单中心',
            required: true,
          },
          {
            name: 'tier',
            label: '保障等级',
            type: 'select',
            options: ['T0 核心交易', 'T1 重要业务', 'T2 支撑服务'],
            defaultValue: editAppTarget?.tier ?? 'T0 核心交易',
            required: true,
          },
          { name: 'owner', label: '责任团队', required: true, defaultValue: editAppTarget?.owner ?? '' },
          { name: 'prodVersion', label: '生产基线版本', required: true, defaultValue: editAppTarget?.prodVersion ?? 'v1.0.0' },
        ]}
        onCancel={() => setEditAppTarget(null)}
        onSubmit={(vals) => {
          if (!editAppTarget) return;
          setApps((prev) =>
            prev.map((item) =>
              item.id === editAppTarget.id
                ? {
                    ...item,
                    name: vals.name.trim() || item.name,
                    domain: vals.domain,
                    tier: vals.tier as BusinessAppRecord['tier'],
                    owner: vals.owner.trim() || item.owner,
                    prodVersion: vals.prodVersion.trim() || item.prodVersion,
                  }
                : item,
            ),
          );
          onToast('业务应用已更新', `${vals.name} · ${vals.tier}`);
          setEditAppTarget(null);
        }}
      />

      <AppModal
        visible={deleteAppTarget !== null}
        size="sm"
        title="确认删除业务应用"
        onCancel={() => setDeleteAppTarget(null)}
        footer={
          <>
            <Button onClick={() => setDeleteAppTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteAppTarget) return;
                setApps((prev) => prev.filter((item) => item.id !== deleteAppTarget.id));
                onToast('业务应用已删除', `已移除应用「${deleteAppTarget.name}」，底层数据库/中间件实例保持独立不受影响`);
                setDeleteAppTarget(null);
              }}
            >
              确认删除
            </Button>
          </>
        }
      >
        {deleteAppTarget ? (
          <p className="text-[var(--text-primary)] mt-0 mb-2">
            即将删除应用「{deleteAppTarget.name} ({deleteAppTarget.code})」
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          删除上层应用仅解除应用台账与依赖引用关系，不会影响已独立纳管的数据库、Redis 或 MQ 实例。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default ApplicationListPage;
