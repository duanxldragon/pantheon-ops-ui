import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Select,
  Space,
  Tabs,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconArrowLeft,
  IconCheckCircle,
  IconCodeSquare,
  IconDashboard,
  IconRefresh,
  IconSafe,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
  TABLE_ACTION_COLUMN_WIDTH,
} from '@pantheon/base-ui';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
  type OpsDeployJobRecord,
  type OpsServiceInstanceRecord,
} from '../../shared';

export interface CmdbHostDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

interface MonitoringTargetRow {
  id: string;
  exporter: string;
  endpoint: string;
  jobName: string;
  interval: string;
  status: '健康抓取' | '拉取延迟' | '未接入';
  tone: 'ok' | 'warn' | 'idle';
}

const CmdbHostDetail: React.FC<CmdbHostDetailProps> = ({ onView, onToast }) => {
  const {
    hosts,
    activeHostId,
    setActiveHostId,
    serviceInstances,
    deployJobs,
    setActiveDeployJobId,
    setActiveBizDomain,
    setObservabilityFocus,
    updateHost,
  } = useOpsWorkflow();

  const host = useMemo(
    () => hosts.find((h) => h.id === activeHostId) ?? hosts[0],
    [hosts, activeHostId],
  );

  const [tab, setTab] = useState<'hardware' | 'instances' | 'tasks' | 'monitoring'>(
    'hardware',
  );
  const [fingerprintTrusted, setFingerprintTrusted] = useState(true);
  const [terminalOpen, setTerminalOpen] = useState(false);

  const hostInstances = useMemo(
    () =>
      serviceInstances.filter(
        (inst) =>
          inst.hostOrPod === host.name || inst.endpoint.startsWith(`${host.ip}:`),
      ),
    [serviceInstances, host],
  );

  const hostDeployTasks = useMemo(
    () => deployJobs.filter((j) => j.targetIps.includes(host.ip)),
    [deployJobs, host],
  );

  const monitoringTargets = useMemo<MonitoringTargetRow[]>(() => {
    const installed = host.installedComponents ?? [];
    const list: MonitoringTargetRow[] = [
      {
        id: 'mt-node',
        exporter: 'node_exporter (宿主机系统指标)',
        endpoint: `http://${host.ip}:9100/metrics`,
        jobName: 'pantheon-node-exporter',
        interval: '15s',
        status:
          host.monitoringStatus === '采集中'
            ? '健康抓取'
            : host.monitoringStatus === '采集异常'
              ? '拉取延迟'
              : '未接入',
        tone:
          host.monitoringStatus === '采集中'
            ? 'ok'
            : host.monitoringStatus === '采集异常'
              ? 'warn'
              : 'idle',
      },
      {
        id: 'mt-promtail',
        exporter: 'promtail (宿主机与容器日志推送)',
        endpoint: `http://${host.ip}:9080/ready`,
        jobName: 'pantheon-loki-promtail',
        interval: '流式推送',
        status: host.monitoringStatus === '未装采集器' ? '未接入' : '健康抓取',
        tone: host.monitoringStatus === '未装采集器' ? 'idle' : 'ok',
      },
    ];
    if (installed.includes('jdk-21')) {
      list.push({
        id: 'mt-jmx',
        exporter: 'jmx_exporter (JVM 堆与 GC 指标)',
        endpoint: `http://${host.ip}:9404/metrics`,
        jobName: 'pantheon-jvm-metrics',
        interval: '15s',
        status: '健康抓取',
        tone: 'ok',
      });
    }
    if (installed.includes('mysql-server')) {
      list.push({
        id: 'mt-mysql',
        exporter: 'mysqld_exporter (InnoDB 与慢查询)',
        endpoint: `http://${host.ip}:9104/metrics`,
        jobName: 'pantheon-mysql-exporter',
        interval: '15s',
        status: '健康抓取',
        tone: 'ok',
      });
    }
    return list;
  }, [host]);

  const handleCollectConfig = () => {
    updateHost(host.ip, {
      seen: '刚刚',
      status: host.status === '异常' ? '在线' : host.status,
      tone: host.status === '异常' ? 'ok' : host.tone,
    });
    onToast(
      'SSH 硬件与系统配置已重采集',
      `${host.name} (${host.ip}) 内核、CPU/内存/磁盘规格及指纹已同步`,
    );
  };

  const instanceColumns: ColumnProps<OpsServiceInstanceRecord>[] = [
    {
      title: '服务实例 / 应用',
      dataIndex: 'serviceName',
      width: 240,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={`${r.serviceName} (${r.appName} · ${r.carrier})`}>
          <div className="min-w-0">
            <div className="font-medium text-[var(--text-primary)] truncate">
              {r.serviceName}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {r.appName} · {r.carrier}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '监听端点',
      dataIndex: 'endpoint',
      width: 180,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="mono text-caption text-[var(--text-primary)] whitespace-nowrap">
          {r.endpoint}
        </span>
      ),
    },
    {
      title: '运行版本 / 基线',
      dataIndex: 'version',
      width: 220,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="mono text-caption whitespace-nowrap">
          {r.version}{' '}
          <span className="text-[var(--text-tertiary)]">(基线 {r.baselineVersion})</span>
        </span>
      ),
    },
    {
      title: '健康状态',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
    {
      title: '操作',
      dataIndex: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.single,
      fixed: 'right',
      render: (_: unknown, r) => (
        <Button
          type="text"
          size="mini"
          onClick={() => {
            setObservabilityFocus({
              mode: 'service',
              domain: r.domain,
              hostIp: host.ip,
              serviceName: r.serviceName,
            });
            onView('traces');
          }}
        >
          查看调用链
        </Button>
      ),
    },
  ];

  const taskColumns: ColumnProps<OpsDeployJobRecord>[] = [
    {
      title: '任务单号 / 名称',
      dataIndex: 'id',
      width: 260,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={`#${r.id} · ${r.name} (${r.template})`}>
          <div className="min-w-0">
            <div
              role="button"
              tabIndex={0}
              className="font-medium text-[var(--brand-primary)] hover:underline truncate cursor-pointer"
              onClick={() => {
                setActiveDeployJobId(r.id);
                onView('deployTaskDetail');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveDeployJobId(r.id);
                  onView('deployTaskDetail');
                }
              }}
            >
              <span className="mono">#{r.id}</span> · {r.name}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {r.template}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '变更对象 / 版本',
      dataIndex: 'service',
      width: 220,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="mono text-caption whitespace-nowrap">
          {r.service}: {r.fromVer} → <strong>{r.targetVer}</strong>
        </span>
      ),
    },
    {
      title: '发布策略',
      dataIndex: 'strategy',
      width: 180,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={r.strategy}>
          <span className="block truncate text-caption text-[var(--text-secondary)]">
            {r.strategy}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '任务状态',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, r) => (
        <StatusBadge
          tone={
            r.status === '全部成功'
              ? 'ok'
              : r.status === '部分失败'
                ? 'danger'
                : 'warn'
          }
        >
          {r.status}
        </StatusBadge>
      ),
    },
    {
      title: '操作',
      dataIndex: 'action',
      width: 128,
      fixed: 'right',
      render: (_: unknown, r) => (
        <Button
          type="text"
          size="mini"
          onClick={() => {
            setActiveDeployJobId(r.id);
            onView('deployTaskDetail');
          }}
        >
          进入任务详情
        </Button>
      ),
    },
  ];

  const monitoringColumns: ColumnProps<MonitoringTargetRow>[] = [
    {
      title: '采集组件',
      dataIndex: 'exporter',
      width: 240,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={r.exporter}>
          <span className="block truncate font-medium text-body-sm text-[var(--text-primary)]">
            {r.exporter}
          </span>
        </Tooltip>
      ),
    },
    {
      title: 'Scrape Endpoint',
      dataIndex: 'endpoint',
      width: 220,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="mono text-caption whitespace-nowrap">{r.endpoint}</span>
      ),
    },
    {
      title: 'Prometheus / Loki Job',
      dataIndex: 'jobName',
      width: 200,
      ellipsis: true,
      render: (_: unknown, r) => (
        <span className="mono text-caption whitespace-nowrap">{r.jobName}</span>
      ),
    },
    {
      title: '采集状态',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
    {
      title: '探活',
      dataIndex: 'probe',
      width: TABLE_ACTION_COLUMN_WIDTH.single,
      fixed: 'right',
      render: (_: unknown, r) => (
        <Button
          type="text"
          size="mini"
          onClick={() => {
            updateHost(host.ip, { monitoringStatus: '采集中' });
            onToast(
              '监控目标探活正常 (HTTP 200)',
              `${r.endpoint} 响应耗时 9ms，指标样本流正常`,
            );
          }}
        >
          立即探活
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产详情"
        title={`主机详情 · ${host.name}`}
        description="主机硬件规格、系统内核与标签事实底账；下游服务实例与变更记录通过只读引用松耦合展示。"
        extra={
          <Space size={8} wrap>
            <Button icon={<IconArrowLeft />} onClick={() => onView('cmdb')}>
              返回主机列表
            </Button>
            <Select
              style={{ width: 240 }}
              aria-label="快速切换受管主机"
              value={host.id}
              onChange={(val) => setActiveHostId(val)}
              options={hosts.map((h) => ({
                label: `${h.name} (${h.ip})`,
                value: h.id,
              }))}
            />
            <Button icon={<IconRefresh />} onClick={handleCollectConfig}>
              一次性 SSH 重采硬件
            </Button>
            <Button
              type="primary"
              icon={<IconCodeSquare />}
              onClick={() => setTerminalOpen(true)}
            >
              Web SSH 终端
            </Button>
          </Space>
        }
      />

      <GovernanceSummaryBar
        title={`${host.name} (${host.ip}:${host.sshPort})`}
        metrics={[
          {
            key: 'status',
            label: '资产状态与最近采集',
            value: `${host.status} · ${host.seen}`,
          },
          {
            key: 'specs',
            label: '客观硬件规格',
            value: `${host.cpuCores} vCPU / ${host.memGb} GiB / ${host.diskGb} GiB`,
          },
          {
            key: 'domain',
            label: '业务域引用 (可选快照)',
            value:
              !host.domain || host.domain === '未关联'
                ? '未关联（独立运行）'
                : `${host.domain} · ${host.env}`,
          },
          {
            key: 'labels',
            label: '资源标签键值',
            value: `${Object.keys(host.labels ?? {}).length} 项标签`,
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 my-3">
        <Card
          className="page-panel lg:col-span-7"
          title={
            <span className="inline-flex items-center gap-2 text-body font-medium">
              <IconStorage className="text-[var(--brand-primary)]" />
              <span>主机硬件与系统事实底账</span>
            </span>
          }
          extra={<StatusBadge tone={host.tone}>{host.status}</StatusBadge>}
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 gap-x-4 text-body-sm">
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">主机名</span>
              <strong className="font-medium text-[var(--text-primary)]">{host.name}</strong>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">SSH 端点</span>
              <span className="mono">
                {host.ip}:{host.sshPort}
              </span>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">操作系统与内核</span>
              <span>
                {host.os} (<code className="mono text-caption">{host.kernel}</code>)
              </span>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">
                业务域引用 (松耦合可选)
              </span>
              {host.domain && host.domain !== '未关联' && host.domain !== '待分配空闲机' ? (
                <Button
                  type="text"
                  size="mini"
                  icon={<IconApps />}
                  onClick={() => {
                    setActiveBizDomain(host.domain);
                    onView('bizscopeDetail');
                  }}
                >
                  {host.domain} · {host.env}
                </Button>
              ) : (
                <span className="text-[var(--text-tertiary)]">未关联（独立资源）</span>
              )}
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">配置采集方式</span>
              <span className="text-caption text-[var(--text-secondary)]">
                SSH 即采即弃（不存部署凭据）
              </span>
            </div>
            <div>
              <span className="block text-caption text-[var(--text-tertiary)]">责任团队</span>
              <span>{host.owner}</span>
            </div>
          </div>
        </Card>

        <Card
          className="page-panel lg:col-span-5"
          title={
            <span className="inline-flex items-center gap-2 text-body font-medium">
              <IconSafe className="text-[var(--brand-primary)]" />
              <span>HostKey 指纹与规范标签</span>
            </span>
          }
          extra={
            <Tag size="small" color={fingerprintTrusted ? 'green' : 'orange'}>
              {fingerprintTrusted ? 'ED25519 已锁定' : '待复核'}
            </Tag>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] px-3 py-2 flex items-center justify-between gap-2">
              <code className="mono text-caption truncate text-[var(--text-primary)]">
                SHA256:p9K2xV8mQ4L7nR3wT6yB1cF5hJ0dG8sA2eU4iO9pL3k
              </code>
              <Button
                size="mini"
                onClick={() => {
                  setFingerprintTrusted(true);
                  onToast('SSH 指纹基线已更新', `${host.ip} HostKey 指纹已锁定至会话缓存`);
                }}
              >
                复核指纹
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Object.entries(host.labels ?? {}).map(([k, v]) => (
                <Tag key={k} size="small" className="mono">
                  {k}={v}
                </Tag>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card className="page-panel">
        <Tabs
          activeTab={tab}
          onChange={(k) => setTab(k as typeof tab)}
          extra={
            tab === 'monitoring' ? (
              <Button
                size="small"
                icon={<IconDashboard />}
                onClick={() => {
                  setObservabilityFocus({
                    mode: 'host',
                    domain: host.domain === '未关联' ? '订单中心' : host.domain,
                    hostIp: host.ip,
                    serviceName: host.boundServices[0] || 'order-api',
                  });
                  onView('metrics');
                }}
              >
                打开外部指标查询
              </Button>
            ) : null
          }
        >
          <Tabs.TabPane key="hardware" title="硬件磁盘与已装包事实">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-body-sm">
              <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <IconStorage className="text-[var(--brand-primary)]" />
                  <span>已安装受管软件包 ({(host.installedComponents ?? []).length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(host.installedComponents ?? []).length === 0 ? (
                    <span className="text-[var(--text-tertiary)]">
                      纯净裸机，尚未安装业务组件
                    </span>
                  ) : (
                    (host.installedComponents ?? []).map((pkg) => (
                      <Tag key={pkg} size="small" color="arcoblue" className="mono">
                        <IconCheckCircle className="mr-1" />
                        {pkg}
                      </Tag>
                    ))
                  )}
                </div>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] p-3.5 space-y-1.5 text-caption">
                <div className="font-medium text-body-sm text-[var(--text-primary)]">
                  文件系统与主网卡摘要
                </div>
                <div className="mono text-[var(--text-secondary)]">
                  eth0 · {host.ip}/24 · MTU 1500 · 10GbE Up
                </div>
                <div className="tabular text-[var(--text-secondary)]">
                  / (xfs) · 80 GiB · 已用 28% | /data (xfs) · {host.diskGb - 80} GiB · 已用{' '}
                  {host.diskPct}%
                </div>
              </div>
            </div>
          </Tabs.TabPane>

          <Tabs.TabPane
            key="instances"
            title={`外部服务实例引用 (${hostInstances.length})`}
          >
            <AppTable<OpsServiceInstanceRecord>
              data={hostInstances}
              rowKey="id"
              columns={instanceColumns}
              emptyText="当前主机暂未挂载业务服务实例，可前往「安装部署 → 软件组件」下发制品。"
              scroll={{ x: 'max-content' }}
              pagination={false}
            />
          </Tabs.TabPane>

          <Tabs.TabPane
            key="tasks"
            title={`外部部署记录引用 (${hostDeployTasks.length})`}
          >
            <AppTable<OpsDeployJobRecord>
              data={hostDeployTasks}
              rowKey="id"
              columns={taskColumns}
              emptyText="当前主机暂无历史部署任务记录"
              scroll={{ x: 'max-content' }}
              pagination={false}
            />
          </Tabs.TabPane>

          <Tabs.TabPane
            key="monitoring"
            title={`外部观测端点参考 (${monitoringTargets.length})`}
          >
            <AppTable<MonitoringTargetRow>
              data={monitoringTargets}
              rowKey="id"
              columns={monitoringColumns}
              emptyText="当前主机暂无监控采集端点"
              scroll={{ x: 'max-content' }}
              pagination={false}
            />
          </Tabs.TabPane>
        </Tabs>
      </Card>

      <AppModal
        visible={terminalOpen}
        size="lg"
        title={`Web SSH 安全终端 · ${host.sshUser}@${host.ip}:${host.sshPort}`}
        onCancel={() => setTerminalOpen(false)}
        footer={
          <Button onClick={() => setTerminalOpen(false)}>关闭终端</Button>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="text-caption text-[var(--text-secondary)]">
            托管凭据 <span className="mono">{host.credentialName}</span> 免密注入（不暴露私钥/密码明文）
          </div>
          <pre className="m-0 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] p-4 mono text-caption leading-relaxed text-[var(--shell-sider-text)] overflow-x-auto">
            {`Connected to ${host.name} (${host.ip}:${host.sshPort}) via Pantheon Bastion
HostKey ED25519 verified · Audit Session #TERM-${host.ip.replace(/\./g, '')}
[${host.sshUser}@${host.name} ~]$ uname -sr && uptime
${host.os} (${host.kernel})
 18:20:04 up 46 days,  7:14,  1 user,  load average: 0.42, 0.38, 0.35
[${host.sshUser}@${host.name} ~]$ df -h /data
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme1n1p1  ${host.diskGb - 80}G  ${Math.round(((host.diskGb - 80) * host.diskPct) / 100)}G  ${Math.round(((host.diskGb - 80) * (100 - host.diskPct)) / 100)}G  ${host.diskPct}% /data`}
          </pre>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default CmdbHostDetail;
