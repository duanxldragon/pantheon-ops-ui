import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Radio,
  Select,
  Space,
} from '@arco-design/web-react';
import {
  IconCheck,
  IconClockCircle,
  IconCodeSquare,
  IconDesktop,
  IconExclamationCircle,
  IconLock,
  IconPlayArrow,
  IconSafe,
} from '@arco-design/web-react/icon';
import { AppDrawer, PageContainer, PageEmpty } from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
} from '../../shared';

type AdhocMode = 'shell' | 'python' | 'ansible';

interface HostRunResult {
  ip: string;
  hostname: string;
  exitCode: number;
  durationMs: number;
  tone: Tone;
  stdout: string;
}

interface AdhocHistoryEntry {
  id: string;
  time: string;
  mode: AdhocMode;
  summary: string;
  targetsCount: number;
  credential: string;
  status: string;
  tone: Tone;
}

const SCRIPT_PRESETS: Array<{
  label: string;
  mode: AdhocMode;
  content: string;
  ansibleModule?: string;
  ansibleArgs?: string;
}> = [
  {
    label: '新机冷启动基线初始化',
    mode: 'shell',
    content: `#!/usr/bin/env bash
set -euo pipefail
echo "[1/3] Check chrony & timezone..."
timedatectl status | head -n 4 || true
echo "[2/3] Prepare standard deploy directories..."
mkdir -p /data/pantheon/{apps,logs,backup}
echo "[3/3] Verify ulimit & sysctl baseline..."
ulimit -n`,
  },
  {
    label: '负载与磁盘水位巡检',
    mode: 'shell',
    content: `#!/usr/bin/env bash
set -euo pipefail
echo "=== UPTIME & LOAD ==="
uptime
echo "=== DISK USAGE ==="
df -hT | grep -E "Filesystem|/data|/$"
echo "=== MEMORY (MB) ==="
free -m`,
  },
  {
    label: 'Ansible 批量连通性探测',
    mode: 'ansible',
    content: '# Ansible Ad-hoc Module Execution',
    ansibleModule: 'ping',
    ansibleArgs: '',
  },
  {
    label: '高危指令防火墙拦截演示',
    mode: 'shell',
    content: `#!/usr/bin/env bash
# 模拟触发高危正则拦截规则
rm -rf /data/archive/*
chmod -R 777 /etc/pantheon`,
  },
];

const HIGH_RISK_RULES: Array<{ pattern: RegExp; code: string; desc: string }> = [
  {
    pattern: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+\//i,
    code: 'SEC-CMD-001',
    desc: '检测到针对根路径或绝对目录的递归删除指令 (rm -rf /...)，禁止在快速通道直接下发',
  },
  {
    pattern: /\b(mkfs|fdisk|dd\s+if=)\b/i,
    code: 'SEC-CMD-002',
    desc: '检测到磁盘格式化或裸块写入指令 (mkfs / fdisk / dd)，已被安全策略阻断',
  },
  {
    pattern: /\b(shutdown|reboot|init\s+0|init\s+6)\b/i,
    code: 'SEC-CMD-003',
    desc: '检测到宿主机关机或重启指令，请走受控变更模板审批流执行',
  },
  {
    pattern: /\bchmod\s+(-R\s+)?777\s+\//i,
    code: 'SEC-CMD-004',
    desc: '检测到全局 777 宽泛赋权高危操作，违反主机基线合规策略',
  },
];

const AdhocExecutionPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, credentials, workflowTargetIps, setWorkflowTargetIps } =
    useOpsWorkflow();

  const [mode, setMode] = useState<AdhocMode>('shell');
  const [scriptText, setScriptText] = useState(SCRIPT_PRESETS[0].content);
  const [ansibleModule, setAnsibleModule] = useState('ping');
  const [ansibleArgs, setAnsibleArgs] = useState('');
  const [selectedCredName, setSelectedCredName] = useState(
    credentials[0]?.name ?? 'prod-deploy-key',
  );
  const [timeoutSec, setTimeoutSec] = useState('60');
  const [selectedIps, setSelectedIps] = useState<string[]>(() =>
    workflowTargetIps.length > 0
      ? workflowTargetIps
      : hosts.slice(0, 3).map((h) => h.ip),
  );
  const [domainQuickFilter, setDomainQuickFilter] = useState<string>('全部');
  const [resultFilter, setResultFilter] = useState<'all' | 'ok' | 'fail'>('all');
  const [historyOpen, setHistoryOpen] = useState(false);

  // Sync incoming workflowTargetIps from CMDB / HostBinding / Credentials
  useEffect(() => {
    if (workflowTargetIps.length > 0) {
      setSelectedIps(workflowTargetIps);
      const firstHost = hosts.find((h) => h.ip === workflowTargetIps[0]);
      if (firstHost?.credentialName) {
        setSelectedCredName(firstHost.credentialName);
      }
    }
  }, [workflowTargetIps, hosts]);

  const [results, setResults] = useState<HostRunResult[]>([
    {
      ip: '10.24.6.21',
      hostname: 'ops-prod-01',
      exitCode: 0,
      durationMs: 138,
      tone: 'ok',
      stdout: `=== UPTIME & LOAD ===\n 12:24:10 up 86 days,  4:12,  1 user,  load average: 0.82, 0.91, 0.88\n=== DISK USAGE ===\n/dev/vdb1      xfs   500G  218G  282G  44% /data`,
    },
    {
      ip: '10.24.6.22',
      hostname: 'ops-prod-02',
      exitCode: 1,
      durationMs: 245,
      tone: 'danger',
      stdout: `=== DISK USAGE ===\n/dev/vdb1      xfs   500G  465G   35G  93% /data\n[WARN] /data disk usage exceeded 90% threshold (exit 1)`,
    },
  ]);

  const [historyList, setHistoryList] = useState<AdhocHistoryEntry[]>([
    {
      id: 'ADH-904',
      time: '12:24:10',
      mode: 'shell',
      summary: '负载与磁盘水位巡检 (uptime / df -hT)',
      targetsCount: 3,
      credential: 'prod-deploy-key',
      status: '2 成功 · 1 告警退出',
      tone: 'warn',
    },
    {
      id: 'ADH-903',
      time: '11:42:05',
      mode: 'ansible',
      summary: 'ansible -m ping 批量探活',
      targetsCount: 4,
      credential: 'prod-deploy-key',
      status: '全部成功 (4/4)',
      tone: 'ok',
    },
  ]);

  const matchedRisks = useMemo(() => {
    const inspectSource =
      mode === 'ansible' ? `${ansibleModule} ${ansibleArgs}` : scriptText;
    return HIGH_RISK_RULES.filter((rule) => rule.pattern.test(inspectSource));
  }, [mode, scriptText, ansibleModule, ansibleArgs]);

  const visibleHostPool = useMemo(() => {
    if (domainQuickFilter === '全部') return hosts;
    return hosts.filter((h) => h.domain === domainQuickFilter);
  }, [hosts, domainQuickFilter]);

  const toggleHostIp = (ip: string) => {
    setSelectedIps((prev) =>
      prev.includes(ip) ? prev.filter((x) => x !== ip) : [...prev, ip],
    );
  };

  const handleRunAdhoc = () => {
    if (matchedRisks.length > 0) {
      onToast('高危指令已被安全策略阻断', matchedRisks[0].code);
      return;
    }
    if (selectedIps.length === 0) {
      onToast('请至少选择 1 台 CMDB 目标主机', '可勾选刚导入的空闲机或业务域主机');
      return;
    }

    const selectedHosts = hosts.filter((h) => selectedIps.includes(h.ip));
    const nextResults: HostRunResult[] = selectedHosts.map((host, idx) => {
      const isAnsiblePing = mode === 'ansible' && ansibleModule === 'ping';
      const healthy = host.status !== '异常';
      const exitCode = healthy || isAnsiblePing ? 0 : 1;
      const stdout = isAnsiblePing
        ? `${host.name} (${host.ip}) | SUCCESS => {\n    "changed": false,\n    "ping": "pong",\n    "os": "${host.os}"\n}`
        : mode === 'ansible'
          ? `${host.name} (${host.ip}) | CHANGED | rc=0 >>\n${ansibleArgs || 'module executed cleanly'}`
          : `[${host.name} ${host.ip}:${host.sshPort}] (${mode.toUpperCase()} via vault:${selectedCredName})\n` +
            (healthy
              ? `ok: baseline check passed on ${host.os} (${host.cpuCores}C/${host.memGb}G) in ${96 + idx * 17}ms.\n/data/pantheon/{apps,logs,backup} ready, ulimit -n = 65535.`
              : `warn: /data disk watermark at ${host.diskPct}% (> 90% threshold, rc=1).`);

      return {
        ip: host.ip,
        hostname: host.name,
        exitCode,
        durationMs: 96 + idx * 21,
        tone: exitCode === 0 ? 'ok' : 'danger',
        stdout,
      };
    });

    setResults(nextResults);
    setResultFilter('all');

    const failCount = nextResults.filter((r) => r.exitCode !== 0).length;
    const entry: AdhocHistoryEntry = {
      id: `ADH-${905 + historyList.length}`,
      time: '刚刚',
      mode,
      summary:
        mode === 'ansible'
          ? `ansible -m ${ansibleModule} ${ansibleArgs}`
          : scriptText.split('\n').find((l) => l.trim() && !l.startsWith('#')) ??
            '自定义脚本',
      targetsCount: selectedHosts.length,
      credential: selectedCredName,
      status:
        failCount > 0
          ? `${selectedHosts.length - failCount} 成功 · ${failCount} 异常`
          : `全部成功 (${selectedHosts.length}/${selectedHosts.length})`,
      tone: failCount > 0 ? 'warn' : 'ok',
    };
    setHistoryList((prev) => [entry, ...prev]);

    onToast(
      `快速执行已完成 (${entry.id})`,
      `目标 ${selectedHosts.length} 台 CMDB 主机 · 凭据 ${selectedCredName} · ${entry.status}`,
    );
  };

  const visibleResults = results.filter((r) => {
    if (resultFilter === 'ok') return r.exitCode === 0;
    if (resultFilter === 'fail') return r.exitCode !== 0;
    return true;
  });

  const okCount = results.filter((r) => r.exitCode === 0).length;
  const failCount = results.filter((r) => r.exitCode !== 0).length;

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="安装部署 / 快速命令执行（联动 CMDB 主机池与托管凭据）"
        title="快速脚本与 Ansible 模块执行"
        description="实时读取 CMDB 受管主机与加密托管凭据库：支持对新批量导入的裸机跑初始化基线、并发巡检以及高危指令正则阻断"
        extra={
          <Space wrap>
            <Button icon={<IconClockCircle />} onClick={() => setHistoryOpen(true)}>
              执行审计历史 ({historyList.length})
            </Button>
            <Button onClick={() => onView('template')}>沉淀为 DAG 模板</Button>
            <Button
              type="primary"
              icon={<IconPlayArrow />}
              disabled={matchedRisks.length > 0 || selectedIps.length === 0}
              onClick={handleRunAdhoc}
            >
              立即并发执行 ({selectedIps.length} 台)
            </Button>
          </Space>
        }
      />

      {workflowTargetIps.length > 0 ? (
        <Alert
          className="mb-4"
          type="info"
          content={
            <span>
              <span className="font-medium">
                已从上游模块带入 {workflowTargetIps.length} 台目标主机：
              </span>
              <span className="mono ml-2 text-caption">{workflowTargetIps.join(', ')}</span>
              <span className="ml-2 text-caption text-[var(--text-secondary)]">
                （已自动匹配绑定凭据 `{selectedCredName}`）
              </span>
            </span>
          }
          action={
            <Button size="small" onClick={() => setWorkflowTargetIps([])}>
              清除上游带入标记
            </Button>
          }
        />
      ) : null}

      <MetricCardGrid
        items={[
          {
            label: '已选 CMDB 主机',
            value: `${selectedIps.length} 台`,
            note: `CMDB 实时可选 ${hosts.length} 台受管主机`,
          },
          {
            label: '最近批次成功率',
            value: `${okCount} / ${results.length}`,
            note: failCount > 0 ? `${failCount} 台返回非零退出码` : '全部节点 exit 0',
            tone: failCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '高危命令防火墙',
            value: matchedRisks.length > 0 ? `拦截 ${matchedRisks.length} 项` : '合规放行',
            note: '实时扫描 rm -rf / mkfs / 777 等规则',
            tone: matchedRisks.length > 0 ? 'danger' : 'ok',
          },
          {
            label: '当前托管执行凭据',
            value: selectedCredName,
            note: `超时保护 ${timeoutSec}s · 免回显安全注入`,
          },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="page-panel xl:col-span-6">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-medium text-body">1. 从 CMDB 选择目标主机与托管凭据</span>
              <Space size={6} wrap>
                <Radio.Group
                  type="button"
                  size="small"
                  value={domainQuickFilter}
                  onChange={(val) => setDomainQuickFilter(String(val))}
                  options={['全部', '未关联', '订单中心', '会员中心']}
                />
                <Button
                  size="small"
                  onClick={() => setSelectedIps(visibleHostPool.map((h) => h.ip))}
                >
                  全选当前池 ({visibleHostPool.length})
                </Button>
              </Space>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[220px] overflow-y-auto pr-1">
              {visibleHostPool.map((h) => {
                const checked = selectedIps.includes(h.ip);
                return (
                  <div
                    key={h.ip}
                    onClick={() => toggleHostIp(h.ip)}
                    className={`p-2.5 rounded-[var(--radius-lg)] border flex items-center gap-2.5 cursor-pointer select-none ${
                      checked
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-muted)]'
                        : 'border-[var(--panel-border)] bg-[var(--panel-bg)]'
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleHostIp(h.ip)}
                    />
                    <IconDesktop className="text-[var(--brand-primary)] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="block font-medium text-body-sm mono truncate">
                        {h.name}
                      </span>
                      <span className="block text-caption mono text-[var(--text-tertiary)] truncate">
                        {h.ip}:{h.sshPort} · {h.domain}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <Form layout="vertical">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                <Form.Item
                  className="!mb-0"
                  label={
                    <span className="inline-flex items-center justify-between w-full gap-3">
                      <span>选择执行托管凭据</span>
                      <Button
                        type="text"
                        size="mini"
                        icon={<IconLock />}
                        onClick={() => onView('credentials')}
                      >
                        管理凭据
                      </Button>
                    </span>
                  }
                >
                  <Select
                    value={selectedCredName}
                    onChange={setSelectedCredName}
                    options={credentials.map((c) => ({
                      label: `${c.name} (${c.kind} · ${c.username})`,
                      value: c.name,
                    }))}
                  />
                </Form.Item>
                <Form.Item className="!mb-0" label="单机执行超时阈值">
                  <Select
                    value={timeoutSec}
                    onChange={setTimeoutSec}
                    options={[
                      { label: '30 秒（快速探活）', value: '30' },
                      { label: '60 秒（标准巡检/基线）', value: '60' },
                      { label: '300 秒（长耗时采集）', value: '300' },
                    ]}
                  />
                </Form.Item>
              </div>
            </Form>

            <div className="border-t border-[var(--panel-border)] pt-3">
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                <span className="font-medium text-body">2. 编写命令或选择常用预设</span>
                <Space size={6} wrap>
                  {SCRIPT_PRESETS.map((preset) => (
                    <Button
                      size="small"
                      key={preset.label}
                      onClick={() => {
                        setMode(preset.mode);
                        setScriptText(preset.content);
                        if (preset.ansibleModule) setAnsibleModule(preset.ansibleModule);
                        if (preset.ansibleArgs !== undefined) setAnsibleArgs(preset.ansibleArgs);
                      }}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </Space>
              </div>

              <div className="mb-3">
                <Radio.Group
                  type="button"
                  value={mode}
                  onChange={(val) => {
                    const nextMode = val as AdhocMode;
                    setMode(nextMode);
                    if (nextMode === 'python' && scriptText.startsWith('#!/usr/bin/env bash')) {
                      setScriptText(
                        `#!/usr/bin/env python3\nimport platform, os\nprint("Node:", platform.node(), "Load:", os.getloadavg())`,
                      );
                    }
                  }}
                  options={[
                    { label: 'Shell (Bash)', value: 'shell' },
                    { label: 'Python 3', value: 'python' },
                    { label: 'Ansible Ad-hoc 模块', value: 'ansible' },
                  ]}
                />
              </div>

              {mode === 'ansible' ? (
                <Form layout="vertical">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                    <Form.Item className="!mb-0" label="Ansible 模块 (-m)">
                      <Select
                        value={ansibleModule}
                        onChange={setAnsibleModule}
                        options={[
                          { label: 'ping（SSH 握手与 Python 探活）', value: 'ping' },
                          { label: 'command（无管道安全命令）', value: 'command' },
                          { label: 'shell（带环境变量与管道命令）', value: 'shell' },
                          { label: 'systemd（服务状态核验）', value: 'systemd' },
                          { label: 'setup（采集主机 Facts 资产）', value: 'setup' },
                        ]}
                      />
                    </Form.Item>
                    <Form.Item className="!mb-0" label="模块参数 (-a)">
                      <Input
                        className="mono"
                        value={ansibleArgs}
                        onChange={setAnsibleArgs}
                        placeholder={
                          ansibleModule === 'ping'
                            ? '无需额外参数'
                            : '例如：name=order-service state=started'
                        }
                      />
                    </Form.Item>
                  </div>
                </Form>
              ) : (
                <Input.TextArea
                  className="mono text-body-sm"
                  autoSize={{ minRows: 8, maxRows: 14 }}
                  value={scriptText}
                  onChange={setScriptText}
                  aria-label="脚本编辑器"
                />
              )}

              {matchedRisks.length > 0 ? (
                <Alert
                  className="mt-3"
                  type="error"
                  title={`高危命令防火墙已阻断下发 (${matchedRisks[0].code})`}
                  content={matchedRisks[0].desc}
                />
              ) : (
                <div className="mt-3 flex items-center justify-between text-caption text-[var(--text-tertiary)]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--color-success)]">
                    <IconSafe />
                    <span>高危正则预检通过，无破坏性命令特征</span>
                  </span>
                  <Button
                    type="primary"
                    size="small"
                    icon={<IconPlayArrow />}
                    disabled={selectedIps.length === 0}
                    onClick={handleRunAdhoc}
                  >
                    执行脚本
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card
          className="page-panel xl:col-span-6"
          title={
            <div>
              <div className="font-medium">多主机并发终端回显 (Stdout / Stderr)</div>
              <div className="text-caption font-normal text-[var(--text-tertiary)]">
                按主机隔离展示返回码与耗时，便于横向对比配置漂移
              </div>
            </div>
          }
          extra={
            <Radio.Group
              type="button"
              size="small"
              value={resultFilter}
              onChange={(val) => setResultFilter(val as 'all' | 'ok' | 'fail')}
              options={[
                { label: `全部 (${results.length})`, value: 'all' },
                { label: `成功 (${okCount})`, value: 'ok' },
                { label: `非零退出 (${failCount})`, value: 'fail' },
              ]}
            />
          }
        >
          {visibleResults.length === 0 ? (
            <PageEmpty description="当前筛选条件下暂无终端回显" />
          ) : (
            <div className="flex flex-col gap-3 overflow-y-auto max-h-[660px]">
              {visibleResults.map((res) => (
                <div
                  key={res.ip}
                  className="rounded-[var(--radius-lg)] border border-[var(--panel-border)] overflow-hidden"
                >
                  <div className="px-3 py-2 bg-[var(--panel-muted)] border-b border-[var(--panel-border)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <IconCodeSquare className="text-[var(--brand-primary)]" />
                      <span className="font-medium mono text-body-sm">{res.hostname}</span>
                      <span className="mono text-caption text-[var(--text-tertiary)]">{res.ip}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular text-caption text-[var(--text-tertiary)]">
                        {res.durationMs}ms
                      </span>
                      <StatusBadge tone={res.tone}>
                        {res.exitCode === 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <IconCheck /> exit 0
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <IconExclamationCircle /> exit {res.exitCode}
                          </span>
                        )}
                      </StatusBadge>
                    </div>
                  </div>
                  <pre className="p-3.5 bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] mono text-caption leading-relaxed overflow-x-auto m-0">
                    {res.stdout}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <AppDrawer
        visible={historyOpen}
        size="sm"
        title="快速命令执行审计记录"
        onCancel={() => setHistoryOpen(false)}
        footer={
          <Button onClick={() => setHistoryOpen(false)}>关闭</Button>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="text-caption text-[var(--text-secondary)] mb-1">
            所有 Ad-hoc 快速脚本与模块下发均绑定操作员身份与主机清单留痕
          </div>
          {historyList.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)]"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium mono text-body-sm text-[var(--brand-primary)]">
                  {item.id}
                </span>
                <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
              </div>
              <div className="mono text-caption text-[var(--text-primary)] mb-1">
                [{item.mode.toUpperCase()}] {item.summary}
              </div>
              <span className="text-caption text-[var(--text-tertiary)]">
                {item.time} · 目标 {item.targetsCount} 台 · 凭据 {item.credential}
              </span>
            </div>
          ))}
        </div>
      </AppDrawer>
    </PageContainer>
  );
};

export default AdhocExecutionPage;
