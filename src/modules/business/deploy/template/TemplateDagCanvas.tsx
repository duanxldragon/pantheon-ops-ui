import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  InputNumber,
  Menu,
  Radio,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconArrowLeft,
  IconBranch,
  IconCheck,
  IconClose,
  IconCodeSquare,
  IconDelete,
  IconDown,
  IconDragDotVertical,
  IconEdit,
  IconExclamationCircle,
  IconMindMapping,
  IconPlayArrow,
  IconPlus,
  IconRedo,
  IconThunderbolt,
  IconUndo,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  ScaledDagStage,
  SearchToolbar,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, ResourceFormModal, StatusBadge } from '../../shared';

interface DeployTemplateRecord {
  id: string;
  name: string;
  code: string;
  scope: string;
  version: string;
  stepCount: number;
  gatePolicy: string;
  updatedAt: string;
  owner: string;
  status: string;
  tone: Tone;
}

const INITIAL_TEMPLATES: DeployTemplateRecord[] = [
  {
    id: 'tpl-order-std',
    name: '订单服务标准发布',
    code: 'order-api-rolling-dag',
    scope: '订单中心（全部环境）',
    version: 'v4',
    stepCount: 5,
    gatePolicy: '连续 3 次 HTTP 200 + 生产人工审批',
    updatedAt: '今天 10:20',
    owner: '王晨',
    status: '已发布',
    tone: 'ok',
  },
  {
    id: 'tpl-obs-agent',
    name: '主机监控采集套件初始化',
    code: 'vm-otel-exporter-bootstrap',
    scope: '全平台共享模板',
    version: 'v6',
    stepCount: 4,
    gatePolicy: '9100/4317 端口握手探活通过',
    updatedAt: '昨天 18:05',
    owner: '基础设施组',
    status: '已发布',
    tone: 'ok',
  },
  {
    id: 'tpl-redis-cluster',
    name: 'Redis Sentinel 哨兵配置变更',
    code: 'redis-sentinel-rolling-reload',
    scope: '中间件平台（生产环境）',
    version: 'v2',
    stepCount: 5,
    gatePolicy: '从节点先行 + INFO replication 校验',
    updatedAt: '3 天前',
    owner: '中间件平台组',
    status: '已发布',
    tone: 'ok',
  },
  {
    id: 'tpl-pay-canary',
    name: '支付核心金丝雀灰度编排',
    code: 'payment-canary-gate-v2',
    scope: '订单中心 / 生产环境',
    version: 'v2-draft',
    stepCount: 6,
    gatePolicy: '金丝雀浸泡 15m + 双人审批',
    updatedAt: '刚刚',
    owner: '张伟',
    status: '草稿待验证',
    tone: 'warn',
  },
];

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

const PALETTE_TOKEN_CLASSES = [
  'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]',
  'bg-[var(--color-success-bg)] text-[var(--color-success)]',
  'bg-[var(--color-info-bg)] text-[var(--color-info)]',
  'bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  'bg-[var(--color-error-bg)] text-[var(--color-error)]',
  'bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]',
  'bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
];

const TemplateDagCanvas: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [templates, setTemplates] = useState<DeployTemplateRecord[]>(INITIAL_TEMPLATES);
  const [mode, setMode] = useState<'list' | 'canvas'>('list');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(INITIAL_TEMPLATES[0].id);
  const [tplQuery, setTplQuery] = useState('');
  const [tplStatusFilter, setTplStatusFilter] = useState('全部状态');
  const [createTplOpen, setCreateTplOpen] = useState(false);
  const [editTplTarget, setEditTplTarget] = useState<DeployTemplateRecord | null>(null);
  const [deleteTplTarget, setDeleteTplTarget] = useState<DeployTemplateRecord | null>(null);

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

  const activeTemplate =
    templates.find((t) => t.id === activeTemplateId) ?? templates[0];

  const filteredTemplates = useMemo(() => {
    const q = tplQuery.trim().toLowerCase();
    return templates.filter((t) => {
      const matchQ =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.scope.toLowerCase().includes(q) ||
        t.owner.toLowerCase().includes(q);
      const matchS = tplStatusFilter === '全部状态' || t.status === tplStatusFilter;
      return matchQ && matchS;
    });
  }, [templates, tplQuery, tplStatusFilter]);

  const selected = nodes.find((n) => n.id === selectedId) ?? nodes[0];

  const updateSelected = (patch: Partial<TemplateNodeItem>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === selected.id ? { ...n, ...patch } : n)),
    );
  };

  const templateColumns: ColumnProps<DeployTemplateRecord>[] = [
    {
      title: '模板名称 / 编码',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (_: unknown, tpl: DeployTemplateRecord) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="record-badge-icon shrink-0">
            <IconBranch />
          </span>
          <div className="min-w-0 flex-1">
            <Tooltip content={tpl.name}>
              <span className="block font-medium text-[var(--text-primary)] truncate">
                {tpl.name}
              </span>
            </Tooltip>
            <Tooltip content={tpl.code}>
              <span className="block mono text-caption text-[var(--text-tertiary)] truncate">
                {tpl.code}
              </span>
            </Tooltip>
          </div>
        </div>
      ),
    },
    {
      title: '适用作用域',
      dataIndex: 'scope',
      width: 190,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '当前版本 / 步骤数',
      dataIndex: 'version',
      width: 155,
      render: (_: unknown, tpl: DeployTemplateRecord) => (
        <span className="whitespace-nowrap">
          <span className="mono">{tpl.version}</span>
          <span className="text-[var(--text-tertiary)] mx-1">·</span>
          <span className="tabular">{tpl.stepCount} 步</span>
        </span>
      ),
    },
    {
      title: '质量门禁策略',
      dataIndex: 'gatePolicy',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block text-[var(--text-secondary)] truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '维护人 / 更新时间',
      dataIndex: 'owner',
      width: 155,
      render: (_: unknown, tpl: DeployTemplateRecord) => (
        <div className="min-w-0">
          <span className="block whitespace-nowrap">{tpl.owner}</span>
          <span className="block text-caption text-[var(--text-tertiary)] whitespace-nowrap">
            {tpl.updatedAt}
          </span>
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 130,
      render: (_: unknown, tpl: DeployTemplateRecord) => (
        <StatusBadge tone={tpl.tone}>{tpl.status}</StatusBadge>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, tpl: DeployTemplateRecord) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            icon={<IconMindMapping />}
            onClick={() => {
              setActiveTemplateId(tpl.id);
              setMode('canvas');
            }}
          >
            编排画布
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconPlayArrow />}
            onClick={() => onView('execution')}
          >
            执行
          </Button>
          <Dropdown
            trigger="click"
            position="br"
            droplist={
              <Menu
                onClickMenuItem={(key) => {
                  if (key === 'edit') {
                    setEditTplTarget({ ...tpl });
                  } else if (key === 'delete') {
                    setDeleteTplTarget(tpl);
                  }
                }}
              >
                <Menu.Item key="edit">
                  <IconEdit className="mr-1.5" />
                  编辑
                </Menu.Item>
                <Menu.Item key="delete">
                  <span className="text-[var(--color-error)]">
                    <IconDelete className="mr-1.5" />
                    删除
                  </span>
                </Menu.Item>
              </Menu>
            }
          >
            <Button type="text" size="mini">
              更多 <IconDown />
            </Button>
          </Dropdown>
        </Space>
      ),
    },
  ];

  if (mode === 'list') {
    return (
      <PageContainer>
        <BusinessPageHeader
          eyebrow="部署与分发 / DAG 部署编排"
          title="部署任务编排模板台账"
          description="集中管理标准化 DAG 发布与初始化编排模板（Shell、制品下发、配置渲染、探活与审批门禁），点击进入可视化画布编排"
          action="新建编排模板"
          onAction={() => setCreateTplOpen(true)}
          onSecondaryAction={(msg) => onToast(msg, 'DAG 部署编排')}
        />

        <MetricCardGrid
          variant="strip"
          items={[
            { label: '编排模板总数', value: `${templates.length} 个`, tone: 'ok' },
            {
              label: '正式发布模板',
              value: `${templates.filter((t) => t.status === '已发布').length} 个`,
              tone: 'ok',
            },
            {
              label: '草稿待验证',
              value: `${templates.filter((t) => t.status !== '已发布').length} 个`,
              tone: templates.some((t) => t.status !== '已发布') ? 'warn' : 'ok',
            },
            { label: '标准门禁覆盖', value: '100%', note: '全部生产模板内置健康探针或审批节点' },
          ]}
        />

        <div className="flex flex-col gap-3">
          <SearchToolbar
            keyword={tplQuery}
            keywordPlaceholder="搜索模板名称、模板编码、适用范围或维护人"
            onKeywordChange={setTplQuery}
            inlineFilters={
              <Select
                style={{ width: 160 }}
                value={tplStatusFilter}
                onChange={(val) => setTplStatusFilter(val)}
                options={['全部状态', '已发布', '草稿待验证'].map((opt) => ({
                  label: opt,
                  value: opt,
                }))}
              />
            }
            hasActiveFilters={Boolean(tplQuery || tplStatusFilter !== '全部状态')}
            onClearAll={() => {
              setTplQuery('');
              setTplStatusFilter('全部状态');
            }}
          />

          <Card className="page-panel">
            <AppTable<DeployTemplateRecord>
              rowKey="id"
              data={filteredTemplates}
              columns={templateColumns}
              scroll={{ x: 'max-content' }}
              pagination={false}
              emptyText="未找到匹配的编排模板"
            />
          </Card>
        </div>

        <ResourceFormModal
          visible={createTplOpen}
          title="新建 DAG 部署编排模板"
          subtitle="创建后可直接进入可视化 DAG 画布配置并行分支与健康门禁"
          submitLabel="创建并进入画布"
          fields={[
            { name: 'name', label: '模板名称', required: true, placeholder: '例如：库存服务滚动升级模板' },
            { name: 'code', label: '模板编码', required: true, placeholder: '例如：inventory-rolling-dag' },
            {
              name: 'scope',
              label: '适用范围',
              type: 'select',
              options: ['全平台共享模板', '订单中心（全部环境）', '商品中心（全部环境）', '仅生产环境'],
              required: true,
            },
            { name: 'gatePolicy', label: '质量门禁说明', required: true, defaultValue: 'HTTP 健康探针连续 3 次通过' },
            { name: 'owner', label: '维护人', required: true, defaultValue: '王晨' },
          ]}
          onCancel={() => setCreateTplOpen(false)}
          onSubmit={(vals) => {
            const created: DeployTemplateRecord = {
              id: `tpl-${Date.now().toString().slice(-4)}`,
              name: vals.name.trim(),
              code: vals.code.trim(),
              scope: vals.scope,
              version: 'v1-draft',
              stepCount: nodes.length,
              gatePolicy: vals.gatePolicy.trim(),
              updatedAt: '刚刚',
              owner: vals.owner.trim(),
              status: '草稿待验证',
              tone: 'warn',
            };
            setTemplates((prev) => [created, ...prev]);
            setActiveTemplateId(created.id);
            setCreateTplOpen(false);
            setMode('canvas');
            onToast(`已创建编排模板「${created.name}」`, '已打开 DAG 可视化编排画布');
          }}
        />

        <ResourceFormModal
          visible={editTplTarget !== null}
          title={`编辑编排模板信息 · ${editTplTarget?.name ?? ''}`}
          subtitle={`模板编码：${editTplTarget?.code ?? ''}`}
          submitLabel="保存修改"
          fields={[
            { name: 'name', label: '模板名称', required: true, defaultValue: editTplTarget?.name ?? '' },
            {
              name: 'scope',
              label: '适用范围',
              type: 'select',
              options: [
                '全平台共享模板',
                '订单中心（全部环境）',
                '商品中心（全部环境）',
                '中间件平台（生产环境）',
                '仅生产环境',
              ],
              defaultValue: editTplTarget?.scope ?? '全平台共享模板',
              required: true,
            },
            {
              name: 'gatePolicy',
              label: '质量门禁说明',
              required: true,
              defaultValue: editTplTarget?.gatePolicy ?? '',
            },
            { name: 'owner', label: '维护人', required: true, defaultValue: editTplTarget?.owner ?? '' },
          ]}
          onCancel={() => setEditTplTarget(null)}
          onSubmit={(vals) => {
            if (!editTplTarget) return;
            setTemplates((prev) =>
              prev.map((item) =>
                item.id === editTplTarget.id
                  ? {
                      ...item,
                      name: vals.name.trim() || item.name,
                      scope: vals.scope,
                      gatePolicy: vals.gatePolicy.trim() || item.gatePolicy,
                      owner: vals.owner.trim() || item.owner,
                      updatedAt: '刚刚',
                    }
                  : item,
              ),
            );
            onToast('编排模板已更新', vals.name);
            setEditTplTarget(null);
          }}
        />

        <AppModal
          visible={deleteTplTarget !== null}
          size="sm"
          title="确认删除部署编排模板"
          onCancel={() => setDeleteTplTarget(null)}
          footer={
            <Space>
              <Button onClick={() => setDeleteTplTarget(null)}>取消</Button>
              <Button
                type="primary"
                status="danger"
                onClick={() => {
                  if (!deleteTplTarget) return;
                  setTemplates((prev) => prev.filter((item) => item.id !== deleteTplTarget.id));
                  onToast('已删除编排模板', deleteTplTarget.name);
                  setDeleteTplTarget(null);
                }}
              >
                确认删除
              </Button>
            </Space>
          }
        >
          <div className="flex flex-col gap-2">
            {deleteTplTarget ? (
              <p className="m-0 font-medium text-[var(--text-primary)]">
                即将删除模板「{deleteTplTarget.name} ({deleteTplTarget.code})」
              </p>
            ) : null}
            <p className="m-0 text-[var(--text-secondary)]">
              删除模板后不再允许基于此模板新建部署任务，已完成的历史部署任务快照仍保留审计记录。
            </p>
          </div>
        </AppModal>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / DAG 部署编排 / 画布编辑器"
        title={activeTemplate?.name ?? '订单服务标准发布'}
        description="用可视化步骤定义部署顺序、并行分支、质量门禁与失败策略"
        extra={
          <Space wrap>
            <Button icon={<IconArrowLeft />} onClick={() => setMode('list')}>
              返回模板台账
            </Button>
            <Button
              onClick={() =>
                onToast(
                  '模板草稿已保存',
                  `版本 ${activeTemplate?.version ?? 'v4'} · 含 ${nodes.length} 个编排步骤`,
                )
              }
            >
              保存草稿
            </Button>
            <Button onClick={() => setValidateModalOpen(true)}>验证编排</Button>
            <Button onClick={() => onView('execution')}>试运行</Button>
            <Button type="primary" onClick={() => setPublishModalOpen(true)}>
              发布模板
            </Button>
          </Space>
        }
      />

      <div className="builder-layout">
        <aside className="palette">
          <div className="panel-heading">
            <span>步骤组件</span>
            <Button
              size="mini"
              icon={<IconPlus />}
              onClick={() => setAddComponentOpen(true)}
              aria-label="添加自定义组件"
            />
          </div>

          <span className="section-micro-label">基础步骤</span>
          {[
            { name: 'Shell 脚本', desc: '执行远程命令', targetId: 'prep' },
            { name: '文件分发', desc: '向目标主机分发文件', targetId: 'install' },
            { name: '配置渲染', desc: '从变量生成配置', targetId: 'config' },
            { name: '健康检查', desc: '验证服务可用性', targetId: 'health' },
          ].map((item, idx) => (
            <div
              role="button"
              tabIndex={0}
              key={item.name}
              className="palette-item cursor-pointer"
              onClick={() => {
                setSelectedId(item.targetId);
                onToast(`已定位「${item.name}」`, '可在右侧属性面板修改执行参数');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId(item.targetId);
                  onToast(`已定位「${item.name}」`, '可在右侧属性面板修改执行参数');
                }
              }}
            >
              <span className={`palette-icon ${PALETTE_TOKEN_CLASSES[idx]}`}>
                <IconCodeSquare />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-body-sm text-[var(--text-primary)]">
                  {item.name}
                </span>
                <span className="block text-caption text-[var(--text-tertiary)]">{item.desc}</span>
              </span>
              <IconDragDotVertical className="text-[var(--text-tertiary)]" />
            </div>
          ))}

          <span className="section-micro-label">控制节点</span>
          {[
            { name: '条件分支', desc: '根据表达式选择路径' },
            { name: '并行组', desc: '同时执行多个步骤' },
            { name: '人工审批', desc: '等待授权人确认' },
          ].map((item, idx) => (
            <div
              role="button"
              tabIndex={0}
              key={item.name}
              className="palette-item cursor-pointer"
              onClick={() => {
                setSelectedId('approve');
                onToast(`已选中控制节点「${item.name}」`, '可在右侧查看审批门禁配置');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedId('approve');
                  onToast(`已选中控制节点「${item.name}」`, '可在右侧查看审批门禁配置');
                }
              }}
            >
              <span className={`palette-icon ${PALETTE_TOKEN_CLASSES[idx + 4]}`}>
                <IconExclamationCircle />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium text-body-sm text-[var(--text-primary)]">
                  {item.name}
                </span>
                <span className="block text-caption text-[var(--text-tertiary)]">{item.desc}</span>
              </span>
              <IconDragDotVertical className="text-[var(--text-tertiary)]" />
            </div>
          ))}

          <div className="palette-tip">
            <span className="font-medium block mb-1">设计建议</span>
            <p className="m-0 text-caption">将质量检查放在流量切换前，失败时自动停止后续步骤。</p>
          </div>
        </aside>

        <section className="builder-center">
          <ScaledDagStage
            logicalWidth={900}
            logicalHeight={560}
            zoom={zoom}
            onZoomChange={setZoom}
            toolbarLeft={
              <Space size={4}>
                <Tooltip content="撤销">
                  <Button
                    size="mini"
                    icon={<IconUndo />}
                    onClick={() => {
                      setNodes(initialTemplateNodes);
                      onToast('已重置编排变更', '恢复到最近已验证的模板快照');
                    }}
                    aria-label="撤销"
                  />
                </Tooltip>
                <Tooltip content="重做">
                  <Button
                    size="mini"
                    icon={<IconRedo />}
                    onClick={() => onToast('当前已是最新编排状态', '无待重做的操作')}
                    aria-label="重做"
                  />
                </Tooltip>
              </Space>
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
                  <path d="M0,1 L7,4 L0,7 Z" fill="var(--text-tertiary)" />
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
              <div
                role="button"
                tabIndex={0}
                key={node.id}
                className={`flow-node cursor-pointer ${selected.id === node.id ? 'chosen' : ''}`}
                style={{ left: node.x, top: node.y }}
                onClick={() => setSelectedId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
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
                <div className="flow-node-body min-w-0">
                  <span className="block font-medium text-body-sm text-[var(--text-primary)] truncate">
                    {node.title}
                  </span>
                  <span className="block text-caption text-[var(--text-tertiary)] truncate">
                    {node.sub}
                  </span>
                </div>
              </div>
            ))}
          </ScaledDagStage>

          <div className="validation-bar">
            <span className="validation-icon">
              <IconCheck />
            </span>
            <div className="flex-1">
              <span className="font-medium block text-body-sm">编排有效</span>
              <span className="text-caption text-[var(--text-secondary)]">
                {nodes.length} 个步骤 · 2 条并行路径 · 1 个人工门禁
              </span>
            </div>
            <Button type="text" size="small" onClick={() => onView('execution')}>
              查看执行计划
            </Button>
          </div>
        </section>

        <aside className="inspector">
          <div className="panel-heading">
            <span>步骤配置</span>
            <Button
              size="mini"
              icon={<IconClose />}
              onClick={() => setSelectedId('health')}
              aria-label="重置选中步骤"
            />
          </div>

          <div className="selected-kind">
            <span className="selected-kind-icon">
              <IconThunderbolt />
            </span>
            <div className="flex-1 min-w-0">
              <span className="block text-caption text-[var(--text-tertiary)]">当前选中</span>
              <span className="block font-medium text-body-sm">{selected.kind}</span>
            </div>
            <Tag size="small" color="arcoblue">
              {selected.tag}
            </Tag>
          </div>

          <Tabs
            size="small"
            activeTab={inspectorTab}
            onChange={(key) => setInspectorTab(key as 'base' | 'cond' | 'fail')}
          >
            <Tabs.TabPane key="base" title="基础配置">
              <Form layout="vertical" className="pt-1">
                <Form.Item label="步骤名称">
                  <Input
                    value={selected.title}
                    onChange={(val) => updateSelected({ title: val })}
                  />
                </Form.Item>
                <Form.Item label="执行目标 / 地址">
                  <Input
                    className="mono"
                    value={selected.target}
                    onChange={(val) => updateSelected({ target: val })}
                  />
                </Form.Item>
                <div className="grid grid-cols-2 gap-2.5">
                  <Form.Item className="!mb-1" label="期望结果">
                    <Input
                      value={selected.expect}
                      onChange={(val) => updateSelected({ expect: val })}
                    />
                  </Form.Item>
                  <Form.Item className="!mb-1" label="超时时间">
                    <Input
                      value={selected.timeout}
                      onChange={(val) => updateSelected({ timeout: val })}
                    />
                  </Form.Item>
                </div>
              </Form>
            </Tabs.TabPane>

            <Tabs.TabPane key="cond" title="执行条件">
              <Form layout="vertical" className="pt-1">
                <Form.Item label="执行前置条件表达式">
                  <Input
                    className="mono"
                    value={conditionExpr}
                    onChange={setConditionExpr}
                  />
                </Form.Item>
              </Form>
              <p className="text-caption text-[var(--text-secondary)] leading-relaxed m-0">
                仅当表达式求值为 true 时触发当前节点；未命中时标记为已跳过并继续下游。
              </p>
            </Tabs.TabPane>

            <Tabs.TabPane key="fail" title="失败策略">
              <div className="flex flex-col gap-3 pt-1">
                <div className="flex items-start justify-between gap-2 p-2.5 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]">
                  <div>
                    <span className="block font-medium text-body-sm">连续成功后通过</span>
                    <span className="block text-caption text-[var(--text-tertiary)]">
                      避免服务短暂启动造成误判
                    </span>
                  </div>
                  <Switch checked={consecutiveCheck} onChange={setConsecutiveCheck} />
                </div>

                <div>
                  <span className="section-micro-label !mt-0">连续探测次数</span>
                  <div className="flex items-center gap-2">
                    <InputNumber
                      min={1}
                      max={10}
                      value={retryCount}
                      onChange={(val) => setRetryCount(Number(val) || 1)}
                      style={{ width: 120 }}
                    />
                    <span className="text-body-sm text-[var(--text-secondary)]">次</span>
                  </div>
                </div>
              </div>
            </Tabs.TabPane>
          </Tabs>

          <span className="section-micro-label">失败处理策略</span>
          <Radio.Group
            type="button"
            size="small"
            value={failPolicy}
            onChange={(val) => setFailPolicy(val as 'stop' | 'continue')}
            options={[
              { label: '停止流程', value: 'stop' },
              { label: '继续执行', value: 'continue' },
            ]}
          />

          <div className="impact-callout mt-3">
            <span className="font-medium block mb-1">影响预览</span>
            <p className="m-0 text-caption">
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
        onCancel={() => setValidateModalOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setValidateModalOpen(false)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setValidateModalOpen(false);
                setPublishModalOpen(true);
              }}
            >
              校验通过，立即发布
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="text-caption text-[var(--text-secondary)]">
            {activeTemplate?.name ?? '订单服务标准发布'} · 共检查 {nodes.length} 个 DAG 节点
          </div>
          {[
            { item: '有向无环图 (DAG) 拓扑检测', detail: '未检测到环形依赖或孤立节点', status: '通过' },
            { item: '凭据与变量引用校验', detail: '全部 {{ target.ip }} 变量均可解析', status: '通过' },
            { item: '生产发布人工审批门禁', detail: '已配置授权人（王晨 / 张伟）', status: '通过' },
            {
              item: '超时与失败熔断策略',
              detail: `当前策略：${failPolicy === 'stop' ? '失败阻断后续' : '记录告警继续'}`,
              status: '合规',
            },
          ].map((chk) => (
            <div
              key={chk.item}
              className="p-3 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-muted)] flex items-center justify-between gap-3"
            >
              <div>
                <span className="block font-medium text-body-sm text-[var(--text-primary)]">
                  {chk.item}
                </span>
                <span className="block text-caption text-[var(--text-secondary)]">{chk.detail}</span>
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
          {
            name: 'scope',
            label: '可用范围',
            type: 'select',
            options: ['订单中心（全部环境）', '仅生产环境', '全平台共享模板'],
            required: true,
          },
          {
            name: 'changelog',
            label: '版本变更说明',
            type: 'textarea',
            defaultValue: '新增连续 3 次健康检查与审批熔断策略',
            required: true,
          },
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
          {
            name: 'kind',
            label: '步骤类型',
            type: 'select',
            options: ['Shell 脚本', '配置渲染', '健康检查', '人工审批'],
            required: true,
          },
          {
            name: 'target',
            label: '执行命令 / 目标地址',
            required: true,
            defaultValue: 'curl -fsS http://{{ target.ip }}:8080/metrics',
          },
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
