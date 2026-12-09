import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  KeyRound,
  Layers,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
} from '../../shared';

export interface CmdbHostDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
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
    setWorkflowTargetIps,
    setObservabilityFocus,
    updateHost,
    deployComponentToHosts,
  } = useOpsWorkflow();

  const host = useMemo(
    () => hosts.find((h) => h.id === activeHostId) ?? hosts[0],
    [hosts, activeHostId],
  );

  const [tab, setTab] = useState<'instances' | 'tasks' | 'monitoring' | 'hardware'>(
    'instances',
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

  const monitoringTargets = useMemo(() => {
    const installed = host.installedComponents ?? [];
    const list: Array<{
      id: string;
      exporter: string;
      endpoint: string;
      jobName: string;
      interval: string;
      status: '健康抓取' | '拉取延迟' | '未接入';
      tone: 'ok' | 'warn' | 'idle';
    }> = [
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

  const handleInstallObsAgent = () => {
    const job = deployComponentToHosts({
      componentId: 'comp-obs-agent',
      version: 'v2.6.0',
      targetIps: [host.ip],
      domain: host.domain === '待分配空闲机' ? '订单中心' : host.domain,
      env: host.env,
      strategy: '单机即时安装 + Prometheus 自动注册',
      credentialName: host.credentialName,
    });
    onToast(
      '已创建采集器安装任务并纳管监控',
      `任务 #${job.id} 已为 ${host.name} 接入 Node Exporter + Promtail`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产详情"
        title={`主机详情 · ${host.name} (/business/cmdb/host/${host.id})`}
        description="对齐 pantheon-ops CmdbHostDetail 二级路由页：聚合主机 SSH 可靠性、硬件规格、承载服务实例、关联部署记录与监控采集目标。"
        extra={
          <div className="head-buttons">
            <button type="button" className="btn" onClick={() => onView('cmdb')}>
              <ArrowLeft size={13} />
              <span>返回主机列表</span>
            </button>
            <select
              className="select"
              aria-label="快速切换受管主机"
              value={host.id}
              onChange={(e) => setActiveHostId(e.target.value)}
            >
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.ip})
                </option>
              ))}
            </select>
            <button type="button" className="btn" onClick={handleCollectConfig}>
              <RefreshCw size={13} />
              <span>重采集配置</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setWorkflowTargetIps([host.ip]);
                onView('adhoc');
              }}
            >
              <Play size={13} />
              <span>快速命令</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setTerminalOpen(true)}
            >
              <Terminal size={13} />
              <span>打开 Web SSH</span>
            </button>
          </div>
        }
      />

      <GovernanceSummaryBar
        metrics={[
          {
            label: 'SSH 连接可靠性',
            value: `${host.status} · 心跳 ${host.seen}`,
            tone: host.tone === 'danger' ? 'warn' : 'ok',
          },
          {
            label: '硬件规格与水位',
            value: `${host.cpuCores}C/${host.memGb}G · CPU ${host.cpuPct}% · 盘 ${host.diskPct}%`,
            tone: host.diskPct >= 85 ? 'warn' : undefined,
          },
          {
            label: '业务域与发布批次',
            value: `${host.domain} · ${host.batchGroup ?? '未分批'}`,
          },
          {
            label: '观测探针状态',
            value: host.monitoringStatus ?? '未装采集器',
            tone: host.monitoringStatus === '采集中' ? 'ok' : 'warn',
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 mb-3">
        <div className="card p-4 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <Server size={14} className="text-[var(--primary)]" />
              <span className="text-[13px] font-semibold">基础资产与 SSH 凭据契约</span>
            </div>
            <StatusBadge tone={host.tone}>{host.status}</StatusBadge>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-2.5 gap-x-4 text-[12.5px]">
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">主机名</span>
              <strong className="mono">{host.name}</strong>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">SSH 端点</span>
              <span className="mono">
                {host.ip}:{host.sshPort}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">操作系统与内核</span>
              <span>
                {host.os} (<code className="mono text-[11px]">{host.kernel}</code>)
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">业务域 / 环境</span>
              {host.domain !== '待分配空闲机' ? (
                <button
                  type="button"
                  className="text-[var(--primary)] font-medium hover:underline inline-flex items-center gap-1"
                  onClick={() => {
                    setActiveBizDomain(host.domain);
                    onView('bizscopeDetail');
                  }}
                >
                  <Layers size={12} />
                  <span>
                    {host.domain} · {host.env}
                  </span>
                </button>
              ) : (
                <span className="text-[#b54708]">{host.domain}</span>
              )}
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">托管凭据 (零明文回显)</span>
              <button
                type="button"
                className="mono text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                onClick={() => onView('credentials')}
              >
                <KeyRound size={12} />
                <span>
                  {host.credentialName} ({host.sshUser})
                </span>
              </button>
            </div>
            <div>
              <span className="block text-[11px] text-[var(--text-muted)]">责任团队</span>
              <span>{host.owner}</span>
            </div>
          </div>
        </div>

        <div className="card p-4 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={14} className="text-[var(--primary)]" />
                <span className="text-[13px] font-semibold">HostKey 指纹与规范标签</span>
              </div>
              <span
                className={`badge ${
                  fingerprintTrusted ? 'badge-success' : 'badge-warning'
                }`}
              >
                {fingerprintTrusted ? 'ED25519 已锁定' : '待复核'}
              </span>
            </div>
            <div className="rounded bg-[var(--surface-subtle)] border border-[var(--border)] px-3 py-2 flex items-center justify-between gap-2 mb-3">
              <code className="mono text-[11.5px] truncate">
                SHA256:p9K2xV8mQ4L7nR3wT6yB1cF5hJ0dG8sA2eU4iO9pL3k
              </code>
              <button
                type="button"
                className="btn btn-sm shrink-0"
                onClick={() => {
                  setFingerprintTrusted(true);
                  onToast('SSH 指纹基线已更新', `${host.ip} HostKey 指纹已锁定至会话缓存`);
                }}
              >
                复核指纹
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {Object.entries(host.labels ?? {}).map(([k, v]) => (
              <span key={k} className="badge badge-neutral mono">
                {k}={v}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('instances')}
              className={`btn btn-sm ${tab === 'instances' ? 'btn-primary' : ''}`}
            >
              承载服务实例 ({hostInstances.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('tasks')}
              className={`btn btn-sm ${tab === 'tasks' ? 'btn-primary' : ''}`}
            >
              关联部署任务 ({hostDeployTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('monitoring')}
              className={`btn btn-sm ${tab === 'monitoring' ? 'btn-primary' : ''}`}
            >
              监控采集目标 ({monitoringTargets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('hardware')}
              className={`btn btn-sm ${tab === 'hardware' ? 'btn-primary' : ''}`}
            >
              组件与磁盘网卡明细
            </button>
          </div>

          {tab === 'monitoring' && (
            <div className="flex items-center gap-2">
              {host.monitoringStatus !== '采集中' && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={handleInstallObsAgent}
                >
                  <Plus size={12} />
                  <span>一键部署观测采集器</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setObservabilityFocus({
                    mode: 'host',
                    domain: host.domain === '待分配空闲机' ? '订单中心' : host.domain,
                    hostIp: host.ip,
                    serviceName: host.boundServices[0] || 'order-api',
                  });
                  onView('metrics');
                }}
              >
                <Activity size={12} />
                <span>打开指标曲线</span>
              </button>
            </div>
          )}
        </div>

        {tab === 'instances' && (
          <AppTable
            data={hostInstances}
            rowKey={(r) => r.id}
            emptyText="当前主机暂未挂载业务服务实例，可前往「安装部署 → 软件组件」下发制品。"
            columns={[
              {
                key: 'serviceName',
                title: '服务实例 / 应用',
                render: (r) => (
                  <div>
                    <strong className="mono text-[12.5px]">{r.serviceName}</strong>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {r.appName} · {r.carrier}
                    </div>
                  </div>
                ),
              },
              {
                key: 'endpoint',
                title: '监听端点',
                render: (r) => <span className="mono text-[12px]">{r.endpoint}</span>,
              },
              {
                key: 'version',
                title: '运行版本 / 基线',
                render: (r) => (
                  <span className="mono text-[12px]">
                    {r.version}{' '}
                    <span className="text-[var(--text-muted)]">
                      (基线 {r.baselineVersion})
                    </span>
                  </span>
                ),
              },
              {
                key: 'status',
                title: '健康状态',
                width: '120px',
                render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
              },
              {
                key: 'action',
                title: '操作',
                width: '140px',
                align: 'right',
                render: (r) => (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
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
                  </button>
                ),
              },
            ]}
          />
        )}

        {tab === 'tasks' && (
          <AppTable
            data={hostDeployTasks}
            rowKey={(r) => r.id}
            emptyText="当前主机暂无历史部署任务记录"
            columns={[
              {
                key: 'id',
                title: '任务单号 / 名称',
                render: (r) => (
                  <div>
                    <button
                      type="button"
                      className="mono font-semibold text-[var(--primary)] hover:underline"
                      onClick={() => {
                        setActiveDeployJobId(r.id);
                        onView('deployTaskDetail');
                      }}
                    >
                      #{r.id} · {r.name}
                    </button>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {r.template}
                    </div>
                  </div>
                ),
              },
              {
                key: 'service',
                title: '变更对象 / 版本',
                render: (r) => (
                  <span className="mono text-[12px]">
                    {r.service}: {r.fromVer} → <strong>{r.targetVer}</strong>
                  </span>
                ),
              },
              {
                key: 'strategy',
                title: '发布策略',
                render: (r) => <span className="text-[12px]">{r.strategy}</span>,
              },
              {
                key: 'status',
                title: '任务状态',
                width: '120px',
                render: (r) => (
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
                key: 'action',
                title: '操作',
                width: '120px',
                align: 'right',
                render: (r) => (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setActiveDeployJobId(r.id);
                      onView('deployTaskDetail');
                    }}
                  >
                    进入任务详情
                  </button>
                ),
              },
            ]}
          />
        )}

        {tab === 'monitoring' && (
          <AppTable
            data={monitoringTargets}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'exporter',
                title: '采集组件 (MonitoringTarget)',
                render: (r) => (
                  <span className="font-medium text-[12.5px]">{r.exporter}</span>
                ),
              },
              {
                key: 'endpoint',
                title: 'Scrape Endpoint',
                render: (r) => <span className="mono text-[12px]">{r.endpoint}</span>,
              },
              {
                key: 'jobName',
                title: 'Prometheus / Loki Job',
                render: (r) => <span className="mono text-[12px]">{r.jobName}</span>,
              },
              {
                key: 'status',
                title: '采集状态',
                width: '120px',
                render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
              },
              {
                key: 'probe',
                title: '探活',
                width: '120px',
                align: 'right',
                render: (r) => (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      updateHost(host.ip, { monitoringStatus: '采集中' });
                      onToast(
                        '监控目标探活正常 (HTTP 200)',
                        `${r.endpoint} 响应耗时 9ms，指标样本流正常`,
                      );
                    }}
                  >
                    立即探活
                  </button>
                ),
              },
            ]}
          />
        )}

        {tab === 'hardware' && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-[12.5px]">
            <div className="rounded border border-[var(--border)] p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <Cpu size={14} className="text-[var(--primary)]" />
                <span>已安装受管软件包 ({(host.installedComponents ?? []).length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(host.installedComponents ?? []).length === 0 ? (
                  <span className="text-[var(--text-muted)]">纯净裸机，尚未安装业务组件</span>
                ) : (
                  (host.installedComponents ?? []).map((pkg) => (
                    <span key={pkg} className="badge badge-info mono">
                      <CheckCircle2 size={11} />
                      <span>{pkg}</span>
                    </span>
                  ))
                )}
              </div>
            </div>
            <div className="rounded border border-[var(--border)] p-3 space-y-1.5 mono text-[12px]">
              <div className="font-sans font-semibold text-[12.5px]">文件系统与主网卡摘要</div>
              <div>eth0 · {host.ip}/24 · MTU 1500 · 10GbE Up</div>
              <div>
                / (xfs) · 80 GiB · 已用 28% | /data (xfs) · {host.diskGb - 80} GiB · 已用{' '}
                {host.diskPct}%
              </div>
            </div>
          </div>
        )}
      </div>

      <AppModal
        visible={terminalOpen}
        size="lg"
        title={`Web SSH 安全终端 · ${host.sshUser}@${host.ip}:${host.sshPort}`}
        subtitle={`托管凭据 ${host.credentialName} 免密注入（不暴露私钥/密码明文）`}
        onCancel={() => setTerminalOpen(false)}
      >
        <pre className="m-0 rounded bg-[#0b1220] p-4 font-mono text-[12px] leading-relaxed text-[#a7f3d0] overflow-x-auto">
{`Connected to ${host.name} (${host.ip}:${host.sshPort}) via Pantheon Bastion
HostKey ED25519 verified · Audit Session #TERM-${host.ip.replace(/\./g, '')}
[${host.sshUser}@${host.name} ~]$ uname -sr && uptime
${host.os} (${host.kernel})
 18:20:04 up 46 days,  7:14,  1 user,  load average: 0.42, 0.38, 0.35
[${host.sshUser}@${host.name} ~]$ df -h /data
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme1n1p1  ${host.diskGb - 80}G  ${Math.round(((host.diskGb - 80) * host.diskPct) / 100)}G  ${Math.round(((host.diskGb - 80) * (100 - host.diskPct)) / 100)}G  ${host.diskPct}% /data`}
        </pre>
      </AppModal>
    </PageContainer>
  );
};

export default CmdbHostDetail;
