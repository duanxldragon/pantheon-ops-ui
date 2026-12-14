import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Menu,
  Radio,
  Select,
  Space,
  Tag,
  Tooltip,
  Upload,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconArrowRight,
  IconCheckCircle,
  IconCodeSquare,
  IconDashboard,
  IconDownload,
  IconEdit,
  IconExclamationCircle,
  IconMore,
  IconPlus,
  IconRefresh,
  IconSafe,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppDrawer,
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  PasswordInput,
  SearchToolbar,
  SideRailPanel,
  TableBatchActionBar,
} from '@pantheon/base-ui';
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
    upsertHostsBatch,
    updateHost,
    removeHost,
    allocateHostsToDomain,
    setActiveHostId,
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

  const handleCsvFileBeforeUpload = (file: File) => {
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawPasteText(text);
      setBatchError(null);
    };
    reader.readAsText(file);
    return false;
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
        const autoHostname = remark || `node-${ip.replace(/\./g, '-')}`;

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
    setSelectedIp(importedIps[0]);
    setCheckedIps(importedIps);
    setDefaultSecretInput('');
    setBatchStep(3);
    onToast(
      `已批量录入 ${newAssets.length} 台主机至 CMDB`,
      '一次性 SSH 硬件规格采集完成，探测口令已从内存销毁',
    );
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

  const executeTerminalCommand = () => {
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

  const hostColumns: ColumnProps<OpsHostAsset>[] = [
    {
      title: '主机名 / IP 地址',
      dataIndex: 'name',
      width: 204,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={`${r.name} (${r.ip}:${r.sshPort})`}>
          <div className="min-w-0">
            <div
              role="button"
              tabIndex={0}
              className="font-medium text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline truncate cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setActiveHostId(r.id);
                onView('cmdbHostDetail');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  setActiveHostId(r.id);
                  onView('cmdbHostDetail');
                }
              }}
            >
              {r.name}
            </div>
            <div className="mono text-caption text-[var(--text-tertiary)] truncate">
              {r.ip}:{r.sshPort}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '硬件规格 / 系统',
      dataIndex: 'cpuCores',
      width: 172,
      ellipsis: true,
      render: (_: unknown, r) => (
        <Tooltip content={`${r.cpuCores}C / ${r.memGb}G / ${r.diskGb}G · ${r.os}`}>
          <div className="min-w-0">
            <div className="tabular font-medium text-[var(--text-primary)] truncate">
              {r.cpuCores}C / {r.memGb}G / {r.diskGb}G
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {r.os}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '资源标签',
      dataIndex: 'labels',
      width: 176,
      ellipsis: true,
      render: (_: unknown, r) => {
        const labelEntries = Object.entries(r.labels ?? {});
        if (labelEntries.length === 0) {
          return <span className="text-caption text-[var(--text-tertiary)]">—</span>;
        }
        return (
          <Tooltip content={labelEntries.map(([k, v]) => `${k}=${v}`).join(', ')}>
            <div className="inline-flex items-center gap-1 whitespace-nowrap">
              {labelEntries.slice(0, 1).map(([k, v]) => (
                <Tag key={k} size="small" className="mono">
                  {k}={v}
                </Tag>
              ))}
              {labelEntries.length > 1 && (
                <Tag size="small" className="tabular">
                  +{labelEntries.length - 1}
                </Tag>
              )}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: '业务域',
      dataIndex: 'domain',
      width: 144,
      ellipsis: true,
      render: (_: unknown, r) => {
        if (!r.domain || r.domain === '未关联') {
          return (
            <span className="text-caption text-[var(--text-tertiary)] whitespace-nowrap">
              未关联
            </span>
          );
        }
        return (
          <Tooltip content={`${r.domain} · ${r.env}`}>
            <div className="min-w-0">
              <div className="font-medium text-[var(--text-primary)] truncate">
                {r.domain}
              </div>
              <div className="text-caption text-[var(--text-tertiary)] truncate">
                {r.env}
              </div>
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 104,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 196,
      fixed: 'right',
      render: (_: unknown, r) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setActiveHostId(r.id);
              onView('cmdbHostDetail');
            }}
          >
            详情
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={(e) => {
              e.stopPropagation();
              setEditHostTarget({ ...r });
            }}
          >
            编辑
          </Button>
          <Dropdown
            trigger="click"
            position="br"
            droplist={
              <Menu
                onClickMenuItem={(key, e) => {
                  e.stopPropagation();
                  if (key === 'terminal') {
                    setSelectedIp(r.ip);
                    openWebTerminal(r);
                  } else if (key === 'probe') {
                    setSelectedIp(r.ip);
                    runSshProbe(r);
                  } else if (key === 'maint') {
                    setMaintConfirmTarget(r);
                  } else if (key === 'delete') {
                    setDeleteHostTarget(r);
                  }
                }}
              >
                <Menu.Item key="terminal">终端</Menu.Item>
                <Menu.Item key="probe">采集</Menu.Item>
                <Menu.Item key="maint">
                  {r.status === '维护中' ? '恢复在线' : '切换维护'}
                </Menu.Item>
                <Menu.Item key="delete">
                  <span className="text-[var(--color-error)]">删除</span>
                </Menu.Item>
              </Menu>
            }
          >
            <Button
              type="text"
              size="mini"
              icon={<IconMore />}
              aria-label="更多操作"
              title="更多操作"
              onClick={(e) => e.stopPropagation()}
            />
          </Dropdown>
        </Space>
      ),
    },
  ];

  const candidateColumns: ColumnProps<ParsedCandidateHost>[] = [
    {
      title: '目标 IP:端口',
      dataIndex: 'ip',
      width: 152,
      ellipsis: true,
      render: (_: unknown, c) => (
        <span className="mono font-medium whitespace-nowrap">
          {c.ip}:{c.sshPort}
        </span>
      ),
    },
    {
      title: '账号 & 密文状态',
      dataIndex: 'sshUser',
      width: 168,
      ellipsis: true,
      render: (_: unknown, c) => (
        <div className="min-w-0">
          <div className="mono text-caption text-[var(--text-primary)] truncate">
            {c.sshUser}
          </div>
          <div className="text-caption text-[var(--text-tertiary)] truncate">
            •••••••• ({c.secretSource})
          </div>
        </div>
      ),
    },
    {
      title: 'SSH 探活结果',
      dataIndex: 'probeOk',
      width: 240,
      ellipsis: true,
      render: (_: unknown, c) => (
        <Tooltip content={c.probeMessage}>
          <div className="min-w-0">
            <StatusBadge tone={c.probeOk ? 'ok' : 'danger'}>
              {c.probeOk ? `连通 ${c.probeLatencyMs}ms` : '握手失败'}
            </StatusBadge>
            <div className="text-caption text-[var(--text-tertiary)] truncate mt-0.5">
              {c.probeMessage}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '自动采集主机名',
      dataIndex: 'discoveredName',
      width: 152,
      ellipsis: true,
      render: (_: unknown, c) => (
        <Tooltip content={c.discoveredName}>
          <span className="block truncate font-medium text-body-sm">
            {c.discoveredName}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '自动采集系统 & 规格',
      dataIndex: 'os',
      width: 168,
      ellipsis: true,
      render: (_: unknown, c) => (
        <div className="min-w-0">
          <div className="text-body-sm truncate">{c.os}</div>
          <div className="tabular text-caption text-[var(--text-tertiary)] truncate">
            {c.cpuCores}C / {c.memGb}G / {c.diskGb}G
          </div>
        </div>
      ),
    },
    {
      title: '入库动作',
      dataIndex: 'existsInCmdb',
      width: 112,
      render: (_: unknown, c) => (
        <StatusBadge tone={c.existsInCmdb ? 'warn' : 'run'}>
          {c.existsInCmdb ? '更新存量' : '新机入库'}
        </StatusBadge>
      ),
    },
    {
      title: '行内修正',
      dataIndex: 'fix',
      width: 280,
      fixed: 'right',
      render: (_: unknown, c) =>
        editingCandidateIp === c.ip ? (
          <Space size={4}>
            <Input
              size="mini"
              style={{ width: 64 }}
              className="mono"
              value={editPortVal}
              onChange={setEditPortVal}
              placeholder="端口"
            />
            <Input
              size="mini"
              style={{ width: 72 }}
              className="mono"
              value={editUserVal}
              onChange={setEditUserVal}
              placeholder="账号"
            />
            <PasswordInput
              size="mini"
              style={{ width: 96 }}
              value={editPassReplaced}
              onChange={setEditPassReplaced}
              placeholder="重设密码"
            />
            <Button
              type="primary"
              size="mini"
              onClick={() => handleRetryCandidate(c.ip)}
            >
              重测
            </Button>
          </Space>
        ) : (
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setEditingCandidateIp(c.ip);
              setEditPortVal(String(c.sshPort));
              setEditUserVal(c.sshUser);
              setEditPassReplaced('');
            }}
          >
            改端口/重测
          </Button>
        ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产台账"
        title="主机资源台账"
        description="维护物理机与虚拟机的客观硬件规格、系统信息及正交标签；与业务域及下游部署保持松耦合，主机可无业务域独立纳管"
        extra={
          <Space size={8} wrap>
            <Button icon={<IconPlus />} onClick={() => setSingleOpen(true)}>
              单机登记
            </Button>
            <Button type="primary" icon={<IconUpload />} onClick={openBatchWizard}>
              批量录入 / SSH 采集规格
            </Button>
          </Space>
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

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title={active.name}
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <dl className="kv-dl m-0">
                <dt>IP : SSH 端口</dt>
                <dd className="mono">
                  {active.ip}:{active.sshPort}
                </dd>
                <dt>系统与内核</dt>
                <dd>
                  <span>{active.os}</span>
                  <span className="block mono text-caption text-[var(--text-tertiary)]">
                    {active.kernel}
                  </span>
                </dd>
                <dt>硬件规格事实</dt>
                <dd className="tabular">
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

              <div>
                <span className="block text-caption font-medium text-[var(--text-tertiary)] mb-1.5">
                  资源标签 (Host Labels)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(active.labels ?? {}).length === 0 ? (
                    <span className="text-caption text-[var(--text-tertiary)]">暂无标签</span>
                  ) : (
                    Object.entries(active.labels ?? {}).map(([k, v]) => (
                      <Tag key={k} size="small" className="mono">
                        {k}={v}
                      </Tag>
                    ))
                  )}
                </div>
              </div>

              <div>
                <span className="block text-caption font-medium text-[var(--text-tertiary)] mb-1.5">
                  外部服务实例引用 ({active.boundServices.length})
                </span>
                {active.boundServices.length === 0 ? (
                  <div className="p-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                    当前无外部服务实例引用此主机。
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {active.boundServices.map((svc) => (
                      <Button
                        key={svc}
                        size="mini"
                        className="mono"
                        onClick={() => onView('instances')}
                      >
                        {svc}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {active.alert && (
                <Alert
                  type="error"
                  showIcon
                  title="硬件/磁盘备注"
                  content={active.alert}
                />
              )}

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="primary"
                    size="small"
                    icon={<IconArrowRight />}
                    onClick={() => {
                      setActiveHostId(active.id);
                      onView('cmdbHostDetail');
                    }}
                  >
                    主机详情
                  </Button>
                  <Button
                    size="small"
                    icon={<IconCodeSquare />}
                    onClick={() => openWebTerminal(active)}
                  >
                    SSH 终端
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="small"
                    icon={<IconRefresh />}
                    onClick={() => runSshProbe(active)}
                  >
                    重采硬件事实
                  </Button>
                  <Button
                    size="small"
                    icon={<IconExclamationCircle />}
                    onClick={() => setMaintConfirmTarget(active)}
                  >
                    {active.status === '维护中' ? '恢复在线' : '切换维护'}
                  </Button>
                </div>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <SearchToolbar
          keyword={query}
          keywordPlaceholder="搜索主机名、IP、操作系统或标签键值 (如 env=prod)"
          onKeywordChange={(val) => {
            setQuery(val);
            setPage(1);
          }}
          inlineFilters={
            <>
              <Select
                style={{ width: 152 }}
                value={poolFilter}
                onChange={(val) => {
                  setPoolFilter(val as '全部' | HostLifecycleStatus);
                  setPage(1);
                }}
                options={[
                  { label: `全部状态 (${counts.all})`, value: '全部' },
                  { label: `在线 (${counts.online})`, value: '在线' },
                  { label: `异常 (${counts.abnormal})`, value: '异常' },
                  { label: `维护中 (${counts.maint})`, value: '维护中' },
                ]}
              />
              <Select
                style={{ width: 168 }}
                value={domainFilter}
                onChange={(val) => {
                  setDomainFilter(val);
                  setPage(1);
                }}
                options={domainOptions.map((dom) => ({
                  label:
                    dom === '全部主机'
                      ? `全部归属 (${hosts.length})`
                      : `${dom} (${hosts.filter((h) => (h.domain || '未关联') === dom).length})`,
                  value: dom,
                }))}
              />
            </>
          }
          hasActiveFilters={Boolean(
            query.trim() || poolFilter !== '全部' || domainFilter !== '全部主机',
          )}
          onClearAll={() => {
            setQuery('');
            setPoolFilter('全部');
            setDomainFilter('全部主机');
            setPage(1);
          }}
          extra={
            <Button
              size="small"
              icon={<IconDownload />}
              onClick={() => setExportOpen(true)}
            >
              导出
            </Button>
          }
        />

        <Card className="page-panel">
          {checkedIps.length > 0 ? (
            <TableBatchActionBar
              selectedCount={checkedIps.length}
              selectedText={`已勾选 ${checkedIps.length} 台主机`}
              clearText="取消选择"
              onClear={() => setCheckedIps([])}
              actions={
                <Space size={8} wrap>
                  <Button
                    type="primary"
                    size="small"
                    icon={<IconRefresh />}
                    onClick={runBatchProbe}
                  >
                    批量重采硬件规格
                  </Button>
                  <Button size="small" onClick={() => setAllocateModalOpen(true)}>
                    划转业务归属
                  </Button>
                  <Button
                    size="small"
                    icon={<IconDownload />}
                    onClick={() => setExportOpen(true)}
                  >
                    导出选中台账
                  </Button>
                </Space>
              }
            />
          ) : null}

          <AppTable<OpsHostAsset>
            rowKey="ip"
            columns={hostColumns}
            data={filtered}
            emptyText="未找到匹配的主机资产，可清空筛选条件或使用批量录入纳管新服务器清单"
            scroll={{ x: 'max-content' }}
            rowSelection={{
              type: 'checkbox',
              selectedRowKeys: checkedIps,
              onChange: (keys) => setCheckedIps(keys.map(String)),
              fixed: true,
            }}
            pagination={{
              current: page,
              pageSize: 20,
              total: filtered.length,
              size: 'small',
              showTotal: true,
              onChange: (next) => setPage(next),
            }}
            rowClassName={(r) =>
              active?.ip === r.ip ? 'arco-table-tr-hover' : ''
            }
            onRow={(r) => ({
              onClick: () => setSelectedIp(r.ip),
              style: { cursor: 'pointer' },
            })}
          />
        </Card>
      </PageSplitLayout>

      {/* Day-0 Batch SSH Onboarding 3-Step Wizard Modal */}
      <AppModal
        visible={batchOpen}
        size="xl"
        title="批量录入主机与一次性 SSH 硬件采集"
        onCancel={() => setBatchOpen(false)}
        footer={
          batchStep === 1 ? (
            <Space size={8}>
              <Button onClick={() => setBatchOpen(false)}>取消</Button>
              <Button
                type="primary"
                icon={<IconDashboard />}
                onClick={parseAndProbeBatch}
              >
                下一步：并发 SSH 探活与采集配置
              </Button>
            </Space>
          ) : batchStep === 2 ? (
            <Space size={8}>
              <Button onClick={() => setBatchStep(1)}>返回修改清单</Button>
              <Button
                type="primary"
                icon={<IconCheckCircle />}
                onClick={commitBatchOnboarding}
              >
                确认纳管入库 ({candidates.filter((c) => c.probeOk).length} 台通过)
              </Button>
            </Space>
          ) : (
            <Button type="primary" onClick={() => setBatchOpen(false)}>
              完成并查看 CMDB 台账
            </Button>
          )
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
          {[
            { step: 1 as const, title: '1. 录入主机清单与一次性探测口令' },
            { step: 2 as const, title: '2. 并发 SSH 采集硬件与系统规格' },
            { step: 3 as const, title: '3. 写入 CMDB 资源台账' },
          ].map((s) => (
            <div
              key={s.step}
              className={`px-3 py-2 rounded-[var(--radius-md)] border text-body-sm font-medium flex items-center gap-2 ${
                batchStep === s.step
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)]'
                  : batchStep > s.step
                    ? 'border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]'
                    : 'border-[var(--panel-border)] bg-[var(--panel-muted)] text-[var(--text-tertiary)]'
              }`}
            >
              <span>{s.title}</span>
            </div>
          ))}
        </div>

        {batchError && (
          <Alert
            className="mb-3"
            type="error"
            showIcon
            title="校验提示"
            content={batchError}
          />
        )}

        {batchStep === 1 && (
          <Form layout="vertical">
            <Form.Item label="录入方式">
              <Radio.Group
                type="button"
                value={batchInputMode}
                onChange={(val) => setBatchInputMode(val as BatchInputMode)}
                options={[
                  { label: '粘贴 IP / 账号密码清单（最常用）', value: 'paste' },
                  { label: '上传 CSV / Excel 清单模板', value: 'csv' },
                  { label: 'CIDR 网段扫描发现', value: 'cidr' },
                ]}
              />
            </Form.Item>

            {batchInputMode === 'paste' && (
              <Form.Item
                label={
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span>
                      主机清单（支持每行纯 IP、IP 段 10.24.10.11-15，或 IP,端口,账号,密码,备注名）
                    </span>
                    <Button
                      type="text"
                      size="mini"
                      onClick={() => setRawPasteText(SAMPLE_PASTE_INVENTORY)}
                    >
                      填入示例清单
                    </Button>
                  </div>
                }
                required
              >
                <Input.TextArea
                  autoSize={{ minRows: 5, maxRows: 8 }}
                  className="mono"
                  value={rawPasteText}
                  onChange={setRawPasteText}
                  placeholder="10.24.10.11,22,root,初始密码,备注主机名&#10;10.24.10.12&#10;10.24.10.13-16"
                />
              </Form.Item>
            )}

            {batchInputMode === 'csv' && (
              <div className="p-4 rounded-[var(--radius-lg)] border border-dashed border-[var(--panel-border)] bg-[var(--panel-muted)] flex flex-col gap-3 mb-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <div className="font-medium text-body text-[var(--text-primary)]">
                      上传服务器交付清单（.csv / .txt）
                    </div>
                    <div className="text-caption text-[var(--text-tertiary)]">
                      支持逗号或制表符分隔；文件内包含的密码列在浏览器解析后即刻脱敏，不会明文回显
                    </div>
                  </div>
                  <Button
                    size="small"
                    icon={<IconDownload />}
                    onClick={handleDownloadCsvTemplate}
                  >
                    下载标准 CSV 模板
                  </Button>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <Upload
                    accept=".csv,.txt,.tsv"
                    autoUpload={false}
                    showUploadList={false}
                    beforeUpload={handleCsvFileBeforeUpload}
                  >
                    <Button size="small" icon={<IconUpload />}>
                      选择 CSV / TXT 清单文件
                    </Button>
                  </Upload>
                  {uploadedFileName && (
                    <StatusBadge tone="ok">已载入：{uploadedFileName}</StatusBadge>
                  )}
                </div>
              </div>
            )}

            {batchInputMode === 'cidr' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
                <Form.Item label="扫描目标 CIDR 网段" required>
                  <Input
                    className="mono"
                    value={cidrInput}
                    onChange={setCidrInput}
                    placeholder="例如：10.24.11.16/29"
                  />
                </Form.Item>
                <div className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-caption text-[var(--text-secondary)] self-center">
                  <strong className="font-medium text-[var(--text-primary)]">
                    并发 TCP 端口探针
                  </strong>
                  <p className="m-0 mt-1">
                    自动探测网段内开放默认 SSH 端口的存活节点，并使用下方统一凭据采集系统信息。
                  </p>
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-muted)] flex flex-col gap-3 mb-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <strong className="text-body-sm font-medium text-[var(--text-primary)]">
                  统一默认 SSH 认证（当某行仅填写 IP 时自动使用此账号密码）
                </strong>
                <span className="inline-flex items-center gap-1 text-caption text-[var(--color-success)]">
                  <IconSafe />
                  <span>遵循只写脱敏红线：密码绝不明文展示或写入日志</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Form.Item label="默认 SSH 端口" className="mb-0">
                  <Input
                    className="mono"
                    value={defaultSshPort}
                    onChange={setDefaultSshPort}
                  />
                </Form.Item>
                <Form.Item label="默认登录账号" className="mb-0">
                  <Input
                    className="mono"
                    value={defaultSshUser}
                    onChange={setDefaultSshUser}
                  />
                </Form.Item>
                <Form.Item label="认证方式" className="mb-0">
                  <Select
                    value={authKind}
                    onChange={(val) => setAuthKind(val as 'SSH 密码' | 'SSH 私钥')}
                    options={[
                      { label: 'SSH 初始密码', value: 'SSH 密码' },
                      { label: 'SSH 私钥免密', value: 'SSH 私钥' },
                    ]}
                  />
                </Form.Item>
                <Form.Item
                  label={authKind === 'SSH 密码' ? '默认初始密码' : '私钥口令/标识'}
                  className="mb-0"
                >
                  <PasswordInput
                    autoComplete="new-password"
                    value={defaultSecretInput}
                    onChange={setDefaultSecretInput}
                    placeholder="输入后全程掩码保护"
                  />
                </Form.Item>
              </div>

              <div className="pt-2 border-t border-[var(--panel-border)] text-caption text-[var(--text-tertiary)]">
                遵循低耦合契约：CMDB 仅执行即采即弃的一次性硬件探测，探测完成后口令即刻销毁；长期部署凭据请在「安装部署 → 部署凭据」独立维护。
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Form.Item label="入库初始归属策略" className="mb-0">
                <Select
                  value={landingMode}
                  onChange={(val) => setLandingMode(val as 'idle' | 'assign')}
                  options={[
                    { label: '不绑定业务域（独立资源录入，推荐）', value: 'idle' },
                    { label: '可选关联指定业务域快照', value: 'assign' },
                  ]}
                />
              </Form.Item>
              {landingMode === 'assign' ? (
                <>
                  <Form.Item label="目标业务域" className="mb-0">
                    <Select
                      value={landingDomain}
                      onChange={setLandingDomain}
                      options={[
                        { label: '订单中心', value: '订单中心' },
                        { label: '会员中心', value: '会员中心' },
                        { label: '商品中心', value: '商品中心' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item label="目标环境" className="mb-0">
                    <Select
                      value={landingEnv}
                      onChange={setLandingEnv}
                      options={[
                        { label: '生产环境', value: '生产环境' },
                        { label: '预发环境', value: '预发环境' },
                        { label: '测试环境', value: '测试环境' },
                      ]}
                    />
                  </Form.Item>
                </>
              ) : (
                <Form.Item label="重复 IP 冲突处理" className="mb-0 sm:col-span-2">
                  <Select
                    value={importConflictMode}
                    onChange={(val) => setImportConflictMode(val as 'upsert' | 'append')}
                    options={[
                      { label: '同 IP 覆盖刷新硬件规格与凭据绑定 (Upsert)', value: 'upsert' },
                      { label: '仅导入新增 IP，跳过存量主机', value: 'append' },
                    ]}
                  />
                </Form.Item>
              )}
            </div>
          </Form>
        )}

        {batchStep === 2 && (
          <div className="flex flex-col gap-3">
            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] flex items-center justify-between flex-wrap gap-2">
              <div className="text-body-sm">
                共解析 <strong className="tabular">{candidates.length}</strong> 台目标主机 · SSH 握手成功{' '}
                <strong className="tabular text-[var(--color-success)]">
                  {candidates.filter((c) => c.probeOk).length}
                </strong>{' '}
                台 · 异常{' '}
                <strong className="tabular text-[var(--color-error)]">
                  {candidates.filter((c) => !c.probeOk).length}
                </strong>{' '}
                台
              </div>
              <span className="text-caption text-[var(--text-tertiary)]">
                所有密码均已脱敏为 `••••••••` 内存态，不会明文落盘
              </span>
            </div>

            <AppTable<ParsedCandidateHost>
              rowKey="ip"
              columns={candidateColumns}
              data={candidates}
              scroll={{ x: 'max-content' }}
              pagination={false}
            />
          </div>
        )}

        {batchStep === 3 && (
          <div className="py-2">
            <Alert
              type="success"
              showIcon
              title={`成功录入 ${lastImportedIps.length} 台主机至 CMDB 资源台账`}
              content={`主机 IP：${lastImportedIps.join(', ')} · 业务域引用：${
                landingMode === 'idle'
                  ? '未关联（独立资源）'
                  : `${landingDomain} / ${landingEnv}`
              } · 一次性探测口令已从内存清除。`}
            />
          </div>
        )}
      </AppModal>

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
      <AppModal
        visible={allocateModalOpen}
        size="md"
        title={`划转主机业务归属 (${checkedIps.length} 台)`}
        onCancel={() => setAllocateModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setAllocateModalOpen(false)}
            onSubmit={() => {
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
            submitText="确认划转归属"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-caption mono">
            目标 IP：{checkedIps.join(', ')}
          </div>
          <Form layout="vertical">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item label="目标业务域" required>
                <Select
                  value={allocDomain}
                  onChange={setAllocDomain}
                  options={[
                    { label: '订单中心', value: '订单中心' },
                    { label: '会员中心', value: '会员中心' },
                    { label: '商品中心', value: '商品中心' },
                    { label: '基础设施', value: '基础设施' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="目标运行环境" required>
                <Select
                  value={allocEnv}
                  onChange={setAllocEnv}
                  options={[
                    { label: '生产环境', value: '生产环境' },
                    { label: '预发环境', value: '预发环境' },
                    { label: '测试环境', value: '测试环境' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="节点分层角色">
                <Select
                  value={allocRole}
                  onChange={setAllocRole}
                  options={[
                    { label: 'api（应用接口节点）', value: 'api' },
                    { label: 'worker（异步任务节点）', value: 'worker' },
                    { label: 'web（网关接入节点）', value: 'web' },
                    { label: 'db（有状态存储节点）', value: 'db' },
                  ]}
                />
              </Form.Item>
              <Form.Item label="责任团队">
                <Input value={allocOwner} onChange={setAllocOwner} />
              </Form.Item>
            </div>
          </Form>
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

      {/* Edit Host Modal */}
      <AppModal
        visible={editHostTarget !== null}
        size="md"
        title={`编辑主机资产 · ${editHostTarget?.name ?? ''}`}
        onCancel={() => setEditHostTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setEditHostTarget(null)}
            onSubmit={() => {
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
            submitText="保存修改"
          />
        }
      >
        {editHostTarget && (
          <Form layout="vertical">
            <div className="mb-3 text-caption text-[var(--text-tertiary)]">
              资产编号 <span className="mono">{editHostTarget.id}</span> · IP{' '}
              <span className="mono">{editHostTarget.ip}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item label="主机名" required>
                <Input
                  value={editHostTarget.name}
                  onChange={(val) => setEditHostTarget({ ...editHostTarget, name: val })}
                />
              </Form.Item>
              <Form.Item label="操作系统">
                <Input
                  value={editHostTarget.os}
                  onChange={(val) => setEditHostTarget({ ...editHostTarget, os: val })}
                />
              </Form.Item>
              <Form.Item label="SSH 端口">
                <InputNumber
                  min={1}
                  max={65535}
                  style={{ width: '100%' }}
                  value={editHostTarget.sshPort}
                  onChange={(val) =>
                    setEditHostTarget({ ...editHostTarget, sshPort: Number(val) || 22 })
                  }
                />
              </Form.Item>
              <Form.Item label="SSH 默认用户">
                <Input
                  value={editHostTarget.sshUser}
                  onChange={(val) => setEditHostTarget({ ...editHostTarget, sshUser: val })}
                />
              </Form.Item>
              <Form.Item label="CPU 核数 (vCPU)">
                <InputNumber
                  min={1}
                  style={{ width: '100%' }}
                  value={editHostTarget.cpuCores}
                  onChange={(val) =>
                    setEditHostTarget({ ...editHostTarget, cpuCores: Number(val) || 1 })
                  }
                />
              </Form.Item>
              <Form.Item label="内存容量 (GiB)">
                <InputNumber
                  min={1}
                  style={{ width: '100%' }}
                  value={editHostTarget.memGb}
                  onChange={(val) =>
                    setEditHostTarget({ ...editHostTarget, memGb: Number(val) || 1 })
                  }
                />
              </Form.Item>
              <Form.Item label="数据盘容量 (GiB)">
                <InputNumber
                  min={20}
                  style={{ width: '100%' }}
                  value={editHostTarget.diskGb}
                  onChange={(val) =>
                    setEditHostTarget({ ...editHostTarget, diskGb: Number(val) || 20 })
                  }
                />
              </Form.Item>
              <Form.Item label="生命周期状态">
                <Select
                  value={editHostTarget.status}
                  onChange={(val) =>
                    setEditHostTarget({
                      ...editHostTarget,
                      status: val as HostLifecycleStatus,
                    })
                  }
                  options={[
                    { label: '在线', value: '在线' },
                    { label: '待分配', value: '待分配' },
                    { label: '维护中', value: '维护中' },
                    { label: '异常', value: '异常' },
                  ]}
                />
              </Form.Item>
            </div>
            <Form.Item label="资产责任团队" className="mb-0">
              <Input
                value={editHostTarget.owner}
                onChange={(val) => setEditHostTarget({ ...editHostTarget, owner: val })}
              />
            </Form.Item>
          </Form>
        )}
      </AppModal>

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
      <AppDrawer
        visible={!!terminalHost}
        size="lg"
        title={`Web SSH 免密终端 · ${terminalHost?.name ?? ''}`}
        onCancel={() => setTerminalHost(null)}
        footer={null}
      >
        {terminalHost && (
          <div className="flex flex-col gap-3">
            <div className="text-caption text-[var(--text-secondary)]">
              <span className="mono">
                {terminalHost.sshUser}@{terminalHost.ip}:{terminalHost.sshPort}
              </span>{' '}
              · 托管凭据 <span className="mono">{terminalHost.credentialName}</span>
              （全程免明文密码注入）
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Space size={6} wrap>
                {['uptime', 'df -h', 'free -m', 'uname -a', 'whoami'].map((quick) => (
                  <Button
                    key={quick}
                    size="mini"
                    className="mono"
                    onClick={() => setTerminalCmd(quick)}
                  >
                    {quick}
                  </Button>
                ))}
              </Space>
              <StatusBadge tone="ok">SSH 会话审计录制中</StatusBadge>
            </div>

            <pre className="p-4 rounded-[var(--radius-md)] bg-[var(--shell-sider-bg)] text-[var(--shell-sider-text)] mono text-body-sm leading-relaxed min-h-[340px] max-h-[460px] overflow-y-auto m-0">
              {terminalLines.join('\n')}
            </pre>

            <div className="flex items-center gap-2">
              <Input
                className="flex-1 mono"
                value={terminalCmd}
                onChange={setTerminalCmd}
                onPressEnter={executeTerminalCommand}
                placeholder="输入诊断命令（如 uptime / df -h / free -m / uname -a）按回车执行..."
              />
              <Button type="primary" onClick={executeTerminalCommand}>
                发送命令
              </Button>
            </div>
          </div>
        )}
      </AppDrawer>
    </PageContainer>
  );
};

export default CmdbHostList;
