import React, { useMemo } from 'react';
import { Button, Radio, Space, Tag } from '@arco-design/web-react';
import { IconDown, IconDownload, IconUp } from '@arco-design/web-react/icon';
import {
  TaskLogViewer as FoundationTaskLogViewer,
  type TaskLogChunk,
} from '@pantheon/base-ui';

export type LogDockTab = 'logs' | 'events' | 'diff' | 'audit';

export interface TaskLogViewerProps {
  dockTab: LogDockTab;
  onDockTabChange: (tab: LogDockTab) => void;
  dockCollapsed: boolean;
  onToggleCollapse: () => void;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  host2Fixed: boolean;
  onDownload: () => void;
}

const LOG_LABELS = {
  searchPlaceholder: '搜索日志与事件...',
  pause: '暂停跟随',
  resume: '恢复跟随',
  wrap: '自动换行',
  showingRows: '当前展示 {count} 条记录',
  levelPlaceholder: '级别',
  sourcePlaceholder: '节点/来源',
  copy: '复制',
  copied: '已复制',
  download: '导出当前视图',
  bufferedCount: '新增 {count} 条',
  loading: '加载中...',
  empty: '暂无输出记录',
  error: '日志流读取失败',
  forbidden: '无权限查看日志',
  stale: '日志流已过期',
  partial: '部分日志已截断',
  ready: '',
} as const;

const TaskLogViewer: React.FC<TaskLogViewerProps> = ({
  dockTab,
  onDockTabChange,
  dockCollapsed,
  onToggleCollapse,
  autoScroll,
  onToggleAutoScroll,
  host2Fixed,
  onDownload,
}) => {
  const tabs = useMemo(
    () =>
      [
        { id: 'logs', label: '实时日志', count: host2Fixed ? 21 : 18 },
        { id: 'events', label: '事件', count: 5 },
        { id: 'diff', label: '变更差异', count: 3 },
        { id: 'audit', label: '审计记录', count: 6 },
      ] as const,
    [host2Fixed],
  );

  const chunks = useMemo<TaskLogChunk[]>(() => {
    if (dockTab === 'logs') {
      return [
        {
          sequence: 1,
          timestamp: '14:32:18.044',
          source: 'host-02',
          level: 'INFO',
          content: '[host-02] Running pre-install checks...',
        },
        {
          sequence: 2,
          timestamp: '14:32:18.731',
          source: 'host-02',
          level: 'INFO',
          content: '[host-02] Checking port availability: 8080',
        },
        {
          sequence: 3,
          timestamp: '14:32:19.102',
          source: 'host-02',
          level: host2Fixed ? 'INFO' : 'ERROR',
          content: host2Fixed
            ? '[host-02] Old PID 23817 drained cleanly; port 8080 bound by order-api v1.8.4'
            : '[host-02] ERROR: address already in use by java (PID 23817)',
        },
        {
          sequence: 4,
          timestamp: '14:32:19.106',
          source: 'system',
          level: host2Fixed ? 'INFO' : 'WARN',
          content: host2Fixed
            ? '[system] Retry succeeded. Proceeding to health verification.'
            : '[system] Step halted safely. Downstream nodes are blocked.',
        },
      ];
    }
    if (dockTab === 'events') {
      return [
        {
          sequence: 1,
          timestamp: '14:32:19',
          source: 'scheduler',
          level: host2Fixed ? 'INFO' : 'ERROR',
          content: host2Fixed
            ? '[scheduler] host-02 step install_app retry exited with code 0'
            : '[scheduler] host-02 step install_app exited with code 1',
        },
        {
          sequence: 2,
          timestamp: '14:32:04',
          source: 'artifact',
          level: 'INFO',
          content: '[artifact] Verified order-api:v1.8.4 checksum across 3 hosts',
        },
      ];
    }
    if (dockTab === 'diff') {
      return [
        {
          sequence: 1,
          timestamp: 'image',
          source: 'order-api',
          level: 'DIFF',
          content: 'order-api: v1.8.3 → v1.8.4 (DB pool max 50 → 80)',
        },
        {
          sequence: 2,
          timestamp: 'config',
          source: 'application.yaml',
          level: 'DIFF',
          content: 'application.yaml: server.shutdown=graceful (+1 line)',
        },
      ];
    }
    return [
      {
        sequence: 1,
        timestamp: '14:30:12',
        source: '王晨',
        level: 'AUDIT',
        content: '王晨: Approved production deploy gate for #1842',
      },
      {
        sequence: 2,
        timestamp: '14:29:50',
        source: 'Administrator',
        level: 'AUDIT',
        content: 'Administrator: Created deployment task order-service-prod #1842',
      },
    ];
  }, [dockTab, host2Fixed]);

  const activeTabMeta = tabs.find((t) => t.id === dockTab) ?? tabs[0];

  return (
    <section className="bottom-dock">
      <div className="flex items-center justify-between gap-3 flex-wrap px-3.5 py-2 border-b border-[var(--panel-border)] bg-[var(--panel-muted)]">
        <Radio.Group
          type="button"
          size="small"
          value={dockTab}
          onChange={(val) => onDockTabChange(val as LogDockTab)}
          options={tabs.map((t) => ({
            value: t.id,
            label: (
              <span className="inline-flex items-center gap-1.5">
                <span>{t.label}</span>
                <Tag size="small" className="tabular">
                  {t.count}
                </Tag>
              </span>
            ),
          }))}
        />

        <Space size={8} wrap>
          <Button
            size="small"
            type={autoScroll ? 'primary' : 'default'}
            onClick={onToggleAutoScroll}
          >
            {autoScroll ? '自动滚动：开' : '自动滚动：关'}
          </Button>
          <Button size="small" icon={<IconDownload />} onClick={onDownload}>
            下载日志
          </Button>
          <Button
            size="small"
            icon={dockCollapsed ? <IconUp /> : <IconDown />}
            onClick={onToggleCollapse}
            aria-label={dockCollapsed ? '展开底部面板' : '折叠底部面板'}
          />
        </Space>
      </div>

      {!dockCollapsed ? (
        <div className="p-2 bg-[var(--panel-bg)]">
          <FoundationTaskLogViewer
            title={`${activeTabMeta.label} (${activeTabMeta.count})`}
            chunks={chunks}
            labels={LOG_LABELS}
            followTail={autoScroll}
            paused={!autoScroll}
            onPausedChange={(nextPaused) => {
              if (nextPaused === autoScroll) {
                onToggleAutoScroll();
              }
            }}
          />
        </div>
      ) : null}
    </section>
  );
};

export default TaskLogViewer;
