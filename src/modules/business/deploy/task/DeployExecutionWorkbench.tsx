import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Server,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  ExecutionStepRail,
  LegacyPageContainer,
  ScaledDagStage,
  LegacySearchToolbar,
  TaskLogViewer,
  type ExecutionTargetHost,
  type LogDockTab,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
} from '../../shared';

type DeployTaskStatus =
  | '部分失败'
  | '执行中'
  | '待审批'
  | '全部成功'
  | '草稿'
  | '已暂停'
  | '已取消';

interface DeployTaskRecord {
  id: string;
  name: string;
  service: string;
  fromVer: string;
  targetVer: string;
  env: string;
  template: string;
  strategy: string;
  hosts: string[];
  targetIps?: string[];
  status: DeployTaskStatus;
  createdAt: string;
  duration: string;
  note: string;
}

interface TaskFormState {
  name: string;
  service: string;
  fromVer: string;
  targetVer: string;
  env: string;
  template: string;
  strategy: string;
  hosts: Array<'host-01' | 'host-02' | 'host-03'>;
  note: string;
}

const HOST_CATALOG: Array<{ id: 'host-01' | 'host-02' | 'host-03'; ip: string }> = [
  { id: 'host-01', ip: '10.24.6.21' },
  { id: 'host-02', ip: '10.24.6.22' },
  { id: 'host-03', ip: '10.24.6.23' },
];

const initialTasks: DeployTaskRecord[] = [
  {
    id: '1842',
    name: 'order-service-prod',
    service: 'order-service',
    fromVer: 'v1.8.3',
    targetVer: 'v1.8.4',
    env: '生产环境 (prod)',
    template: '标准滚动发布 v4',
    strategy: '分批滚动 (1台/批)',
    hosts: ['host-01', 'host-02', 'host-03'],
    status: '部分失败',
    createdAt: '14:12',
    duration: '08:32',
    note: '订单主链路优化连接池与超时熔断参数，需完成全部 3 台主机发布。',
  },
  {
    id: '1841',
    name: 'payment-service-canary',
    service: 'payment-service',
    fromVer: 'v2.7.0',
    targetVer: 'v2.7.1',
    env: '生产环境 (prod)',
    template: '金丝雀灰度发布 v2',
    strategy: '金丝雀 10% 先行',
    hosts: ['host-01', 'host-02'],
    status: '待审批',
    createdAt: '13:48',
    duration: '等待门禁',
    note: '支付渠道异常重试策略加固，待发布负责人审批后触发执行。',
  },
  {
    id: '1840',
    name: 'inventory-sync-rollout',
    service: 'inventory-service',
    fromVer: 'v3.2.4',
    targetVer: 'v3.2.5',
    env: '生产环境 (prod)',
    template: '蓝绿无损切换 v3',
    strategy: '蓝绿切流后回收',
    hosts: ['host-01', 'host-02', 'host-03'],
    status: '全部成功',
    createdAt: '11:20',
    duration: '04:18',
    note: '库存扣减幂等键校验增强发布。',
  },
  {
    id: '1839',
    name: 'gateway-config-staging',
    service: 'gateway-proxy',
    fromVer: 'v1.4.0',
    targetVer: 'v1.4.1',
    env: '预发环境 (staging)',
    template: '标准滚动发布 v4',
    strategy: '全量并行',
    hosts: ['host-01', 'host-02'],
    status: '草稿',
    createdAt: '昨天 19:05',
    duration: '未开始',
    note: '预发网关限流规则热更新草稿，待补充参数校验后启动。',
  },
];

function getStatusTone(status: DeployTaskStatus): Tone {
  switch (status) {
    case '全部成功':
      return 'ok';
    case '部分失败':
      return 'danger';
    case '执行中':
      return 'run';
    case '待审批':
    case '已暂停':
      return 'warn';
    case '草稿':
    case '已取消':
    default:
      return 'idle';
  }
}

const emptyFormState = (): TaskFormState => ({
  name: '',
  service: 'order-service',
  fromVer: 'v1.8.4',
  targetVer: 'v1.8.5',
  env: '生产环境 (prod)',
  template: '标准滚动发布 v4',
  strategy: '分批滚动 (1台/批)',
  hosts: ['host-01', 'host-02', 'host-03'],
  note: '',
});

const DeployExecutionWorkbench: React.FC<{
  fixedMode?: 'list' | 'detail';
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedMode, onView, onToast }) => {
  const {
    deployJobs,
    addDeployJob,
    activeDeployJobId,
    setActiveDeployJobId,
    hosts: cmdbHosts,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const [localTasks, setTasks] = useState<DeployTaskRecord[]>(initialTasks);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(activeDeployJobId || '1842');
  const [internalMode, setViewMode] = useState<'list' | 'canvas'>(() =>
    activeDeployJobId && activeDeployJobId !== '1842' ? 'canvas' : 'list',
  );
  const viewMode: 'list' | 'canvas' =
    fixedMode === 'list' ? 'list' : fixedMode === 'detail' ? 'canvas' : internalMode;
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');

  const [zoom, setZoom] = useState<number | null>(null);
  const [selectedNode, setSelectedNode] = useState<string>('host-02');

  const tasks = useMemo<DeployTaskRecord[]>(() => {
    const localIds = new Set(localTasks.map((t) => t.id));
    const externalMapped: DeployTaskRecord[] = deployJobs
      .filter((j) => !localIds.has(j.id))
      .map((j) => ({
        id: j.id,
        name: j.name,
        service: j.service,
        fromVer: j.fromVer,
        targetVer: j.targetVer,
        env: j.env,
        template: j.template,
        strategy: j.strategy,
        hosts: j.targetIps.map((ip) => {
          const found = cmdbHosts.find((h) => h.ip === ip);
          return found ? found.name : ip;
        }),
        targetIps: j.targetIps,
        status: j.status,
        createdAt: j.createdAt,
        duration: j.duration,
        note: j.note,
      }));
    return [...externalMapped, ...localTasks];
  }, [deployJobs, localTasks, cmdbHosts]);

  useEffect(() => {
    if (activeDeployJobId) {
      setSelectedTaskId(activeDeployJobId);
      const matched = tasks.find((t) => t.id === activeDeployJobId);
      if (matched?.hosts[0]) {
        setSelectedNode(matched.hosts[0]);
      }
    }
  }, [activeDeployJobId, tasks]);
  const [selectedAttempt, setSelectedAttempt] = useState<'#2' | '#1'>('#2');
  const [host2Fixed, setHost2Fixed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [dockTab, setDockTab] = useState<LogDockTab>('logs');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  const [taskModalMode, setTaskModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formState, setFormState] = useState<TaskFormState>(emptyFormState);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeployTaskRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [retryModalOpen, setRetryModalOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [termInput, setTermInput] = useState('');
  const [termLines, setTermLines] = useState<string[]>([
    '[bastion] Connected to host-02 (10.24.6.22) via ephem-key #4412',
    '$ ss -tlnp | grep 8080',
    'LISTEN 0 128 0.0.0.0:8080 0.0.0.0:* users:(("java",pid=23817,fd=42))',
  ]);

  const getEffectiveStatus = (task: DeployTaskRecord): DeployTaskStatus => {
    if (task.id === '1842') {
      if (cancelled) return '已取消';
      if (host2Fixed) return '全部成功';
      if (paused) return '已暂停';
      return task.status;
    }
    return task.status;
  };

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? tasks[0],
    [tasks, selectedTaskId],
  );
  const activeStatus = activeTask ? getEffectiveStatus(activeTask) : '草稿';

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      const effective = getEffectiveStatus(t);
      const matchStatus = statusFilter === '全部' || effective === statusFilter;
      const matchQuery =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.service.toLowerCase().includes(q) ||
        t.template.toLowerCase().includes(q) ||
        t.env.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [tasks, query, statusFilter, cancelled, host2Fixed, paused]);

  const hosts: ExecutionTargetHost[] = useMemo(() => {
    const targetIds = activeTask?.hosts ?? ['host-01', 'host-02', 'host-03'];
    return targetIds.map((hid, idx) => {
      const explicitIp = activeTask?.targetIps?.[idx];
      const cmdbMatch = cmdbHosts.find((h) => h.name === hid || h.ip === explicitIp);
      const ip =
        explicitIp ??
        cmdbMatch?.ip ??
        HOST_CATALOG.find((item) => item.id === hid)?.ip ??
        '10.24.6.20';
      if (activeTask?.id === '1842') {
        if (hid === 'host-01') {
          return { id: hid, ip, status: 'ok', label: '成功', sub: `成功 · ${activeTask.targetVer}` };
        }
        if (hid === 'host-02') {
          return {
            id: hid,
            ip,
            status: cancelled ? 'idle' : host2Fixed ? 'ok' : 'fail',
            label: cancelled ? '已终止' : host2Fixed ? '重试成功' : '失败',
            sub: cancelled ? '已终止' : host2Fixed ? `重试成功 · ${activeTask.targetVer}` : '失败 · install',
          };
        }
        return {
          id: hid,
          ip,
          status: cancelled || paused ? 'idle' : host2Fixed ? 'ok' : 'run',
          label: cancelled ? '已取消' : paused ? '已暂停' : host2Fixed ? '成功' : '执行中',
          sub: cancelled ? '已取消' : paused ? '已暂停 · 62%' : host2Fixed ? `成功 · ${activeTask.targetVer}` : '执行中 · 62%',
        };
      }

      if (activeStatus === '全部成功') {
        return { id: hid, ip, status: 'ok', label: '成功', sub: `成功 · ${activeTask?.targetVer}` };
      }
      if (activeStatus === '执行中') {
        return { id: hid, ip, status: 'run', label: '执行中', sub: `滚动中 · ${activeTask?.targetVer}` };
      }
        return { id: hid, ip, status: 'idle', label: activeStatus, sub: `${activeStatus} · 待触发` };
    });
  }, [activeTask, activeStatus, cancelled, host2Fixed, paused, cmdbHosts]);

  const completedSteps =
    activeStatus === '全部成功'
      ? 9
      : activeStatus === '执行中'
        ? 6
        : activeStatus === '部分失败'
          ? 5
          : activeStatus === '待审批'
            ? 3
            : 0;
  const progressPct = Math.round((completedSteps / 9) * 100);

  const openCreateModal = () => {
    setFormState(emptyFormState());
    setFormError(null);
    setEditingTaskId(null);
    setTaskModalMode('create');
  };

  const openEditModal = (task: DeployTaskRecord) => {
      setFormState({
      name: task.name,
      service: task.service,
      fromVer: task.fromVer,
      targetVer: task.targetVer,
      env: task.env,
      template: task.template,
      strategy: task.strategy,
      hosts: ['host-01', 'host-02'],
      note: task.note,
    });
    setFormError(null);
    setEditingTaskId(task.id);
    setTaskModalMode('edit');
  };

  const toggleFormHost = (hostId: 'host-01' | 'host-02' | 'host-03') => {
    setFormState((prev) => {
      const exists = prev.hosts.includes(hostId);
      if (exists && prev.hosts.length === 1) {
        return prev;
      }
      return {
        ...prev,
        hosts: exists ? prev.hosts.filter((h) => h !== hostId) : [...prev.hosts, hostId].sort(),
      };
    });
  };

  const handleSaveTask = (launchImmediately = false) => {
    if (!formState.name.trim()) {
      setFormError('请填写部署任务名称');
      return;
    }
    if (!formState.targetVer.trim()) {
      setFormError('请填写目标发布版本');
      return;
    }
    if (formState.hosts.length === 0) {
      setFormError('请至少选择 1 台目标主机');
      return;
    }

    if (taskModalMode === 'create') {
      const maxId = tasks.reduce((acc, t) => Math.max(acc, Number(t.id) || 1840), 1842);
      const nextId = String(maxId + 1);
      const created: DeployTaskRecord = {
        id: nextId,
        name: formState.name.trim(),
        service: formState.service,
        fromVer: formState.fromVer.trim() || 'v1.0.0',
        targetVer: formState.targetVer.trim(),
        env: formState.env,
        template: formState.template,
        strategy: formState.strategy,
        hosts: [...formState.hosts],
        status: launchImmediately ? '执行中' : '草稿',
        createdAt: '刚刚',
        duration: launchImmediately ? '00:08' : '未开始',
        note: formState.note.trim() || '常规服务版本发布任务。',
      };
      const persisted = addDeployJob({
        name: created.name,
        kind: '服务发布',
        service: created.service,
        fromVer: created.fromVer,
        targetVer: created.targetVer,
        domain: '订单中心',
        env: created.env,
        template: created.template,
        strategy: created.strategy,
        credentialName: 'prod-deploy-key',
        targetIps: formState.hosts.map(
          (hid) => HOST_CATALOG.find((c) => c.id === hid)?.ip ?? '10.24.6.21',
        ),
        status: created.status,
        createdAt: created.createdAt,
        duration: created.duration,
        note: created.note,
      });
      setSelectedTaskId(persisted.id);
      setActiveDeployJobId(persisted.id);
      setTaskModalMode(null);
      if (launchImmediately) {
        if (fixedMode === 'list') {
          onView('deployTaskDetail');
        } else {
          setViewMode('canvas');
        }
      }
      onToast(
        launchImmediately ? `已创建并启动部署任务 #${persisted.id}` : `已新建部署任务草稿 #${persisted.id}`,
        `${created.name} · ${created.fromVer} → ${created.targetVer} (${created.hosts.length} 台主机)`,
      );
      return;
    }

    if (taskModalMode === 'edit' && editingTaskId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === editingTaskId
            ? {
                ...t,
                name: formState.name.trim(),
                service: formState.service,
                fromVer: formState.fromVer.trim() || t.fromVer,
                targetVer: formState.targetVer.trim(),
                env: formState.env,
                template: formState.template,
                strategy: formState.strategy,
                hosts: [...formState.hosts],
                note: formState.note.trim(),
              }
            : t,
        ),
      );
      setTaskModalMode(null);
      onToast(
        `已更新部署任务 #${editingTaskId}`,
        `${formState.name.trim()} · ${formState.targetVer} · ${formState.template}`,
      );
    }
  };

  const handleCloneTask = (task: DeployTaskRecord) => {
    const maxId = tasks.reduce((acc, t) => Math.max(acc, Number(t.id) || 1840), 1842);
    const nextId = String(maxId + 1);
    const cloned: DeployTaskRecord = {
      ...task,
      id: nextId,
      name: `${task.name}-copy`,
      status: '草稿',
      createdAt: '刚刚',
      duration: '未开始',
    };
    setTasks((prev) => [cloned, ...prev]);
    setSelectedTaskId(cloned.id);
    onToast(`已复制生成任务草稿 #${cloned.id}`, `基于 #${task.id} (${task.name}) 创建，可直接编辑后发布`);
  };

  const handleStartDraftOrPending = () => {
    if (!activeTask) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeTask.id ? { ...t, status: '执行中', duration: '00:12' } : t,
      ),
    );
    onToast(`已触发部署任务 #${activeTask.id}`, `${activeTask.name} 正在向 ${activeTask.hosts.length} 台主机滚动下发`);
  };

  const runTerminalCommand = (cmd: string) => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    let output = `[ok] executed '${trimmed}' (exit 0)`;
    if (trimmed.includes('8080')) {
      output = 'LISTEN 0 128 0.0.0.0:8080 users:(("java",pid=23817,fd=42))';
    } else if (trimmed.includes('systemctl')) {
      output = '● order-api.service - Order API Service\n   Active: activating (auto-restart) since 14:21:08 CST';
    } else if (trimmed.includes('kill')) {
      output = '[root@host-02] terminated PID 23817 · port 8080 released';
    }
    setTermLines((prev) => [...prev, `$ ${trimmed}`, output]);
    setTermInput('');
  };

  const taskColumns = ['任务编号', '任务名称', '组件', '版本变更', '目标环境', '执行模板', '状态'];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="安装部署 / 部署任务"
        title={
          fixedMode === 'detail'
            ? `部署任务详情 · #${activeTask?.id ?? selectedTaskId} ${activeTask?.name ?? ''}`
            : '部署任务'
        }
        badge={
          activeTask && fixedMode === 'detail' ? (
            <StatusBadge tone={getStatusTone(activeStatus)}>
              {activeStatus}
            </StatusBadge>
          ) : undefined
        }
        description="管理分批滚动部署任务、导入导出变更单据，并追踪实时 DAG 执行进度与单机节点日志。"
        extra={
          <div className="head-buttons">
            {fixedMode === 'detail' ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onView('execution')}
                >
                  <ArrowLeft size={13} />
                  <span>返回任务列表</span>
                </button>
                <select
                  className="select"
                  aria-label="切换部署任务"
                  value={selectedTaskId}
                  onChange={(e) => {
                    setSelectedTaskId(e.target.value);
                    setActiveDeployJobId(e.target.value);
                  }}
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.id} · {t.name} ({getEffectiveStatus(t)})
                    </option>
                  ))}
                </select>
              </>
            ) : !fixedMode ? (
              <div className="segmented">
                <button
                  type="button"
                  className={`whitespace-nowrap px-3 ${viewMode === 'list' ? 'on-blue' : ''}`}
                  onClick={() => setViewMode('list')}
                >
                  任务历史列表 ({tasks.length})
                </button>
                <button
                  type="button"
                  className={`whitespace-nowrap px-3 ${viewMode === 'canvas' ? 'on-blue' : ''}`}
                  onClick={() => setViewMode('canvas')}
                >
                  实时执行画布 {activeTask ? `#${activeTask.id}` : ''}
                </button>
              </div>
            ) : null}
            <button type="button" className="btn" onClick={() => onView('adhoc')}>
              <Terminal size={14} />
              <span>快速命令</span>
            </button>
            {viewMode === 'list' && (
              <>
                <button type="button" className="btn" onClick={() => setImportOpen(true)}>
                  <Upload size={14} />
                  <span>导入</span>
                </button>
                <button type="button" className="btn" onClick={() => setExportOpen(true)}>
                  <Download size={14} />
                  <span>导出</span>
                </button>
              </>
            )}
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <Plus size={15} />
              <span>新增部署任务</span>
            </button>
          </div>
        }
      />

      {activeTask && activeStatus === '全部成功' && Number(activeTask.id) > 1842 && (
        <div className="panel p-3.5 mb-4 border-[#abefc6] bg-[#ecfdf3] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-[#067647]">
            <CheckCircle2 size={18} className="shrink-0" />
            <div className="text-[13px]">
              <strong>
                任务 #{activeTask.id}（{activeTask.service} {activeTask.targetVer}）已在{' '}
                {activeTask.hosts.length} 台 CMDB 主机部署就绪并通过健康检查！
              </strong>
              <span className="block text-[12px]">
                目标节点：{activeTask.hosts.join(', ')}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                if (activeTask.targetIps?.[0]) {
                  setObservabilityFocus((prev) => ({
                    ...prev,
                    hostIp: activeTask.targetIps![0],
                  }));
                }
                onView('observability');
              }}
            >
              <Activity size={13} />
              <span>下一步：前往「可观测中心」查看主机与服务监控</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onView('dataSources')}
            >
              <span>核验采集覆盖矩阵</span>
            </button>
          </div>
        </div>
      )}

      {viewMode === 'list' && (
        <>
          <MetricCardGrid
            items={[
              {
                label: '部署任务总数',
                value: String(tasks.length),
                note: '覆盖生产与预发交付流水',
              },
              {
                label: '执行中 / 待审批',
                value: String(
                  tasks.filter((t) => {
                    const st = getEffectiveStatus(t);
                    return st === '执行中' || st === '待审批';
                  }).length,
                ),
                note: '点击任务行进入实时 DAG 追踪',
              },
              {
                label: '部分失败需人工介入',
                value: String(
                  tasks.filter((t) => getEffectiveStatus(t) === '部分失败').length,
                ),
                note: '支持单主机修复重试或一键回滚',
                tone: tasks.some((t) => getEffectiveStatus(t) === '部分失败')
                  ? 'danger'
                  : 'ok',
              },
              {
                label: '全部成功任务',
                value: String(
                  tasks.filter((t) => getEffectiveStatus(t) === '全部成功').length,
                ),
                note: '最近平均发布耗时 04m18s',
                tone: 'ok',
              },
            ]}
          />

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>部署任务历史台账 (Jobs)</strong>
                <small>
                  对标 Ansible AWX Jobs：点击任意任务行或「进入执行画布」切换至全屏 DAG 与主机实时日志工作台
                </small>
              </div>
            </div>

            <LegacySearchToolbar
              query={query}
              onQueryChange={setQuery}
              placeholder="搜索任务编号、任务名称、部署组件、环境或模板"
              filterOptions={['全部', '部分失败', '执行中', '待审批', '全部成功', '草稿', '已暂停', '已取消']}
              filterValue={statusFilter}
              onFilterChange={setStatusFilter}
              onReset={() => {
                setQuery('');
                setStatusFilter('全部');
              }}
              extra={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openCreateModal}
                >
                  <Plus size={13} />
                  <span>新增任务</span>
                </button>
              }
            />

            <LegacyAppTable>
              <thead>
                <tr>
                  <th>任务编号</th>
                  <th>任务名称 / 策略</th>
                  <th>部署组件与版本</th>
                  <th>环境 / 模板</th>
                  <th>目标主机</th>
                  <th>状态</th>
                  <th>创建时间 / 耗时</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleTasks.map((task) => {
                  const status = getEffectiveStatus(task);
                  const isSelected = activeTask?.id === task.id;
                  return (
                    <tr
                      key={task.id}
                      onClick={() => {
                        setSelectedTaskId(task.id);
                        setActiveDeployJobId(task.id);
                        if (fixedMode === 'list') {
                          onView('deployTaskDetail');
                        } else {
                          setViewMode('canvas');
                        }
                      }}
                      className={`cursor-pointer ${isSelected ? 'bg-[var(--primary-soft)]' : ''}`}
                    >
                      <td className="mono font-semibold text-[#155eef] whitespace-nowrap">
                        #{task.id}
                      </td>
                      <td>
                        <strong className="block whitespace-nowrap">{task.name}</strong>
                        <small className="text-[12px] text-[var(--text-secondary)]">{task.strategy}</small>
                      </td>
                      <td>
                        <span className="block font-medium whitespace-nowrap">{task.service}</span>
                        <small className="mono text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                          {task.fromVer} → {task.targetVer}
                        </small>
                      </td>
                      <td>
                        <span className="block whitespace-nowrap">{task.env}</span>
                        <small className="text-[12px] text-[var(--text-secondary)]">{task.template}</small>
                      </td>
                      <td className="mono text-[12px] whitespace-nowrap">
                        {task.hosts.length} 台 ({task.hosts.join(', ')})
                      </td>
                      <td className="whitespace-nowrap">
                        <StatusBadge tone={getStatusTone(status)}>{status}</StatusBadge>
                      </td>
                      <td className="tabular text-[var(--text-secondary)] whitespace-nowrap">
                        <span className="block text-[13px] text-[var(--text-primary)]">{task.createdAt}</span>
                        <small className="text-[12px]">{task.duration}</small>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm font-semibold"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTaskId(task.id);
                              setActiveDeployJobId(task.id);
                              if (fixedMode === 'list') {
                                onView('deployTaskDetail');
                              } else {
                                setViewMode('canvas');
                              }
                            }}
                          >
                            任务详情 ›
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(task);
                            }}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCloneTask(task);
                            }}
                          >
                            复制
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[#b42318]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(task);
                            }}
                          >
                            删除
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {visibleTasks.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center text-[var(--text-secondary)] py-8">
                      当前筛选条件下暂无部署任务，可点击右上角「新增部署任务」创建。
                    </td>
                  </tr>
                )}
              </tbody>
            </LegacyAppTable>
          </div>
        </>
      )}

      {viewMode === 'canvas' && activeTask && (
        <div id="exec-workbench-anchor">
          <div className="panel p-3.5 mb-3 flex items-center justify-between gap-4 flex-wrap">
            <div>
              {!fixedMode && (
                <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setViewMode('list')}
                  >
                    ← 返回任务列表
                  </button>
                  <select
                    className="filter-select font-semibold mono text-[#155eef]"
                    value={activeTask.id}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    aria-label="快速切换部署任务"
                  >
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.id} · {t.name}
                      </option>
                    ))}
                  </select>
                  <StatusBadge tone={getStatusTone(activeStatus)}>{activeStatus}</StatusBadge>
                </div>
              )}
              <div className="text-[13px] text-[var(--text-secondary)] tabular">
                <strong className="text-[var(--text-primary)]">{activeTask.env}</strong> ·{' '}
                <span className="mono">
                  {activeTask.service} ({activeTask.fromVer} → {activeTask.targetVer})
                </span>{' '}
                · 模板：{activeTask.template} · 策略：{activeTask.strategy} · 耗时{' '}
                <span className="mono">{activeTask.duration}</span>
              </div>
            </div>

            <div className="exec-progress">
              <strong>{completedSteps} / 9</strong>
              <small>步骤已完成</small>
              <div className="exec-progress-track">
                <span
                  className="exec-progress-fill"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor:
                      activeStatus === '全部成功'
                        ? '#22c55e'
                        : activeStatus === '已取消'
                          ? '#94a3b8'
                          : '#4f8cff',
                  }}
                />
              </div>
            </div>

            <div className="head-buttons">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => openEditModal(activeTask)}
              >
                <Pencil size={13} />
                <span>编辑</span>
              </button>

              {(activeStatus === '草稿' || activeStatus === '待审批') ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleStartDraftOrPending}
                >
                  <Play size={13} />
                  <span>{activeStatus === '待审批' ? '批准并执行' : '启动执行'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={activeStatus === '已取消' || activeStatus === '全部成功'}
                    onClick={() => {
                      if (activeTask.id === '1842') {
                        setPaused((p) => !p);
                      } else {
                        setTasks((prev) =>
                          prev.map((t) =>
                            t.id === activeTask.id
                              ? { ...t, status: t.status === '已暂停' ? '执行中' : '已暂停' }
                              : t,
                          ),
                        );
                      }
                      onToast(
                        activeStatus === '已暂停' ? '已恢复执行队列' : '已暂停部署任务',
                        `任务 #${activeTask.id} 运行中节点保持安全挂起`,
                      );
                    }}
                  >
                    <Pause size={13} />
                    <span>{activeStatus === '已暂停' ? '恢复执行' : '暂停'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={activeStatus === '已取消' || activeStatus === '全部成功'}
                    onClick={() => setCancelModalOpen(true)}
                  >
                    取消任务
                  </button>
                  {activeTask.id === '1842' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={host2Fixed || cancelled}
                      onClick={() => setRetryModalOpen(true)}
                    >
                      <RotateCcw size={13} />
                      <span>{host2Fixed ? '失败节点已恢复' : '仅重试失败节点'}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="exec-layout">
            <ExecutionStepRail
              hosts={hosts}
              selectedNode={selectedNode}
              onSelectNode={setSelectedNode}
              selectedAttempt={selectedAttempt}
              onSelectAttempt={setSelectedAttempt}
            />

            <section className="exec-center">
              <div className="canvas-caption">
                <span>执行流程 DAG · #{activeTask.id} ({activeTask.name})</span>
                <div className="caption-legend">
                  <span>
                    <i className="legend-dot ok" />
                    成功
                  </span>
                  <span>
                    <i className="legend-dot run" />
                    执行中
                  </span>
                  <span>
                    <i className="legend-dot fail" />
                    失败
                  </span>
                  <span>
                    <i className="legend-dot" />
                    等待
                  </span>
                </div>
              </div>

              <ScaledDagStage
                logicalWidth={920}
                logicalHeight={Math.max(540, 260 + hosts.length * 86)}
                zoom={zoom}
                onZoomChange={setZoom}
              >
                <svg className="stage-wires" viewBox="0 0 920 540">
                  <defs>
                    <marker
                      id="exec-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="7"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,1 L7,4 L0,7 Z" fill="#9aa8bc" />
                    </marker>
                  </defs>
                  <path d="M210 92 L240 92" markerEnd="url(#exec-arrow)" />
                  <path d="M430 92 L460 92" markerEnd="url(#exec-arrow)" />
                  <path d="M650 92 L664 92 L664 394" />
                  <path d="M664 222 L690 222" markerEnd="url(#exec-arrow)" />
                  <path d="M664 308 L690 308" markerEnd="url(#exec-arrow)" />
                  <path d="M664 394 L690 394" markerEnd="url(#exec-arrow)" />
                  <path d="M880 222 L900 222 L900 490 L884 490" markerEnd="url(#exec-arrow)" />
                  <path d="M880 308 L900 308" />
                  <path d="M880 394 L900 394" />
                </svg>

                <div
                  className="group-box"
                  style={{
                    left: 672,
                    top: 162,
                    width: 226,
                    height: Math.max(276, 36 + hosts.length * 86),
                  }}
                >
                  <span className="group-box-label">部署到 {hosts.length} 台主机</span>
                </div>

                <div className="flow-node" style={{ left: 20, top: 58 }}>
                  <span className={`node-dot ${completedSteps > 0 ? 'ok' : ''}`} />
                  <div className="flow-node-body">
                    <strong>发布预检</strong>
                    <small>{completedSteps > 0 ? '成功 · 4s' : '等待启动'}</small>
                  </div>
                </div>
                <div className="flow-node" style={{ left: 240, top: 58 }}>
                  <span className={`node-dot ${completedSteps > 1 ? 'ok' : ''}`} />
                  <div className="flow-node-body">
                    <strong>分发制品</strong>
                    <small>{completedSteps > 1 ? `${activeTask.targetVer} · 18s` : '待分发'}</small>
                  </div>
                </div>
                <div className="flow-node" style={{ left: 460, top: 58 }}>
                  <span className={`node-dot ${completedSteps > 2 ? 'ok' : ''}`} />
                  <div className="flow-node-body">
                    <strong>停止旧版本</strong>
                    <small>{completedSteps > 2 ? '成功 · 6s' : '待执行'}</small>
                  </div>
                </div>

                {hosts.map((h, i) => (
                  <button
                    type="button"
                    key={h.id}
                    className={`flow-node ${h.status === 'fail' ? 'failed' : ''} ${
                      selectedNode === h.id ? 'chosen' : ''
                    }`}
                    style={{ left: 690, top: 188 + i * 86 }}
                    onClick={() => setSelectedNode(h.id)}
                  >
                    <span className={`node-dot ${h.status}`} />
                    <div className="flow-node-body">
                      <strong>{h.id}</strong>
                      <small>{h.sub}</small>
                    </div>
                  </button>
                ))}

                <button
                  type="button"
                  className={`flow-node ${selectedNode === 'health' ? 'chosen' : ''}`}
                  style={{ left: 690, top: Math.max(456, 206 + hosts.length * 86) }}
                  onClick={() => setSelectedNode('health')}
                >
                  <span className={`node-dot ${activeStatus === '全部成功' ? 'ok' : ''}`} />
                  <div className="flow-node-body">
                    <strong>健康检查</strong>
                    <small>
                      {activeStatus === '全部成功' ? `全部 ${hosts.length} 台通过` : '等待上游完成'}
                    </small>
                  </div>
                </button>
              </ScaledDagStage>
            </section>

            <aside className="failure-panel">
              <div className="failure-title">
                <span className="failure-badge">
                  {activeTask.id === '1842' && selectedNode === 'host-02' && !host2Fixed ? (
                    <AlertTriangle size={17} />
                  ) : (
                    <Server size={17} />
                  )}
                </span>
                <div>
                  <small>
                    {activeTask.id === '1842' && selectedNode === 'host-02' && !host2Fixed
                      ? '失败节点'
                      : '节点详情'}
                  </small>
                  <strong>
                    {selectedNode === 'health'
                      ? '健康检查门禁'
                      : `${selectedNode} / 安装应用`}
                  </strong>
                </div>
              </div>

              {activeTask.id === '1842' && selectedNode === 'host-02' && !host2Fixed ? (
                <>
                  <div className="dark-section-block">
                    <label>直接原因</label>
                    <strong>端口 8080 已被占用</strong>
                    <p>
                      检测到进程 java（PID 23817）正在监听目标端口，安装脚本已安全退出。
                    </p>
                  </div>
                  <div className="dark-section-block">
                    <label>建议操作</label>
                    <ol>
                      <li>确认旧进程是否属于当前服务</li>
                      <li>停止冲突进程或修改服务端口</li>
                      <li>点击上方“仅重试失败节点”</li>
                    </ol>
                  </div>
                </>
              ) : (
                <div className="dark-section-block">
                  <label>任务与节点说明</label>
                  <strong style={{ color: activeStatus === '全部成功' ? '#067647' : '#155eef' }}>
                    {activeStatus === '全部成功'
                      ? 'HTTP 200 连续探测通过'
                      : `${activeTask.service} (${activeTask.targetVer}) · ${activeStatus}`}
                  </strong>
                  <p>{activeTask.note}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setTerminalOpen(true)}
                >
                  打开主机终端
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onView('cmdb')}
                >
                  查看 CMDB 主机
                </button>
              </div>

              <div className="flex flex-col gap-2 mt-4">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-between"
                  onClick={() => openEditModal(activeTask)}
                >
                  <span>编辑任务参数</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-between"
                  onClick={() => onView('logs')}
                >
                  <span>查看相关日志</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-between"
                  onClick={() => onView('instances')}
                >
                  <span>查看服务实例</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm justify-between"
                  onClick={() => setDockTab('audit')}
                >
                  <span>查看审计记录</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </aside>
          </div>

          <TaskLogViewer
            dockTab={dockTab}
            onDockTabChange={setDockTab}
            dockCollapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
            autoScroll={autoScroll}
            onToggleAutoScroll={() => setAutoScroll((v) => !v)}
            host2Fixed={host2Fixed}
            onDownload={() =>
              onToast('日志已导出', `deploy-${activeTask.id}-${selectedNode}.log`)
            }
          />
        </div>
      )}

      <LegacyAppModal
        visible={taskModalMode !== null}
        size="lg"
        title={
          taskModalMode === 'edit' && editingTaskId
            ? `编辑部署任务 · #${editingTaskId}`
            : '新增部署任务'
        }
        subtitle="配置部署服务组件、目标版本、执行模板与主机分发范围"
        onCancel={() => setTaskModalMode(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setTaskModalMode(null)}>
              取消
            </button>
            {taskModalMode === 'create' ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleSaveTask(false)}
                >
                  保存为草稿
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleSaveTask(true)}
                >
                  创建并立即执行
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSaveTask(false)}
              >
                保存修改
              </button>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-3">
          {formError && (
            <div className="insight-box danger m-0">
              <p className="text-[#b42318]">{formError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>
                任务名称 <em className="text-[#d92d20] not-italic">*</em>
              </span>
              <input
                value={formState.name}
                onChange={(e) => {
                  setFormError(null);
                  setFormState((p) => ({ ...p, name: e.target.value }));
                }}
                placeholder="例如：billing-api-prod-release"
              />
            </label>
            <label className="form-field m-0">
              <span>部署组件 / 服务</span>
              <select
                value={formState.service}
                onChange={(e) => setFormState((p) => ({ ...p, service: e.target.value }))}
              >
                <option value="order-service">order-service</option>
                <option value="payment-service">payment-service</option>
                <option value="inventory-service">inventory-service</option>
                <option value="gateway-proxy">gateway-proxy</option>
                <option value="billing-api">billing-api</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>当前基线版本（回滚包）</span>
              <input
                value={formState.fromVer}
                onChange={(e) => setFormState((p) => ({ ...p, fromVer: e.target.value }))}
                placeholder="例如：v1.8.4"
              />
            </label>
            <label className="form-field m-0">
              <span>
                目标发布版本 <em className="text-[#d92d20] not-italic">*</em>
              </span>
              <input
                value={formState.targetVer}
                onChange={(e) => {
                  setFormError(null);
                  setFormState((p) => ({ ...p, targetVer: e.target.value }));
                }}
                placeholder="例如：v1.8.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="form-field m-0">
              <span>目标环境</span>
              <select
                value={formState.env}
                onChange={(e) => setFormState((p) => ({ ...p, env: e.target.value }))}
              >
                <option value="生产环境 (prod)">生产环境 (prod)</option>
                <option value="预发环境 (staging)">预发环境 (staging)</option>
                <option value="测试环境 (test)">测试环境 (test)</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>执行模板</span>
              <select
                value={formState.template}
                onChange={(e) => setFormState((p) => ({ ...p, template: e.target.value }))}
              >
                <option value="标准滚动发布 v4">标准滚动发布 v4</option>
                <option value="金丝雀灰度发布 v2">金丝雀灰度发布 v2</option>
                <option value="蓝绿无损切换 v3">蓝绿无损切换 v3</option>
                <option value="K8s 清单安全发布">K8s 清单安全发布</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>发布并发策略</span>
              <select
                value={formState.strategy}
                onChange={(e) => setFormState((p) => ({ ...p, strategy: e.target.value }))}
              >
                <option value="分批滚动 (1台/批)">分批滚动 (1台/批)</option>
                <option value="全量并行">全量并行</option>
                <option value="金丝雀 10% 先行">金丝雀 10% 先行</option>
                <option value="蓝绿切流后回收">蓝绿切流后回收</option>
              </select>
            </label>
          </div>

          <div className="form-field m-0">
            <span>目标主机矩阵（至少选择 1 台）</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {HOST_CATALOG.map((h) => {
                const checked = formState.hosts.includes(h.id);
                return (
                  <label
                    key={h.id}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-[13px] transition-colors ${
                      checked
                        ? 'bg-[var(--primary-soft)] border-[#98b9fa] text-[var(--text-primary)]'
                        : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="w-4 h-4 accent-[var(--primary)]"
                      checked={checked}
                      onChange={() => toggleFormHost(h.id)}
                    />
                    <span className="font-semibold">{h.id}</span>
                    <small className="mono text-[12px] text-[var(--text-secondary)] ml-auto">{h.ip}</small>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="form-field m-0">
            <span>变更说明 / 发布备注</span>
            <textarea
              value={formState.note}
              onChange={(e) => setFormState((p) => ({ ...p, note: e.target.value }))}
              placeholder="描述本次发布包含的功能变更、配置项调整或注意事项"
            />
          </label>
        </div>
      </LegacyAppModal>

      {deleteTarget && (
        <ConfirmActionModal
          visible={true}
          tone="danger"
          title={`确认删除部署任务 #${deleteTarget.id}`}
          subtitle={`${deleteTarget.name} (${deleteTarget.fromVer} → ${deleteTarget.targetVer})`}
          summaryRows={[
            { label: '部署组件', value: deleteTarget.service },
            { label: '目标环境', value: deleteTarget.env },
            { label: '目标主机', value: deleteTarget.hosts.join(', ') },
          ]}
          warningText="删除后该部署任务记录将从台账中移除（不会回滚已在线运行的业务实例）。"
          confirmLabel="确认删除"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const remaining = tasks.filter((t) => t.id !== deleteTarget.id);
            setTasks(remaining);
            if (selectedTaskId === deleteTarget.id && remaining[0]) {
              setSelectedTaskId(remaining[0].id);
            }
            onToast(`已删除部署任务 #${deleteTarget.id}`, deleteTarget.name);
            setDeleteTarget(null);
          }}
        />
      )}

      <ConfirmActionModal
        visible={cancelModalOpen}
        tone="danger"
        title={`确认终止部署任务 #${activeTask?.id ?? '1842'}`}
        subtitle={`${activeTask?.name ?? 'order-service-prod'} (${activeTask?.fromVer ?? ''} → ${activeTask?.targetVer ?? ''})`}
        summaryRows={[
          { label: '已完成主机', value: 'host-01' },
          { label: '待处理主机', value: activeTask?.hosts.slice(1).join(', ') || 'host-02, host-03' },
          { label: '保留策略', value: '保留现场日志与自动回滚快照' },
        ]}
        warningText="取消后将停止尚未完成的节点部署，但不会自动回滚已完成切换的 host-01。请根据需要决定是否回退版本。"
        requireAck
        confirmLabel="确认终止任务"
        onCancel={() => setCancelModalOpen(false)}
        onConfirm={() => {
          if (activeTask?.id === '1842') {
            setCancelled(true);
            setPaused(false);
          } else if (activeTask) {
            setTasks((prev) =>
              prev.map((t) => (t.id === activeTask.id ? { ...t, status: '已取消' } : t)),
            );
          }
          setCancelModalOpen(false);
          onToast(`已终止部署任务 #${activeTask?.id ?? '1842'}`, '已保留现场日志与回滚包快照');
        }}
      />

      <ConfirmActionModal
        visible={retryModalOpen}
        tone="warn"
        title="仅重试失败节点 (host-02)"
        subtitle="将自动释放残留进程并恢复下游健康检查"
        summaryRows={[
          { label: '重试目标', value: 'host-02 (10.24.6.22)' },
          { label: '前置动作', value: '安全终止占用 8080 端口的 PID 23817' },
          { label: '后续联动', value: 'host-02 成功后自动进入健康检查门禁' },
        ]}
        warningText="不会重新部署已成功的 host-01，仅对失败节点执行清理并拉起 v1.8.4。"
        confirmLabel="立即重试 host-02"
        onCancel={() => setRetryModalOpen(false)}
        onConfirm={() => {
          setHost2Fixed(true);
          setPaused(false);
          setRetryModalOpen(false);
          onToast('已触发失败节点重试', 'host-02 端口释放后重新安装成功，下游健康检查通过');
        }}
      />

      <LegacyAppModal
        visible={terminalOpen}
        size="lg"
        title={`受控堡垒终端 · ${selectedNode === 'health' ? 'host-02' : selectedNode}`}
        subtitle="全程录像审计 · 仅授权部署故障排查命令"
        onCancel={() => setTerminalOpen(false)}
        footer={
          <button type="button" className="btn btn-sm" onClick={() => setTerminalOpen(false)}>
            断开终端会话
          </button>
        }
      >
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-[12px] text-[var(--text-secondary)] flex items-center gap-1">
            <Terminal size={13} /> 快捷诊断：
          </span>
          {[
            'ss -tlnp | grep 8080',
            'systemctl status order-api',
            'kill -15 23817',
          ].map((cmd) => (
            <button
              key={cmd}
              type="button"
              className="btn btn-sm mono text-[12px]"
              onClick={() => runTerminalCommand(cmd)}
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="rounded-lg bg-[#0f172a] text-[#e2e8f0] p-3.5 font-mono text-[12px] leading-relaxed h-60 overflow-y-auto whitespace-pre-wrap">
          {termLines.map((line, idx) => (
            <div key={idx} className={line.startsWith('$') ? 'text-[#7dd3fc]' : ''}>
              {line}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runTerminalCommand(termInput);
          }}
          className="flex items-center gap-2 mt-3"
        >
          <input
            className="flex-1 h-9 px-3 rounded-lg border border-[#d0d7e2] mono text-[13px]"
            value={termInput}
            onChange={(e) => setTermInput(e.target.value)}
            placeholder="输入诊断命令（如 ls -la /data/order-api）后按回车执行"
          />
          <button type="submit" className="btn btn-primary btn-sm">
            执行
          </button>
        </form>
      </LegacyAppModal>

      <DataImportModal
        visible={importOpen}
        title="部署任务清单"
        columns={taskColumns}
        sampleRows={[
          ['1843', 'billing-api-prod', 'billing-api', 'v2.1.0 → v2.1.1', '生产环境 (prod)', '标准滚动发布 v4', '草稿'],
          ['1844', 'notify-relay-staging', 'order-service', 'v1.8.4 → v1.8.5', '预发环境 (staging)', '金丝雀灰度发布 v2', '草稿'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const added: DeployTaskRecord[] = importedRows.map((cells, idx) => {
            const verParts = (cells[3] || 'v1.0.0 → v1.0.1').split(/→|->/).map((s) => s.trim());
            const rawStatus = cells[6] as DeployTaskStatus;
            const validStatus: DeployTaskStatus =
              rawStatus === '执行中' ||
              rawStatus === '待审批' ||
              rawStatus === '全部成功' ||
              rawStatus === '部分失败' ||
              rawStatus === '已暂停' ||
              rawStatus === '已取消'
                ? rawStatus
                : '草稿';
            return {
              id: cells[0]?.replace(/^#/, '') || String(1845 + idx),
              name: cells[1] || `imported-task-${idx + 1}`,
              service: cells[2] || 'order-service',
              fromVer: verParts[0] || 'v1.0.0',
              targetVer: verParts[1] || 'v1.0.1',
              env: cells[4] || '生产环境 (prod)',
              template: cells[5] || '标准滚动发布 v4',
              strategy: '分批滚动 (1台/批)',
              hosts: ['host-01', 'host-02', 'host-03'],
              status: validStatus,
              createdAt: '刚刚导入',
              duration: '未开始',
              note: '通过批量任务清单导入创建。',
            };
          });
          setTasks((prev) => {
            if (mode === 'upsert') {
              const incomingIds = new Set(added.map((a) => a.id));
              return [...added, ...prev.filter((t) => !incomingIds.has(t.id))];
            }
            return [...added, ...prev];
          });
          if (added[0]) {
            setSelectedTaskId(added[0].id);
          }
          setImportOpen(false);
          onToast(`已导入 ${added.length} 条部署任务`, mode === 'upsert' ? '按任务编号覆盖更新' : '已追加到部署任务台账');
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title="部署任务台账"
        columns={taskColumns}
        filteredRows={visibleTasks.map((t) => [
          `#${t.id}`,
          t.name,
          t.service,
          `${t.fromVer} → ${t.targetVer}`,
          t.env,
          t.template,
          getEffectiveStatus(t),
        ])}
        allRows={tasks.map((t) => [
          `#${t.id}`,
          t.name,
          t.service,
          `${t.fromVer} → ${t.targetVer}`,
          t.env,
          t.template,
          getEffectiveStatus(t),
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </LegacyPageContainer>
  );
};

export default DeployExecutionWorkbench;
