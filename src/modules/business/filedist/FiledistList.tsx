import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Progress,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconArrowRight,
  IconCheckCircle,
  IconDelete,
  IconDesktop,
  IconDownload,
  IconEdit,
  IconExclamationCircle,
  IconSend,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailNote,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
  type OpsFiledistJobRecord,
} from '../shared';

interface TargetRow {
  host: string;
  ip: string;
  conn: string;
  pct: number;
  hash: string;
  result: string;
  tone: 'ok' | 'run' | 'danger';
}

const targetCols = ['目标主机', 'IP 地址', '连接状态', '上传进度', '完整性校验', '结果'];

const FiledistList: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    filedistJobs,
    removeFiledistJob,
    setActiveFiledistId,
    workflowTargetIps,
    setWorkflowTargetIps,
  } = useOpsWorkflow();
  const [targets, setTargets] = useState<TargetRow[]>([
    { host: 'ops-prod-01', ip: '10.24.6.21', conn: '已连接', pct: 100, hash: '已校验', result: '成功', tone: 'ok' },
    { host: 'ops-prod-02', ip: '10.24.6.22', conn: '已连接', pct: 72, hash: '传输中', result: '分发中', tone: 'run' },
    { host: 'ops-prod-03', ip: '10.24.6.23', conn: '指纹变化', pct: 0, hash: '待确认', result: '已阻塞', tone: 'danger' },
  ]);
  const [cmdbPickOpen, setCmdbPickOpen] = useState(false);
  const [pickedCmdbIps, setPickedCmdbIps] = useState<string[]>([]);

  useEffect(() => {
    if (workflowTargetIps.length > 0) {
      const matched = hosts.filter((h) => workflowTargetIps.includes(h.ip));
      if (matched.length > 0) {
        setTargets((prev) => {
          const existingIps = new Set(prev.map((p) => p.ip));
          const injected: TargetRow[] = matched
            .filter((h) => !existingIps.has(h.ip))
            .map((h) => ({
              host: h.name,
              ip: h.ip,
              conn: `已连接 (${h.credentialName})`,
              pct: 100,
              hash: 'SHA-256 已校验',
              result: '新带入下发成功',
              tone: 'ok',
            }));
          return [...injected, ...prev];
        });
      }
    }
  }, [workflowTargetIps, hosts]);

  const [taskMeta, setTaskMeta] = useState({
    name: 'nginx-prod-config #FD-2841',
    file: 'nginx.conf',
    remotePath: '/etc/nginx/nginx.conf',
    batch: '每批 8 台 · 间隔 10s',
  });
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);
  const [taskPaused, setTaskPaused] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [pauseConfirmOpen, setPauseConfirmOpen] = useState(false);
  const [fingerprintOpen, setFingerprintOpen] = useState(false);
  const [fingerprintAck, setFingerprintAck] = useState(false);
  const [detailTarget, setDetailTarget] = useState<TargetRow | null>(null);
  const [editTaskOpen, setEditTaskOpen] = useState(false);

  const visibleTargets = targets.filter((t) => (onlyAbnormal ? t.tone !== 'ok' : true));
  const hasBlocked = targets.some((t) => t.tone === 'danger');

  const approveFingerprintAndRetry = () => {
    setTargets((prev) =>
      prev.map((t) =>
        t.tone === 'danger'
          ? { ...t, conn: '已连接', pct: 100, hash: '已校验', result: '重试成功', tone: 'ok' }
          : t,
      ),
    );
    setFingerprintOpen(false);
    setFingerprintAck(false);
    onToast('已完成指纹复核并重试', '目标节点校验通过并完成文件分发');
  };

  const retransferTarget = (host: string) => {
    setTargets((prev) =>
      prev.map((t) =>
        t.host === host
          ? { ...t, conn: '已连接', pct: 100, hash: '已校验', result: '重传成功', tone: 'ok' }
          : t,
      ),
    );
    onToast(`已重新下发文件至 ${host}`, `${taskMeta.file} SHA-256 校验通过`);
  };

  const toExportRows = (list: TargetRow[]) =>
    list.map((r) => [r.host, r.ip, r.conn, `${r.pct}%`, r.hash, r.result]);

  const handleImportTargets = (rows: string[][], mode: 'append' | 'upsert') => {
    const added: TargetRow[] = rows.map((r) => ({
      host: r[0],
      ip: r[1] || '10.24.6.30',
      conn: '已连接',
      pct: 100,
      hash: '已校验',
      result: '成功',
      tone: 'ok',
    }));
    setTargets((prev) => {
      if (mode === 'upsert') {
        const next = [...prev];
        added.forEach((item) => {
          const idx = next.findIndex((x) => x.host === item.host);
          if (idx >= 0) next[idx] = item;
          else next.push(item);
        });
        return next;
      }
      return [...prev, ...added];
    });
    setImportOpen(false);
    onToast(`已导入 ${added.length} 台分发目标主机`, taskMeta.name);
  };

  const historyColumns: ColumnProps<OpsFiledistJobRecord>[] = [
    {
      title: '单号 / 任务名称',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (_: unknown, r: OpsFiledistJobRecord) => (
        <Tooltip content={`#${r.id} · ${r.name}`}>
          <Button
            type="text"
            size="mini"
            className="!px-0 font-medium"
            onClick={() => {
              setActiveFiledistId(r.id);
              onView?.('filedistDetail');
            }}
          >
            #{r.id} · {r.name}
          </Button>
        </Tooltip>
      ),
    },
    {
      title: '受控文件 / 目标路径',
      dataIndex: 'fileName',
      width: 300,
      ellipsis: true,
      render: (_: unknown, r: OpsFiledistJobRecord) => {
        const label = `${r.fileName} (${r.fileVersion}) → ${r.remotePath}`;
        return (
          <Tooltip content={label}>
            <span className="block mono text-caption truncate">{label}</span>
          </Tooltip>
        );
      },
    },
    {
      title: '目标主机',
      dataIndex: 'targets',
      width: 110,
      render: (_: unknown, r: OpsFiledistJobRecord) => (
        <span className="tabular whitespace-nowrap">{r.targets.length} 台</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 130,
      render: (_: unknown, r: OpsFiledistJobRecord) => (
        <StatusBadge tone={r.tone}>{r.status}</StatusBadge>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, r: OpsFiledistJobRecord) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setActiveFiledistId(r.id);
              onView?.('filedistDetail');
            }}
          >
            详情
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => {
              setTaskMeta({
                name: `${r.name} #${r.id}`,
                file: r.fileName,
                remotePath: r.remotePath,
                batch: '每批 8 台 · 间隔 10s',
              });
              setEditTaskOpen(true);
            }}
          >
            编辑重发
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => {
              removeFiledistJob(r.id);
              onToast('已删除分发任务记录', `#${r.id} · ${r.name}`);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const matrixColumns: ColumnProps<TargetRow>[] = [
    {
      title: '目标主机',
      dataIndex: 'host',
      width: 180,
      ellipsis: true,
      render: (_: unknown, r: TargetRow) => (
        <div className="min-w-0">
          <Tooltip content={r.host}>
            <span className="block font-medium text-[var(--text-primary)] truncate">
              {r.host}
            </span>
          </Tooltip>
          <span className="block mono text-caption text-[var(--text-tertiary)]">{r.ip}</span>
        </div>
      ),
    },
    {
      title: '连接状态',
      dataIndex: 'conn',
      width: 150,
      render: (_: unknown, r: TargetRow) => (
        <StatusBadge tone={r.tone === 'danger' ? 'danger' : 'ok'}>{r.conn}</StatusBadge>
      ),
    },
    {
      title: '上传进度',
      dataIndex: 'pct',
      width: 170,
      render: (val: number) => <Progress percent={val} size="small" />,
    },
    {
      title: '完整性校验',
      dataIndex: 'hash',
      width: 140,
      render: (val: string) => <span className="whitespace-nowrap">{val}</span>,
    },
    {
      title: '结果',
      dataIndex: 'result',
      width: 130,
      render: (_: unknown, r: TargetRow) => <StatusBadge tone={r.tone}>{r.result}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, r: TargetRow) =>
        r.tone === 'danger' ? (
          <Button
            type="primary"
            size="mini"
            onClick={() => {
              setFingerprintAck(false);
              setFingerprintOpen(true);
            }}
          >
            复核并重试
          </Button>
        ) : (
          <Space size={4}>
            <Button type="text" size="mini" onClick={() => setDetailTarget(r)}>
              详情
            </Button>
            <Button type="text" size="mini" onClick={() => retransferTarget(r.host)}>
              重传
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              onClick={() => {
                setTargets((prev) => prev.filter((item) => item.host !== r.host));
                onToast('已从当前分发矩阵移除目标', `${r.host} (${r.ip})`);
              }}
            >
              移除
            </Button>
          </Space>
        ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 分发任务"
        title="配置文件批量分发"
        description="以目标矩阵跟踪连接、传输、校验和失败重试"
        action="新建分发任务"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '文件分发')}
      />

      <MetricCardGrid
        items={[
          { label: '进行中任务', value: '3', note: '覆盖 38 个目标' },
          { label: '今日成功率', value: '97.8%', note: '成功 184 / 失败 4', tone: 'ok' },
          { label: '待复核指纹', value: String(hasBlocked ? 2 : 0), note: '主机身份发生变化', tone: 'warn' },
          { label: '已管理文件', value: '126', note: '占用 18.4 GB' },
        ]}
      />

      {workflowTargetIps.length > 0 ? (
        <Alert
          className="mb-4"
          type="info"
          content={
            <span>
              <span className="font-medium">
                已从 CMDB 带入 {workflowTargetIps.length} 台分发目标主机并注入执行矩阵：
              </span>
              <span className="mono ml-2 text-caption">{workflowTargetIps.join(', ')}</span>
            </span>
          }
          action={
            <Button size="small" onClick={() => setWorkflowTargetIps([])}>
              清除上游标记
            </Button>
          }
        />
      ) : null}

      <Card
        className="page-panel mb-4"
        title={`分发任务历史单据 (${filedistJobs.length})`}
        extra={
          <span className="text-caption text-[var(--text-tertiary)]">
            点击任意分发单号进入独立二级详情页核验逐机 SHA-256 与审计时间线
          </span>
        }
      >
        <AppTable<OpsFiledistJobRecord>
          data={filedistJobs}
          rowKey="id"
          columns={historyColumns}
          scroll={{ x: 'max-content' }}
          pagination={false}
          emptyText="暂无历史分发单据"
        />
      </Card>

      <Card className="page-panel mb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[var(--panel-border)]">
          <div className="flex items-center gap-3">
            <span className="record-badge-icon">
              <IconSend />
            </span>
            <div>
              <span className="block font-medium text-[var(--text-primary)]">{taskMeta.name}</span>
              <span className="text-caption text-[var(--text-secondary)]">
                {taskMeta.file} · 12.8 KB · 目标 {targets.length} 台
              </span>
            </div>
          </div>
          <Space size={8}>
            <StatusBadge tone={taskPaused ? 'warn' : 'run'}>
              {taskPaused ? '已暂停 72%' : '执行中 72%'}
            </StatusBadge>
            <Button size="small" onClick={() => setPauseConfirmOpen(true)}>
              {taskPaused ? '恢复任务' : '暂停'}
            </Button>
          </Space>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-4 text-center">
          {[
            { name: '准备文件', sub: 'SHA-256 已校验', done: true },
            { name: '连接目标', sub: '22 / 24 已连接', done: true },
            { name: '并行分发', sub: '16 / 24 已完成', running: true },
            { name: '远端校验', sub: '等待传输完成' },
            { name: '任务完成', sub: '结果汇总' },
          ].map((s, idx) => (
            <div
              key={s.name}
              className="p-3 rounded-[var(--radius-lg)] bg-[var(--panel-muted)] border border-[var(--panel-border)]"
            >
              <div className="flex items-center justify-center gap-1.5 mb-1">
                {s.done ? (
                  <IconCheckCircle className="text-[var(--color-success)]" />
                ) : (
                  <span className="text-caption font-semibold text-[var(--brand-primary)]">
                    {idx + 1}.
                  </span>
                )}
                <span className="font-medium text-body-sm">{s.name}</span>
              </div>
              <span className="block text-caption text-[var(--text-secondary)]">{s.sub}</span>
            </div>
          ))}
        </div>
      </Card>

      <PageSplitLayout
        rail={
          <SideRailPanel title="任务摘要">
            <dl className="kv-dl">
              <dt>分发策略</dt>
              <dd>{taskMeta.batch}</dd>
              <dt>失败策略</dt>
              <dd>失败后停止当前批次</dd>
              <dt>远端路径</dt>
              <dd className="mono">{taskMeta.remotePath}</dd>
              <dt>覆盖策略</dt>
              <dd>原文件自动备份</dd>
            </dl>
            <div className="my-3">
              <SideRailNote
                tone={hasBlocked ? 'warning' : 'neutral'}
                title="安全检查"
                description={
                  hasBlocked
                    ? '22 个 SSH 指纹匹配，ops-prod-03 指纹变化需人工复核。'
                    : '全部目标主机 SSH 主机指纹已复核通过并完成校验。'
                }
              />
            </div>
            <Button
              type="primary"
              long
              disabled={!hasBlocked}
              onClick={() => {
                setFingerprintAck(false);
                setFingerprintOpen(true);
              }}
            >
              {hasBlocked ? (
                <span className="inline-flex items-center gap-1.5">
                  <span>仅重试失败目标</span>
                  <IconArrowRight />
                </span>
              ) : (
                '全部失败目标已复核通过'
              )}
            </Button>
          </SideRailPanel>
        }
      >
        <Card
          className="page-panel"
          title={
            <div>
              <div className="font-medium">目标执行矩阵</div>
              <div className="text-caption font-normal text-[var(--text-tertiary)]">
                失败目标可独立重试，不影响已成功主机
              </div>
            </div>
          }
          extra={
            <Space size={8} wrap>
              <Button
                type="primary"
                size="small"
                icon={<IconDesktop />}
                onClick={() => {
                  setPickedCmdbIps([]);
                  setCmdbPickOpen(true);
                }}
              >
                从 CMDB 选择主机 ({hosts.length})
              </Button>
              <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                导入目标
              </Button>
              <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                导出清单
              </Button>
              <Button
                size="small"
                type={onlyAbnormal ? 'primary' : 'secondary'}
                onClick={() => setOnlyAbnormal((v) => !v)}
              >
                {onlyAbnormal ? '显示全部' : '仅看异常'}
              </Button>
            </Space>
          }
        >
          <AppTable<TargetRow>
            rowKey="host"
            data={visibleTargets}
            columns={matrixColumns}
            scroll={{ x: 'max-content' }}
            pagination={false}
            emptyText="当前筛选条件下暂无目标主机"
          />
        </Card>
      </PageSplitLayout>

      <DataImportModal
        visible={importOpen}
        title="分发目标主机清单"
        columns={targetCols}
        sampleRows={[
          ['web-prod-05', '10.24.6.25', '已连接', '0%', '待分发', '等待下发'],
          ['web-prod-06', '10.24.6.26', '已连接', '0%', '待分发', '等待下发'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={handleImportTargets}
      />

      <DataExportModal
        visible={exportOpen}
        title="分发目标执行矩阵"
        columns={targetCols}
        filteredRows={toExportRows(visibleTargets)}
        allRows={toExportRows(targets)}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, taskMeta.name)}
      />

      <ResourceFormModal
        visible={createOpen}
        title="新建配置文件分发任务"
        subtitle="从受控文件库选择基线配置并指定目标主机批次策略"
        submitLabel="下发分发任务"
        fields={[
          {
            name: 'name',
            label: '任务名称',
            required: true,
            defaultValue: 'payment-env-sync #FD-2845',
          },
          {
            name: 'file',
            label: '受控源文件',
            type: 'select',
            options: ['nginx.conf', 'order-service.env', 'prometheus.yml', 'tls-wildcard.crt'],
            required: true,
          },
          {
            name: 'remotePath',
            label: '远端目标路径',
            required: true,
            defaultValue: '/etc/nginx/nginx.conf',
          },
          {
            name: 'batch',
            label: '并发批次策略',
            type: 'select',
            options: [
              '每批 8 台 · 间隔 10s',
              '每批 4 台 · 金丝雀优先',
              '单批次全量（仅测试环境）',
            ],
            required: true,
          },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          setTaskMeta({
            name: vals.name.trim(),
            file: vals.file,
            remotePath: vals.remotePath.trim(),
            batch: vals.batch,
          });
          setTaskPaused(false);
          setCreateOpen(false);
          onToast(`已下发分发任务：${vals.name}`, `${vals.file} → ${vals.remotePath}`);
        }}
      />

      <ConfirmActionModal
        visible={pauseConfirmOpen}
        tone="warn"
        title={taskPaused ? '恢复执行文件分发任务' : '暂停当前文件分发任务'}
        subtitle={taskMeta.name}
        summaryRows={[
          { label: '源文件', value: taskMeta.file },
          { label: '目标路径', value: taskMeta.remotePath },
          { label: '当前进度', value: '16 / 24 已完成' },
        ]}
        warningText={
          taskPaused
            ? '恢复后将继续执行剩余未分发批次，并跳过已完成校验的主机。'
            : '暂停后，当前传输完毕的节点状态及远端备份保持不变，可随时恢复执行。'
        }
        confirmLabel={taskPaused ? '确认恢复' : '确认暂停'}
        onCancel={() => setPauseConfirmOpen(false)}
        onConfirm={() => {
          const next = !taskPaused;
          setTaskPaused(next);
          setPauseConfirmOpen(false);
          onToast(next ? '分发任务已暂停' : '分发任务已恢复', '已完成主机保持不变');
        }}
      />

      <AppModal
        visible={fingerprintOpen}
        size="md"
        title="SSH 主机指纹安全复核"
        onCancel={() => setFingerprintOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setFingerprintOpen(false)}>取消</Button>
            <Button
              type="primary"
              disabled={!fingerprintAck}
              onClick={approveFingerprintAndRetry}
            >
              信任新指纹并重试分发
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-3">
          <Alert
            type="error"
            icon={<IconExclamationCircle />}
            title="检测到 SSH ED25519 指纹漂移（ops-prod-03 / 10.24.6.23）"
            content="主机重装或实例重建会导致指纹变化；若非预期变更，请勿盲目信任以防中间人攻击。"
          />

          <div className="confirm-summary m-0">
            <div className="confirm-summary-row">
              <span>历史信任指纹</span>
              <span className="font-medium mono text-caption text-[var(--text-secondary)]">
                SHA256:k8xR+4mQpL9d...7a1F
              </span>
            </div>
            <div className="confirm-summary-row">
              <span>当前探测指纹</span>
              <span className="font-medium mono text-caption text-[var(--color-error)]">
                SHA256:9zW2/vNcE1sK...3b8Q
              </span>
            </div>
            <div className="confirm-summary-row">
              <span>变更来源提示</span>
              <span className="font-medium">10:15 CMDB 变更工单 #CHG-412 重建系统盘</span>
            </div>
          </div>

          <Checkbox checked={fingerprintAck} onChange={setFingerprintAck}>
            <span className="text-body-sm text-[var(--text-secondary)]">
              我已向系统团队核实 ops-prod-03 重建工单，确认信任新公钥并重新分发配置
            </span>
          </Checkbox>
        </div>
      </AppModal>

      <AppModal
        visible={cmdbPickOpen}
        size="md"
        title="从 CMDB 主机台账选取分发目标"
        onCancel={() => setCmdbPickOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setCmdbPickOpen(false)}>取消</Button>
            <Button
              type="primary"
              disabled={pickedCmdbIps.length === 0}
              onClick={() => {
                const chosen = hosts.filter((h) => pickedCmdbIps.includes(h.ip));
                setTargets((prev) => {
                  const existing = new Set(prev.map((p) => p.ip));
                  const nextRows: TargetRow[] = chosen
                    .filter((h) => !existing.has(h.ip))
                    .map((h) => ({
                      host: h.name,
                      ip: h.ip,
                      conn: `已连接 (${h.credentialName})`,
                      pct: 100,
                      hash: 'SHA-256 已校验',
                      result: '分发成功',
                      tone: 'ok',
                    }));
                  return [...nextRows, ...prev];
                });
                setCmdbPickOpen(false);
                onToast(
                  `已向 ${chosen.length} 台 CMDB 主机下发文件`,
                  `${taskMeta.file} → ${taskMeta.remotePath}`,
                );
              }}
            >
              加入矩阵并下发 ({pickedCmdbIps.length} 台)
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            自动复用主机绑定的托管 SSH 凭据建立 SFTP 传输，无需重复录入 IP 或密码
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[320px] overflow-y-auto">
            {hosts.map((h) => {
              const checked = pickedCmdbIps.includes(h.ip);
              return (
                <div
                  key={h.ip}
                  onClick={() =>
                    setPickedCmdbIps((prev) =>
                      prev.includes(h.ip)
                        ? prev.filter((x) => x !== h.ip)
                        : [...prev, h.ip],
                    )
                  }
                  className={`p-2.5 rounded-[var(--radius-lg)] border flex items-center gap-2.5 cursor-pointer select-none ${
                    checked
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-muted)]'
                      : 'border-[var(--panel-border)] bg-[var(--panel-bg)]'
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() =>
                      setPickedCmdbIps((prev) =>
                        prev.includes(h.ip)
                          ? prev.filter((x) => x !== h.ip)
                          : [...prev, h.ip],
                      )
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <span className="block font-medium text-body-sm mono truncate">{h.name}</span>
                    <span className="block text-caption mono text-[var(--text-tertiary)] truncate">
                      {h.ip} · {h.domain} · {h.credentialName}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </AppModal>

      <AppModal
        visible={Boolean(detailTarget)}
        size="sm"
        title={`节点分发校验明细 · ${detailTarget?.host ?? ''}`}
        onCancel={() => setDetailTarget(null)}
        footer={
          <Button type="primary" onClick={() => setDetailTarget(null)}>
            完成
          </Button>
        }
      >
        {detailTarget ? (
          <dl className="kv-dl m-0">
            <dt>主机 IP</dt>
            <dd className="mono">{detailTarget.ip}</dd>
            <dt>远端路径</dt>
            <dd className="mono">{taskMeta.remotePath}</dd>
            <dt>备份路径</dt>
            <dd className="mono">{taskMeta.remotePath}.bak.20261208</dd>
            <dt>文件 SHA-256</dt>
            <dd className="mono text-caption">e3b0c44298fc1c14...9b72</dd>
            <dt>校验状态</dt>
            <dd>{detailTarget.hash}</dd>
            <dt>传输耗时</dt>
            <dd className="tabular">1.42s</dd>
          </dl>
        ) : null}
      </AppModal>

      <ResourceFormModal
        visible={editTaskOpen}
        title="编辑并重发文件分发参数"
        subtitle="调整远端目标路径或批次并发策略后重新应用"
        submitLabel="保存并更新策略"
        fields={[
          { name: 'name', label: '任务名称', required: true, defaultValue: taskMeta.name },
          {
            name: 'file',
            label: '受控源文件',
            type: 'select',
            options: ['nginx.conf', 'order-service.env', 'prometheus.yml', 'tls-wildcard.crt'],
            defaultValue: taskMeta.file,
            required: true,
          },
          {
            name: 'remotePath',
            label: '远端目标路径',
            required: true,
            defaultValue: taskMeta.remotePath,
          },
          {
            name: 'batch',
            label: '并发批次策略',
            type: 'select',
            options: [
              '每批 8 台 · 间隔 10s',
              '每批 4 台 · 金丝雀优先',
              '单批次全量（仅测试环境）',
            ],
            defaultValue: taskMeta.batch,
            required: true,
          },
        ]}
        onCancel={() => setEditTaskOpen(false)}
        onSubmit={(vals) => {
          setTaskMeta({
            name: vals.name.trim(),
            file: vals.file,
            remotePath: vals.remotePath.trim(),
            batch: vals.batch,
          });
          setEditTaskOpen(false);
          onToast('已更新分发任务配置', `${vals.name} → ${vals.remotePath}`);
        }}
      />
    </PageContainer>
  );
};

export default FiledistList;
