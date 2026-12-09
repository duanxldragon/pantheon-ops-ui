import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  Play,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

export interface FiledistDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const FiledistDetail: React.FC<FiledistDetailProps> = ({ onView, onToast }) => {
  const {
    hosts,
    filedistJobs,
    activeFiledistId,
    setActiveFiledistId,
    updateFiledistJob,
    setActiveHostId,
  } = useOpsWorkflow();

  const job = useMemo(
    () => filedistJobs.find((j) => j.id === activeFiledistId) ?? filedistJobs[0],
    [filedistJobs, activeFiledistId],
  );

  const [tab, setTab] = useState<'targets' | 'timeline'>('targets');
  const [fingerprintReviewOpen, setFingerprintReviewOpen] = useState(false);

  const okCount = job.targets.filter((t) => t.tone === 'ok').length;
  const failCount = job.targets.filter((t) => t.tone === 'danger').length;
  const avgPct = Math.round(
    job.targets.reduce((acc, t) => acc + t.pct, 0) / Math.max(1, job.targets.length),
  );

  const timelineEvents = useMemo(
    () => [
      {
        id: 'ev-1',
        time: job.createdAt,
        title: `创建分发任务单 #${job.id} (${job.name})`,
        detail: `操作人 @${job.operator} · 源文件 ${job.fileName} (${job.fileVersion}, ${job.fileSize})`,
        tone: 'ok' as const,
      },
      {
        id: 'ev-2',
        time: '14:18:08',
        title: '受控文件库 SHA-256 完整性预校验通过',
        detail: `摘要指纹 ${job.sha256.slice(0, 24)}... · 权限契约 ${job.fileMode} (${job.ownerGroup})`,
        tone: 'ok' as const,
      },
      {
        id: 'ev-3',
        time: '14:18:15',
        title: `按批次策略 (${job.batchPolicy}) 启动并发流式下发`,
        detail: `单节点带宽上限 ${job.rateLimit} · 目标主机 ${job.targets.length} 台`,
        tone: 'run' as const,
      },
      ...(failCount > 0
        ? [
            {
              id: 'ev-4',
              time: '14:18:22',
              title: `${failCount} 台目标机触发 HostKey 指纹阻塞保护`,
              detail:
                job.targets.find((t) => t.tone === 'danger')?.errorDiagnostic ??
                '远端主机指纹异常，等待运维复核放行',
              tone: 'danger' as const,
            },
          ]
        : [
            {
              id: 'ev-4',
              time: '14:18:29',
              title: '全部目标主机远端 fsync 落盘与 SHA-256 二次校验一致',
              detail: `${okCount}/${job.targets.length} 台主机校验无漂移`,
              tone: 'ok' as const,
            },
          ]),
    ],
    [job, failCount, okCount],
  );

  const handleRetryFailed = () => {
    const updatedTargets = job.targets.map((t) => ({
      ...t,
      conn: '已连接 (指纹已复核)',
      pct: 100,
      hash: 'SHA-256 一致',
      result: '重试落盘成功',
      tone: 'ok' as const,
      errorDiagnostic: undefined,
    }));
    updateFiledistJob(job.id, {
      status: '已完成',
      tone: 'ok',
      targets: updatedTargets,
    });
    setFingerprintReviewOpen(false);
    onToast(
      `分发单 #${job.id} 失败与传输中节点已全部完成`,
      `共 ${updatedTargets.length} 台目标机 SHA-256 校验一致`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="文件分发 / 分发任务详情"
        title={`分发任务详情 · #${job.id} ${job.name} (/business/filedist/task/${job.id})`}
        badge={<StatusBadge tone={job.tone}>{job.status}</StatusBadge>}
        description="对齐 pantheon-ops FiledistDetail 二级路由页：核验源文件 SHA-256 指纹契约、逐主机传输校验明细与分发事件时间线。"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('filedist')}
            >
              <ArrowLeft size={13} />
              <span>返回分发列表</span>
            </button>
            <select
              className="select"
              aria-label="切换分发任务"
              value={job.id}
              onChange={(e) => setActiveFiledistId(e.target.value)}
            >
              {filedistJobs.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} · {item.name} ({item.status})
                </option>
              ))}
            </select>
            {job.status !== '已完成' && job.status !== '已取消' && (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    updateFiledistJob(job.id, {
                      status: '已取消',
                      tone: 'idle',
                    });
                    onToast('分发任务已取消', `#${job.id} 未完成节点已安全中止`);
                  }}
                >
                  <XCircle size={13} />
                  <span>取消任务</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    failCount > 0 ? setFingerprintReviewOpen(true) : handleRetryFailed()
                  }
                >
                  <RotateCcw size={13} />
                  <span>
                    {failCount > 0 ? `复核指纹并重试 (${failCount})` : '推进完成传输'}
                  </span>
                </button>
              </>
            )}
          </div>
        }
      />

      <GovernanceSummaryBar
        metrics={[
          {
            label: '总体分发进度',
            value: `${avgPct}% (${okCount}/${job.targets.length} 成功)`,
            tone: job.tone === 'ok' ? 'ok' : 'warn',
          },
          {
            label: '阻塞 / 异常节点',
            value: `${failCount} 台`,
            tone: failCount > 0 ? 'warn' : 'ok',
          },
          { label: '源文件与版本', value: `${job.fileName} (${job.fileVersion})` },
          { label: '批次与限速策略', value: `${job.batchPolicy} · ${job.rateLimit}` },
        ]}
      />

      <div className="card p-4 mb-3">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5 mb-3">
          <div className="flex items-center gap-2">
            <FileCheck2 size={14} className="text-[var(--primary)]" />
            <span className="text-[13px] font-semibold">分发单据与落盘完整性契约</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onView('fileLibrary')}
          >
            在受控文件库中查看源文件
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-2.5 gap-x-4 text-[12.5px]">
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">远端落盘路径</span>
            <strong className="mono">{job.remotePath}</strong>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">文件权限 / 属主</span>
            <span className="mono">
              chmod {job.fileMode} · chown {job.ownerGroup}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">源文件大小</span>
            <span className="mono">{job.fileSize}</span>
          </div>
          <div>
            <span className="block text-[11px] text-[var(--text-muted)]">发起人 / 创建时间</span>
            <span className="mono">
              @{job.operator} · {job.createdAt}
            </span>
          </div>
          <div className="col-span-2 md:col-span-4">
            <span className="block text-[11px] text-[var(--text-muted)]">
              源文件 SHA-256 强校验摘要
            </span>
            <code className="mono text-[12px] text-[var(--text-secondary)]">
              {job.sha256}
            </code>
          </div>
        </div>
      </div>

      {failCount > 0 && (
        <div className="card p-3 mb-3 border-[#fecdca] bg-[#fef3f2] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-[12.5px] text-[#b42318]">
            <ShieldAlert size={15} className="shrink-0" />
            <span>
              <strong>检测到 SSH HostKey 指纹变更拦截：</strong>
              {job.targets.find((t) => t.tone === 'danger')?.errorDiagnostic}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setFingerprintReviewOpen(true)}
          >
            人工复核指纹并重试
          </button>
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('targets')}
              className={`btn btn-sm ${tab === 'targets' ? 'btn-primary' : ''}`}
            >
              目标主机校验明细 ({job.targets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('timeline')}
              className={`btn btn-sm ${tab === 'timeline' ? 'btn-primary' : ''}`}
            >
              分发审计时间线 ({timelineEvents.length})
            </button>
          </div>
        </div>

        {tab === 'targets' && (
          <AppTable
            data={job.targets}
            rowKey={(r) => r.ip}
            columns={[
              {
                key: 'host',
                title: '目标主机 / IP',
                render: (r) => {
                  const matched = hosts.find((h) => h.ip === r.ip);
                  return (
                    <div>
                      <button
                        type="button"
                        className="mono font-semibold text-[var(--primary)] hover:underline"
                        onClick={() => {
                          if (matched) {
                            setActiveHostId(matched.id);
                          }
                          onView('cmdbHostDetail');
                        }}
                      >
                        {r.host}
                      </button>
                      <div className="mono text-[11px] text-[var(--text-muted)]">
                        {r.ip}
                      </div>
                    </div>
                  );
                },
              },
              {
                key: 'conn',
                title: 'SSH 通道与凭据',
                render: (r) => <span className="text-[12px]">{r.conn}</span>,
              },
              {
                key: 'pct',
                title: '传输进度',
                width: '180px',
                render: (r) => (
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded bg-[var(--surface-hover)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--primary)]"
                        style={{ width: `${r.pct}%` }}
                      />
                    </div>
                    <span className="mono text-[11.5px] w-9 text-right">
                      {r.pct}%
                    </span>
                  </div>
                ),
              },
              {
                key: 'hash',
                title: '远端 SHA-256 复核',
                render: (r) => <span className="mono text-[12px]">{r.hash}</span>,
              },
              {
                key: 'result',
                title: '状态',
                width: '125px',
                render: (r) => <StatusBadge tone={r.tone}>{r.result}</StatusBadge>,
              },
              {
                key: 'action',
                title: '操作',
                width: '110px',
                align: 'right',
                render: (r) =>
                  r.tone !== 'ok' ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleRetryFailed}
                    >
                      <Play size={11} />
                      <span>单机重试</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--success)]">
                      <CheckCircle2 size={12} />
                      <span>已落盘</span>
                    </span>
                  ),
              },
            ]}
          />
        )}

        {tab === 'timeline' && (
          <div className="p-4 space-y-3">
            {timelineEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-3 rounded border border-[var(--border)] p-3 text-[12.5px]"
              >
                <div className="flex items-start gap-2.5">
                  <Clock
                    size={14}
                    className="mt-0.5 shrink-0 text-[var(--primary)]"
                  />
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {ev.title}
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)]">
                      {ev.detail}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="mono text-[11.5px] text-[var(--text-muted)]">
                    {ev.time}
                  </span>
                  <StatusBadge tone={ev.tone}>
                    {ev.tone === 'danger'
                      ? '拦截'
                      : ev.tone === 'run'
                        ? '传输'
                        : '通过'}
                  </StatusBadge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AppModal
        visible={fingerprintReviewOpen}
        title="复核远端主机 SSH HostKey 指纹变更"
        onCancel={() => setFingerprintReviewOpen(false)}
      >
        <div className="space-y-3 text-[12.5px]">
          <div className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] p-3 space-y-1.5 mono text-[12px]">
            <div>目标节点：ops-prod-03 (10.24.6.23:22)</div>
            <div className="text-[var(--text-muted)]">
              旧基线指纹：SHA256:old8K1xL9pQ2vM5tN7bC4dF0wE3rY6uI8oP1aS2dF
            </div>
            <div className="text-[var(--primary)] font-semibold">
              新探测指纹：SHA256:new4M7nB9vC2xZ5lK8jH1gF3dS6aP0oI9uY7tR4eW
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              className="btn"
              onClick={() => setFingerprintReviewOpen(false)}
            >
              暂不放行
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRetryFailed}
            >
              确认重装基线并继续分发
            </button>
          </div>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default FiledistDetail;
