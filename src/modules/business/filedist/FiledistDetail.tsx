import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Progress,
  Select,
  Space,
  Tabs,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconArrowLeft,
  IconCheckSquare,
  IconClockCircle,
  IconCloseCircle,
  IconPlayArrow,
  IconRefresh,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  GovernanceSummaryBar,
  PageContainer,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  StatusBadge,
  useOpsWorkflow,
  type OpsFiledistTargetItem,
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

  const targetColumns: ColumnProps<OpsFiledistTargetItem>[] = [
    {
      title: '目标主机 / IP',
      dataIndex: 'host',
      width: 220,
      ellipsis: true,
      render: (_: unknown, r: OpsFiledistTargetItem) => {
        const matched = hosts.find((h) => h.ip === r.ip);
        return (
          <div className="min-w-0">
            <Tooltip content={r.host}>
              <Button
                type="text"
                size="mini"
                className="!px-0 font-medium mono"
                onClick={() => {
                  if (matched) {
                    setActiveHostId(matched.id);
                  }
                  onView('cmdbHostDetail');
                }}
              >
                {r.host}
              </Button>
            </Tooltip>
            <div className="mono text-caption text-[var(--text-tertiary)]">{r.ip}</div>
          </div>
        );
      },
    },
    {
      title: 'SSH 通道与凭据',
      dataIndex: 'conn',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block text-caption truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '传输进度',
      dataIndex: 'pct',
      width: 190,
      render: (val: number) => <Progress percent={val} size="small" />,
    },
    {
      title: '远端 SHA-256 复核',
      dataIndex: 'hash',
      width: 180,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block mono text-caption truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '状态',
      dataIndex: 'result',
      width: 140,
      render: (_: unknown, r: OpsFiledistTargetItem) => (
        <StatusBadge tone={r.tone}>{r.result}</StatusBadge>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.single,
      fixed: 'right',
      render: (_: unknown, r: OpsFiledistTargetItem) => (
        <Button
          type="text"
          size="mini"
          icon={<IconPlayArrow />}
          onClick={handleRetryFailed}
        >
          {r.tone !== 'ok' ? '单机重试' : '重新校验'}
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 分发任务详情"
        title={`分发任务详情 · #${job.id} ${job.name}`}
        badge={<StatusBadge tone={job.tone}>{job.status}</StatusBadge>}
        description="核验受控文件 SHA-256 落盘权限契约、逐主机传输校验明细与分发事件时间线。"
        extra={
          <Space wrap>
            <Button icon={<IconArrowLeft />} onClick={() => onView('filedist')}>
              返回分发列表
            </Button>
            <Select
              style={{ width: 280 }}
              aria-label="切换分发任务"
              value={job.id}
              onChange={(val) => setActiveFiledistId(val)}
              options={filedistJobs.map((item) => ({
                label: `#${item.id} · ${item.name} (${item.status})`,
                value: item.id,
              }))}
            />
            {job.status !== '已完成' && job.status !== '已取消' ? (
              <>
                <Button
                  icon={<IconCloseCircle />}
                  onClick={() => {
                    updateFiledistJob(job.id, {
                      status: '已取消',
                      tone: 'idle',
                    });
                    onToast('分发任务已取消', `#${job.id} 未完成节点已安全中止`);
                  }}
                >
                  取消任务
                </Button>
                <Button
                  type="primary"
                  icon={<IconRefresh />}
                  onClick={() =>
                    failCount > 0 ? setFingerprintReviewOpen(true) : handleRetryFailed()
                  }
                >
                  {failCount > 0 ? `复核指纹并重试 (${failCount})` : '推进完成传输'}
                </Button>
              </>
            ) : null}
          </Space>
        }
      />

      <div className="mb-3">
        <GovernanceSummaryBar
          metrics={[
            {
              key: 'progress',
              label: '总体分发进度',
              value: `${avgPct}% (${okCount}/${job.targets.length} 成功)`,
            },
            {
              key: 'failed',
              label: '阻塞 / 异常节点',
              value: `${failCount} 台`,
            },
            {
              key: 'source',
              label: '源文件与版本',
              value: `${job.fileName} (${job.fileVersion})`,
            },
            {
              key: 'policy',
              label: '批次与限速策略',
              value: `${job.batchPolicy} · ${job.rateLimit}`,
            },
          ]}
        />
      </div>

      <Card
        className="page-panel mb-3"
        title={
          <span className="inline-flex items-center gap-2">
            <IconCheckSquare className="text-[var(--brand-primary)]" />
            <span>分发单据与落盘完整性契约</span>
          </span>
        }
        extra={
          <Button type="text" size="small" onClick={() => onView('fileLibrary')}>
            在受控文件库中查看源文件
          </Button>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-y-3 gap-x-4 text-body-sm">
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">远端落盘路径</span>
            <span className="font-medium mono">{job.remotePath}</span>
          </div>
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">文件权限 / 属主</span>
            <span className="mono">
              chmod {job.fileMode} · chown {job.ownerGroup}
            </span>
          </div>
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">源文件大小</span>
            <span className="tabular">{job.fileSize}</span>
          </div>
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">
              发起人 / 创建时间
            </span>
            <span className="tabular">
              @{job.operator} · {job.createdAt}
            </span>
          </div>
          <div className="col-span-2 md:col-span-4">
            <span className="block text-caption text-[var(--text-tertiary)]">
              源文件 SHA-256 强校验摘要
            </span>
            <code className="mono text-caption text-[var(--text-secondary)]">{job.sha256}</code>
          </div>
        </div>
      </Card>

      {failCount > 0 ? (
        <Alert
          className="mb-3"
          type="error"
          content={
            <span>
              <span className="font-medium">检测到 SSH HostKey 指纹变更拦截：</span>
              {job.targets.find((t) => t.tone === 'danger')?.errorDiagnostic}
            </span>
          }
          action={
            <Button type="primary" size="small" onClick={() => setFingerprintReviewOpen(true)}>
              人工复核指纹并重试
            </Button>
          }
        />
      ) : null}

      <Card className="page-panel">
        <Tabs
          activeTab={tab}
          onChange={(key) => setTab(key as 'targets' | 'timeline')}
          type="line"
        >
          <Tabs.TabPane
            key="targets"
            title={`目标主机校验明细 (${job.targets.length})`}
          >
            <AppTable<OpsFiledistTargetItem>
              data={job.targets}
              rowKey="ip"
              columns={targetColumns}
              scroll={{ x: 'max-content' }}
              pagination={false}
            />
          </Tabs.TabPane>
          <Tabs.TabPane
            key="timeline"
            title={`分发审计时间线 (${timelineEvents.length})`}
          >
            <div className="flex flex-col gap-3 pt-2">
              {timelineEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] p-3 text-body-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <IconClockCircle className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
                    <div>
                      <div className="font-medium text-[var(--text-primary)]">{ev.title}</div>
                      <div className="text-caption text-[var(--text-secondary)]">{ev.detail}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tabular text-caption text-[var(--text-tertiary)]">
                      {ev.time}
                    </span>
                    <StatusBadge tone={ev.tone}>
                      {ev.tone === 'danger' ? '拦截' : ev.tone === 'run' ? '传输' : '通过'}
                    </StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          </Tabs.TabPane>
        </Tabs>
      </Card>

      <AppModal
        visible={fingerprintReviewOpen}
        size="md"
        title="复核远端主机 SSH HostKey 指纹变更"
        onCancel={() => setFingerprintReviewOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setFingerprintReviewOpen(false)}>暂不放行</Button>
            <Button type="primary" onClick={handleRetryFailed}>
              确认重装基线并继续分发
            </Button>
          </Space>
        }
      >
        <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] p-3 flex flex-col gap-1.5 mono text-caption">
          <div>目标节点：ops-prod-03 (10.24.6.23:22)</div>
          <div className="text-[var(--text-tertiary)]">
            旧基线指纹：SHA256:old8K1xL9pQ2vM5tN7bC4dF0wE3rY6uI8oP1aS2dF
          </div>
          <div className="text-[var(--brand-primary)] font-medium">
            新探测指纹：SHA256:new4M7nB9vC2xZ5lK8jH1gF3dS6aP0oI9uY7tR4eW
          </div>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default FiledistDetail;
