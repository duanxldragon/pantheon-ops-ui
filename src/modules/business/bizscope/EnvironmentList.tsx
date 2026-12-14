import React, { useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Form,
  Select,
  Space,
} from '@arco-design/web-react';
import {
  IconDelete,
  IconEdit,
  IconPlus,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  FormModalFooter,
  PageContainer,
} from '@pantheon/base-ui';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface EnvStageItem {
  id: string;
  label: string;
  ver: string;
  note: string;
  tone: 'ok' | 'run' | 'danger';
  state: string;
  svc: number;
  inst: number;
  res: number;
}

interface EnvGateItem {
  path: string;
  rule: string;
  state: string;
  tone: 'ok' | 'warn';
}

const EnvironmentList: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts } = useOpsWorkflow();
  const [domain, setDomain] = useState('订单中心');
  const [selectedEnv, setSelectedEnv] = useState('prod');

  const [stages, setStages] = useState<EnvStageItem[]>([
    { id: 'dev', label: '开发环境', ver: 'v2.9.0-dev', note: '自动部署', tone: 'ok', state: '健康', svc: 6, inst: 18, res: 28 },
    { id: 'test', label: '测试环境', ver: 'v2.8.3', note: '质量门禁 8/8', tone: 'ok', state: '健康', svc: 5, inst: 16, res: 25 },
    { id: 'staging', label: '预发环境', ver: 'v2.8.0', note: '等待审批', tone: 'run', state: '待晋级', svc: 4, inst: 14, res: 22 },
    { id: 'prod', label: '生产环境', ver: 'v2.7.1', note: '1 个严重告警', tone: 'danger', state: '异常', svc: 3, inst: 12, res: 19 },
  ]);

  const [gates, setGates] = useState<EnvGateItem[]>([
    { path: '测试 → 预发', rule: '单元测试通过、无高危漏洞、变更已评审', state: '已满足', tone: 'ok' },
    { path: '预发 → 生产', rule: '预发健康 30 分钟、负责人审批、回滚计划', state: '待审批', tone: 'warn' },
    { path: '生产变更窗口', rule: '工作日 10:00–18:00，紧急变更除外', state: '当前开放', tone: 'ok' },
  ]);

  const [createEnvOpen, setCreateEnvOpen] = useState(false);
  const [editStage, setEditStage] = useState<EnvStageItem | null>(null);
  const [deleteStage, setDeleteStage] = useState<EnvStageItem | null>(null);
  const [addGateOpen, setAddGateOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);

  const [checkedRules, setCheckedRules] = useState<string[]>([
    '预发健康浸泡 30 分钟',
    '负责人审批确认',
    '绑定自动回滚版本快照',
  ]);
  const [changeWindow, setChangeWindow] = useState('工作日 10:00–18:00，紧急变更除外');

  const toggleRule = (item: string) => {
    setCheckedRules((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 环境管理"
        title="环境定义与准入约束"
        description="维护业务域下各运行环境编码、资源隔离边界与变更窗口策略"
        action="创建环境"
        onAction={() => setCreateEnvOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '环境管理')}
      />

      <Card className="page-panel mb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <div className="flex items-center gap-2">
            <strong className="text-body-lg font-semibold text-[var(--text-primary)]">
              {domain}
            </strong>
            <span className="text-body-sm text-[var(--text-secondary)]">晋级链路</span>
          </div>
          <Select
            style={{ width: 180 }}
            value={domain}
            onChange={setDomain}
            aria-label="切换业务域"
            options={[
              { label: '订单中心', value: '订单中心' },
              { label: '会员中心', value: '会员中心' },
              { label: '商品中心', value: '商品中心' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {stages.map((st, idx) => (
            <div
              key={st.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedEnv(st.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedEnv(st.id);
                }
              }}
              className={`p-4 rounded-[var(--radius-lg)] border cursor-pointer transition-colors ${
                selectedEnv === st.id
                  ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-muted)]'
                  : 'border-[var(--panel-border)] bg-[var(--panel-bg)] hover:bg-[var(--panel-muted)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] text-caption font-semibold grid place-items-center tabular">
                    {idx + 1}
                  </span>
                  <div>
                    <strong className="block text-body font-medium text-[var(--text-primary)]">
                      {st.label}
                    </strong>
                    <span className="mono text-caption text-[var(--text-tertiary)]">
                      {st.id}
                    </span>
                  </div>
                </div>
                <StatusBadge tone={st.tone}>{st.state}</StatusBadge>
              </div>
              <div className="text-heading-sm font-semibold mono mb-1 text-[var(--text-primary)]">
                {st.ver}
              </div>
              <p className="text-body-sm text-[var(--text-secondary)] mt-0 mb-3">
                {st.note}
              </p>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--panel-border)] text-caption tabular">
                <div>
                  <span className="text-[var(--text-tertiary)] block">服务</span>
                  <strong className="font-medium">{st.svc}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-tertiary)] block">实例</span>
                  <strong className="font-medium">{st.inst}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-tertiary)] block">CMDB主机</span>
                  <strong className="font-medium">
                    {st.id === 'prod'
                      ? hosts.filter((h) => h.domain === domain && h.env === '生产环境').length ||
                        st.res
                      : st.res}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-1 pt-2.5 mt-2.5 border-t border-[var(--panel-border)]">
                <Button
                  type="text"
                  size="mini"
                  icon={<IconEdit />}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditStage({ ...st });
                  }}
                >
                  编辑
                </Button>
                <Button
                  type="text"
                  size="mini"
                  status="danger"
                  icon={<IconDelete />}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteStage(st);
                  }}
                >
                  删除
                </Button>
              </div>
            </div>
          ))}
        </div>

        {onView && (
          <div className="mt-3 pt-3 border-t border-[var(--panel-border)] flex items-center justify-between flex-wrap gap-2 text-body-sm">
            <span className="text-[var(--text-secondary)]">
              业务域「{domain}」当前通过松耦合引用关联{' '}
              <span className="tabular font-medium">
                {hosts.filter((h) => h.domain === domain).length}
              </span>{' '}
              台主机
            </span>
            <Button size="small" onClick={() => onView('ownership')}>
              管理资源归属引用
            </Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card
          className="page-panel lg:col-span-8"
          title={
            <div>
              <div className="text-body font-medium text-[var(--text-primary)]">
                环境准入规则
              </div>
              <div className="text-caption font-normal text-[var(--text-tertiary)]">
                当前选中阶段：<span className="mono">{selectedEnv}</span>
              </div>
            </div>
          }
          extra={
            <Space size={8}>
              <Button
                size="small"
                icon={<IconPlus />}
                onClick={() => setAddGateOpen(true)}
              >
                新增规则
              </Button>
              <Button size="small" onClick={() => setRuleModalOpen(true)}>
                批量配置
              </Button>
            </Space>
          }
        >
          <div className="divide-y divide-[var(--panel-border)]">
            {gates.map((g) => (
              <div
                key={g.path}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-body-sm"
              >
                <div className="min-w-0">
                  <strong className="block font-medium text-[var(--text-primary)]">
                    {g.path}
                  </strong>
                  <span className="text-caption text-[var(--text-secondary)]">
                    {g.rule}
                  </span>
                </div>
                <Space size={4} className="shrink-0">
                  <StatusBadge tone={g.tone}>{g.state}</StatusBadge>
                  <Button
                    type="text"
                    size="mini"
                    onClick={() => setRuleModalOpen(true)}
                  >
                    编辑
                  </Button>
                  <Button
                    type="text"
                    size="mini"
                    status="danger"
                    onClick={() => {
                      setGates((prev) => prev.filter((item) => item.path !== g.path));
                      onToast('已删除准入规则', g.path);
                    }}
                  >
                    删除
                  </Button>
                </Space>
              </div>
            ))}
          </div>
        </Card>

        <Card className="page-panel lg:col-span-4" title="环境漂移摘要">
          <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--color-warning-bg)] border border-[var(--color-warning)] text-center mb-4">
            <strong className="block text-display font-semibold text-[var(--color-warning)] tabular">
              3
            </strong>
            <span className="block text-body-sm font-medium text-[var(--text-primary)]">
              项配置差异
            </span>
            <span className="text-caption text-[var(--text-secondary)]">
              staging 与 prod
            </span>
          </div>
          <Button type="primary" long onClick={() => setDiffModalOpen(true)}>
            对比环境差异
          </Button>
        </Card>
      </div>

      <ResourceFormModal
        visible={createEnvOpen}
        title="创建发布环境阶段"
        subtitle={`目标业务域：${domain}`}
        submitLabel="创建环境"
        fields={[
          { name: 'id', label: '环境标识 (ID)', required: true, placeholder: '例如：canary' },
          { name: 'label', label: '显示名称', required: true, placeholder: '例如：灰度验证环境' },
          { name: 'ver', label: '基线版本', defaultValue: 'v2.8.0', required: true },
          { name: 'note', label: '准入说明', defaultValue: '按 10% 流量灰度切流' },
        ]}
        onCancel={() => setCreateEnvOpen(false)}
        onSubmit={(vals) => {
          setStages((prev) => [
            ...prev,
            {
              id: vals.id.trim(),
              label: vals.label.trim(),
              ver: vals.ver.trim(),
              note: vals.note.trim() || '自定义阶段',
              tone: 'ok',
              state: '健康',
              svc: 2,
              inst: 4,
              res: 6,
            },
          ]);
          setSelectedEnv(vals.id.trim());
          setCreateEnvOpen(false);
          onToast(`已创建环境阶段「${vals.label}」`, `已接入 ${domain} 晋级链路`);
        }}
      />

      <AppModal
        visible={ruleModalOpen}
        size="md"
        title={`编辑环境准入规则 · ${domain}`}
        onCancel={() => setRuleModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setRuleModalOpen(false)}
            onSubmit={() => {
              setGates((prev) =>
                prev.map((g, idx) => {
                  if (idx === 1) {
                    return { ...g, rule: checkedRules.join('、') || '无额外门禁要求' };
                  }
                  if (idx === 2) {
                    return { ...g, rule: changeWindow };
                  }
                  return g;
                }),
              );
              setRuleModalOpen(false);
              onToast('已更新环境准入规则', `预发 → 生产门禁共生效 ${checkedRules.length} 项校验`);
            }}
            submitText="保存准入规则"
          />
        }
      >
        <Form layout="vertical">
          <Form.Item label="预发 → 生产 质量门禁检查项">
            <div className="flex flex-col gap-2">
              {[
                '预发健康浸泡 30 分钟',
                '负责人审批确认',
                '绑定自动回滚版本快照',
                '零严重未解决告警',
                '核心链路压测 P99 ≤ 120ms',
              ].map((item) => (
                <Checkbox
                  key={item}
                  checked={checkedRules.includes(item)}
                  onChange={() => toggleRule(item)}
                >
                  {item}
                </Checkbox>
              ))}
            </div>
          </Form.Item>

          <Form.Item label="生产变更时间窗策略" className="mb-0">
            <Select
              value={changeWindow}
              onChange={setChangeWindow}
              options={[
                {
                  label: '工作日 10:00–18:00，紧急变更除外',
                  value: '工作日 10:00–18:00，紧急变更除外',
                },
                {
                  label: '周二 / 周四 14:00–17:00 受控变更窗',
                  value: '周二 / 周四 14:00–17:00 受控变更窗',
                },
                {
                  label: '全天候自动发布（仅限测试/预发）',
                  value: '全天候自动发布（仅限测试/预发）',
                },
              ]}
            />
          </Form.Item>
        </Form>
      </AppModal>

      <AppModal
        visible={diffModalOpen}
        size="lg"
        title={`环境差异对比报告 · ${domain}`}
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <Button type="primary" onClick={() => setDiffModalOpen(false)}>
            确认已知悉
          </Button>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="text-caption text-[var(--text-secondary)]">
            staging (<span className="mono">v2.8.0</span>) 与 prod (
            <span className="mono">v2.7.1</span>) 差异明细
          </div>
          <div className="diff-viewer">
            <div className="diff-line ctx"><span></span><span># {domain} ConfigMap & Deployment Spec Diff</span></div>
            <div className="diff-line del"><span>-</span><span>replicas: 4 (prod)</span></div>
            <div className="diff-line add"><span>+</span><span>replicas: 2 (staging)</span></div>
            <div className="diff-line del"><span>-</span><span>DB_POOL_MAX: "50"</span></div>
            <div className="diff-line add"><span>+</span><span>DB_POOL_MAX: "80"</span></div>
            <div className="diff-line del"><span>-</span><span>RETRY_BACKOFF_MS: "200"</span></div>
            <div className="diff-line add"><span>+</span><span>RETRY_BACKOFF_MS: "350"</span></div>
          </div>
        </div>
      </AppModal>

      <ResourceFormModal
        visible={editStage !== null}
        title={`编辑环境阶段 · ${editStage?.label ?? ''}`}
        subtitle={`环境标识：${editStage?.id ?? ''}`}
        submitLabel="保存修改"
        fields={[
          { name: 'label', label: '显示名称', required: true, defaultValue: editStage?.label ?? '' },
          { name: 'ver', label: '基线版本', required: true, defaultValue: editStage?.ver ?? '' },
          { name: 'note', label: '准入说明', required: true, defaultValue: editStage?.note ?? '' },
        ]}
        onCancel={() => setEditStage(null)}
        onSubmit={(vals) => {
          if (!editStage) return;
          setStages((prev) =>
            prev.map((item) =>
              item.id === editStage.id
                ? {
                    ...item,
                    label: vals.label.trim() || item.label,
                    ver: vals.ver.trim() || item.ver,
                    note: vals.note.trim() || item.note,
                  }
                : item,
            ),
          );
          onToast('环境阶段已更新', `${vals.label} (${editStage.id})`);
          setEditStage(null);
        }}
      />

      <AppModal
        visible={deleteStage !== null}
        size="sm"
        title="确认删除环境阶段"
        onCancel={() => setDeleteStage(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteStage(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              icon={<IconDelete />}
              onClick={() => {
                if (!deleteStage) return;
                setStages((prev) => prev.filter((item) => item.id !== deleteStage.id));
                onToast('环境阶段已删除', `${deleteStage.label} (${deleteStage.id})`);
                setDeleteStage(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteStage ? (
            <p className="text-body font-medium text-[var(--text-primary)] m-0">
              即将移除环境阶段「{deleteStage.label} (<span className="mono">{deleteStage.id}</span>)」
            </p>
          ) : null}
          <p className="text-body-sm text-[var(--text-secondary)] m-0">
            删除环境阶段仅调整业务域晋级链路定义，不会销毁该环境下运行的底层资源。
          </p>
        </div>
      </AppModal>

      <ResourceFormModal
        visible={addGateOpen}
        title="新增环境准入规则"
        subtitle={`业务域：${domain}`}
        submitLabel="保存规则"
        fields={[
          { name: 'path', label: '晋级阶段 / 窗口名称', required: true, placeholder: '例如：灰度 → 全量生产' },
          { name: 'rule', label: '准入约束条件', required: true, placeholder: '例如：灰度错误率 < 0.1% 且观察满 15 分钟' },
        ]}
        onCancel={() => setAddGateOpen(false)}
        onSubmit={(vals) => {
          setGates((prev) => [
            ...prev,
            {
              path: vals.path.trim(),
              rule: vals.rule.trim(),
              state: '已启用',
              tone: 'ok',
            },
          ]);
          setAddGateOpen(false);
          onToast('已新增准入规则', vals.path);
        }}
      />
    </PageContainer>
  );
};

export default EnvironmentList;
