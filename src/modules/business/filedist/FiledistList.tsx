import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, Edit3, FolderUp, Server, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../components';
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

  return (
    <LegacyPageContainer>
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

      {workflowTargetIps.length > 0 && (
        <div className="panel p-3 mb-4 border-[var(--primary)] bg-[var(--primary-soft)] flex items-center justify-between gap-3 flex-wrap">
          <div className="text-[13px]">
            <strong>已从 CMDB 带入 {workflowTargetIps.length} 台分发目标主机并注入执行矩阵：</strong>
            <span className="mono ml-2 text-[12px]">{workflowTargetIps.join(', ')}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setWorkflowTargetIps([])}
          >
            清除上游标记
          </button>
        </div>
      )}

      <div className="panel mb-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
          <strong className="text-[13px]">分发任务历史单据 ({filedistJobs.length})</strong>
          <span className="text-[12px] text-[var(--text-muted)]">
            点击任意分发单号进入独立二级详情页核验逐机 SHA-256 与审计时间线
          </span>
        </div>
        <LegacyAppTable
          data={filedistJobs}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'id',
              title: '单号 / 任务名称',
              render: (r) => (
                <button
                  type="button"
                  className="mono font-semibold text-[var(--primary)] hover:underline"
                  onClick={() => {
                    setActiveFiledistId(r.id);
                    onView?.('filedistDetail');
                  }}
                >
                  #{r.id} · {r.name}
                </button>
              ),
            },
            {
              key: 'file',
              title: '受控文件 / 目标路径',
              render: (r) => (
                <span className="mono text-[12px]">
                  {r.fileName} ({r.fileVersion}) → {r.remotePath}
                </span>
              ),
            },
            {
              key: 'targets',
              title: '目标主机',
              width: '100px',
              render: (r) => <span className="mono">{r.targets.length} 台</span>,
            },
            {
              key: 'status',
              title: '状态',
              width: '120px',
              render: (r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
            },
            {
              key: 'action',
              title: '操作',
              width: '216px',
              render: (r) => (
                <div className="table-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setActiveFiledistId(r.id);
                      onView?.('filedistDetail');
                    }}
                  >
                    详情
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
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
                    <Edit3 size={12} />
                    <span>编辑重发</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-[var(--danger)]"
                    onClick={() => {
                      removeFiledistJob(r.id);
                      onToast('已删除分发任务记录', `#${r.id} · ${r.name}`);
                    }}
                  >
                    <Trash2 size={12} />
                    <span>删除</span>
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <div className="panel p-4 mb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <span className="record-badge-icon">
              <FolderUp size={16} />
            </span>
            <div>
              <strong className="block text-[14px]">{taskMeta.name}</strong>
              <small className="text-[12px] text-[var(--text-secondary)]">{taskMeta.file} · 12.8 KB · 目标 {targets.length} 台</small>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone={taskPaused ? 'warn' : 'run'}>
              {taskPaused ? '已暂停 72%' : '执行中 72%'}
            </StatusBadge>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPauseConfirmOpen(true)}
            >
              {taskPaused ? '恢复任务' : '暂停'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-4 text-center">
          {[
            { name: '准备文件', sub: 'SHA-256 已校验', done: true },
            { name: '连接目标', sub: '22 / 24 已连接', done: true },
            { name: '并行分发', sub: '16 / 24 已完成', running: true },
            { name: '远端校验', sub: '等待传输完成' },
            { name: '任务完成', sub: '结果汇总' },
          ].map((s, idx) => (
            <div key={s.name} className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                {s.done ? (
                  <CheckCircle2 size={15} className="text-[#16a34a]" />
                ) : (
                  <span className="text-[12px] font-bold text-[#155eef]">{idx + 1}.</span>
                )}
                <strong className="text-[13px]">{s.name}</strong>
              </div>
              <small className="text-[12px] text-[var(--text-secondary)]">{s.sub}</small>
            </div>
          ))}
        </div>
      </div>

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel title="任务摘要">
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
            <div className="insight-box">
              <strong>安全检查</strong>
              <p>
                {hasBlocked
                  ? '22 个 SSH 指纹匹配，web-prod-03 指纹变化需人工复核。'
                  : '全部目标主机 SSH 主机指纹已复核通过并完成校验。'}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              disabled={!hasBlocked}
              onClick={() => {
                setFingerprintAck(false);
                setFingerprintOpen(true);
              }}
            >
              {hasBlocked ? (
                <>
                  仅重试失败目标 <ArrowRight size={14} />
                </>
              ) : (
                '全部失败目标已复核通过'
              )}
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>目标执行矩阵</strong>
              <small>失败目标可独立重试，不影响已成功主机</small>
            </div>
            <div className="card-head-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPickedCmdbIps([]);
                  setCmdbPickOpen(true);
                }}
              >
                <Server size={13} />
                <span>从 CMDB 选择主机 ({hosts.length})</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setImportOpen(true)}
              >
                <Upload size={13} />
                <span>导入目标</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setExportOpen(true)}
              >
                <Download size={13} />
                <span>导出清单</span>
              </button>
              <button
                type="button"
                className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
                onClick={() => setOnlyAbnormal((v) => !v)}
              >
                {onlyAbnormal ? '显示全部' : '仅看异常'}
              </button>
            </div>
          </div>
          <LegacyAppTable>
            <thead>
              <tr>
                <th>目标主机</th>
                <th>连接状态</th>
                <th>上传进度</th>
                <th>完整性校验</th>
                <th>结果</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleTargets.map((r) => (
                <tr key={r.host}>
                  <td>
                    <strong className="block text-[var(--text-primary)]">{r.host}</strong>
                    <small className="mono text-[12px] text-[var(--text-secondary)]">{r.ip}</small>
                  </td>
                  <td>
                    <StatusBadge tone={r.tone === 'danger' ? 'danger' : 'ok'}>{r.conn}</StatusBadge>
                  </td>
                  <td className="tabular w-36">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#e2e7ef] overflow-hidden">
                        <div
                          className="h-full bg-[#155eef] rounded-full"
                          style={{ width: `${r.pct}%` }}
                        />
                      </div>
                      <span className="text-[12px]">{r.pct}%</span>
                    </div>
                  </td>
                  <td>{r.hash}</td>
                  <td>
                    <StatusBadge tone={r.tone}>{r.result}</StatusBadge>
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      {r.tone === 'danger' ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setFingerprintAck(false);
                            setFingerprintOpen(true);
                          }}
                        >
                          复核并重试
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDetailTarget(r)}
                          >
                            详情
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => retransferTarget(r.host)}
                          >
                            重传
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[var(--danger)]"
                            onClick={() => {
                              setTargets((prev) => prev.filter((item) => item.host !== r.host));
                              onToast('已从当前分发矩阵移除目标', `${r.host} (${r.ip})`);
                            }}
                          >
                            移除
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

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
          { name: 'name', label: '任务名称', required: true, defaultValue: 'payment-env-sync #FD-2845' },
          { name: 'file', label: '受控源文件', type: 'select', options: ['nginx.conf', 'order-service.env', 'prometheus.yml', 'tls-wildcard.crt'], required: true },
          { name: 'remotePath', label: '远端目标路径', required: true, defaultValue: '/etc/nginx/nginx.conf' },
          { name: 'batch', label: '并发批次策略', type: 'select', options: ['每批 8 台 · 间隔 10s', '每批 4 台 · 金丝雀优先', '单批次全量（仅测试环境）'], required: true },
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

      <LegacyAppModal
        visible={fingerprintOpen}
        size="md"
        title="SSH 主机指纹安全复核"
        subtitle="web-prod-03 (10.24.6.23) 主机公钥发生变化，已自动阻断下发"
        onCancel={() => setFingerprintOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setFingerprintOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!fingerprintAck}
              onClick={approveFingerprintAndRetry}
            >
              信任新指纹并重试分发
            </button>
          </>
        }
      >
        <div className="insight-box danger mb-3">
          <div className="flex items-center gap-2 mb-1">
            <ShieldAlert size={15} />
            <strong>检测到 SSH ED25519 指纹漂移</strong>
          </div>
          <p>主机重装或实例重建会导致指纹变化；若非预期变更，请勿盲目信任以防中间人攻击。</p>
        </div>

        <div className="confirm-summary mt-0 mb-3">
          <div className="confirm-summary-row">
            <span>历史信任指纹</span>
            <strong className="mono text-[12px] text-[var(--text-secondary)]">SHA256:k8xR+4mQpL9d...7a1F</strong>
          </div>
          <div className="confirm-summary-row">
            <span>当前探测指纹</span>
            <strong className="mono text-[12px] text-[#b42318]">SHA256:9zW2/vNcE1sK...3b8Q</strong>
          </div>
          <div className="confirm-summary-row">
            <span>变更来源提示</span>
            <strong>10:15 CMDB 变更工单 #CHG-412 重建系统盘</strong>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-[13px] text-[var(--text-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={fingerprintAck}
            onChange={(e) => setFingerprintAck(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
          />
          <span>我已向系统团队核实 web-prod-03 重建工单，确认信任新公钥并重新分发配置</span>
        </label>
      </LegacyAppModal>

      <LegacyAppModal
        visible={cmdbPickOpen}
        size="md"
        title="从 CMDB 主机台账选取分发目标"
        subtitle="自动复用主机绑定的托管 SSH 凭据建立 SFTP 传输，无需重复录入 IP 或密码"
        onCancel={() => setCmdbPickOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCmdbPickOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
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
            </button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[320px] overflow-y-auto">
          {hosts.map((h) => {
            const checked = pickedCmdbIps.includes(h.ip);
            return (
              <label
                key={h.ip}
                className={`p-2.5 rounded-lg border flex items-center gap-2.5 cursor-pointer select-none ${
                  checked
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                    : 'border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setPickedCmdbIps((prev) =>
                      prev.includes(h.ip)
                        ? prev.filter((x) => x !== h.ip)
                        : [...prev, h.ip],
                    )
                  }
                  className="w-4 h-4 accent-[var(--primary)]"
                />
                <div className="min-w-0 flex-1">
                  <strong className="block text-[13px] mono truncate">{h.name}</strong>
                  <small className="block text-[12px] mono text-[var(--text-muted)] truncate">
                    {h.ip} · {h.domain} · {h.credentialName}
                  </small>
                </div>
              </label>
            );
          })}
        </div>
      </LegacyAppModal>

      <LegacyAppModal
        visible={!!detailTarget}
        size="sm"
        title={`节点分发校验明细 · ${detailTarget?.host ?? ''}`}
        subtitle={`${detailTarget?.ip ?? ''} · ${taskMeta.remotePath}`}
        onCancel={() => setDetailTarget(null)}
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDetailTarget(null)}>
            完成
          </button>
        }
      >
        {detailTarget && (
          <dl className="kv-dl m-0">
            <dt>远端路径</dt>
            <dd className="mono">{taskMeta.remotePath}</dd>
            <dt>备份路径</dt>
            <dd className="mono">{taskMeta.remotePath}.bak.20261208</dd>
            <dt>文件 SHA-256</dt>
            <dd className="mono text-[12px]">e3b0c44298fc1c14...9b72</dd>
            <dt>校验状态</dt>
            <dd>{detailTarget.hash}</dd>
            <dt>传输耗时</dt>
            <dd className="tabular">1.42s</dd>
          </dl>
        )}
      </LegacyAppModal>
      <ResourceFormModal
        visible={editTaskOpen}
        title="编辑并重发文件分发参数"
        subtitle="调整远端目标路径或批次并发策略后重新应用"
        submitLabel="保存并更新策略"
        fields={[
          { name: 'name', label: '任务名称', required: true, defaultValue: taskMeta.name },
          { name: 'file', label: '受控源文件', type: 'select', options: ['nginx.conf', 'order-service.env', 'prometheus.yml', 'tls-wildcard.crt'], defaultValue: taskMeta.file, required: true },
          { name: 'remotePath', label: '远端目标路径', required: true, defaultValue: taskMeta.remotePath },
          { name: 'batch', label: '并发批次策略', type: 'select', options: ['每批 8 台 · 间隔 10s', '每批 4 台 · 金丝雀优先', '单批次全量（仅测试环境）'], defaultValue: taskMeta.batch, required: true },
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
    </LegacyPageContainer>
  );
};

export default FiledistList;
