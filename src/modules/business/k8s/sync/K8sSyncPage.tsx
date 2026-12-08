import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const K8sSyncPage: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [conflicts, setConflicts] = useState([
    { name: 'payment-db', msg: 'CMDB 已存在同 IP 资产', risk: '高', tone: 'danger', resolved: false },
    { name: 'order-api', msg: '服务归属不一致', risk: '中', tone: 'warn', resolved: false },
    { name: 'worker-03', msg: '主机标签发生变化', risk: '低', tone: 'warn', resolved: false },
  ]);

  const resolveConflict = (name: string) => {
    setConflicts((prev) =>
      prev.map((c) => (c.name === name ? { ...c, resolved: true, risk: '已解决', tone: 'ok' } : c)),
    );
    onToast(`已解决冲突：${name}`, '已采用集群主发现记录合并到 CMDB');
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 资源同步"
        title="统一资源同步中心"
        description="将集群、云资源和基础设施发现结果标准化后同步到 CMDB 与服务管理"
        action="新建同步源"
        onAction={() => onToast('已打开同步源配置', '支持 Kubernetes、阿里云、AWS 与 Prometheus 发现')}
        onSecondaryAction={(msg) => onToast(msg, '统一资源同步')}
      />

      <MetricCardGrid
        items={[
          { label: '同步源', value: '6', note: '运行中 5' },
          { label: '本轮发现', value: '426', note: '新增 12 · 更新 34' },
          { label: '待处理冲突', value: String(conflicts.filter((c) => !c.resolved).length), note: '归属或唯一键冲突', tone: 'warn' },
          { label: '同步失败', value: '1', note: 'Redis 连接器', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="同步冲突">
            <div className="flex flex-col gap-2.5">
              {conflicts.map((c) => (
                <div key={c.name} className="p-3 rounded-lg border border-[#e2e7ef]">
                  <div className="flex items-center justify-between mb-1">
                    <strong className="text-[13px]">{c.name}</strong>
                    <StatusBadge tone={c.tone}>{c.risk}</StatusBadge>
                  </div>
                  <p className="text-[12px] text-[#667085] mb-2">{c.msg}</p>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={c.resolved}
                    onClick={() => resolveConflict(c.name)}
                  >
                    {c.resolved ? '已合并' : '合并解决'}
                  </button>
                </div>
              ))}
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between">
            <div>
              <strong className="text-[15px]">prod-k3s 资源发现流水线</strong>
              <small className="block text-[12px] text-[#667085]">每 5 分钟 · 最近运行 14:30</small>
            </div>
            <StatusBadge tone="run">同步中 78%</StatusBadge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { title: 'Kubernetes', desc: '发现 246 个对象', tone: 'ok' },
              { title: '标准化', desc: '过滤临时 Pod', tone: 'ok' },
              { title: '匹配去重', desc: `${conflicts.filter((c) => !c.resolved).length} 个冲突`, tone: 'warn' },
              { title: 'CMDB', desc: '更新 28 个资产', tone: 'run' },
              { title: '服务管理', desc: '更新 6 个实例', tone: 'idle' },
            ].map((s) => (
              <div key={s.title} className="p-3 rounded-lg border border-[#e2e7ef] bg-[#f8fafc]">
                <strong className="block text-[13px] mb-1">{s.title}</strong>
                <StatusBadge tone={s.tone}>{s.desc}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 tabular">
            {[
              { val: '246', label: '原始资源' },
              { val: '218', label: '标准化实体' },
              { val: String(conflicts.filter((c) => !c.resolved).length), label: '待解决冲突' },
              { val: '34', label: '计划更新' },
            ].map((st) => (
              <div key={st.label} className="p-3.5 rounded-lg border border-[#edf1f6] text-center">
                <strong className="block text-[20px]">{st.val}</strong>
                <small className="text-[12px] text-[#667085]">{st.label}</small>
              </div>
            ))}
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default K8sSyncPage;
