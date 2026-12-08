import React from 'react';

export interface ExecutionTargetHost {
  id: 'host-01' | 'host-02' | 'host-03';
  ip: string;
  status: 'ok' | 'fail' | 'run' | 'idle';
  label: string;
  sub: string;
}

export interface ExecutionStepRailProps {
  hosts: ExecutionTargetHost[];
  selectedNode: 'host-01' | 'host-02' | 'host-03' | 'health';
  onSelectNode: (id: 'host-01' | 'host-02' | 'host-03' | 'health') => void;
  selectedAttempt: '#2' | '#1';
  onSelectAttempt: (att: '#2' | '#1') => void;
}

const ExecutionStepRail: React.FC<ExecutionStepRailProps> = ({
  hosts,
  selectedNode,
  onSelectNode,
  selectedAttempt,
  onSelectAttempt,
}) => (
  <aside className="targets">
    <div className="panel-heading">
      <span>执行目标</span>
      <span className="dark-count-pill">{hosts.length}</span>
    </div>

    {hosts.map((h) => (
      <button
        type="button"
        key={h.id}
        className={`target-btn ${h.status} ${selectedNode === h.id ? 'active' : ''}`}
        onClick={() => onSelectNode(h.id)}
      >
        <span className="target-badge">
          {h.status === 'ok' ? '✓' : h.status === 'fail' ? '!' : '↻'}
        </span>
        <div>
          <strong>{h.id}</strong>
          <small className="tabular">
            {h.ip} · {h.label}
          </small>
        </div>
      </button>
    ))}

    <div className="attempts">
      <span className="text-[12px] text-[#667085] font-medium">执行批次</span>
      {(['#2', '#1'] as const).map((att) => (
        <button
          type="button"
          key={att}
          className={`attempts-row ${selectedAttempt === att ? 'active' : ''}`}
          onClick={() => onSelectAttempt(att)}
        >
          <span>{att}</span>
          <small>{att === '#2' ? '当前 · 3 分钟前' : '失败 · 12 分钟前'}</small>
        </button>
      ))}
    </div>
  </aside>
);

export default ExecutionStepRail;
