import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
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
  Upload,
} from 'lucide-react';
import {
  AppDrawer,
  AppModal,
  AppPagination,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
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
    allocateHostsToDomain,
    addCredential,
    setActiveHostId,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const [poolFilter, setPoolFilter] = useState<'全部' | HostLifecycleStatus>('全部');
  const [domainFilter, setDomainFilter] = useState<string>('全部业务域');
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
  const [autoSaveCred, setAutoSaveCred] = useState(true);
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

  // Web SSH Terminal Drawer
  const [terminalHost, setTerminalHost] = useState<OpsHostAsset | null>(null);
  const [terminalCmd, setTerminalCmd] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>([]);

  const counts = useMemo(
    () => ({
      all: hosts.length,
      idle: hosts.filter((h) => h.status === '待分配').length,
      online: hosts.filter((h) => h.status === '在线').length,
      abnormal: hosts.filter((h) => h.status === '异常').length,
      maint: hosts.filter((h) => h.status === '维护中').length,
    }),
    [hosts],
  );

  const domainOptions = useMemo(() => {
    const set = new Set<string>(['订单中心', '会员中心', '待分配空闲机']);
    hosts.forEach((h) => set.add(h.domain));
    return ['全部业务域', ...Array.from(set)];
  }, [hosts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hosts.filter((h) => {
      const matchQ =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.ip.includes(q) ||
        h.domain.toLowerCase().includes(q) ||
        h.os.toLowerCase().includes(q) ||
        h.credentialName.toLowerCase().includes(q);
      const matchPool = poolFilter === '全部' || h.status === poolFilter;
      const matchDomain = domainFilter === '全部业务域' || h.domain === domainFilter;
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

    const credName = autoSaveCred
      ? depositCredName.trim() || `cmdb-batch-ssh-${Date.now().toString().slice(-4)}`
      : 'manual-temp-session';

    if (autoSaveCred) {
      addCredential({
        name: credName,
        kind: authKind,
        username: readyCandidates[0]?.sshUser || defaultSshUser || 'root',
        scope:
          landingMode === 'idle'
            ? '资源池新交付主机（初始纳管）'
            : `${landingDomain} / ${landingEnv}`,
        source: 'CMDB 批量纳管沉淀',
        lastVerified: '刚刚（批量 SSH 握手通过）',
        expiresDays: 90,
        status: '可用',
        tone: 'ok',
      });
    }

    const newAssets: OpsHostAsset[] = readyCandidates.map((c) => ({
      id: `host-${c.ip.replace(/\./g, '-')}`,
      name: c.discoveredName,
      ip: c.ip,
      sshPort: c.sshPort,
      sshUser: c.sshUser,
      credentialName: credName,
      env: landingMode === 'idle' ? '未分配资源池' : landingEnv,
      domain: landingMode === 'idle' ? '待分配空闲机' : landingDomain,
      role: landingMode === 'idle' ? 'unassigned' : 'app',
      cpuCores: c.cpuCores,
      memGb: c.memGb,
      diskGb: c.diskGb,
      cpuPct: 3 + (Number(c.ip.split('.').pop() || 1) % 9),
      memPct: 12 + (Number(c.ip.split('.').pop() || 1) % 14),
      diskPct: 14,
      os: c.os,
      kernel: c.kernel,
      status: landingMode === 'idle' ? '待分配' : '在线',
      tone: landingMode === 'idle' ? 'warn' : 'ok',
      seen: '刚刚',
      owner: landingMode === 'idle' ? '资源池管理员' : '应用运维组',
      boundServices: [],
      alert: '',
    }));

    upsertHostsBatch(newAssets, importConflictMode);
    const importedIps = newAssets.map((h) => h.ip);
    setLastImportedIps(importedIps);
    setLastDepositedCred(credName);
    setSelectedIp(importedIps[0]);
    setCheckedIps(importedIps);
    // Clear raw password input buffer after encrypted deposit
    setDefaultSecretInput('');
    setBatchStep(3);
    onToast(
      `已批量纳管 ${newAssets.length} 台主机`,
      autoSaveCred
        ? `硬件配置已自动采集 · 初始凭据已加密沉淀为「${credName}」`
        : '硬件配置已自动采集入库',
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
      status: host.domain === '待分配空闲机' ? '待分配' : '在线',
      tone: host.domain === '待分配空闲机' ? 'warn' : 'ok',
      seen: '刚刚',
      alert: '',
    });
    onToast(
      `${host.name} (${host.ip}:${host.sshPort}) 探活通过`,
      `使用托管凭据 ${host.credentialName} (${host.sshUser}) 握手 9ms，硬件 Facts 已同步`,
    );
  };

  const runBatchProbe = () => {
    checkedIps.forEach((ip) => {
      const target = hosts.find((h) => h.ip === ip);
      if (target) {
        updateHost(ip, {
          status: target.domain === '待分配空闲机' ? '待分配' : '在线',
          tone: target.domain === '待分配空闲机' ? 'warn' : 'ok',
          seen: '刚刚',
          alert: '',
        });
      }
    });
    onToast(`已完成 ${checkedIps.length} 台主机并发 SSH 探活`, '主机存活状态与系统内核规格已刷新');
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
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产台账（Day-0 纳管起点）"
        title="主机资源纳管与生命周期"
        description="支持裸机清单（IP + 账号密码 / CSV / 网段）并发 SSH 免 Agent 冷启动批量导入，自动采集 CPU/内存/OS 规格并沉淀托管凭据，向业务域、部署与巡检顺滑流转"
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
              className="btn"
              onClick={() => onView('ownership')}
            >
              <Layers size={14} />
              <span>空闲机划转 ({counts.idle})</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openBatchWizard}
            >
              <Upload size={14} />
              <span>批量导入 / SSH 自动纳管</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        items={[
          {
            label: '受管主机总数',
            value: `${counts.all} 台`,
            note: `生产及业务在线 ${counts.online} 台`,
            tone: 'ok',
          },
          {
            label: '待分配空闲机池',
            value: `${counts.idle} 台`,
            note: '新导入主机默认进空闲池待业务认领',
            tone: counts.idle > 0 ? 'warn' : 'ok',
          },
          {
            label: '采集 / 水位异常',
            value: `${counts.abnormal} 台`,
            note: '支持一键 SSH 重探活或 Web 终端排查',
            tone: counts.abnormal > 0 ? 'danger' : 'ok',
          },
          {
            label: '已沉淀部署凭据',
            value: `${credentials.length} 组`,
            note: '密码全程脱敏托管，供快速命令与部署复用',
          },
        ]}
      />

      <PageSplitLayout
        variant="3-cmdb"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">
              <span>生命周期资源池</span>
            </div>
            {[
              { key: '全部' as const, label: '全部受管主机', count: counts.all },
              { key: '待分配' as const, label: '待分配空闲机池', count: counts.idle },
              { key: '在线' as const, label: '业务在线主机', count: counts.online },
              { key: '异常' as const, label: '异常 / 告警主机', count: counts.abnormal },
              { key: '维护中' as const, label: '维护静默主机', count: counts.maint },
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

            <span className="section-micro-label px-2 mt-2">按业务域过滤</span>
            {domainOptions.map((dom) => {
              const cnt =
                dom === '全部业务域'
                  ? hosts.length
                  : hosts.filter((h) => h.domain === dom).length;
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
            <SideRailPanel
              title={active.name}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <dl className="kv-dl">
                <dt>SSH 地址</dt>
                <dd className="mono">
                  {active.ip}:{active.sshPort}
                </dd>
                <dt>系统与内核</dt>
                <dd>
                  {active.os}
                  <small className="block mono text-[11.5px] text-[var(--text-muted)]">
                    {active.kernel}
                  </small>
                </dd>
                <dt>自动采集规格</dt>
                <dd className="mono">
                  {active.cpuCores} vCPU / {active.memGb} GiB / {active.diskGb} GiB
                </dd>
                <dt>业务归属 / 批次</dt>
                <dd>
                  {active.domain} · {active.env}
                  <small className="block text-[11.5px] text-[var(--text-muted)]">
                    {active.batchGroup ?? '未分批'} · 监控：{active.monitoringStatus ?? '未装采集器'}
                  </small>
                </dd>
                <dt>绑定托管凭据</dt>
                <dd>
                  <button
                    type="button"
                    className="text-[var(--primary)] font-medium hover:underline inline-flex items-center gap-1 mono text-[12px]"
                    onClick={() => onView('credentials')}
                  >
                    <KeyRound size={12} />
                    <span>
                      {active.credentialName} ({active.sshUser})
                    </span>
                  </button>
                </dd>
                <dt>责任团队</dt>
                <dd>{active.owner}</dd>
              </dl>

              <span className="section-micro-label">实时资源水位</span>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'CPU', val: active.cpuPct },
                  { label: '内存', val: active.memPct },
                  { label: '数据盘', val: active.diskPct },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)]"
                  >
                    <small className="block text-[11px] text-[var(--text-muted)]">{m.label}</small>
                    <strong
                      className={`text-[14px] mono ${
                        m.val >= 85 ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {m.val}%
                    </strong>
                  </div>
                ))}
              </div>

              <span className="section-micro-label">承载服务实例 ({active.boundServices.length})</span>
              {active.boundServices.length === 0 ? (
                <div className="p-2.5 rounded-lg border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                  暂未绑定业务服务实例，可随时划转业务域或回收至空闲池。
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
                    <strong>节点采集告警</strong>
                  </div>
                  <p>{active.alert}</p>
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => openWebTerminal(active)}
                  >
                    <Terminal size={14} />
                    <span>Web SSH 终端</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setActiveHostId(active.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    <ArrowRight size={14} />
                    <span>主机详情页</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([active.ip]);
                      onView('components');
                    }}
                  >
                    <Package size={13} />
                    <span>安装组件/采集器</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setObservabilityFocus({
                        mode: 'host',
                        domain: active.domain === '待分配空闲机' ? '订单中心' : active.domain,
                        hostIp: active.ip,
                        serviceName: active.boundServices[0] || 'order-api',
                      });
                      onView('observability');
                    }}
                  >
                    <Activity size={13} />
                    <span>查看主机监控</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([active.ip]);
                      onView('adhoc');
                    }}
                  >
                    <Play size={13} />
                    <span>跑快速脚本</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setWorkflowTargetIps([active.ip]);
                      onView('filedist');
                    }}
                  >
                    <FolderUp size={13} />
                    <span>分发文件</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => runSshProbe(active)}
                  >
                    <Activity size={13} />
                    <span>SSH 重探活</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setMaintConfirmTarget(active)}
                  >
                    <ShieldAlert size={13} />
                    <span>{active.status === '维护中' ? '恢复上线' : '切换维护'}</span>
                  </button>
                </div>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索主机名、IP、操作系统或绑定凭据名"
            filterOptions={['全部', '待分配', '在线', '异常', '维护中']}
            filterValue={poolFilter}
            onFilterChange={(v) => setPoolFilter(v as '全部' | HostLifecycleStatus)}
            onReset={() => {
              setQuery('');
              setPoolFilter('全部');
              setDomainFilter('全部业务域');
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
            <div className="mx-3 mb-2.5 px-3.5 py-2.5 rounded-lg bg-[var(--primary-soft)] border border-[var(--primary)] flex items-center justify-between gap-3 flex-wrap">
              <div className="text-[12.5px] font-medium text-[var(--text-primary)]">
                已选 <strong className="text-[var(--primary)]">{checkedIps.length}</strong> 台
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setAllocateModalOpen(true)}
                >
                  <Layers size={13} />
                  <span>批量划转业务域</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps(checkedIps);
                    onView('components');
                  }}
                >
                  <Package size={13} />
                  <span>带入安装组件/采集器</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps(checkedIps);
                    onView('adhoc');
                  }}
                >
                  <Play size={13} />
                  <span>带入快速命令执行</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setWorkflowTargetIps(checkedIps);
                    onView('filedist');
                  }}
                >
                  <FolderUp size={13} />
                  <span>带入文件分发</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={runBatchProbe}>
                  <RefreshCw size={13} />
                  <span>批量探活</span>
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
            <PageEmpty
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
            <AppTable>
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
                  <th>主机名 / 系统规格</th>
                  <th>SSH 地址</th>
                  <th>配置与水位</th>
                  <th>业务归属 / 环境</th>
                  <th>托管凭据 / 实例</th>
                  <th>状态</th>
                  <th className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const isChecked = checkedIps.includes(r.ip);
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
                      <td>
                        <div className="cell-primary">
                          <span className="record-badge-icon">
                            <Server size={14} />
                          </span>
                          <div>
                            <button
                              type="button"
                              className="block text-left text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] hover:underline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveHostId(r.id);
                                onView('cmdbHostDetail');
                              }}
                            >
                              {r.name}
                            </button>
                            <small className="text-[11.5px] text-[var(--text-muted)]">
                              {r.os}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className="mono text-[12.5px]">
                        {r.ip}
                        <span className="text-[var(--text-muted)]">:{r.sshPort}</span>
                      </td>
                      <td className="tabular">
                        <span className="block text-[12.5px] font-medium mono">
                          {r.cpuCores}C / {r.memGb}G / {r.diskGb}G
                        </span>
                        <small
                          className={`text-[11.5px] mono ${
                            r.diskPct >= 85 || r.cpuPct >= 85
                              ? 'text-[var(--danger)] font-semibold'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          CPU {r.cpuPct}% · 内存 {r.memPct}% · 盘 {r.diskPct}%
                        </small>
                      </td>
                      <td>
                        <span
                          className={`block text-[12.5px] font-medium ${
                            r.domain === '待分配空闲机' ? 'text-[#b54708]' : ''
                          }`}
                        >
                          {r.domain}
                        </span>
                        <small className="text-[11.5px] text-[var(--text-muted)]">
                          {r.env} · {r.batchGroup ?? '未分批'}
                        </small>
                      </td>
                      <td>
                        <span className="block mono text-[12px] text-[var(--text-primary)]">
                          {r.credentialName}
                        </span>
                        <small className="text-[11.5px] text-[var(--text-muted)]">
                          组件 {(r.installedComponents ?? []).length} · {r.monitoringStatus ?? '未装采集器'}
                        </small>
                      </td>
                      <td>
                        <StatusBadge tone={r.tone}>{r.status}</StatusBadge>
                      </td>
                      <td className="text-right">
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
                            探测
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCheckedIps([r.ip]);
                              setAllocateModalOpen(true);
                            }}
                          >
                            划转
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </AppTable>
          )}

          <AppPagination
            total={filtered.length}
            page={page}
            pageSize={20}
            onPageChange={setPage}
          />
        </section>
      </PageSplitLayout>

      {/* Day-0 Batch SSH Onboarding 3-Step Wizard Modal */}
      <AppModal
        visible={batchOpen}
        size="xl"
        title="批量导入主机与 SSH 自动探活纳管"
        subtitle="无需预先安装 Agent 或手填 CPU/内存规格：仅需录入 IP 与初始账号密码，系统并发 SSH 握手采集配置并将密文自动托管至部署凭据库"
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
            { step: 1 as const, title: '1. 录入服务器清单与初始密码' },
            { step: 2 as const, title: '2. 并发 SSH 探活与硬件自动采集' },
            { step: 3 as const, title: '3. 入库完成与下游工作流直通' },
          ].map((s) => (
            <div
              key={s.step}
              className={`px-3 py-2 rounded-lg border text-[12.5px] font-semibold flex items-center gap-2 ${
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
                  className="mono text-[12.5px]"
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  placeholder="10.24.10.11,22,root,初始密码,备注主机名&#10;10.24.10.12&#10;10.24.10.13-16"
                />
              </label>
            )}

            {batchInputMode === 'csv' && (
              <div className="p-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <strong className="block text-[13.5px]">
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
                    className="text-[12.5px]"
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

            <div className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <strong className="text-[13px]">
                  统一默认 SSH 认证（当某行仅填写 IP 时自动使用此账号密码）
                </strong>
                <span className="inline-flex items-center gap-1 text-[11.5px] text-[#067647]">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[var(--border-subtle)]">
                <label className="flex items-center gap-2 text-[12.5px] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoSaveCred}
                    onChange={(e) => setAutoSaveCred(e.target.checked)}
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span>
                    自动加密托管到「部署凭据库」（后续执行命令/部署免输密码）
                  </span>
                </label>
                {autoSaveCred && (
                  <label className="form-field m-0">
                    <span>沉淀凭据标识名</span>
                    <input
                      className="mono"
                      value={depositCredName}
                      onChange={(e) => setDepositCredName(e.target.value)}
                      placeholder="例如：cmdb-batch-init-ssh"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="form-field m-0">
                <span>入库初始归属策略</span>
                <select
                  value={landingMode}
                  onChange={(e) => setLandingMode(e.target.value as 'idle' | 'assign')}
                >
                  <option value="idle">先进入「待分配空闲机池」（推荐）</option>
                  <option value="assign">直接划归指定业务域与环境</option>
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

            <AppTable>
              <thead>
                <tr>
                  <th>目标 IP:端口</th>
                  <th>账号 & 密文状态</th>
                  <th>SSH 探活结果</th>
                  <th>自动采集主机名</th>
                  <th>自动采集系统 & 规格</th>
                  <th>入库动作</th>
                  <th className="text-right">行内修正</th>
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
                    <td className="mono text-[12.5px]">{c.discoveredName}</td>
                    <td>
                      <span className="block text-[12.5px]">{c.os}</span>
                      <small className="mono text-[11.5px] text-[var(--text-muted)]">
                        {c.cpuCores}C / {c.memGb}G / {c.diskGb}G
                      </small>
                    </td>
                    <td>
                      <StatusBadge tone={c.existsInCmdb ? 'warn' : 'run'}>
                        {c.existsInCmdb ? '更新存量' : '新机入库'}
                      </StatusBadge>
                    </td>
                    <td className="text-right">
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
            </AppTable>
          </div>
        )}

        {batchStep === 3 && (
          <div className="flex flex-col gap-4 py-2">
            <div className="p-4 rounded-xl border border-[#abefc6] bg-[#ecfdf3]">
              <div className="flex items-center gap-2 text-[#067647] mb-1">
                <CheckCircle2 size={18} />
                <strong className="text-[15px]">
                  成功批量纳管 {lastImportedIps.length} 台主机，冷启动资产与凭据已就绪！
                </strong>
              </div>
              <p className="m-0 text-[13px] text-[#067647]">
                主机 IP：{lastImportedIps.join(', ')} · 初始归属：
                {landingMode === 'idle'
                  ? '待分配空闲机池'
                  : `${landingDomain} / ${landingEnv}`}
                {autoSaveCred ? ` · 托管凭据：${lastDepositedCred}（已加密只写落库）` : ''}
              </p>
            </div>

            <div>
              <strong className="block text-[13.5px] mb-2.5">
                按真实运维流程继续推进下一步：
              </strong>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] text-left flex flex-col justify-between gap-2 cursor-pointer"
                  onClick={() => {
                    setBatchOpen(false);
                    onView('ownership');
                  }}
                >
                  <div>
                    <span className="text-[11.5px] font-semibold text-[var(--primary)]">
                      STEP A · 资源上架归属
                    </span>
                    <strong className="block text-[14px] mt-0.5">
                      去「业务域 → 资源归属」分配机器
                    </strong>
                    <p className="text-[12px] text-[var(--text-secondary)] m-0 mt-1">
                      将空闲池新机器划转到订单/支付等业务域、生产环境与责任团队。
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12.5px] text-[var(--primary)] font-semibold">
                    前往划转上架 <ArrowRight size={13} />
                  </span>
                </button>

                <button
                  type="button"
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] text-left flex flex-col justify-between gap-2 cursor-pointer"
                  onClick={() => {
                    setWorkflowTargetIps(lastImportedIps);
                    setBatchOpen(false);
                    onView('adhoc');
                  }}
                >
                  <div>
                    <span className="text-[11.5px] font-semibold text-[var(--primary)]">
                      STEP B · 基线初始化执行
                    </span>
                    <strong className="block text-[14px] mt-0.5">
                      带入「快速命令执行」跑初始化
                    </strong>
                    <p className="text-[12px] text-[var(--text-secondary)] m-0 mt-1">
                      自动勾选这 {lastImportedIps.length} 台新主机并复用凭据 `{lastDepositedCred}` 执行内核参数或目录初始化。
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12.5px] text-[var(--primary)] font-semibold">
                    带入执行脚本 <ArrowRight size={13} />
                  </span>
                </button>

                <button
                  type="button"
                  className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] text-left flex flex-col justify-between gap-2 cursor-pointer"
                  onClick={() => {
                    setBatchOpen(false);
                    onView('credentials');
                  }}
                >
                  <div>
                    <span className="text-[11.5px] font-semibold text-[var(--primary)]">
                      STEP C · 凭据安全治理
                    </span>
                    <strong className="block text-[14px] mt-0.5">
                      去「部署凭据」核验或轮换密钥
                    </strong>
                    <p className="text-[12px] text-[var(--text-secondary)] m-0 mt-1">
                      查看刚刚自动沉淀的初始凭据，或将初始 root 密码轮换为最小权限发布密钥。
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12.5px] text-[var(--primary)] font-semibold">
                    查看托管凭据 <ArrowRight size={13} />
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AppModal>

      {/* Single Host Quick Registration */}
      <ResourceFormModal
        visible={singleOpen}
        title="单台主机快速接入"
        subtitle="适合零星补录单台服务器，批量交付请使用「批量导入 / SSH 自动纳管」"
        submitLabel="探活并入库"
        fields={[
          { name: 'ip', label: '主机 IP 地址', required: true, placeholder: '例如：10.24.6.29' },
          { name: 'name', label: '主机名称（选填，留空自动按 IP 生成）', placeholder: '例如：order-api-05' },
          {
            name: 'credentialName',
            label: '复用已托管凭据',
            type: 'select',
            options: credentials.map((c) => c.name),
            required: true,
          },
          {
            name: 'domain',
            label: '初始业务归属',
            type: 'select',
            options: ['待分配空闲机', '订单中心', '会员中心', '商品中心'],
            required: true,
          },
        ]}
        onCancel={() => setSingleOpen(false)}
        onSubmit={(vals) => {
          const ip = vals.ip.trim();
          const isIdle = vals.domain === '待分配空闲机';
          const matchedCred = credentials.find((c) => c.name === vals.credentialName);
          const created: OpsHostAsset = {
            id: `host-${ip.replace(/\./g, '-')}`,
            name: vals.name?.trim() || `node-${ip.replace(/\./g, '-')}`,
            ip,
            sshPort: 22,
            sshUser: matchedCred?.username || 'root',
            credentialName: vals.credentialName,
            env: isIdle ? '未分配资源池' : '生产环境',
            domain: vals.domain,
            role: isIdle ? 'unassigned' : 'api',
            cpuCores: 8,
            memGb: 32,
            diskGb: 500,
            cpuPct: 8,
            memPct: 19,
            diskPct: 16,
            os: 'Rocky Linux 9.4',
            kernel: '5.14.0-427.el9',
            status: isIdle ? '待分配' : '在线',
            tone: isIdle ? 'warn' : 'ok',
            seen: '刚刚',
            owner: isIdle ? '资源池管理员' : '应用运维组',
            boundServices: [],
            alert: '',
          };
          upsertHostsBatch([created], 'upsert');
          setSelectedIp(created.ip);
          setSingleOpen(false);
          onToast(`已接入主机 ${created.name}`, `${created.ip} · 绑定凭据 ${created.credentialName}`);
        }}
      />

      {/* Batch Domain Allocation Modal */}
      <AppModal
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
      </AppModal>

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

      {/* Web SSH Bastion Drawer */}
      <AppDrawer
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

            <pre className="p-4 rounded-xl bg-[#0b1220] text-[#d6e0ee] mono text-[12.5px] leading-relaxed min-h-[340px] max-h-[460px] overflow-y-auto m-0">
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
      </AppDrawer>
    </PageContainer>
  );
};

export default CmdbHostList;
