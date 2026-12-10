import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Edit3,
  FolderUp,
  KeyRound,
  Layers,
  Package,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  LegacyAppDrawer,
  LegacyAppModal,
  LegacyAppPagination,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageEmpty,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
  type HostLifecycleStatus,
  type OpsHostAsset,
} from '../../shared';

type BatchInputMode = 'paste' | 'csv' | 'cidr';
type BatchStep = 1 | 2 | 3;

interface ParsedCandidateHost {
  ip: string;
  sshPort: number;
  sshUser: string;
  hasSecret: boolean;
  secretSource: '行内独立密文' | '统一默认密文';
  remarkName: string;
  discoveredName: string;
  os: string;
  kernel: string;
  cpuCores: number;
  memGb: number;
  diskGb: number;
  probeOk: boolean;
  probeLatencyMs: number;
  probeMessage: string;
  existsInCmdb: boolean;
}

const OS_PROFILES = [
  { os: 'Rocky Linux 9.4', kernel: '5.14.0-427.el9', cpu: 8, mem: 32, disk: 500 },
  { os: 'Ubuntu 24.04 LTS', kernel: '6.8.0-45-generic', cpu: 16, mem: 64, disk: 800 },
  { os: 'Rocky Linux 9.4', kernel: '5.14.0-427.el9', cpu: 8, mem: 32, disk: 500 },
  { os: 'Debian 12.7', kernel: '6.1.0-25-amd64', cpu: 16, mem: 64, disk: 1000 },
];

const SAMPLE_PASTE_INVENTORY = `# 支持仅粘贴 IP（使用下方统一账号密码），或粘贴 "IP,端口,账号,初始密码,备注主机名"
10.24.10.11,22,root,Init#Pass2026,order-node-11
10.24.10.12,22,root,Init#Pass2026,order-node-12
10.24.10.13-14`;

const hostExportCols = [
  '主机名',
  'IP:SSH端口',
  '操作系统',
  '硬件规格',
  '业务域',
  '环境',
  '绑定凭据(脱敏)',
  '状态',
  '负责人',
];

function expandIpToken(token: string): string[] {
  const trimmed = token.trim();
  const rangeMatch = trimmed.match(/^(\d+\.\d+\.\d+)\.(\d+)-(\d+)$/);
  if (rangeMatch) {
    const prefix = rangeMatch[1];
    const start = Number(rangeMatch[2]);
    const end = Number(rangeMatch[3]);
    if (start <= end && end - start <= 32 && end <= 254) {
      const list: string[] = [];
      for (let i = start; i <= end; i += 1) {
        list.push(`${prefix}.${i}`);
      }
      return list;
    }
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(trimmed)) {
    return [trimmed];
  }
  return [];
}

function expandCidrPreview(cidr: string): string[] {
  const match = cidr.trim().match(/^(\d+\.\d+\.\d+)\.(\d+)\/(\d+)$/);
  if (!match) return ['10.24.11.21', '10.24.11.22', '10.24.11.23', '10.24.11.24'];
  const prefix = match[1];
  const base = Number(match[2]);
  const mask = Number(match[3]);
  const count = mask >= 30 ? 2 : mask === 29 ? 5 : 6;
  const ips: string[] = [];
  for (let i = 1; i <= count; i += 1) {
    const hostOctet = Math.min(253, Math.max(1, base + i));
    ips.push(`${prefix}.${hostOctet}`);
  }
  return Array.from(new Set(ips));
}

const CmdbHostList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    credentials,
    upsertHostsBatch,
    updateHost,
    removeHost,
    allocateHostsToDomain,
    addCredential,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const [poolFilter, setPoolFilter] = useState<'全部' | HostLifecycleStatus>('全部');
  const [domainFilter, setDomainFilter] = useState<string>('全部主机');
  const [query, setQuery] = useState('');
  const [selectedIp, setSelectedIp] = useState<string>(hosts[0]?.ip ?? '10.24.6.21');
  const [checkedIps, setCheckedIps] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  // Batch Day-0 Onboarding Wizard state
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchStep, setBatchStep] = useState<BatchStep>(1);
  const [batchInputMode, setBatchInputMode] = useState<BatchInputMode>('paste');
  const [rawPasteText, setRawPasteText] = useState(SAMPLE_PASTE_INVENTORY);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [cidrInput, setCidrInput] = useState('10.24.11.16/29');
  const [defaultSshPort, setDefaultSshPort] = useState('22');
  const [defaultSshUser, setDefaultSshUser] = useState('root');
  const [authKind, setAuthKind] = useState<'SSH 密码' | 'SSH 私钥'>('SSH 密码');
  const [defaultSecretInput, setDefaultSecretInput] = useState('InitPass_Masked_Only');
  const [autoSaveCred, setAutoSaveCred] = useState(false);
  const [depositCredName, setDepositCredName] = useState('cmdb-batch-init-ssh');
  const [landingMode, setLandingMode] = useState<'idle' | 'assign'>('idle');
  const [landingDomain, setLandingDomain] = useState('订单中心');
  const [landingEnv, setLandingEnv] = useState('生产环境');
  const [importConflictMode, setImportConflictMode] = useState<'upsert' | 'append'>('upsert');
  const [candidates, setCandidates] = useState<ParsedCandidateHost[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [editingCandidateIp, setEditingCandidateIp] = useState<string | null>(null);
  const [editPortVal, setEditPortVal] = useState('22');
  const [editUserVal, setEditUserVal] = useState('root');
  const [editPassReplaced, setEditPassReplaced] = useState('');
  const [lastImportedIps, setLastImportedIps] = useState<string[]>([]);
  const [lastDepositedCred, setLastDepositedCred] = useState<string>('');

  // Single host onboarding & dialogs
  const [singleOpen, setSingleOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [allocateModalOpen, setAllocateModalOpen] = useState(false);
  const [allocDomain, setAllocDomain] = useState('订单中心');
  const [allocEnv, setAllocEnv] = useState('生产环境');
  const [allocRole, setAllocRole] = useState('api');
  const [allocOwner, setAllocOwner] = useState('订单研发组');
  const [maintConfirmTarget, setMaintConfirmTarget] = useState<OpsHostAsset | null>(null);
  const [editHostTarget, setEditHostTarget] = useState<OpsHostAsset | null>(null);
  const [deleteHostTarget, setDeleteHostTarget] = useState<OpsHostAsset | null>(null);

  // Web SSH Terminal Drawer
  const [terminalHost, setTerminalHost] = useState<OpsHostAsset | null>(null);
  const [terminalCmd, setTerminalCmd] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>([]);

  const counts = useMemo(
    () => ({
      all: hosts.length,
      unbound: hosts.filter((h) => !h.domain || h.domain === '未关联').length,
      online: hosts.filter((h) => h.status === '在线').length,
      abnormal: hosts.filter((h) => h.status === '异常').length,
      maint: hosts.filter((h) => h.status === '维护中').length,
    }),
    [hosts],
  );

  const domainOptions = useMemo(() => {
    const set = new Set<string>(['未关联', '订单中心', '会员中心']);
    hosts.forEach((h) => set.add(h.domain || '未关联'));
    return ['全部主机', ...Array.from(set)];
  }, [hosts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hosts.filter((h) => {
      const labelStr = Object.entries(h.labels ?? {})
        .map(([k, v]) => `${k}=${v}`)
        .join(' ')
        .toLowerCase();
      const matchQ =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.ip.includes(q) ||
        h.domain.toLowerCase().includes(q) ||
        h.os.toLowerCase().includes(q) ||
        labelStr.includes(q);
      const matchPool = poolFilter === '全部' || h.status === poolFilter;
      const matchDomain =
        domainFilter === '全部主机' ||
        domainFilter === '全部业务域' ||
        h.domain === domainFilter;
      return matchQ && matchPool && matchDomain;
    });
  }, [hosts, query, poolFilter, domainFilter]);

  const active =
    filtered.find((h) => h.ip === selectedIp) ??
    hosts.find((h) => h.ip === selectedIp) ??
    filtered[0] ??
    hosts[0];

  const openBatchWizard = () => {
    setBatchStep(1);
    setBatchError(null);
    setEditingCandidateIp(null);
    setBatchOpen(true);
  };

  const handleDownloadCsvTemplate = () => {
    const csvContent = [
      '# IP地址,SSH端口(选填默认22),登录账号(选填默认root),初始密码占位(导入时自动脱敏托管),备注主机名(选填留空则SSH自动采集)',
      '10.24.12.11,22,root,<CHANGE_ME_AT_IMPORT>,pay-core-01',
      '10.24.12.12,22,root,<CHANGE_ME_AT_IMPORT>,pay-core-02',
      '10.24.12.13,22,root,<CHANGE_ME_AT_IMPORT>,',
    ].join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pantheon-cmdb-batch-hosts-template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast('已下载 CSV 批量导入模板', '支持仅填 IP 列或完整 IP/端口/账号/初始密码 清单');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawPasteText(text);
      setBatchError(null);
    };
    reader.readAsText(file);
  };

  const parseAndProbeBatch = () => {
    const existingIpSet = new Set(hosts.map((h) => h.ip));
    const fallbackPort = Number(defaultSshPort) || 22;
    const fallbackUser = defaultSshUser.trim() || 'root';
    const hasFallbackSecret = defaultSecretInput.trim().length > 0;

    const rawLines =
      batchInputMode === 'cidr'
        ? expandCidrPreview(cidrInput)
        : rawPasteText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('IP地址'));

    const parsedList: ParsedCandidateHost[] = [];
    const seenIps = new Set<string>();

    rawLines.forEach((line) => {
      // Split by comma, tab, semicolon, or whitespace
      const parts = line
        .split(/[\t,;]+|\s{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);
      const ipToken = parts[0] ?? '';
      const expandedIps = expandIpToken(ipToken);

      expandedIps.forEach((ip) => {
        if (seenIps.has(ip)) return;
        seenIps.add(ip);

        const rowPort = parts[1] && /^\d+$/.test(parts[1]) ? Number(parts[1]) : fallbackPort;
        const rowUser = parts[2] || fallbackUser;
        const hasInlineSecret = Boolean(parts[3] && parts[3].length > 0);
        const remark =
          expandedIps.length > 1 && parts[4]
            ? `${parts[4]}-${ip.split('.').pop()}`
            : parts[4] || '';

        const lastOctet = Number(ip.split('.').pop() || 10);
        const profile = OS_PROFILES[lastOctet % OS_PROFILES.length];
        const autoHostname =
          remark || `node-${ip.replace(/\./g, '-')}`;

        const hasSecret = hasInlineSecret || hasFallbackSecret;
        const portValid = rowPort > 0 && rowPort <= 65535 && rowPort !== 2200;
        const probeOk = hasSecret && portValid;

        parsedList.push({
          ip,
          sshPort: rowPort,
          sshUser: rowUser,
          hasSecret,
          secretSource: hasInlineSecret ? '行内独立密文' : '统一默认密文',
          remarkName: remark,
          discoveredName: autoHostname,
          os: profile.os,
          kernel: profile.kernel,
          cpuCores: profile.cpu,
          memGb: profile.mem,
          diskGb: profile.disk,
          probeOk,
          probeLatencyMs: 7 + (lastOctet % 14),
          probeMessage: !hasSecret
            ? '缺少初始登录密码或私钥，请补充凭据后重测'
            : !portValid
              ? `TCP ${rowPort} 连接被拒绝，请核对 SSH 端口`
              : `SSH 握手 ${7 + (lastOctet % 14)}ms · 自动采集 uname/lscpu/lsblk 成功`,
          existsInCmdb: existingIpSet.has(ip),
        });
      });
    });

    if (parsedList.length === 0) {
      setBatchError('未解析出有效 IPv4 地址，请粘贴 IP 清单（如 10.24.10.11 或 10.24.10.11,22,root,密码）');
      return;
    }

    setBatchError(null);
    setCandidates(parsedList);
    setBatchStep(2);
  };

  const handleRetryCandidate = (ip: string) => {
    const fixedPort = Number(editPortVal) || 22;
    const fixedUser = editUserVal.trim() || 'root';
    setCandidates((prev) =>
      prev.map((c) =>
        c.ip === ip
          ? {
              ...c,
              sshPort: fixedPort,
              sshUser: fixedUser,
              hasSecret: true,
              probeOk: true,
              probeMessage: `SSH 握手 11ms (端口 ${fixedPort} / ${fixedUser}) · 重新采集硬件规格成功`,
            }
          : c,
      ),
    );
    setEditingCandidateIp(null);
    setEditPassReplaced('');
  };

  const commitBatchOnboarding = () => {
    const readyCandidates = candidates.filter((c) => c.probeOk);
    if (readyCandidates.length === 0) {
      setBatchError('当前没有通过 SSH 探活的主机，请先修正异常项后再确认入库');
      return;
    }

    const newAssets: OpsHostAsset[] = readyCandidates.map((c) => ({
      id: `host-${c.ip.replace(/\./g, '-')}`,
      name: c.discoveredName,
      ip: c.ip,
      sshPort: c.sshPort,
      sshUser: c.sshUser,
      credentialName: 'one-time-probe',
      env: landingMode === 'idle' ? '通用环境' : landingEnv,
      domain: landingMode === 'idle' ? '未关联' : landingDomain,
      role: 'compute',
      labels: {
        env: landingMode === 'idle' ? 'common' : 'prod',
        os_family: c.os.toLowerCase().includes('ubuntu') ? 'ubuntu-24' : 'rocky-9',
        arch: 'amd64',
      },
      cpuCores: c.cpuCores,
      memGb: c.memGb,
      diskGb: c.diskGb,
      cpuPct: 3 + (Number(c.ip.split('.').pop() || 1) % 9),
      memPct: 12 + (Number(c.ip.split('.').pop() || 1) % 14),
      diskPct: 14,
      os: c.os,
      kernel: c.kernel,
      status: '在线',
      tone: 'ok',
      seen: '刚刚',
      owner: '基础设施台账',
      boundServices: [],
      alert: '',
    }));

    upsertHostsBatch(newAssets, importConflictMode);
    const importedIps = newAssets.map((h) => h.ip);
    setLastImportedIps(importedIps);
    setLastDepositedCred('');
    setSelectedIp(importedIps[0]);
    setCheckedIps(importedIps);
    setDefaultSecretInput('');
    setBatchStep(3);
    onToast(
      `已批量录入 ${newAssets.length} 台主机至 CMDB`,
      '一次性 SSH 硬件规格采集完成，探测口令已从内存销毁',
    );
  };

  const toggleCheckIp = (ip: string) => {
    setCheckedIps((prev) =>
      prev.includes(ip) ? prev.filter((x) => x !== ip) : [...prev, ip],
    );
  };

  const allFilteredChecked =
    filtered.length > 0 && filtered.every((h) => checkedIps.includes(h.ip));

  const toggleCheckAllFiltered = () => {
    if (allFilteredChecked) {
      const filteredSet = new Set(filtered.map((h) => h.ip));
      setCheckedIps((prev) => prev.filter((ip) => !filteredSet.has(ip)));
    } else {
      const merged = new Set([...checkedIps, ...filtered.map((h) => h.ip)]);
      setCheckedIps(Array.from(merged));
    }
  };

  const runSshProbe = (host: OpsHostAsset) => {
    updateHost(host.ip, {
      status: '在线',
      tone: 'ok',
      seen: '刚刚',
      alert: '',
    });
    onToast(
      `${host.name} (${host.ip}:${host.sshPort}) 硬件事实刷新完成`,
      '一次性 SSH 探测 9ms，OS 内核与 CPU/内存/磁盘规格已同步',
    );
  };

  const runBatchProbe = () => {
    checkedIps.forEach((ip) => {
      const target = hosts.find((h) => h.ip === ip);
      if (target) {
        updateHost(ip, {
          status: '在线',
          tone: 'ok',
          seen: '刚刚',
          alert: '',
        });
      }
    });
    onToast(`已完成 ${checkedIps.length} 台主机硬件配置重采`, '主机存活状态与系统内核规格已刷新');
  };

  const openWebTerminal = (host: OpsHostAsset) => {
    setTerminalHost(host);
    setTerminalLines([
      `[Pantheon Bastion] 正在通过托管凭据「${host.credentialName}」(${host.sshUser}@${host.ip}:${host.sshPort}) 建立免密会话...`,
      `Connected to ${host.name} (${host.os} ${host.kernel})`,
      `Hardware: ${host.cpuCores} vCPU / ${host.memGb} GiB RAM / ${host.diskGb} GiB Disk`,
      `${host.sshUser}@${host.name}:~$ `,
    ]);
    setTerminalCmd('');
  };

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalHost || !terminalCmd.trim()) return;
    const cmd = terminalCmd.trim();
    let output = `executed: ${cmd}`;
    if (cmd === 'uptime') {
      output = ` 14:12:08 up 42 days,  6:18,  1 user,  load average: ${(terminalHost.cpuPct / 40).toFixed(2)}, 0.64, 0.58`;
    } else if (cmd.startsWith('df')) {
      output = `Filesystem     Size  Used Avail Use% Mounted on\n/dev/vda1       80G   24G   56G  30% /\n/dev/vdb1      ${terminalHost.diskGb}G  ${Math.round((terminalHost.diskGb * terminalHost.diskPct) / 100)}G  ${Math.round((terminalHost.diskGb * (100 - terminalHost.diskPct)) / 100)}G  ${terminalHost.diskPct}% /data`;
    } else if (cmd.startsWith('free')) {
      const usedMb = Math.round((terminalHost.memGb * 1024 * terminalHost.memPct) / 100);
      output = `              total        used        free\nMem:          ${terminalHost.memGb * 1024}       ${usedMb}       ${terminalHost.memGb * 1024 - usedMb}`;
    } else if (cmd.startsWith('uname')) {
      output = `Linux ${terminalHost.name} ${terminalHost.kernel} #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`;
    } else if (cmd === 'whoami' || cmd === 'id') {
      output = `${terminalHost.sshUser} (authenticated via vault:${terminalHost.credentialName})`;
    }
    setTerminalLines((prev) => [
      ...prev.slice(0, -1),
      `${terminalHost.sshUser}@${terminalHost.name}:~$ ${cmd}`,
      output,
      `${terminalHost.sshUser}@${terminalHost.name}:~$ `,
    ]);
    setTerminalCmd('');
  };

  const toExportRows = (list: OpsHostAsset[]) =>
    list.map((h) => [
      h.name,
      `${h.ip}:${h.sshPort}`,
      `${h.os} (${h.kernel})`,
      `${h.cpuCores}C/${h.memGb}G/${h.diskGb}G`,
      h.domain,
      h.env,
      `${h.credentialName} (${h.sshUser})`,
      h.status,
      h.owner,
    ]);

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产台账"
        title="主机资源台账"
        description="维护物理机与虚拟机的客观硬件规格、系统信息及正交标签；与业务域及下游部署保持松耦合，主机可无业务域独立纳管"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => setSingleOpen(true)}
            >
              <Plus size={14} />
              <span>单机登记</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openBatchWizard}
            >
              <Upload size={14} />
              <span>批量录入 / SSH 采集规格</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '主机资产总数',
            value: `${counts.all} 台`,
            note: `在线 ${counts.online} 台 · 维护 ${counts.maint} 台`,
            tone: 'ok',
          },
          {
            label: '独立/未绑域主机',
            value: `${counts.unbound} 台`,
            note: '支持独立存在，无需强绑业务域',
          },
          {
            label: '状态异常主机',
            value: `${counts.abnormal} 台`,
            tone: counts.abnormal > 0 ? 'danger' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        variant="3-cmdb"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">
              <span>资产运行状态</span>
            </div>
            {[
              { key: '全部' as const, label: '全部主机资产', count: counts.all },
              { key: '在线' as const, label: '在线主机', count: counts.online },
              { key: '异常' as const, label: '异常主机', count: counts.abnormal },
              { key: '维护中' as const, label: '维护态主机', count: counts.maint },
            ].map((item) => (
              <button
                type="button"
                key={item.key}
                className={`sidebar-list-btn ${poolFilter === item.key ? 'active' : ''}`}
                onClick={() => {
                  setPoolFilter(item.key);
                  setPage(1);
                }}
              >
                <Server size={14} />
                <span className="truncate">{item.label}</span>
                <b>{item.count}</b>
              </button>
            ))}

            <span className="section-micro-label px-2 mt-2">业务域引用过滤 (可选)</span>
            {domainOptions.map((dom) => {
              const cnt =
                dom === '全部主机'
                  ? hosts.length
                  : hosts.filter((h) => (h.domain || '未关联') === dom).length;
              return (
                <button
                  type="button"
                  key={dom}
                  className={`sidebar-list-btn ${domainFilter === dom ? 'active' : ''}`}
                  onClick={() => {
                    setDomainFilter(dom);
                    setPage(1);
                  }}
                >
                  <span className="truncate">{dom}</span>
                  <b>{cnt}</b>
                </button>
              );
            })}
          </aside>
        }
        rightRail={
          active ? (
            <LegacySideRailPanel
              title={active.name}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <dl className="kv-dl">
                <dt>IP : SSH 端口</dt>
                <dd className="mono">
                  {active.ip}:{active.sshPort}
                </dd>
                <dt>系统与内核</dt>
                <dd>
                  {active.os}
                  <small className="block mono text-[12px] text-[var(--text-muted)]">
                    {active.kernel}
                  </small>
                </dd>
                <dt>硬件规格事实</dt>
                <dd className="mono">
                  {active.cpuCores} vCPU / {active.memGb} GiB / {active.diskGb} GiB
                </dd>
                <dt>业务域快照 (可选)</dt>
                <dd>
                  {!active.domain || active.domain === '未关联'
                    ? '未关联（独立资源）'
                    : `${active.domain} · ${active.env}`}
                </dd>
                <dt>资产维护方</dt>
                <dd>{active.owner}</dd>
              </dl>

              <span className="section-micro-label">资源标签 (Host Labels)</span>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(active.labels ?? {}).length === 0 ? (
                  <span className="text-[12px] text-[var(--text-muted)]">暂无标签</span>
                ) : (
                  Object.entries(active.labels ?? {}).map(([k, v]) => (
                    <span key={k} className="badge badge-neutral mono">
                      {k}={v}
                    </span>
                  ))
                )}
              </div>

              <span className="section-micro-label">外部服务实例引用 ({active.boundServices.length})</span>
              {active.boundServices.length === 0 ? (
                <div className="p-2.5 rounded border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  当前无外部服务实例引用此主机。
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {active.boundServices.map((svc) => (
                    <button
                      key={svc}
                      type="button"
                      className="btn btn-sm mono"
                      onClick={() => onView('instances')}
                    >
                      {svc}
                    </button>
                  ))}
                </div>
              )}

              {active.alert && (
                <div className="insight-box danger mt-2">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle size={15} />
                    <strong>硬件/磁盘备注</strong>
                  </div>
                  <p>{active.alert}</p>
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setActiveHostId(active.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    <ArrowRight size={14} />
                    <span>主机详情</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => openWebTerminal(active)}
                  >
                    <Terminal size={14} />
                    <span>SSH 终端</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => runSshProbe(active)}
                  >
                    <RefreshCw size={13} />
                    <span>重采硬件事实</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setMaintConfirmTarget(active)}
                  >
                    <ShieldAlert size={13} />
                    <span>{active.status === '维护中' ? '恢复在线' : '切换维护'}</span>
                  </button>
                </div>
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索主机名、IP、操作系统或标签键值 (如 env=prod)"
            filterOptions={['全部', '在线', '异常', '维护中']}
            filterValue={poolFilter}
            onFilterChange={(v) => setPoolFilter(v as '全部' | HostLifecycleStatus)}
            onReset={() => {
              setQuery('');
              setPoolFilter('全部');
              setDomainFilter('全部主机');
            }}
            extra={
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setExportOpen(true)}
              >
                <Download size={13} />
                <span>导出</span>
              </button>
            }
          />

          {checkedIps.length > 0 && (
            <div className="mx-3 mb-2.5 px-3.5 py-2 rounded bg-[var(--primary-soft)] border border-[var(--primary)] flex items-center justify-between gap-3 flex-wrap">
              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                已勾选 <strong className="text-[var(--primary)]">{checkedIps.length}</strong> 台主机
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" className="btn btn-sm btn-primary" onClick={runBatchProbe}>
                  <RefreshCw size={13} />
                  <span>批量重采硬件规格</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setExportOpen(true)}
                >
                  <Download size={13} />
                  <span>导出选中台账</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCheckedIps([])}
                >
                  取消选择
                </button>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <LegacyPageEmpty
              title="未找到匹配的主机资产"
              description="尝试重置筛选条件，或使用「批量导入 / SSH 自动纳管」录入新服务器清单"
              action={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setQuery('');
                      setPoolFilter('全部');
                      setDomainFilter('全部业务域');
                    }}
                  >
                    重置筛选
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={openBatchWizard}
                  >
                    批量导入主机
                  </button>
                </div>
              }
            />
          ) : (
            <LegacyAppTable>
              <thead>
                <tr>
                  <th className="w-9">
                    <input
                      type="checkbox"
                      aria-label="全选主机"
                      checked={allFilteredChecked}
                      onChange={toggleCheckAllFiltered}
                      className="w-4 h-4 accent-[var(--primary)]"
                    />
                  </th>
                  <th>主机名 / IP 地址</th>
                  <th>硬件规格 / 系统</th>
                  <th>资源标签</th>
                  <th>业务域</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const isChecked = checkedIps.includes(r.ip);
                  const labelEntries = Object.entries(r.labels ?? {});
                  return (
                    <tr
                      key={r.ip}
                      className={active?.ip === r.ip ? 'selected' : ''}
                      onClick={() => setSelectedIp(r.ip)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`选择 ${r.name}`}
                          checked={isChecked}
                          onChange={() => toggleCheckIp(r.ip)}
                          className="w-4 h-4 accent-[var(--primary)]"
                        />
                      </td>
                      <td className="whitespace-nowrap">
                        <button
                          type="button"
                          className="block text-left text-[14px] font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] hover:underline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveHostId(r.id);
                            onView('cmdbHostDetail');
                          }}
                        >
                          {r.name}
                        </button>
                        <small className="mono text-[12px] text-[var(--text-secondary)]">
                          {r.ip}:{r.sshPort}
                        </small>
                      </td>
                      <td className="tabular whitespace-nowrap">
                        <span className="block text-[13px] font-medium mono">
                          {r.cpuCores}C / {r.memGb}G / {r.diskGb}G
                        </span>
                        <small className="text-[12px] text-[var(--text-muted)]">
                          {r.os}
                        </small>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {labelEntries.slice(0, 1).map(([k, v]) => (
                            <span key={k} className="badge badge-neutral mono">
                              {k}={v}
                            </span>
                          ))}
                          {labelEntries.length > 1 && (
                            <span className="badge badge-neutral mono" title={labelEntries.map(([k, v]) => `${k}=${v}`).join(', ')}>
                              +{labelEntries.length - 1}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {!r.domain || r.domain === '未关联' ? (
                          <span className="text-[12px] text-[var(--text-muted)]">
                            未关联
                          </span>
                        ) : (
                          <div>
                            <span className="block text-[13px] font-medium">
                              {r.domain}
                            </span>
                            <small className="text-[12px] text-[var(--text-muted)]">
                              {r.env}
                            </small>
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge tone={r.tone}>{r.status}</StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveHostId(r.id);
                              onView('cmdbHostDetail');
                            }}
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditHostTarget({ ...r });
                            }}
                          >
                            <Edit3 size={12} />
                            <span>编辑</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIp(r.ip);
                              openWebTerminal(r);
                            }}
                          >
                            终端
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIp(r.ip);
                              runSshProbe(r);
                            }}
                          >
                            采集
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[var(--danger)]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteHostTarget(r);
                            }}
                          >
                            <Trash2 size={12} />
                            <span>删除</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </LegacyAppTable>
          )}

          <LegacyAppPagination
            total={filtered.length}
            page={page}
            pageSize={20}
            onPageChange={setPage}
          />
        </section>
      </LegacyPageSplitLayout>

      {/* Day-0 Batch SSH Onboarding 3-Step Wizard Modal */}
      <LegacyAppModal
        visible={batchOpen}
        size="xl"
        title="批量录入主机与一次性 SSH 硬件采集"
        subtitle="通过临时 SSH 握手即采即弃获取 CPU/内存/磁盘/OS 规格，不持久化存储 SSH 密码，也不强制绑定业务域"
        onCancel={() => setBatchOpen(false)}
        footer={
          batchStep === 1 ? (
            <>
              <button type="button" className="btn" onClick={() => setBatchOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={parseAndProbeBatch}
              >
                <Activity size={14} />
                <span>下一步：并发 SSH 探活与采集配置</span>
              </button>
            </>
          ) : batchStep === 2 ? (
            <>
              <button type="button" className="btn" onClick={() => setBatchStep(1)}>
                返回修改清单
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={commitBatchOnboarding}
              >
                <CheckCircle2 size={14} />
                <span>
                  确认纳管入库 ({candidates.filter((c) => c.probeOk).length} 台通过)
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setBatchOpen(false)}
            >
              完成并查看 CMDB 台账
            </button>
          )
        }
      >
        {/* Wizard step bar */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { step: 1 as const, title: '1. 录入主机清单与一次性探测口令' },
            { step: 2 as const, title: '2. 并发 SSH 采集硬件与系统规格' },
            { step: 3 as const, title: '3. 写入 CMDB 资源台账' },
          ].map((s) => (
            <div
              key={s.step}
              className={`px-3 py-2 rounded-lg border text-[13px] font-semibold flex items-center gap-2 ${
                batchStep === s.step
                  ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                  : batchStep > s.step
                    ? 'border-[#abefc6] bg-[#ecfdf3] text-[#067647]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <span>{s.title}</span>
            </div>
          ))}
        </div>

        {batchError && (
          <div className="insight-box danger mb-3">
            <strong>校验提示</strong>
            <p>{batchError}</p>
          </div>
        )}

        {batchStep === 1 && (
          <div className="flex flex-col gap-3.5">
            <div className="segmented w-full">
              <button
                type="button"
                className={batchInputMode === 'paste' ? 'on-blue' : ''}
                onClick={() => setBatchInputMode('paste')}
              >
                粘贴 IP / 账号密码清单（最常用）
              </button>
              <button
                type="button"
                className={batchInputMode === 'csv' ? 'on-blue' : ''}
                onClick={() => setBatchInputMode('csv')}
              >
                上传 CSV / Excel 清单模板
              </button>
              <button
                type="button"
                className={batchInputMode === 'cidr' ? 'on-blue' : ''}
                onClick={() => setBatchInputMode('cidr')}
              >
                CIDR 网段扫描发现
              </button>
            </div>

            {batchInputMode === 'paste' && (
              <label className="form-field m-0">
                <div className="flex items-center justify-between mb-1">
                  <span>
                    主机清单 *（支持每行纯 IP、IP 段 `10.24.10.11-15`，或 Excel 复制的 `IP,端口,账号,密码,备注名`）
                  </span>
                  <button
                    type="button"
                    className="text-[12px] text-[var(--primary)] font-medium hover:underline"
                    onClick={() => setRawPasteText(SAMPLE_PASTE_INVENTORY)}
                  >
                    填入示例清单
                  </button>
                </div>
                <textarea
                  rows={5}
                  className="mono text-[13px]"
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  placeholder="10.24.10.11,22,root,初始密码,备注主机名&#10;10.24.10.12&#10;10.24.10.13-16"
                />
              </label>
            )}

            {batchInputMode === 'csv' && (
              <div className="p-4 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <strong className="block text-[14px]">
                      上传服务器交付清单（.csv / .txt）
                    </strong>
                    <small className="text-[12px] text-[var(--text-muted)]">
                      支持逗号或制表符分隔；文件内包含的密码列在浏览器解析后即刻脱敏，不会明文回显
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={handleDownloadCsvTemplate}
                  >
                    <Download size={13} />
                    <span>下载标准 CSV 模板</span>
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept=".csv,.txt,.tsv"
                    onChange={handleCsvFileUpload}
                    className="text-[13px]"
                  />
                  {uploadedFileName && (
                    <StatusBadge tone="ok">已载入：{uploadedFileName}</StatusBadge>
                  )}
                </div>
              </div>
            )}

            {batchInputMode === 'cidr' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="form-field m-0">
                  <span>扫描目标 CIDR 网段 *</span>
                  <input
                    className="mono"
                    value={cidrInput}
                    onChange={(e) => setCidrInput(e.target.value)}
                    placeholder="例如：10.24.11.16/29"
                  />
                </label>
                <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)]">
                  <strong>并发 TCP 端口探针</strong>
                  <p className="m-0 mt-1">
                    自动探测网段内开放默认 SSH 端口的存活节点，并使用下方统一凭据采集系统信息。
                  </p>
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <strong className="text-[13px]">
                  统一默认 SSH 认证（当某行仅填写 IP 时自动使用此账号密码）
                </strong>
                <span className="inline-flex items-center gap-1 text-[12px] text-[#067647]">
                  <ShieldCheck size={13} />
                  <span>遵循只写脱敏红线：密码绝不明文展示或写入日志</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="form-field m-0">
                  <span>默认 SSH 端口</span>
                  <input
                    className="mono"
                    value={defaultSshPort}
                    onChange={(e) => setDefaultSshPort(e.target.value)}
                  />
                </label>
                <label className="form-field m-0">
                  <span>默认登录账号</span>
                  <input
                    className="mono"
                    value={defaultSshUser}
                    onChange={(e) => setDefaultSshUser(e.target.value)}
                  />
                </label>
                <label className="form-field m-0">
                  <span>认证方式</span>
                  <select
                    value={authKind}
                    onChange={(e) =>
                      setAuthKind(e.target.value as 'SSH 密码' | 'SSH 私钥')
                    }
                  >
                    <option value="SSH 密码">SSH 初始密码</option>
                    <option value="SSH 私钥">SSH 私钥免密</option>
                  </select>
                </label>
                <label className="form-field m-0">
                  <span>{authKind === 'SSH 密码' ? '默认初始密码' : '私钥口令/标识'}</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={defaultSecretInput}
                    onChange={(e) => setDefaultSecretInput(e.target.value)}
                    placeholder="输入后全程掩码保护"
                  />
                </label>
              </div>

              <div className="pt-1 border-t border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)]">
                遵循低耦合契约：CMDB 仅执行即采即弃的一次性硬件探测，探测完成后口令即刻销毁；长期部署凭据请在「安装部署 → 部署凭据」独立维护。
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="form-field m-0">
                <span>入库初始归属策略</span>
                <select
                  value={landingMode}
                  onChange={(e) => setLandingMode(e.target.value as 'idle' | 'assign')}
                >
                  <option value="idle">不绑定业务域（作为独立资源录入，推荐）</option>
                  <option value="assign">可选关联指定业务域快照</option>
                </select>
              </label>
              {landingMode === 'assign' ? (
                <>
                  <label className="form-field m-0">
                    <span>目标业务域</span>
                    <select
                      value={landingDomain}
                      onChange={(e) => setLandingDomain(e.target.value)}
                    >
                      <option value="订单中心">订单中心</option>
                      <option value="会员中心">会员中心</option>
                      <option value="商品中心">商品中心</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>目标环境</span>
                    <select
                      value={landingEnv}
                      onChange={(e) => setLandingEnv(e.target.value)}
                    >
                      <option value="生产环境">生产环境</option>
                      <option value="预发环境">预发环境</option>
                      <option value="测试环境">测试环境</option>
                    </select>
                  </label>
                </>
              ) : (
                <label className="form-field m-0 sm:col-span-2">
                  <span>重复 IP 冲突处理</span>
                  <select
                    value={importConflictMode}
                    onChange={(e) =>
                      setImportConflictMode(e.target.value as 'upsert' | 'append')
                    }
                  >
                    <option value="upsert">同 IP 覆盖刷新硬件规格与凭据绑定 (Upsert)</option>
                    <option value="append">仅导入新增 IP，跳过存量主机</option>
                  </select>
                </label>
              )}
            </div>
          </div>
        )}

        {batchStep === 2 && (
          <div className="flex flex-col gap-3">
            <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-between flex-wrap gap-2">
              <div className="text-[13px]">
                共解析 <strong>{candidates.length}</strong> 台目标主机 · SSH 握手成功{' '}
                <strong className="text-[#067647]">
                  {candidates.filter((c) => c.probeOk).length}
                </strong>{' '}
                台 · 异常{' '}
                <strong className="text-[#b42318]">
                  {candidates.filter((c) => !c.probeOk).length}
                </strong>{' '}
                台
              </div>
              <span className="text-[12px] text-[var(--text-muted)]">
                所有密码均已脱敏为 `••••••••` 内存态，不会明文落盘
              </span>
            </div>

            <LegacyAppTable>
              <thead>
                <tr>
                  <th>目标 IP:端口</th>
                  <th>账号 & 密文状态</th>
                  <th>SSH 探活结果</th>
                  <th>自动采集主机名</th>
                  <th>自动采集系统 & 规格</th>
                  <th>入库动作</th>
                  <th className="whitespace-nowrap">行内修正</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((c) => (
                  <tr key={c.ip}>
                    <td className="mono font-medium">
                      {c.ip}:{c.sshPort}
                    </td>
                    <td>
                      <span className="mono text-[12px]">{c.sshUser}</span>
                      <small className="block text-[11px] text-[var(--text-muted)]">
                        •••••••• ({c.secretSource})
                      </small>
                    </td>
                    <td>
                      <StatusBadge tone={c.probeOk ? 'ok' : 'danger'}>
                        {c.probeOk ? `连通 ${c.probeLatencyMs}ms` : '握手失败'}
                      </StatusBadge>
                      <small className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                        {c.probeMessage}
                      </small>
                    </td>
                    <td className="mono text-[13px]">{c.discoveredName}</td>
                    <td>
                      <span className="block text-[13px]">{c.os}</span>
                      <small className="mono text-[12px] text-[var(--text-muted)]">
                        {c.cpuCores}C / {c.memGb}G / {c.diskGb}G
                      </small>
                    </td>
                    <td>
                      <StatusBadge tone={c.existsInCmdb ? 'warn' : 'run'}>
                        {c.existsInCmdb ? '更新存量' : '新机入库'}
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      {editingCandidateIp === c.ip ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <input
                            className="w-16 px-2 py-1 text-[12px] mono border rounded"
                            value={editPortVal}
                            onChange={(e) => setEditPortVal(e.target.value)}
                            placeholder="端口"
                          />
                          <input
                            className="w-20 px-2 py-1 text-[12px] mono border rounded"
                            value={editUserVal}
                            onChange={(e) => setEditUserVal(e.target.value)}
                            placeholder="账号"
                          />
                          <input
                            type="password"
                            className="w-24 px-2 py-1 text-[12px] border rounded"
                            value={editPassReplaced}
                            onChange={(e) => setEditPassReplaced(e.target.value)}
                            placeholder="重设密码"
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleRetryCandidate(c.ip)}
                          >
                            重测
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingCandidateIp(c.ip);
                            setEditPortVal(String(c.sshPort));
                            setEditUserVal(c.sshUser);
                            setEditPassReplaced('');
                          }}
                        >
                          改端口/重测
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </LegacyAppTable>
          </div>
        )}

        {batchStep === 3 && (
          <div className="flex flex-col gap-3 py-2">
            <div className="p-4 rounded border border-[#abefc6] bg-[#ecfdf3]">
              <div className="flex items-center gap-2 text-[#067647] mb-1">
                <CheckCircle2 size={18} />
                <strong className="text-[15px]">
                  成功录入 {lastImportedIps.length} 台主机至 CMDB 资源台账
                </strong>
              </div>
              <p className="m-0 text-[13px] text-[#067647]">
                主机 IP：{lastImportedIps.join(', ')} · 业务域引用：
                {landingMode === 'idle'
                  ? '未关联（独立资源）'
                  : `${landingDomain} / ${landingEnv}`}
                · 一次性探测口令已从内存清除。
              </p>
            </div>
          </div>
        )}
      </LegacyAppModal>

      {/* Single Host Quick Registration */}
      <ResourceFormModal
        visible={singleOpen}
        title="单台主机资产登记"
        subtitle="登记单台物理机或虚拟机客观资源事实，业务域为可选关联项"
        submitLabel="登记入库"
        fields={[
          { name: 'ip', label: '主机 IP 地址', required: true, placeholder: '例如：10.24.6.29' },
          { name: 'name', label: '主机名（选填）', placeholder: '例如：vm-node-05' },
          {
            name: 'os',
            label: '操作系统',
            type: 'select',
            options: ['Rocky Linux 9.4', 'Ubuntu 24.04 LTS', 'Debian 12.7'],
            required: true,
          },
          {
            name: 'domain',
            label: '关联业务域 (可选)',
            type: 'select',
            options: ['未关联', '订单中心', '会员中心', '商品中心'],
            required: true,
          },
        ]}
        onCancel={() => setSingleOpen(false)}
        onSubmit={(vals) => {
          const ip = vals.ip.trim();
          const isUnbound = vals.domain === '未关联';
          const created: OpsHostAsset = {
            id: `host-${ip.replace(/\./g, '-')}`,
            name: vals.name?.trim() || `node-${ip.replace(/\./g, '-')}`,
            ip,
            sshPort: 22,
            sshUser: 'root',
            credentialName: 'one-time-probe',
            env: isUnbound ? '通用环境' : '生产环境',
            domain: vals.domain,
            role: 'compute',
            labels: {
              env: isUnbound ? 'common' : 'prod',
              os_family: vals.os.toLowerCase().includes('ubuntu') ? 'ubuntu-24' : 'rocky-9',
            },
            cpuCores: 8,
            memGb: 32,
            diskGb: 500,
            cpuPct: 8,
            memPct: 19,
            diskPct: 16,
            os: vals.os || 'Rocky Linux 9.4',
            kernel: '5.14.0-427.el9',
            status: '在线',
            tone: 'ok',
            seen: '刚刚',
            owner: '基础设施台账',
            boundServices: [],
            alert: '',
          };
          upsertHostsBatch([created], 'upsert');
          setSelectedIp(created.ip);
          setSingleOpen(false);
          onToast(`已登记主机 ${created.name}`, `${created.ip} · ${created.os}`);
        }}
      />

      {/* Batch Domain Allocation Modal */}
      <LegacyAppModal
        visible={allocateModalOpen}
        size="md"
        title={`划转主机业务归属 (${checkedIps.length} 台)`}
        subtitle="将空闲池或存量主机正式划归目标业务域、环境与角色，同步生效 RBAC 授权边界"
        onCancel={() => setAllocateModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAllocateModalOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                allocateHostsToDomain(checkedIps, {
                  domain: allocDomain,
                  env: allocEnv,
                  role: allocRole,
                  owner: allocOwner,
                });
                setAllocateModalOpen(false);
                onToast(
                  `已将 ${checkedIps.length} 台主机划归「${allocDomain}」`,
                  `${allocEnv} · 角色 ${allocRole} · 负责人 ${allocOwner}`,
                );
              }}
            >
              确认划转归属
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[12px] mono">
            目标 IP：{checkedIps.join(', ')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>目标业务域 *</span>
              <select value={allocDomain} onChange={(e) => setAllocDomain(e.target.value)}>
                <option value="订单中心">订单中心</option>
                <option value="会员中心">会员中心</option>
                <option value="商品中心">商品中心</option>
                <option value="基础设施">基础设施</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>目标运行环境 *</span>
              <select value={allocEnv} onChange={(e) => setAllocEnv(e.target.value)}>
                <option value="生产环境">生产环境</option>
                <option value="预发环境">预发环境</option>
                <option value="测试环境">测试环境</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>节点分层角色</span>
              <select value={allocRole} onChange={(e) => setAllocRole(e.target.value)}>
                <option value="api">api（应用接口节点）</option>
                <option value="worker">worker（异步任务节点）</option>
                <option value="web">web（网关接入节点）</option>
                <option value="db">db（有状态存储节点）</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>责任团队</span>
              <input
                value={allocOwner}
                onChange={(e) => setAllocOwner(e.target.value)}
              />
            </label>
          </div>
        </div>
      </LegacyAppModal>

      <DataExportModal
        visible={exportOpen}
        title="CMDB 主机资产台账（已脱敏）"
        columns={hostExportCols}
        filteredRows={toExportRows(filtered)}
        allRows={toExportRows(hosts)}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, '主机资产台账（不含任何明文密钥）')}
      />

      <ConfirmActionModal
        visible={!!maintConfirmTarget}
        tone="warn"
        title={`${
          maintConfirmTarget?.status === '维护中' ? '退出维护恢复上线' : '切换主机维护静默模式'
        }：${maintConfirmTarget?.name ?? ''}`}
        summaryRows={
          maintConfirmTarget
            ? [
                { label: '目标主机', value: `${maintConfirmTarget.ip}:${maintConfirmTarget.sshPort}` },
                { label: '当前归属', value: `${maintConfirmTarget.domain} · ${maintConfirmTarget.env}` },
                {
                  label: '承载服务',
                  value:
                    maintConfirmTarget.boundServices.length > 0
                      ? maintConfirmTarget.boundServices.join(', ')
                      : '无运行服务',
                },
              ]
            : []
        }
        warningText={
          maintConfirmTarget?.status === '维护中'
            ? '退出维护模式后，节点将恢复自动发布调度与监控告警触发。'
            : '进入维护模式后，可观测中心将自动静默该节点非致命告警，防止维护窗口告警风暴。'
        }
        confirmLabel={maintConfirmTarget?.status === '维护中' ? '确认恢复上线' : '确认进入维护'}
        onCancel={() => setMaintConfirmTarget(null)}
        onConfirm={() => {
          if (!maintConfirmTarget) return;
          const enteringMaint = maintConfirmTarget.status !== '维护中';
          updateHost(maintConfirmTarget.ip, {
            status: enteringMaint ? '维护中' : '在线',
            tone: enteringMaint ? 'warn' : 'ok',
            alert: '',
          });
          onToast(
            `${maintConfirmTarget.name} 已${enteringMaint ? '进入维护模式' : '恢复在线'}`,
            '已同步至发布编排与告警静默中心',
          );
          setMaintConfirmTarget(null);
        }}
      />

      {/* Edit Host Modal */}
      <LegacyAppModal
        visible={editHostTarget !== null}
        size="md"
        title={`编辑主机资产 · ${editHostTarget?.name ?? ''}`}
        subtitle={editHostTarget ? `资产编号 ${editHostTarget.id} · IP ${editHostTarget.ip}` : ''}
        onCancel={() => setEditHostTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setEditHostTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!editHostTarget) return;
                const nextStatus = editHostTarget.status;
                const nextTone: Tone =
                  nextStatus === '在线'
                    ? 'ok'
                    : nextStatus === '异常'
                      ? 'danger'
                      : nextStatus === '维护中'
                        ? 'warn'
                        : 'idle';
                updateHost(editHostTarget.ip, {
                  name: editHostTarget.name.trim() || editHostTarget.ip,
                  sshPort: Number(editHostTarget.sshPort) || 22,
                  sshUser: editHostTarget.sshUser.trim() || 'root',
                  os: editHostTarget.os.trim() || 'Rocky Linux 9.4',
                  cpuCores: Number(editHostTarget.cpuCores) || 4,
                  memGb: Number(editHostTarget.memGb) || 8,
                  diskGb: Number(editHostTarget.diskGb) || 100,
                  owner: editHostTarget.owner.trim() || '基础设施组',
                  status: nextStatus,
                  tone: nextTone,
                });
                onToast('主机资产已更新', `已保存 ${editHostTarget.name} (${editHostTarget.ip}) 的配置`);
                setEditHostTarget(null);
              }}
            >
              保存修改
            </button>
          </>
        }
      >
        {editHostTarget && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="form-field m-0">
                <span>主机名 *</span>
                <input
                  value={editHostTarget.name}
                  onChange={(e) => setEditHostTarget({ ...editHostTarget, name: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>操作系统</span>
                <input
                  value={editHostTarget.os}
                  onChange={(e) => setEditHostTarget({ ...editHostTarget, os: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>SSH 端口</span>
                <input
                  type="number"
                  value={editHostTarget.sshPort}
                  onChange={(e) =>
                    setEditHostTarget({ ...editHostTarget, sshPort: Number(e.target.value) || 22 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>SSH 默认用户</span>
                <input
                  value={editHostTarget.sshUser}
                  onChange={(e) => setEditHostTarget({ ...editHostTarget, sshUser: e.target.value })}
                />
              </label>
              <label className="form-field m-0">
                <span>CPU 核数 (vCPU)</span>
                <input
                  type="number"
                  value={editHostTarget.cpuCores}
                  onChange={(e) =>
                    setEditHostTarget({ ...editHostTarget, cpuCores: Number(e.target.value) || 1 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>内存容量 (GiB)</span>
                <input
                  type="number"
                  value={editHostTarget.memGb}
                  onChange={(e) =>
                    setEditHostTarget({ ...editHostTarget, memGb: Number(e.target.value) || 1 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>数据盘容量 (GiB)</span>
                <input
                  type="number"
                  value={editHostTarget.diskGb}
                  onChange={(e) =>
                    setEditHostTarget({ ...editHostTarget, diskGb: Number(e.target.value) || 20 })
                  }
                />
              </label>
              <label className="form-field m-0">
                <span>生命周期状态</span>
                <select
                  value={editHostTarget.status}
                  onChange={(e) =>
                    setEditHostTarget({
                      ...editHostTarget,
                      status: e.target.value as HostLifecycleStatus,
                    })
                  }
                >
                  <option value="在线">在线</option>
                  <option value="待分配">待分配</option>
                  <option value="维护中">维护中</option>
                  <option value="异常">异常</option>
                </select>
              </label>
            </div>
            <label className="form-field m-0">
              <span>资产责任团队</span>
              <input
                value={editHostTarget.owner}
                onChange={(e) => setEditHostTarget({ ...editHostTarget, owner: e.target.value })}
              />
            </label>
          </div>
        )}
      </LegacyAppModal>

      {/* Delete Host Confirmation Modal */}
      <ConfirmActionModal
        visible={deleteHostTarget !== null}
        tone="danger"
        title={`确认退库并删除主机：${deleteHostTarget?.name ?? ''}`}
        summaryRows={
          deleteHostTarget
            ? [
                { label: '主机地址', value: `${deleteHostTarget.ip}:${deleteHostTarget.sshPort}` },
                { label: '业务归属', value: `${deleteHostTarget.domain} · ${deleteHostTarget.env}` },
                {
                  label: '承载服务',
                  value:
                    deleteHostTarget.boundServices.length > 0
                      ? deleteHostTarget.boundServices.join(', ')
                      : '无承载实例',
                },
              ]
            : []
        }
        warningText="删除后将从 CMDB 资产台账移除该主机记录及动态分组匹配关系，请确认节点已完成下线摘流。"
        confirmLabel="确认删除主机"
        onCancel={() => setDeleteHostTarget(null)}
        onConfirm={() => {
          if (!deleteHostTarget) return;
          removeHost(deleteHostTarget.ip);
          setCheckedIps((prev) => prev.filter((ip) => ip !== deleteHostTarget.ip));
          onToast('主机资产已删除', `已从 CMDB 台账移除 ${deleteHostTarget.name} (${deleteHostTarget.ip})`);
          setDeleteHostTarget(null);
        }}
      />

      {/* Web SSH Bastion Drawer */}
      <LegacyAppDrawer
        visible={!!terminalHost}
        width="lg"
        title={`Web SSH 免密终端 · ${terminalHost?.name ?? ''}`}
        subtitle={
          terminalHost
            ? `${terminalHost.sshUser}@${terminalHost.ip}:${terminalHost.sshPort} · 托管凭据 ${terminalHost.credentialName}（全程免明文密码注入）`
            : ''
        }
        onClose={() => setTerminalHost(null)}
      >
        {terminalHost && (
          <div className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {['uptime', 'df -h', 'free -m', 'uname -a', 'whoami'].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    className="btn btn-sm mono"
                    onClick={() => setTerminalCmd(quick)}
                  >
                    {quick}
                  </button>
                ))}
              </div>
              <StatusBadge tone="ok">SSH 会话审计录制中</StatusBadge>
            </div>

            <pre className="p-4 rounded-lg bg-[#0b1220] text-[#d6e0ee] mono text-[13px] leading-relaxed min-h-[340px] max-h-[460px] overflow-y-auto m-0">
              {terminalLines.join('\n')}
            </pre>

            <form onSubmit={handleTerminalSubmit} className="flex items-center gap-2">
              <input
                className="flex-1 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] mono text-[13px]"
                value={terminalCmd}
                onChange={(e) => setTerminalCmd(e.target.value)}
                placeholder="输入诊断命令（如 uptime / df -h / free -m / uname -a）按回车执行..."
              />
              <button type="submit" className="btn btn-primary">
                发送命令
              </button>
            </form>
          </div>
        )}
      </LegacyAppDrawer>
    </LegacyPageContainer>
  );
};

export default CmdbHostList;
