import React, { useState } from 'react';
import {
  Activity,
  Check,
  GripVertical,
  Minus,
  Plus,
  Redo2,
  ShieldAlert,
  Terminal,
  Undo2,
  X,
} from 'lucide-react';
import { PageContainer, ScaledDagStage } from '../../../../components';
import type { View } from '../../../../core/router/types';

interface TemplateNodeItem {
  id: string;
  x: number;
  y: number;
  title: string;
  sub: string;
  kind: string;
  tag: string;
  target: string;
  expect: string;
  timeout: string;
}

const initialTemplateNodes: TemplateNodeItem[] = [
  {
    id: 'prep',
    x: 50,
    y: 92,
    title: '准备环境',
    sub: 'Shell · 预计 12s',
    kind: 'Shell 脚本',
    tag: 'SSH',
    target: 'systemctl status order-api && df -h /data',
    expect: 'exit 0',
    timeout: '30 秒',
  },
  {
    id: 'install',
    x: 320,
    y: 176,
    title: '安装应用',
    sub: '制品 order-api:v1.8.4',
    kind: '软件安装',
    tag: 'PKG',
    target: 'harbor.prod.internal/order/order-api:v1.8.4',
    expect: 'checksum ok',
    timeout: '120 秒',
  },
  {
    id: 'config',
    x: 320,
    y: 274,
    title: '写入配置',
    sub: '模板 application.yaml',
    kind: '配置渲染',
    tag: 'TPL',
    target: '/etc/order-api/application.yaml',
    expect: 'mode 0640',
    timeout: '15 秒',
  },
  {
    id: 'health',
    x: 590,
    y: 344,
    title: '健康检查',
    sub: 'HTTP 200 · 连续 3 次',
    kind: '健康检查',
    tag: 'HTTP',
    target: 'http://{{ target.ip }}:8080/health',
    expect: '200',
    timeout: '10 秒',
  },
  {
    id: 'approve',
    x: 640,
    y: 456,
    title: '人工审批',
    sub: '生产发布负责人',
    kind: '人工审批',
    tag: 'GATE',
    target: '订单中心发布负责人（王晨 / 张伟）',
    expect: '1 人通过',
    timeout: '30 分钟',
  },
];

const TemplateDagCanvas: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [nodes, setNodes] = useState<TemplateNodeItem[]>(initialTemplateNodes);
  const [selectedId, setSelectedId] = useState<string>('health');
  const [zoom, setZoom] = useState<number | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'base' | 'cond' | 'fail'>('base');
  const [consecutiveCheck, setConsecutiveCheck] = useState(true);
  const [retryCount, setRetryCount] = useState(3);
  const [failPolicy, setFailPolicy] = useState<'stop' | 'continue'>('stop');
  const [conditionExpr, setConditionExpr] = useState("env == 'prod' && !skip_verify");

  const selected = nodes.find((n) => n.id === selectedId) ?? nodes[0];

  const updateSelected = (patch: Partial<TemplateNodeItem>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === selected.id ? { ...n, ...patch } : n)),
    );
  };

  const paletteColors = [
    'bg-[#eaf2ff] text-[#155eef]',
    'bg-[#ecfdf3] text-[#067647]',
    'bg-[#f4edff] text-[#6941c6]',
    'bg-[#fffaeb] text-[#b54708]',
    'bg-[#fef3f2] text-[#d92d20]',
    'bg-[#eef4ff] text-[#3538cd]',
    'bg-[#fff8db] text-[#a15c07]',
  ];

  return (
    <PageContainer>
      <div className="page-head">
        <div>
          <div className="eyebrow">安装部署 / 任务模板</div>
          <h1>订单服务标准发布</h1>
          <p>用可视化步骤定义部署顺序、并行分支、质量门禁与失败策略</p>
        </div>
        <div className="head-buttons">
          <button
            type="button"
            className="btn"
            onClick={() => onToast('模板草稿已保存', '版本 v4-draft · 含 5 个编排步骤')}
          >
            保存草稿
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onToast('编排校验通过', '拓扑无环 · 并行分支与审批门禁有效')}
          >
            验证编排
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onView('execution')}
          >
            试运行
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onToast('模板已发布 v4', '可在部署任务与服务管理中引用')}
          >
            发布模板
          </button>
        </div>
      </div>

      <div className="builder-layout">
        <aside className="palette">
          <div className="panel-heading">
            <span>步骤组件</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('支持自定义插件', '可从软件组件库注册扩展步骤')}
              aria-label="添加自定义组件"
            >
              <Plus size={14} />
            </button>
          </div>

          <span className="section-micro-label">基础步骤</span>
          {[
            { name: 'Shell 脚本', desc: '执行远程命令', targetId: 'prep' },
            { name: '文件分发', desc: '向目标主机分发文件', targetId: 'install' },
            { name: '配置渲染', desc: '从变量生成配置', targetId: 'config' },
            { name: '健康检查', desc: '验证服务可用性', targetId: 'health' },
          ].map((item, idx) => (
            <button
              type="button"
              key={item.name}
              className="palette-item"
              onClick={() => {
                setSelectedId(item.targetId);
                onToast(`已定位「${item.name}」`, '可在右侧属性面板修改执行参数');
              }}
            >
              <span className={`palette-icon ${paletteColors[idx]}`}>
                <Terminal size={15} />
              </span>
              <span className="flex-1 min-w-0">
                <strong>{item.name}</strong>
                <small>{item.desc}</small>
              </span>
              <GripVertical size={14} className="text-[#98a2b3]" />
            </button>
          ))}

          <span className="section-micro-label">控制节点</span>
          {[
            { name: '条件分支', desc: '根据表达式选择路径' },
            { name: '并行组', desc: '同时执行多个步骤' },
            { name: '人工审批', desc: '等待授权人确认' },
          ].map((item, idx) => (
            <button
              type="button"
              key={item.name}
              className="palette-item"
              onClick={() => {
                setSelectedId('approve');
                onToast(`已选中控制节点「${item.name}」`, '可在右侧查看审批门禁配置');
              }}
            >
              <span className={`palette-icon ${paletteColors[idx + 4]}`}>
                <ShieldAlert size={15} />
              </span>
              <span className="flex-1 min-w-0">
                <strong>{item.name}</strong>
                <small>{item.desc}</small>
              </span>
              <GripVertical size={14} className="text-[#98a2b3]" />
            </button>
          ))}

          <div className="palette-tip">
            <strong>设计建议</strong>
            <p>将质量检查放在流量切换前，失败时自动停止后续步骤。</p>
          </div>
        </aside>

        <section className="builder-center">
          <ScaledDagStage
            logicalWidth={900}
            logicalHeight={560}
            zoom={zoom}
            onZoomChange={setZoom}
            toolbarLeft={
              <div className="canvas-tools-group">
                <button
                  type="button"
                  onClick={() => {
                    setNodes(initialTemplateNodes);
                    onToast('已重置编排变更', '恢复到最近已验证的模板快照');
                  }}
                  aria-label="撤销"
                >
                  <Undo2 size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onToast('当前已是最新编排状态', '无待重做的操作')}
                  aria-label="重做"
                >
                  <Redo2 size={14} />
                </button>
              </div>
            }
          >
            <div className="lane-label" style={{ top: 68 }}>
              准备阶段
            </div>
            <div className="lane-label" style={{ top: 158 }}>
              并行部署
            </div>
            <div className="lane-label" style={{ top: 326 }}>
              验证与发布门禁
            </div>

            <svg className="stage-wires" viewBox="0 0 900 560">
              <defs>
                <marker
                  id="tpl-arrow"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#9aa8bc" />
                </marker>
              </defs>
              <path
                d="M240 125 L280 125 L280 209 L316 209"
                markerEnd="url(#tpl-arrow)"
              />
              <path
                d="M280 125 L280 307 L316 307"
                markerEnd="url(#tpl-arrow)"
              />
              <path
                d="M510 209 L550 209 L550 377 L586 377"
                markerEnd="url(#tpl-arrow)"
              />
              <path d="M510 307 L550 307 L550 377" />
              <path
                d="M685 412 L685 452"
                markerEnd="url(#tpl-arrow)"
              />
            </svg>

            <span className="branch-tag" style={{ left: 256, top: 156 }}>
              并行
            </span>

            {nodes.map((node) => (
              <button
                type="button"
                key={node.id}
                className={`flow-node ${selected.id === node.id ? 'chosen' : ''}`}
                style={{ left: node.x, top: node.y }}
                onClick={() => setSelectedId(node.id)}
              >
                <span
                  className={`node-dot ${
                    node.id === 'prep'
                      ? 'ok'
                      : node.id === 'health'
                        ? 'run'
                        : ''
                  }`}
                />
                <div className="flow-node-body">
                  <strong>{node.title}</strong>
                  <small>{node.sub}</small>
                </div>
              </button>
            ))}
          </ScaledDagStage>

          <div className="validation-bar">
            <span className="validation-icon">
              <Check size={15} />
            </span>
            <div className="flex-1">
              <strong>编排有效</strong>
              <small>{nodes.length} 个步骤 · 2 条并行路径 · 1 个人工门禁</small>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onView('execution')}
            >
              查看执行计划
            </button>
          </div>
        </section>

        <aside className="inspector">
          <div className="panel-heading">
            <span>步骤配置</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedId('health')}
              aria-label="重置选中步骤"
            >
              <X size={14} />
            </button>
          </div>

          <div className="selected-kind">
            <span className="selected-kind-icon">
              <Activity size={17} />
            </span>
            <div>
              <small>当前选中</small>
              <strong>{selected.kind}</strong>
            </div>
            <span className="kind-tag">{selected.tag}</span>
          </div>

          <div className="tab-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'base'}
              className={inspectorTab === 'base' ? 'active' : ''}
              onClick={() => setInspectorTab('base')}
            >
              基础配置
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'cond'}
              className={inspectorTab === 'cond' ? 'active' : ''}
              onClick={() => setInspectorTab('cond')}
            >
              执行条件
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === 'fail'}
              className={inspectorTab === 'fail' ? 'active' : ''}
              onClick={() => setInspectorTab('fail')}
            >
              失败策略
            </button>
          </div>

          {inspectorTab === 'base' && (
            <>
              <label className="form-field">
                <span>步骤名称</span>
                <input
                  value={selected.title}
                  onChange={(e) => updateSelected({ title: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>执行目标 / 地址</span>
                <input
                  className="code"
                  value={selected.target}
                  onChange={(e) => updateSelected({ target: e.target.value })}
                />
              </label>
              <div className="form-row-2">
                <label className="form-field">
                  <span>期望结果</span>
                  <input
                    value={selected.expect}
                    onChange={(e) => updateSelected({ expect: e.target.value })}
                  />
                </label>
                <label className="form-field">
                  <span>超时时间</span>
                  <input
                    value={selected.timeout}
                    onChange={(e) => updateSelected({ timeout: e.target.value })}
                  />
                </label>
              </div>
            </>
          )}

          {inspectorTab === 'cond' && (
            <>
              <label className="form-field">
                <span>执行前置条件表达式</span>
                <input
                  className="code"
                  value={conditionExpr}
                  onChange={(e) => setConditionExpr(e.target.value)}
                />
              </label>
              <p className="text-[12px] text-[#667085] leading-relaxed">
                仅当表达式求值为 true 时触发当前节点；未命中时标记为已跳过并继续下游。
              </p>
            </>
          )}

          {inspectorTab === 'fail' && (
            <>
              <button
                type="button"
                className="toggle-check"
                onClick={() => setConsecutiveCheck((v) => !v)}
              >
                <span className={`toggle-check-box ${consecutiveCheck ? 'checked' : ''}`}>
                  {consecutiveCheck && <Check size={12} />}
                </span>
                <span>
                  <strong>连续成功后通过</strong>
                  <small>避免服务短暂启动造成误判</small>
                </span>
              </button>

              <span className="section-micro-label">连续探测次数</span>
              <div className="flex items-center gap-3">
                <div className="counter-group">
                  <button
                    type="button"
                    onClick={() => setRetryCount((c) => Math.max(1, c - 1))}
                    aria-label="减少次数"
                  >
                    <Minus size={13} />
                  </button>
                  <strong>{retryCount}</strong>
                  <button
                    type="button"
                    onClick={() => setRetryCount((c) => Math.min(10, c + 1))}
                    aria-label="增加次数"
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <span className="text-[13px] text-[#667085]">次</span>
              </div>
            </>
          )}

          <span className="section-micro-label">失败处理策略</span>
          <div className="segmented">
            <button
              type="button"
              className={failPolicy === 'stop' ? 'on' : ''}
              onClick={() => setFailPolicy('stop')}
            >
              停止流程
            </button>
            <button
              type="button"
              className={failPolicy === 'continue' ? 'on-blue' : ''}
              onClick={() => setFailPolicy('continue')}
            >
              继续执行
            </button>
          </div>

          <div className="impact-callout">
            <strong>影响预览</strong>
            <p>
              {failPolicy === 'stop'
                ? `「${selected.title}」失败时，后续“人工审批”和“流量切换”将自动阻断。`
                : `「${selected.title}」失败时将记录告警，并允许人工决定是否继续执行后续步骤。`}
            </p>
          </div>
        </aside>
      </div>
    </PageContainer>
  );
};

export default TemplateDagCanvas;
