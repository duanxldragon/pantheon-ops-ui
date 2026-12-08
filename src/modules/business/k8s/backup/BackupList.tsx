import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const BackupList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('payment-prod');
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});

  const plans = [
    { name: 'order-prod', freq: '每小时', latest: '14:00', state: '已验证', tone: 'ok' as const },
    { name: 'payment-prod', freq: '每 30 分钟', latest: '14:00', state: verifiedMap['payment-prod'] ? '演练通过' : '待演练', tone: (verifiedMap['payment-prod'] ? 'ok' : 'warn') as 'ok' | 'warn' },
    { name: 'observability', freq: '每天 02:00', latest: '02:00', state: '已验证', tone: 'ok' as const },
    { name: 'legacy-app', freq: '每天 03:00', latest: '失败', state: '不可用', tone: 'danger' as const },
  ].filter((p) => (onlyRisk ? p.tone !== 'ok' : true));

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 备份与恢复"
        title="备份与恢复工作台"
        description="不要只看备份是否完成，更要持续验证恢复点是否真的可恢复"
        action="新建备份计划"
        onAction={() => onToast('已打开备份计划向导', '支持 Velero 资源快照与 PVC 卷快照')}
        onSecondaryAction={(msg) => onToast(msg, '备份与恢复')}
      />

      <MetricCardGrid
        items={[
          { label: '保护命名空间', value: '18 / 20', note: '覆盖率 90%' },
          { label: '最近恢复点', value: '14:00', note: 'RPO 目标 1 小时' },
          { label: '可恢复验证', value: verifiedMap['payment-prod'] ? '17 / 18' : '16 / 18', note: verifiedMap['payment-prod'] ? '1 个未完成演练' : '2 个未完成演练', tone: 'warn' },
          { label: '失败任务', value: '1', note: '对象存储超时', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left">
            <div className="card-head">
              <div className="card-head-title">
                <strong>保护计划</strong>
                <small>按恢复风险排序</small>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${onlyRisk ? 'btn-primary' : ''}`}
                onClick={() => setOnlyRisk((v) => !v)}
              >
                {onlyRisk ? '全部' : '只看风险'}
              </button>
            </div>
            <div className="divide-y divide-[#edf1f6]">
              {plans.map((p) => (
                <div
                  key={p.name}
                  onClick={() => setSelectedPlan(p.name)}
                  className={`p-3.5 flex items-center justify-between gap-2 cursor-pointer ${
                    selectedPlan === p.name ? 'bg-[#eef4ff]' : 'hover:bg-[#f8fafc]'
                  }`}
                >
                  <div className="min-w-0">
                    <strong className="block text-[13.5px]">{p.name}</strong>
                    <small className="text-[12px] text-[#667085]">
                      {p.freq} · {p.latest}
                    </small>
                  </div>
                  <StatusBadge tone={p.tone}>{p.state}</StatusBadge>
                </div>
              ))}
            </div>
          </aside>
        }
        rightRail={
          <SideRailPanel title="恢复风险">
            <div className={`insight-box ${verifiedMap[selectedPlan] ? 'info' : ''}`}>
              <strong>
                {verifiedMap[selectedPlan] ? '最近恢复点已演练通过' : '最新恢复点未演练'}
              </strong>
              <p>
                {verifiedMap[selectedPlan]
                  ? '临时命名空间内已完成 Pod 启动与 MySQL 一致性核验。'
                  : '资源和卷快照已完成，但尚未在隔离命名空间验证应用启动和数据一致性。'}
              </p>
            </div>
            <span className="section-micro-label">演练步骤</span>
            <ol className="pl-5 text-[12.5px] text-[#475467] space-y-1.5 mb-4">
              <li>恢复到临时隔离命名空间</li>
              <li>执行数据库一致性检查</li>
              <li>验证 Service 与关键接口</li>
              <li>标记恢复点为可恢复</li>
            </ol>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={() => {
                setVerifiedMap((prev) => ({ ...prev, [selectedPlan]: true }));
                onToast(`已启动 ${selectedPlan} 恢复演练`, '全部 4 项验证已通过');
              }}
            >
              立即恢复演练
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <strong className="text-[15px]">{selectedPlan} 恢复验证链</strong>
              <small className="block text-[12px] text-[#667085]">最近快照 14:00</small>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setVerifiedMap((prev) => ({ ...prev, [selectedPlan]: true }));
                onToast(`已完成 ${selectedPlan} 隔离恢复演练`, '临时命名空间内服务拉起与数据库一致性校验均通过');
              }}
            >
              发起恢复演练
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { step: '资源快照', desc: '42 个对象', ok: true },
              { step: '卷快照', desc: '3 个 PVC', ok: true },
              { step: '对象存储', desc: 'MinIO / velero', ok: true },
              { step: '隔离恢复', desc: verifiedMap[selectedPlan] ? '演练通过' : '尚未验证', ok: !!verifiedMap[selectedPlan] },
              { step: '应用校验', desc: verifiedMap[selectedPlan] ? '接口 200' : '等待恢复', ok: !!verifiedMap[selectedPlan] },
            ].map((s, idx) => (
              <div key={s.step} className="p-3 rounded-lg border border-[#e2e7ef] bg-[#f8fafc]">
                <strong className="block text-[13px] mb-1">
                  {idx + 1}. {s.step}
                </strong>
                <StatusBadge tone={s.ok ? 'ok' : 'warn'}>{s.desc}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="card-head">
              <strong className="text-[13.5px]">可用恢复点</strong>
            </div>
            <div className="divide-y divide-[#edf1f6]">
              {['14:00', '13:30', '13:00', '12:30', '12:00'].map((t, i) => (
                <div key={t} className="p-3 flex items-center justify-between text-[13px] tabular">
                  <time className="mono text-[#475467]">{t}</time>
                  <span className="mono">
                    {selectedPlan}-{t.replace(':', '')}
                  </span>
                  <span>{i === 0 ? '1.2 GB' : '1.1 GB'}</span>
                  <StatusBadge tone={i === 0 && !verifiedMap[selectedPlan] ? 'warn' : 'ok'}>
                    {i === 0 && !verifiedMap[selectedPlan] ? '待验证' : '可恢复'}
                  </StatusBadge>
                </div>
              ))}
            </div>
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default BackupList;
