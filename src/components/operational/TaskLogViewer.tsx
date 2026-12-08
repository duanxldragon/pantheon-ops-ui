import React from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';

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

const TaskLogViewer: React.FC<TaskLogViewerProps> = ({
  dockTab,
  onDockTabChange,
  dockCollapsed,
  onToggleCollapse,
  autoScroll,
  onToggleAutoScroll,
  host2Fixed,
  onDownload,
}) => (
  <section className="bottom-dock">
    <div className="dock-tabs">
      {(
        [
          { id: 'logs', label: '实时日志', count: host2Fixed ? 21 : 18 },
          { id: 'events', label: '事件', count: 5 },
          { id: 'diff', label: '变更差异', count: 3 },
          { id: 'audit', label: '审计记录', count: 6 },
        ] as const
      ).map((t) => (
        <button
          type="button"
          key={t.id}
          className={`dock-tab-btn ${dockTab === t.id ? 'active' : ''}`}
          onClick={() => onDockTabChange(t.id)}
        >
          <span>{t.label}</span>
          <span className="dark-count-pill">{t.count}</span>
        </button>
      ))}

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          className={`btn btn-sm ${autoScroll ? 'btn-primary' : ''}`}
          onClick={onToggleAutoScroll}
        >
          {autoScroll ? '自动滚动：开' : '自动滚动：关'}
        </button>
        <button type="button" className="btn btn-sm" onClick={onDownload}>
          <Download size={13} />
          <span>下载日志</span>
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onToggleCollapse}
          aria-label={dockCollapsed ? '展开底部面板' : '折叠底部面板'}
        >
          {dockCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
    </div>

    {!dockCollapsed && (
      <div className="terminal">
        {dockTab === 'logs' && (
          <>
            <div className="terminal-line">
              <time>14:32:18.044</time>
              <b>host-02</b>
              <span>Running pre-install checks...</span>
            </div>
            <div className="terminal-line">
              <time>14:32:18.731</time>
              <b>host-02</b>
              <span>Checking port availability: 8080</span>
            </div>
            <div className={`terminal-line ${host2Fixed ? '' : 'error'}`}>
              <time>14:32:19.102</time>
              <b>host-02</b>
              <span>
                {host2Fixed
                  ? 'INFO: Old PID 23817 drained cleanly; port 8080 bound by order-api v1.8.4'
                  : 'ERROR: address already in use by java (PID 23817)'}
              </span>
            </div>
            <div className="terminal-line">
              <time>14:32:19.106</time>
              <b>system</b>
              <span>
                {host2Fixed
                  ? 'Retry succeeded. Proceeding to health verification.'
                  : 'Step halted safely. Downstream nodes are blocked.'}
              </span>
            </div>
          </>
        )}
        {dockTab === 'events' && (
          <>
            <div className="terminal-line">
              <time>14:32:19</time>
              <b>scheduler</b>
              <span>host-02 step install_app exited with code 1</span>
            </div>
            <div className="terminal-line">
              <time>14:32:04</time>
              <b>artifact</b>
              <span>Verified order-api:v1.8.4 checksum across 3 hosts</span>
            </div>
          </>
        )}
        {dockTab === 'diff' && (
          <>
            <div className="terminal-line">
              <time>image</time>
              <b>order-api</b>
              <span>v1.8.3 → v1.8.4 (DB pool max 50 → 80)</span>
            </div>
            <div className="terminal-line">
              <time>config</time>
              <b>application.yaml</b>
              <span>server.shutdown=graceful (+1 line)</span>
            </div>
          </>
        )}
        {dockTab === 'audit' && (
          <>
            <div className="terminal-line">
              <time>14:30:12</time>
              <b>王晨</b>
              <span>Approved production deploy gate for #1842</span>
            </div>
            <div className="terminal-line">
              <time>14:29:50</time>
              <b>Administrator</b>
              <span>Created deployment task order-service-prod #1842</span>
            </div>
          </>
        )}
      </div>
    )}
  </section>
);

export default TaskLogViewer;
