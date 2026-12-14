import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Radio,
  Select,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconArrowRight,
  IconRotateLeft,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '@pantheon/base-ui';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
  type OpsHostAsset,
} from '../shared';

const HostBinding: React.FC<{
  fixedTab?: 'idle' | 'allocated';
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'idle', onView, onToast }) => {
  const {
    hosts,
    allocateHostsToDomain,
    recycleHostToIdlePool,
  } = useOpsWorkflow();

  const tab = fixedTab;
  const [domainFilter, setDomainFilter] = useState('全部业务域');
  const [selectedIdleIps, setSelectedIdleIps] = useState<string[]>([]);
  const [focusedIp, setFocusedIp] = useState<string>(hosts[0]?.ip ?? '');

  // Target domain allocation form
  const [targetDomain, setTargetDomain] = useState('订单中心');
  const [targetEnv, setTargetEnv] = useState('生产环境');
  const [targetBatch] = useState('第 1 批 · 灰度先行');
  const [targetRole] = useState('api');
  const [targetOwner, setTargetOwner] = useState('订单研发组');

  // Post-allocation workflow handoff banner
  const [recentAllocated, setRecentAllocated] = useState<{
    ips: string[];
    domain: string;
    env: string;
    batch: string;
  } | null>(null);

  // Recycle block alert
  const [recycleBlockedReason, setRecycleBlockedReason] = useState<string | null>(null);

  // Transfer single allocated host modal
  const [transferTarget, setTransferTarget] = useState<OpsHostAsset | null>(null);

  const idleHosts = useMemo(
    () =>
      hosts.filter(
        (h) => !h.domain || h.domain === '未关联' || h.domain === '待分配空闲机',
      ),
    [hosts],
  );

  const allocatedHosts = useMemo(
    () =>
      hosts.filter(
        (h) =>
          Boolean(h.domain) &&
          h.domain !== '未关联' &&
          h.domain !== '待分配空闲机',
      ),
    [hosts],
  );

  const filteredAllocated = useMemo(
    () =>
      allocatedHosts.filter(
        (h) => domainFilter === '全部业务域' || h.domain === domainFilter,
      ),
    [allocatedHosts, domainFilter],
  );

  const currentList = tab === 'idle' ? idleHosts : filteredAllocated;
  const focusedHost =
    currentList.find((h) => h.ip === focusedIp) ??
    hosts.find((h) => h.ip === focusedIp) ??
    currentList[0] ??
    hosts[0];

  const handleBatchAllocate = () => {
    const ipsToAllocate =
      selectedIdleIps.length > 0
        ? selectedIdleIps
        : idleHosts.slice(0, 1).map((h) => h.ip);
    if (ipsToAllocate.length === 0) {
      onToast('当前空闲机池为空', '可前往 CMDB 批量导入新交付服务器');
      return;
    }

    allocateHostsToDomain(ipsToAllocate, {
      domain: targetDomain,
      env: targetEnv,
      role: targetRole,
      owner: targetOwner,
    });
    setRecentAllocated({
      ips: ipsToAllocate,
      domain: targetDomain,
      env: targetEnv,
      batch: '',
    });
    setSelectedIdleIps([]);
    setRecycleBlockedReason(null);
    onToast(
      `已关联 ${ipsToAllocate.length} 台主机至「${targetDomain}」`,
      `${targetEnv} · 仅更新业务归属引用，不修改 CMDB 硬件标签`,
    );
  };

  const handleRecycleHost = (host: OpsHostAsset) => {
    const res = recycleHostToIdlePool(host.ip);
    if (!res.ok) {
      setRecycleBlockedReason(res.reason || '主机仍存在服务引用，禁止直接回收');
      onToast('下架回收已被安全策略拦截', `${host.name} 仍承载运行中的服务实例`);
      return;
    }
    setRecycleBlockedReason(null);
    onToast(
      `主机 ${host.name} (${host.ip}) 已下架回收到空闲机池`,
      '已解除原业务域授权边界，可重新分配给其他业务线',
    );
  };

  const domains = useMemo(() => {
    const set = new Set<string>(['订单中心', '会员中心', '商品中心']);
    allocatedHosts.forEach((h) => set.add(h.domain));
    return ['全部业务域', ...Array.from(set)];
  }, [allocatedHosts]);

  const hostsWithServicesCount = allocatedHosts.filter(
    (h) => h.boundServices.length > 0,
  ).length;

  const idleColumns: ColumnProps<OpsHostAsset>[] = [
    {
      title: '空闲主机名',
      dataIndex: 'name',
      width: 204,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={h.name}>
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-[var(--radius-md)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] grid place-items-center shrink-0">
              <IconStorage />
            </span>
            <strong className="font-medium text-[var(--text-primary)] truncate">
              {h.name}
            </strong>
          </div>
        </Tooltip>
      ),
    },
    {
      title: 'IP:端口',
      dataIndex: 'ip',
      width: 148,
      ellipsis: true,
      render: (_: unknown, h) => (
        <span className="mono whitespace-nowrap">
          {h.ip}:{h.sshPort}
        </span>
      ),
    },
    {
      title: '自动采集硬件配置',
      dataIndex: 'cpuCores',
      width: 168,
      ellipsis: true,
      render: (_: unknown, h) => (
        <span className="tabular whitespace-nowrap">
          {h.cpuCores}C / {h.memGb}G / {h.diskGb}G
        </span>
      ),
    },
    {
      title: '操作系统',
      dataIndex: 'os',
      width: 168,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={h.os}>
          <span className="block truncate">{h.os}</span>
        </Tooltip>
      ),
    },
    {
      title: '初始纳管凭据',
      dataIndex: 'credentialName',
      width: 188,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={`${h.credentialName} (${h.sshUser})`}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {h.credentialName} ({h.sshUser})
          </span>
        </Tooltip>
      ),
    },
    {
      title: '单机快捷上架',
      dataIndex: 'action',
      width: 148,
      fixed: 'right',
      render: (_: unknown, h) => (
        <Button
          type="primary"
          size="mini"
          onClick={(e) => {
            e.stopPropagation();
            allocateHostsToDomain([h.ip], {
              domain: targetDomain,
              env: targetEnv,
              role: targetRole,
              owner: targetOwner,
              batchGroup: targetBatch,
            });
            setRecentAllocated({
              ips: [h.ip],
              domain: targetDomain,
              env: targetEnv,
              batch: targetBatch,
            });
            onToast(
              `已将 ${h.name} 上架至「${targetDomain}」`,
              `${targetEnv} · ${targetRole}`,
            );
          }}
        >
          划入{targetDomain}
        </Button>
      ),
    },
  ];

  const allocatedColumns: ColumnProps<OpsHostAsset>[] = [
    {
      title: '业务主机',
      dataIndex: 'name',
      width: 204,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={`${h.name} (${h.cpuCores}C/${h.memGb}G · ${h.os})`}>
          <div className="min-w-0">
            <div className="font-medium text-[var(--text-primary)] truncate">
              {h.name}
            </div>
            <div className="tabular text-caption text-[var(--text-tertiary)] truncate">
              {h.cpuCores}C/{h.memGb}G · {h.os}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: 'IP 地址',
      dataIndex: 'ip',
      width: 140,
      ellipsis: true,
      render: (_: unknown, h) => (
        <span className="mono whitespace-nowrap">{h.ip}</span>
      ),
    },
    {
      title: '所属业务域 / 环境',
      dataIndex: 'domain',
      width: 160,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={`${h.domain} · ${h.env}`}>
          <div className="min-w-0">
            <div className="font-medium text-[var(--text-primary)] truncate">
              {h.domain}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {h.env}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '角色 / 负责人',
      dataIndex: 'role',
      width: 152,
      ellipsis: true,
      render: (_: unknown, h) => (
        <Tooltip content={`${h.role} · ${h.owner}`}>
          <div className="min-w-0">
            <div className="mono text-caption text-[var(--text-primary)] truncate">
              {h.role}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {h.owner}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '承载服务实例',
      dataIndex: 'boundServices',
      width: 208,
      ellipsis: true,
      render: (_: unknown, h) =>
        h.boundServices.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {h.boundServices.map((s) => (
              <StatusBadge key={s} tone="run">
                {s}
              </StatusBadge>
            ))}
          </div>
        ) : (
          <span className="text-caption text-[var(--text-tertiary)] whitespace-nowrap">
            无绑定实例（可回收）
          </span>
        ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 104,
      render: (_: unknown, h) => <StatusBadge tone={h.tone}>{h.status}</StatusBadge>,
    },
    {
      title: '治理操作',
      dataIndex: 'actions',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      fixed: 'right',
      render: (_: unknown, h) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setTransferTarget(h);
            }}
          >
            调拨
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            onClick={(e) => {
              e.stopPropagation();
              handleRecycleHost(h);
            }}
          >
            解除关联
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={
          tab === 'idle'
            ? '业务域 / 资源归属 / 未绑域主机关联'
            : '业务域 / 资源归属 / 已关联主机治理'
        }
        title={
          tab === 'idle'
            ? '未绑域主机批量归属关联'
            : '已关联业务主机归属与解绑治理'
        }
        description={
          tab === 'idle'
            ? '通过松耦合引用快照将 CMDB 未绑定业务域主机关联至目标业务域与环境，不改动主机在 CMDB 的客观存活状态'
            : '跨业务域调拨主机归属或解除业务域引用；解绑前自动校验活跃服务实例引用，防止误回收承载节点'
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '未关联业务域主机',
            value: `${idleHosts.length} 台`,
            note: '在 CMDB 中正常独立运行，可按需关联业务域',
          },
          {
            label: '已关联业务域主机',
            value: `${allocatedHosts.length} 台`,
            tone: 'ok',
          },
          {
            label: '存在服务实例引用主机',
            value: `${hostsWithServicesCount} 台`,
            note: '解绑前校验服务实例引用',
          },
        ]}
      />

      {recentAllocated && (
        <Alert
          className="mb-3"
          type="success"
          showIcon
          title={`已更新 ${recentAllocated.ips.length} 台主机的业务归属引用 → ${recentAllocated.domain}（${recentAllocated.env}）`}
          content={
            <span className="mono text-caption">
              IP: {recentAllocated.ips.join(', ')}
            </span>
          }
        />
      )}

      {recycleBlockedReason && (
        <Alert
          className="mb-3"
          type="error"
          showIcon
          title="下架回收安全拦截（防止生产断流）"
          content={recycleBlockedReason}
          action={
            onView ? (
              <Button
                type="primary"
                size="small"
                icon={<IconArrowRight />}
                onClick={() => onView('instances')}
              >
                前往「服务实例」解绑下线
              </Button>
            ) : null
          }
        />
      )}

      <PageSplitLayout
        rail={
          focusedHost ? (
            <SideRailPanel
              title="主机归属与引用审查"
              extra={<StatusBadge tone={focusedHost.tone}>{focusedHost.status}</StatusBadge>}
            >
              <h3 className="text-body font-semibold m-0 text-[var(--text-primary)] truncate">
                {focusedHost.name} (<span className="mono">{focusedHost.ip}</span>)
              </h3>
              <dl className="kv-dl m-0">
                <dt>当前业务域</dt>
                <dd>{focusedHost.domain}</dd>
                <dt>所属环境</dt>
                <dd>{focusedHost.env}</dd>
                <dt>节点角色</dt>
                <dd className="mono">{focusedHost.role}</dd>
                <dt>硬件规格</dt>
                <dd className="tabular">
                  {focusedHost.cpuCores}C / {focusedHost.memGb}G / {focusedHost.diskGb}G
                </dd>
                <dt>托管凭据</dt>
                <dd className="mono">
                  {focusedHost.credentialName} ({focusedHost.sshUser})
                </dd>
                <dt>责任团队</dt>
                <dd>{focusedHost.owner}</dd>
              </dl>

              <div>
                <span className="block text-caption font-medium text-[var(--text-tertiary)] mb-1.5">
                  下架回收前置检查（服务引用 {focusedHost.boundServices.length}）
                </span>
                {focusedHost.boundServices.length > 0 ? (
                  <Alert
                    type="error"
                    showIcon
                    title="不可直接回收到空闲机池"
                    content={`正在运行实例：${focusedHost.boundServices.join(', ')}。须先在服务实例模块摘除流量并解绑。`}
                  />
                ) : (
                  <Alert
                    type="success"
                    showIcon
                    title="无活跃服务引用"
                    content="该节点当前未承载服务进程，可安全跨业务域调拨或退回空闲机池。"
                  />
                )}
              </div>

              {focusedHost.domain && focusedHost.domain !== '未关联' && (
                <div className="flex flex-col gap-2">
                  <Button
                    long
                    size="small"
                    onClick={() => setTransferTarget(focusedHost)}
                  >
                    变更归属业务域
                  </Button>
                  <Button
                    long
                    size="small"
                    status="danger"
                    icon={<IconRotateLeft />}
                    onClick={() => handleRecycleHost(focusedHost)}
                  >
                    解除业务域关联
                  </Button>
                </div>
              )}
            </SideRailPanel>
          ) : undefined
        }
      >
        {tab === 'idle' ? (
          <>
            <Card className="page-panel">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <strong className="text-body-sm font-medium text-[var(--text-primary)]">
                    批量关联至业务域（仅写入业务归属引用快照）
                  </strong>
                  <span className="text-caption text-[var(--text-tertiary)] tabular">
                    已选 {selectedIdleIps.length} 台未关联主机
                  </span>
                </div>
                <Form layout="vertical">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                    <Form.Item label="目标业务域" className="mb-0">
                      <Select
                        value={targetDomain}
                        onChange={setTargetDomain}
                        options={[
                          { label: '订单中心', value: '订单中心' },
                          { label: '会员中心', value: '会员中心' },
                          { label: '商品中心', value: '商品中心' },
                        ]}
                      />
                    </Form.Item>
                    <Form.Item label="归属环境" className="mb-0">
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
                    <Form.Item label="责任团队" className="mb-0">
                      <Input value={targetOwner} onChange={setTargetOwner} />
                    </Form.Item>
                    <Button
                      type="primary"
                      disabled={idleHosts.length === 0}
                      onClick={handleBatchAllocate}
                    >
                      确认关联 (
                      {selectedIdleIps.length > 0
                        ? selectedIdleIps.length
                        : Math.min(1, idleHosts.length)}{' '}
                      台)
                    </Button>
                  </div>
                </Form>
              </div>
            </Card>

            <Card className="page-panel">
              {idleHosts.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <PageEmpty description="CMDB 中所有主机均已分配到具体业务域；如有新服务器交付，请先在 CMDB 批量导入" />
                  {onView ? (
                    <Button
                      type="primary"
                      size="small"
                      onClick={() => onView('cmdb')}
                    >
                      前往 CMDB 批量导入主机
                    </Button>
                  ) : null}
                </div>
              ) : (
                <AppTable<OpsHostAsset>
                  rowKey="ip"
                  columns={idleColumns}
                  data={idleHosts}
                  scroll={{ x: 'max-content' }}
                  pagination={false}
                  rowSelection={{
                    type: 'checkbox',
                    selectedRowKeys: selectedIdleIps,
                    onChange: (keys) => setSelectedIdleIps(keys.map(String)),
                    fixed: true,
                  }}
                  rowClassName={(h) =>
                    focusedHost?.ip === h.ip ? 'arco-table-tr-hover' : ''
                  }
                  onRow={(h) => ({
                    onClick: () => setFocusedIp(h.ip),
                    style: { cursor: 'pointer' },
                  })}
                />
              )}
            </Card>
          </>
        ) : (
          <Card className="page-panel">
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <span className="text-body-sm font-medium text-[var(--text-secondary)]">
                按业务域筛选：
              </span>
              <Radio.Group
                type="button"
                value={domainFilter}
                onChange={(val) => setDomainFilter(val)}
                options={domains.map((d) => ({ label: d, value: d }))}
              />
            </div>

            <AppTable<OpsHostAsset>
              rowKey="ip"
              columns={allocatedColumns}
              data={filteredAllocated}
              emptyText="当前筛选业务域下暂无已关联主机"
              scroll={{ x: 'max-content' }}
              pagination={false}
              rowClassName={(h) =>
                focusedHost?.ip === h.ip ? 'arco-table-tr-hover' : ''
              }
              onRow={(h) => ({
                onClick: () => setFocusedIp(h.ip),
                style: { cursor: 'pointer' },
              })}
            />
          </Card>
        )}
      </PageSplitLayout>

      <AppModal
        visible={!!transferTarget}
        size="sm"
        title={`跨业务域调拨 · ${transferTarget?.name ?? ''}`}
        onCancel={() => setTransferTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setTransferTarget(null)}
            onSubmit={() => {
              if (!transferTarget) return;
              allocateHostsToDomain([transferTarget.ip], {
                domain: targetDomain,
                env: targetEnv,
                role: targetRole,
                owner: targetOwner,
              });
              onToast(
                `已完成 ${transferTarget.name} 归属调拨`,
                `新归属：${targetDomain} · ${targetEnv}`,
              );
              setTransferTarget(null);
            }}
            submitText="确认调拨"
          />
        }
      >
        <Form layout="vertical">
          {transferTarget ? (
            <div className="mb-3 text-caption text-[var(--text-tertiary)]">
              <span className="mono">{transferTarget.ip}</span> · 原归属：
              {transferTarget.domain}
            </div>
          ) : null}
          <Form.Item label="新业务域" required>
            <Select
              value={targetDomain}
              onChange={setTargetDomain}
              options={[
                { label: '订单中心', value: '订单中心' },
                { label: '会员中心', value: '会员中心' },
                { label: '商品中心', value: '商品中心' },
                { label: '基础设施', value: '基础设施' },
              ]}
            />
          </Form.Item>
          <Form.Item label="目标环境" required>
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
          <Form.Item label="责任团队" className="mb-0">
            <Input value={targetOwner} onChange={setTargetOwner} />
          </Form.Item>
        </Form>
      </AppModal>
    </PageContainer>
  );
};

export default HostBinding;
