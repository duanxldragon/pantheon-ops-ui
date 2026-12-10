import React, { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { LegacyAppModal, LegacyPageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, ResourceFormModal, StatusBadge, useOpsWorkflow } from '../shared';

const EnvironmentList: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts } = useOpsWorkflow();
  const [domain, setDomain] = useState('订单中心');
  const [selectedEnv, setSelectedEnv] = useState('prod');

  const [stages, setStages] = useState([
    { id: 'dev', label: '开发环境', ver: 'v2.9.0-dev', note: '自动部署', tone: 'ok' as const, state: '健康', svc: 6, inst: 18, res: 28 },
    { id: 'test', label: '测试环境', ver: 'v2.8.3', note: '质量门禁 8/8', tone: 'ok' as const, state: '健康', svc: 5, inst: 16, res: 25 },
    { id: 'staging', label: '预发环境', ver: 'v2.8.0', note: '等待审批', tone: 'run' as const, state: '待晋级', svc: 4, inst: 14, res: 22 },
    { id: 'prod', label: '生产环境', ver: 'v2.7.1', note: '1 个严重告警', tone: 'danger' as const, state: '异常', svc: 3, inst: 12, res: 19 },
  ]);

  const [gates, setGates] = useState([
    { path: '测试 → 预发', rule: '单元测试通过、无高危漏洞、变更已评审', state: '已满足', tone: 'ok' as const },
    { path: '预发 → 生产', rule: '预发健康 30 分钟、负责人审批、回滚计划', state: '待审批', tone: 'warn' as const },
    { path: '生产变更窗口', rule: '工作日 10:00–18:00，紧急变更除外', state: '当前开放', tone: 'ok' as const },
  ]);

  const [createEnvOpen, setCreateEnvOpen] = useState(false);
  const [editStage, setEditStage] = useState<(typeof stages)[number] | null>(null);
  const [deleteStage, setDeleteStage] = useState<(typeof stages)[number] | null>(null);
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
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 环境管理"
        title="环境定义与准入约束"
        description="维护业务域下各运行环境编码、资源隔离边界与变更窗口策略"
        action="创建环境"
        onAction={() => setCreateEnvOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '环境管理')}
      />

      <div className="panel p-4 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <strong className="text-[15px]">{domain}</strong>
            <span className="text-[13px] text-[var(--text-secondary)]">晋级链路</span>
          </div>
          <select
            className="filter-select"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            aria-label="切换业务域"
          >
            <option value="订单中心">订单中心</option>
            <option value="会员中心">会员中心</option>
            <option value="商品中心">商品中心</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {stages.map((st, idx) => (
            <div
              key={st.id}
              onClick={() => setSelectedEnv(st.id)}
              className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                selectedEnv === st.id
                  ? 'border-[#155eef] bg-[var(--primary-soft)]'
                  : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[var(--primary-soft)] text-[#155eef] text-[12px] font-bold grid place-items-center">
                    {idx + 1}
                  </span>
                  <div>
                    <strong className="block text-[14px]">{st.label}</strong>
                    <small className="text-[12px] text-[var(--text-secondary)]">{st.id}</small>
                  </div>
                </div>
                <StatusBadge tone={st.tone}>{st.state}</StatusBadge>
              </div>
              <div className="text-[18px] font-bold mono mb-1">{st.ver}</div>
              <p className="text-[13px] text-[var(--text-secondary)] mb-3">{st.note}</p>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-subtle)] text-[12px] tabular">
                <div>
                  <span className="text-[var(--text-secondary)] block">服务</span>
                  <b>{st.svc}</b>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">实例</span>
                  <b>{st.inst}</b>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)] block">CMDB主机</span>
                  <b>
                    {st.id === 'prod'
                      ? hosts.filter((h) => h.domain === domain && h.env === '生产环境').length || st.res
                      : st.res}
                  </b>
                </div>
              </div>
              <div className="flex items-center gap-1.5 pt-2.5 mt-2.5 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditStage({ ...st });
                  }}
                >
                  <Edit3 size={12} />
                  <span>编辑</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-[var(--danger)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteStage(st);
                  }}
                >
                  <Trash2 size={12} />
                  <span>删除</span>
                </button>
              </div>
            </div>
          ))}
        </div>
        {onView && (
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-2 text-[13px]">
            <span className="text-[var(--text-secondary)]">
              业务域「{domain}」当前通过松耦合引用关联 {hosts.filter((h) => h.domain === domain).length} 台主机
            </span>
            <button type="button" className="btn btn-sm" onClick={() => onView('ownership')}>
              管理资源归属引用
            </button>
          </div>
        )}
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>环境准入规则</strong>
              <small>当前选中阶段：{selectedEnv}</small>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setAddGateOpen(true)}
              >
                <Plus size={13} />
                <span>新增规则</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setRuleModalOpen(true)}
              >
                批量配置
              </button>
            </div>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {gates.map((g) => (
              <div key={g.path} className="p-4 flex items-center justify-between gap-4 text-[13px]">
                <div>
                  <strong className="block">{g.path}</strong>
                  <span className="text-[12px] text-[var(--text-secondary)]">{g.rule}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge tone={g.tone}>{g.state}</StatusBadge>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setRuleModalOpen(true)}
                  >
                    编辑
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm text-[var(--danger)]"
                    onClick={() => {
                      setGates((prev) => prev.filter((item) => item.path !== g.path));
                      onToast('已删除准入规则', g.path);
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="panel p-4">
          <div className="panel-heading">环境漂移摘要</div>
          <div className="p-4 rounded-lg bg-[#fffaeb] border border-[#fedf89] text-center my-3">
            <b className="block text-[28px] text-[#b54708] tabular">3</b>
            <span className="block text-[13px] font-semibold">项配置差异</span>
            <small className="text-[12px] text-[var(--text-secondary)]">staging 与 prod</small>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-wide"
            onClick={() => setDiffModalOpen(true)}
          >
            对比环境差异
          </button>
        </aside>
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

      <LegacyAppModal
        visible={ruleModalOpen}
        size="md"
        title={`编辑环境准入规则 · ${domain}`}
        subtitle={`当前编辑对象：${selectedEnv} 质量门禁与变更窗口`}
        onCancel={() => setRuleModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setRuleModalOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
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
            >
              保存准入规则
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <strong className="block text-[13px] mb-2">预发 → 生产 质量门禁检查项</strong>
            <div className="flex flex-col gap-2">
              {[
                '预发健康浸泡 30 分钟',
                '负责人审批确认',
                '绑定自动回滚版本快照',
                '零严重未解决告警',
                '核心链路压测 P99 ≤ 120ms',
              ].map((item) => (
                <label key={item} className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-[var(--primary)]"
                    checked={checkedRules.includes(item)}
                    onChange={() => toggleRule(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="form-field m-0">
            <span>生产变更时间窗策略</span>
            <select value={changeWindow} onChange={(e) => setChangeWindow(e.target.value)}>
              <option value="工作日 10:00–18:00，紧急变更除外">工作日 10:00–18:00，紧急变更除外</option>
              <option value="周二 / 周四 14:00–17:00 受控变更窗">周二 / 周四 14:00–17:00 受控变更窗</option>
              <option value="全天候自动发布（仅限测试/预发）">全天候自动发布（仅限测试/预发）</option>
            </select>
          </label>
        </div>
      </LegacyAppModal>

      <LegacyAppModal
        visible={diffModalOpen}
        size="lg"
        title={`环境差异对比报告 · ${domain}`}
        subtitle="staging (v2.8.0) 与 prod (v2.7.1) 差异明细"
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setDiffModalOpen(false)}>
            确认已知悉
          </button>
        }
      >
        <div className="diff-viewer">
          <div className="diff-line ctx"><span></span><span># {domain} ConfigMap & Deployment Spec Diff</span></div>
          <div className="diff-line del"><span>-</span><span>replicas: 4 (prod)</span></div>
          <div className="diff-line add"><span>+</span><span>replicas: 2 (staging)</span></div>
          <div className="diff-line del"><span>-</span><span>DB_POOL_MAX: "50"</span></div>
          <div className="diff-line add"><span>+</span><span>DB_POOL_MAX: "80"</span></div>
          <div className="diff-line del"><span>-</span><span>RETRY_BACKOFF_MS: "200"</span></div>
          <div className="diff-line add"><span>+</span><span>RETRY_BACKOFF_MS: "350"</span></div>
        </div>
      </LegacyAppModal>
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

      <LegacyAppModal
        visible={deleteStage !== null}
        size="sm"
        title="确认删除环境阶段"
        subtitle={deleteStage ? `即将移除环境阶段「${deleteStage.label} (${deleteStage.id})」` : ''}
        onCancel={() => setDeleteStage(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteStage(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteStage) return;
                setStages((prev) => prev.filter((item) => item.id !== deleteStage.id));
                onToast('环境阶段已删除', `${deleteStage.label} (${deleteStage.id})`);
                setDeleteStage(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除环境阶段仅调整业务域晋级链路定义，不会销毁该环境下运行的底层资源。
        </p>
      </LegacyAppModal>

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
    </LegacyPageContainer>
  );
};

export default EnvironmentList;
