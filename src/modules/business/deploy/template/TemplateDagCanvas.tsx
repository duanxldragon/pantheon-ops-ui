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
import { AppModal, PageContainer, ScaledDagStage } from '../../../../components';
import type { View } from '../../../../core/router/types';
import { ResourceFormModal, StatusBadge } from '../../shared';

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

  const [validateModalOpen, setValidateModalOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [addComponentOpen, setAddComponentOpen] = useState(false);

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
          <div className="eyebrow">部署与分发 / 任务模板</div>
          <h1>订单服务标准发布</h1>
          <p>用可视化步骤定义部署顺序、并行分支、质量门禁与失败策略</p>
        </div>
        <div className="head-buttons">
          <button
            type="button"
            className="btn"
            onClick={() => onToast('模板草稿已保存', `版本 v4-draft · 含 ${nodes.length} 个编排步骤`)}
          >
            保存草稿
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setValidateModalOpen(true)}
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
            onClick={() => setPublishModalOpen(true)}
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
              onClick={() => setAddComponentOpen(true)}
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

      <AppModal
        visible={validateModalOpen}
        size="md"
        title="编排静态校验报告"
        subtitle={`订单服务标准发布 · 共检查 ${nodes.length} 个 DAG 节点`}
        onCancel={() => setValidateModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setValidateModalOpen(false)}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setValidateModalOpen(false);
                setPublishModalOpen(true);
              }}
            >
              校验通过，立即发布
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          {[
            { item: '有向无环图 (DAG) 拓扑检测', detail: '未检测到环形依赖或孤立节点', status: '通过' },
            { item: '凭据与变量引用校验', detail: '全部 {{ target.ip }} 变量均可解析', status: '通过' },
            { item: '生产发布人工审批门禁', detail: '已配置授权人（王晨 / 张伟）', status: '通过' },
            { item: '超时与失败熔断策略', detail: `当前策略：${failPolicy === 'stop' ? '失败阻断后续' : '记录告警继续'}`, status: '合规' },
          ].map((chk) => (
            <div
              key={chk.item}
              className="p-3 rounded-lg border border-[#e2e7ef] bg-[#f8fafc] flex items-center justify-between gap-3"
            >
              <div>
                <strong className="block text-[13px] text-[#151e2e]">{chk.item}</strong>
                <small className="text-[12px] text-[#667085]">{chk.detail}</small>
              </div>
              <StatusBadge tone="ok">{chk.status}</StatusBadge>
            </div>
          ))}
        </div>
      </AppModal>

      <ResourceFormModal
        visible={publishModalOpen}
        title="发布任务模板正式版本"
        subtitle={`共包含 ${nodes.length} 个执行节点，发布后可立即被部署任务引用`}
        submitLabel="确认发布"
        fields={[
          { name: 'version', label: '发布版本号', required: true, defaultValue: 'v4' },
          { name: 'scope', label: '可用范围', type: 'select', options: ['订单中心（全部环境）', '仅生产环境', '全平台共享模板'], required: true },
          { name: 'changelog', label: '版本变更说明', type: 'textarea', defaultValue: '新增连续 3 次健康检查与审批熔断策略', required: true },
        ]}
        onCancel={() => setPublishModalOpen(false)}
        onSubmit={(vals) => {
          setPublishModalOpen(false);
          onToast(`模板已发布 ${vals.version}`, `${vals.scope} · ${vals.changelog}`);
        }}
      />

      <ResourceFormModal
        visible={addComponentOpen}
        title="向画布添加自定义步骤"
        subtitle="新步骤将追加到当前发布编排画布"
        submitLabel="添加到画布"
        fields={[
          { name: 'title', label: '步骤名称', required: true, placeholder: '例如：灰度切流验证' },
          { name: 'kind', label: '步骤类型', type: 'select', options: ['Shell 脚本', '配置渲染', '健康检查', '人工审批'], required: true },
          { name: 'target', label: '执行命令 / 目标地址', required: true, defaultValue: 'curl -fsS http://{{ target.ip }}:8080/metrics' },
          { name: 'timeout', label: '超时时间', defaultValue: '30 秒', required: true },
        ]}
        onCancel={() => setAddComponentOpen(false)}
        onSubmit={(vals) => {
          const id = `custom-${nodes.length + 1}`;
          const newNode: TemplateNodeItem = {
            id,
            x: 50 + (nodes.length % 3) * 240,
            y: 456,
            title: vals.title.trim(),
            sub: `${vals.kind} · ${vals.timeout}`,
            kind: vals.kind,
            tag: vals.kind === '人工审批' ? 'GATE' : 'STEP',
            target: vals.target.trim(),
            expect: 'exit 0',
            timeout: vals.timeout.trim(),
          };
          setNodes((prev) => [...prev, newNode]);
          setSelectedId(id);
          setAddComponentOpen(false);
          onToast(`已添加步骤「${newNode.title}」`, '可在右侧配置面板进一步调整条件与失败策略');
        }}
      />
    </PageContainer>
  );
};

export default TemplateDagCanvas;
