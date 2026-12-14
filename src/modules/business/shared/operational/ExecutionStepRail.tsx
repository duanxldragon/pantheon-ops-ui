import React, { useMemo } from 'react';
import { Radio, Tag } from '@arco-design/web-react';
import {
  ExecutionStepRail as FoundationExecutionStepRail,
  type ExecutionStep,
} from '@pantheon/base-ui';

export interface ExecutionTargetHost {
  id: string;
  ip: string;
  status: 'ok' | 'fail' | 'run' | 'idle';
  label: string;
  sub: string;
}

export interface ExecutionStepRailProps {
  hosts: ExecutionTargetHost[];
  selectedNode: string;
  onSelectNode: (id: string) => void;
  selectedAttempt: '#2' | '#1';
  onSelectAttempt: (att: '#2' | '#1') => void;
}

const STEP_LABELS = {
  attempts: '重试',
  duration: '耗时',
  jumpToStep: '选择目标节点',
  loading: '加载中...',
  empty: '暂无执行目标',
  error: '加载失败',
  forbidden: '无权限查看',
  stale: '状态已过期',
  partial: '部分数据',
  ready: '',
} as const;

const STATUS_LABELS: Partial<Record<ExecutionStep['status'], React.ReactNode>> = {
  success: '成功',
  failed: '失败',
  running: '执行中',
  pending: '等待',
};

const ExecutionStepRail: React.FC<ExecutionStepRailProps> = ({
  hosts,
  selectedNode,
  onSelectNode,
  selectedAttempt,
  onSelectAttempt,
}) => {
  const steps = useMemo<ExecutionStep[]>(
    () =>
      hosts.map((h) => ({
        id: h.id,
        title: h.id,
        subtitle: (
          <span className="tabular">
            {h.ip} · {h.label}
          </span>
        ),
        status:
          h.status === 'ok'
            ? 'success'
            : h.status === 'fail'
              ? 'failed'
              : h.status === 'run'
                ? 'running'
                : 'pending',
      })),
    [hosts],
  );

  return (
    <aside className="targets flex flex-col gap-3">
      <FoundationExecutionStepRail
        title={
          <span className="inline-flex items-center gap-2">
            <span>执行目标</span>
            <Tag size="small" className="tabular">
              {hosts.length}
            </Tag>
          </span>
        }
        steps={steps}
        labels={STEP_LABELS}
        statusLabels={STATUS_LABELS}
        activeStepId={selectedNode}
        onStepClick={(step) => onSelectNode(step.id)}
      />

      <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption font-medium text-[var(--text-secondary)]">
            执行批次
          </span>
          <Radio.Group
            type="button"
            size="mini"
            value={selectedAttempt}
            onChange={(val) => onSelectAttempt(val as '#2' | '#1')}
            options={[
              { label: '#2 当前', value: '#2' },
              { label: '#1 历史', value: '#1' },
            ]}
          />
        </div>
        <span className="text-caption text-[var(--text-tertiary)] tabular">
          {selectedAttempt === '#2'
            ? '批次 #2 · 当前执行（3 分钟前触发）'
            : '批次 #1 · 历史失败（12 分钟前触发）'}
        </span>
      </div>
    </aside>
  );
};

export default ExecutionStepRail;
