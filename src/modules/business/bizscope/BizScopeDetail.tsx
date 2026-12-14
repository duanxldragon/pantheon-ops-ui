import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Form,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconArrowLeft,
  IconDashboard,
  IconLink,
  IconMindMapping,
  IconMinusCircle,
  IconPlus,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
  TABLE_ACTION_COLUMN_WIDTH,
} from '@pantheon/base-ui';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
  type OpsHostAsset,
} from '../shared';

const BIZ_DOMAIN_PROFILES: Record<
  string,
  { code: string; owner: string; sla: string; defaultCred: string; desc: string }
> = {
  订单中心: {
    code: 'biz-order-core',
    owner: '王晨 (订单研发组)',
    sla: 'Tier-0 (99.99%)',
    defaultCred: 'prod-deploy-key',
    desc: '核心交易下单、履约锁库与支付结算协同域',
  },
  会员中心: {
    code: 'biz-member-growth',
    owner: '李明 (会员研发组)',
    sla: 'Tier-1 (99.95%)',
    defaultCred: 'init-delivery-batch-pass',
    desc: '用户身份体系、积分等级与营销权益域',
  },
  商品中心: {
    code: 'biz-catalog-sku',
    owner: '王晨 (商品架构组)',
    sla: 'Tier-1 (99.95%)',
    defaultCred: 'prod-deploy-key',
    desc: 'SPU/SKU 主数据与价格库存快照域',
  },
  履约中心: {
    code: 'biz-fulfillment',
    owner: '李明 (供应链组)',
    sla: 'Tier-1 (99.90%)',
    defaultCred: 'prod-deploy-key',
    desc: '仓配调度、运单路由与签收回调域',
  },
};

export interface BizScopeDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

interface EnvSummaryRow {
  code: string;
  name: string;
  hostsCount: number;
  gate: string;
  status: string;
  tone: 'ok';
}

const BizScopeDetail: React.FC<BizScopeDetailProps> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    activeBizDomain,
    setActiveBizDomain,
    setActiveHostId,
    setObservabilityFocus,
    allocateHostsToDomain,
    recycleHostToIdlePool,
  } = useOpsWorkflow();

  const domainName = BIZ_DOMAIN_PROFILES[activeBizDomain]
    ? activeBizDomain
    : '订单中心';
  const profile = BIZ_DOMAIN_PROFILES[domainName];

  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [pickedIdleIps, setPickedIdleIps] = useState<string[]>([]);
  const [targetEnv, setTargetEnv] = useState('生产环境');

  const domainHosts = useMemo(
    () => hosts.filter((h) => h.domain === domainName),
    [hosts, domainName],
  );

  const unboundHosts = useMemo(
    () =>
      hosts.filter(
        (h) => !h.domain || h.domain === '未关联' || h.domain === '待分配空闲机',
      ),
    [hosts],
  );

  const domainInstances = useMemo(
    () => serviceInstances.filter((s) => s.domain === domainName),
    [serviceInstances, domainName],
  );

  const envSummaryRows = useMemo<EnvSummaryRow[]>(
    () => [
      {
        code: 'prod',
        name: '生产环境 (Production)',
        hostsCount: domainHosts.filter((h) => h.env === '生产环境').length,
        gate: '需生产变更审计上下文',
        status: '启用',
        tone: 'ok',
      },
      {
        code: 'staging',
        name: '预发环境 (Staging)',
        hostsCount: domainHosts.filter((h) => h.env === '预发环境').length,
        gate: '标准角色鉴权',
        status: '启用',
        tone: 'ok',
      },
      {
        code: 'test',
        name: '测试环境 (Testing)',
        hostsCount: domainHosts.filter((h) => h.env === '测试环境').length,
        gate: '开发与测试团队可见',
        status: '启用',
        tone: 'ok',
      },
    ],
    [domainHosts],
  );

  const handleBindIdleHosts = () => {
    if (pickedIdleIps.length === 0) {
      onToast('请勾选待绑定主机', '至少从空闲池选择 1 台主机划转入当前业务域');
      return;
    }
    allocateHostsToDomain(pickedIdleIps, {
      domain: domainName,
      env: targetEnv,
      role: 'api',
      owner: profile.owner,
    });
    onToast(
      `已关联 ${pickedIdleIps.length} 台主机至「${domainName}」`,
      `环境：${targetEnv}（仅写入归属引用快照，不修改 CMDB 硬件标签）`,
    );
    setPickedIdleIps([]);
    setBindModalOpen(false);
  };

  const envColumns: ColumnProps<EnvSummaryRow>[] = [
    {
      title: '环境名称 / 编码',
      dataIndex: 'name',
      width: 260,
      ellipsis: true,
      render: (_: unknown, r) => (
        <div className="inline-flex items-center gap-2 whitespace-nowrap">
          <strong className="font-medium text-body-sm text-[var(--text-primary)]">
            {r.name}
          </strong>
          <Tag size="small" className="mono">
            {r.code}
          </Tag>
        </div>
      ),
    },
    {
      title: '关联主机数',
      dataIndex: 'hostsCount',
      width: 128,
      render: (_: unknown, r) => (
        <span className="tabular whitespace-nowrap">{r.hostsCount} 台</span>
      ),
    },
    {
      title: '发布准入门禁',
      dataIndex: 'gate',
      width: 280,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={r.gate}>
          <span className="block truncate text-caption text-[var(--text-secondary)]">
            {r.gate}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 112,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
  ];

  const hostColumns: ColumnProps<OpsHostAsset>[] = [
    {
      title: '主机名 / IP',
      dataIndex: 'name',
      width: 224,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={`${r.name} (${r.ip}:${r.sshPort} · ${r.os})`}>
          <div className="min-w-0">
            <div
              role="button"
              tabIndex={0}
              className="font-medium text-[var(--brand-primary)] hover:underline truncate cursor-pointer"
              onClick={() => {
                setActiveHostId(r.id);
                onView('cmdbHostDetail');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveHostId(r.id);
                  onView('cmdbHostDetail');
                }
              }}
            >
              {r.name}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              <span className="mono">
                {r.ip}:{r.sshPort}
              </span>{' '}
              · {r.os}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '关联环境',
      dataIndex: 'env',
      width: 132,
      render: (_: unknown, r) => <Tag size="small">{r.env}</Tag>,
    },
    {
      title: '规格与水位',
      dataIndex: 'cpuCores',
      width: 216,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="tabular text-caption text-[var(--text-secondary)] whitespace-nowrap">
          {r.cpuCores}C/{r.memGb}G · CPU {r.cpuPct}% · 盘 {r.diskPct}%
        </span>
      ),
    },
    {
      title: '承载服务',
      dataIndex: 'boundServices',
      width: 220,
      ellipsis: true,
      render: (_: unknown, r) =>
        r.boundServices.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {r.boundServices.map((s) => (
              <Tag key={s} size="small" color="arcoblue" className="mono">
                {s}
              </Tag>
            ))}
          </div>
        ) : (
          <span className="text-caption text-[var(--text-tertiary)] whitespace-nowrap">
            无活跃实例
          </span>
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 104,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
    {
      title: '操作',
      dataIndex: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      fixed: 'right',
      render: (_: unknown, r) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setActiveHostId(r.id);
              onView('cmdbHostDetail');
            }}
          >
            主机详情
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconMinusCircle />}
            onClick={() => {
              const res = recycleHostToIdlePool(r.ip);
              if (!res.ok) {
                onToast('解绑受保护拦截', res.reason ?? '请先下线承载服务实例');
              } else {
                onToast('主机已解绑退回空闲池', `${r.name} (${r.ip}) 已释放归属`);
              }
            }}
          >
            解绑
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 业务域详情"
        title={`业务域详情 · ${domainName}`}
        description="维护当前业务域的责任人、环境定义与主机关联快照；解绑主机仅释放归属引用，不影响 CMDB 主机独立运行。"
        extra={
          <Space size={8} wrap>
            <Button icon={<IconArrowLeft />} onClick={() => onView('bizscope')}>
              返回业务域列表
            </Button>
            <Select
              style={{ width: 240 }}
              aria-label="切换业务域"
              value={domainName}
              onChange={(val) => setActiveBizDomain(val)}
              options={Object.keys(BIZ_DOMAIN_PROFILES).map((name) => ({
                label: `${name} (${BIZ_DOMAIN_PROFILES[name].code})`,
                value: name,
              }))}
            />
            <Button
              type="primary"
              icon={<IconPlus />}
              onClick={() => setBindModalOpen(true)}
            >
              关联未绑域主机 ({unboundHosts.length})
            </Button>
          </Space>
        }
      />

      <GovernanceSummaryBar
        title={`${domainName} (${profile.code})`}
        metrics={[
          {
            key: 'hosts',
            label: '已关联 CMDB 主机',
            value: `${domainHosts.length} 台`,
          },
          {
            key: 'code',
            label: '业务域编码',
            value: <span className="mono">{profile.code}</span>,
          },
          {
            key: 'instances',
            label: '域内主机服务实例',
            value: `${domainInstances.length} 个实例`,
          },
          {
            key: 'unbound',
            label: '当前可关联独立主机',
            value: `${unboundHosts.length} 台`,
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 my-3">
        <Card
          className="page-panel lg:col-span-7"
          title={
            <span className="inline-flex items-center gap-2 text-body font-medium">
              <IconApps className="text-[var(--brand-primary)]" />
              <span>业务域契约与负责人信息</span>
            </span>
          }
          extra={
            <Tag size="small" color="arcoblue" className="mono">
              {profile.sla}
            </Tag>
          }
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-4 text-body-sm">
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">
                业务域标识
              </span>
              <strong className="mono font-medium">{profile.code}</strong>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">
                域负责人
              </span>
              <span>{profile.owner}</span>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">
                数据范围状态
              </span>
              <span>Active (按域隔离)</span>
            </div>
            <div className="col-span-2 md:col-span-3">
              <span className="block text-caption text-[var(--text-tertiary)]">
                业务职责边界
              </span>
              <span>{profile.desc}</span>
            </div>
          </div>
        </Card>

        <Card
          className="page-panel lg:col-span-5"
          title={
            <span className="inline-flex items-center gap-2 text-body font-medium">
              <IconMindMapping className="text-[var(--brand-primary)]" />
              <span>服务目录与运行摘要</span>
            </span>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] p-2">
                <div className="text-caption text-[var(--text-tertiary)]">受管应用</div>
                <strong className="text-body-lg font-semibold tabular">2</strong>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] p-2">
                <div className="text-caption text-[var(--text-tertiary)]">微服务数</div>
                <strong className="text-body-lg font-semibold tabular">4</strong>
              </div>
              <div className="rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] p-2">
                <div className="text-caption text-[var(--text-tertiary)]">运行实例</div>
                <strong className="text-body-lg font-semibold tabular">
                  {domainInstances.length}
                </strong>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button size="small" onClick={() => onView('services')}>
                查看服务目录
              </Button>
              <Button size="small" onClick={() => onView('topology')}>
                查看运行拓扑
              </Button>
              <Button
                size="small"
                icon={<IconDashboard />}
                onClick={() => {
                  setObservabilityFocus((prev) => ({
                    ...prev,
                    domain: domainName,
                    hostIp: domainHosts[0]?.ip ?? prev.hostIp,
                  }));
                  onView('observability');
                }}
              >
                域可观测
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card
        className="page-panel mb-3"
        title="域内环境矩阵"
        extra={
          <Button type="text" size="small" onClick={() => onView('environments')}>
            管理环境矩阵
          </Button>
        }
      >
        <AppTable<EnvSummaryRow>
          data={envSummaryRows}
          rowKey="code"
          columns={envColumns}
          scroll={{ x: 'max-content' }}
          pagination={false}
        />
      </Card>

      <Card
        className="page-panel"
        title={`已绑定受管主机 (${domainHosts.length})`}
        extra={
          <span className="text-caption text-[var(--text-tertiary)]">
            未挂载服务实例的主机支持一键解绑退回 CMDB 空闲机池
          </span>
        }
      >
        <AppTable<OpsHostAsset>
          data={domainHosts}
          rowKey="id"
          columns={hostColumns}
          emptyText="当前业务域暂未绑定主机，点击右上角「关联未绑域主机」即可划入。"
          scroll={{ x: 'max-content' }}
          pagination={false}
        />
      </Card>

      <AppModal
        visible={bindModalOpen}
        size="lg"
        title={`关联未绑域 CMDB 主机 → ${domainName}`}
        onCancel={() => setBindModalOpen(false)}
        footer={
          <Space size={8}>
            <Button onClick={() => setBindModalOpen(false)}>取消</Button>
            <Button
              type="primary"
              icon={<IconLink />}
              disabled={unboundHosts.length === 0}
              onClick={handleBindIdleHosts}
            >
              确认关联 ({pickedIdleIps.length})
            </Button>
          </Space>
        }
      >
        <Form layout="vertical">
          <Form.Item label="归属运行环境" required>
            <Select
              value={targetEnv}
              onChange={setTargetEnv}
              options={[
                { label: '生产环境', value: '生产环境' },
                { label: '预发环境', value: '预发环境' },
                { label: '测试环境', value: '测试环境' },
              ]}
            />
          </Form.Item>

          <Form.Item label="选择未绑域主机" className="mb-0">
            <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] max-h-60 overflow-y-auto divide-y divide-[var(--panel-border)]">
              {unboundHosts.length === 0 ? (
                <div className="p-4 text-center text-caption text-[var(--text-tertiary)]">
                  当前暂无未关联业务域的主机。
                </div>
              ) : (
                unboundHosts.map((h) => {
                  const checked = pickedIdleIps.includes(h.ip);
                  return (
                    <div
                      key={h.ip}
                      className="flex items-center justify-between px-3 py-2.5 text-body-sm hover:bg-[var(--panel-muted)]"
                    >
                      <Checkbox
                        checked={checked}
                        onChange={() =>
                          setPickedIdleIps((prev) =>
                            checked
                              ? prev.filter((ip) => ip !== h.ip)
                              : [...prev, h.ip],
                          )
                        }
                      >
                        <span className="font-medium text-[var(--text-primary)]">
                          {h.name}
                        </span>
                        <span className="ml-2 mono text-caption text-[var(--text-tertiary)]">
                          ({h.ip})
                        </span>
                      </Checkbox>
                      <span className="tabular text-caption text-[var(--text-secondary)]">
                        {h.cpuCores}C / {h.memGb}G · {h.os}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </Form.Item>
        </Form>
      </AppModal>
    </PageContainer>
  );
};

export default BizScopeDetail;
