import React, { useState } from 'react';
import { AlertTriangle, ChevronRight, Pause, RotateCcw, Server } from 'lucide-react';
import {
  ExecutionStepRail,
  PageContainer,
  ScaledDagStage,
  TaskLogViewer,
  type ExecutionTargetHost,
  type LogDockTab,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { StatusBadge } from '../../shared';

const DeployExecutionWorkbench: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [zoom, setZoom] = useState<number | null>(null);
  const [selectedNode, setSelectedNode] = useState<'host-01' | 'host-02' | 'host-03' | 'health'>('host-02');
  const [selectedAttempt, setSelectedAttempt] = useState<'#2' | '#1'>('#2');
  const [host2Fixed, setHost2Fixed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dockTab, setDockTab] = useState<LogDockTab>('logs');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  const hosts: ExecutionTargetHost[] = [
    { id: 'host-01', ip: '10.24.6.21', status: 'ok', label: '成功', sub: '成功 · v1.8.4' },
    {
      id: 'host-02',
      ip: '10.24.6.22',
      status: host2Fixed ? 'ok' : 'fail',
      label: host2Fixed ? '重试成功' : '失败',
      sub: host2Fixed ? '重试成功 · v1.8.4' : '失败 · install',
    },
    {
      id: 'host-03',
      ip: '10.24.6.23',
      status: paused ? 'idle' : host2Fixed ? 'ok' : 'run',
      label: paused ? '已暂停' : host2Fixed ? '成功' : '执行中',
      sub: paused ? '已暂停 · 62%' : host2Fixed ? '成功 · v1.8.4' : '执行中 · 62%',
    },
  ];

  const completedSteps = host2Fixed ? 9 : 5;
  const progressPct = Math.round((completedSteps / 9) * 100);

  return (
    <PageContainer>
      <div className="page-head">
        <div>
          <div className="eyebrow">部署任务 #1842</div>
          <h1>
            <span>order-service-prod</span>
            <StatusBadge tone={host2Fixed ? 'ok' : paused ? 'warn' : 'danger'}>
              {host2Fixed ? '全部成功' : paused ? '已暂停' : '部分失败'}
            </StatusBadge>
          </h1>
          <p className="tabular">生产环境 · v1.8.3 → v1.8.4 · 执行耗时 08:32</p>
        </div>

        <div className="exec-progress">
          <strong>{completedSteps} / 9</strong>
          <small>步骤已完成</small>
          <div className="exec-progress-track">
            <span
              className="exec-progress-fill"
              style={{
                width: `${progressPct}%`,
                backgroundColor: host2Fixed ? '#22c55e' : '#4f8cff',
              }}
            />
          </div>
        </div>

        <div className="head-buttons">
          <button
            type="button"
            className="btn"
            onClick={() => {
              setPaused((p) => !p);
              onToast(paused ? '已恢复执行队列' : '已暂停部署任务', '当前运行中节点保持安全挂起');
            }}
          >
            <Pause size={14} />
            <span>{paused ? '恢复执行' : '暂停'}</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onToast('已终止剩余步骤', '已保留现场日志与回滚包快照')}
          >
            取消
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={host2Fixed}
            onClick={() => {
              setHost2Fixed(true);
              setPaused(false);
              onToast('已触发失败节点重试', 'host-02 端口释放后重新安装成功，下游健康检查通过');
            }}
          >
            <RotateCcw size={14} />
            <span>{host2Fixed ? '失败节点已恢复' : '仅重试失败节点'}</span>
          </button>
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
            <span>执行流程 DAG</span>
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
            logicalHeight={540}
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
                  <path d="M0,1 L7,4 L0,7 Z" fill="#4c5e79" />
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
              style={{ left: 672, top: 162, width: 226, height: 276 }}
            >
              <span className="group-box-label">部署到 3 台主机</span>
            </div>

            <div className="flow-node" style={{ left: 20, top: 58 }}>
              <span className="node-dot ok" />
              <div className="flow-node-body">
                <strong>发布预检</strong>
                <small>成功 · 4s</small>
              </div>
            </div>
            <div className="flow-node" style={{ left: 240, top: 58 }}>
              <span className="node-dot ok" />
              <div className="flow-node-body">
                <strong>分发制品</strong>
                <small>成功 · 18s</small>
              </div>
            </div>
            <div className="flow-node" style={{ left: 460, top: 58 }}>
              <span className="node-dot ok" />
              <div className="flow-node-body">
                <strong>停止旧版本</strong>
                <small>成功 · 6s</small>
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
              style={{ left: 690, top: 456 }}
              onClick={() => setSelectedNode('health')}
            >
              <span className={`node-dot ${host2Fixed ? 'ok' : ''}`} />
              <div className="flow-node-body">
                <strong>健康检查</strong>
                <small>{host2Fixed ? '全部 3 台通过' : '等待上游完成'}</small>
              </div>
            </button>
          </ScaledDagStage>
        </section>

        <aside className="failure-panel">
          <div className="failure-title">
            <span className="failure-badge">
              {selectedNode === 'host-02' && !host2Fixed ? (
                <AlertTriangle size={17} />
              ) : (
                <Server size={17} />
              )}
            </span>
            <div>
              <small>
                {selectedNode === 'host-02' && !host2Fixed ? '失败节点' : '节点详情'}
              </small>
              <strong>
                {selectedNode === 'health'
                  ? '健康检查门禁'
                  : `${selectedNode} / 安装应用`}
              </strong>
            </div>
          </div>

          {selectedNode === 'host-02' && !host2Fixed ? (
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
              <label>节点运行状态</label>
              <strong style={{ color: '#63d39b' }}>
                {selectedNode === 'health'
                  ? host2Fixed
                    ? 'HTTP 200 连续探测通过'
                    : '等待主机安装完成'
                  : '实例校验与服务拉起正常'}
              </strong>
              <p>
                目标版本 v1.8.4 已校验 SHA-256，当前无进程冲突或连接异常。
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 mt-4">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                onToast(`正在打开 ${selectedNode} Web 终端`, '已通过受控堡垒通道建立会话')
              }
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
        onDownload={() => onToast('日志已导出', 'deploy-1842-host-02.log')}
      />
    </PageContainer>
  );
};

export default DeployExecutionWorkbench;
