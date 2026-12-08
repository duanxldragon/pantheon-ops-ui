import React, { useState } from 'react';
import { PageContainer } from '../../../components';
import { BusinessPageHeader, StatusBadge } from '../shared';

const EnvironmentList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [domain, setDomain] = useState('订单中心');
  const [selectedEnv, setSelectedEnv] = useState('prod');

  const stages = [
    { id: 'dev', label: '开发环境', ver: 'v2.9.0-dev', note: '自动部署', tone: 'ok' as const, state: '健康', svc: 6, inst: 18, res: 28 },
    { id: 'test', label: '测试环境', ver: 'v2.8.3', note: '质量门禁 8/8', tone: 'ok' as const, state: '健康', svc: 5, inst: 16, res: 25 },
    { id: 'staging', label: '预发环境', ver: 'v2.8.0', note: '等待审批', tone: 'run' as const, state: '待晋级', svc: 4, inst: 14, res: 22 },
    { id: 'prod', label: '生产环境', ver: 'v2.7.1', note: '1 个严重告警', tone: 'danger' as const, state: '异常', svc: 3, inst: 12, res: 19 },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 环境管理"
        title="环境与发布阶段"
        description="定义环境顺序、准入规则、资源边界和版本晋级状态"
        action="创建环境"
        onAction={() => onToast('已打开环境创建表单', `目标业务域：${domain}`)}
        onSecondaryAction={(msg) => onToast(msg, '环境管理')}
      />

      <div className="panel p-4 mb-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <strong className="text-[15px]">{domain}</strong>
            <span className="text-[12.5px] text-[#667085]">晋级链路</span>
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
              className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                selectedEnv === st.id
                  ? 'border-[#155eef] bg-[#f8fbff]'
                  : 'border-[#e2e7ef] bg-white hover:bg-[#f8fafc]'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#eef4ff] text-[#155eef] text-[12px] font-bold grid place-items-center">
                    {idx + 1}
                  </span>
                  <div>
                    <strong className="block text-[14px]">{st.label}</strong>
                    <small className="text-[12px] text-[#667085]">{st.id}</small>
                  </div>
                </div>
                <StatusBadge tone={st.tone}>{st.state}</StatusBadge>
              </div>
              <div className="text-[18px] font-bold mono mb-1">{st.ver}</div>
              <p className="text-[12.5px] text-[#475467] mb-3">{st.note}</p>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#edf1f6] text-[12px] tabular">
                <div>
                  <span className="text-[#667085] block">服务</span>
                  <b>{st.svc}</b>
                </div>
                <div>
                  <span className="text-[#667085] block">实例</span>
                  <b>{st.inst}</b>
                </div>
                <div>
                  <span className="text-[#667085] block">资源</span>
                  <b>{st.res}</b>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>环境准入规则</strong>
              <small>当前选中阶段：{selectedEnv}</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('准入规则已锁定预览', '可在审批流程中调整质量门禁阈值')}
            >
              编辑规则
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {[
              { path: '测试 → 预发', rule: '单元测试通过、无高危漏洞、变更已评审', state: '已满足', tone: 'ok' },
              { path: '预发 → 生产', rule: '预发健康 30 分钟、负责人审批、回滚计划', state: '待审批', tone: 'warn' },
              { path: '生产变更窗口', rule: '工作日 10:00–18:00，紧急变更除外', state: '当前开放', tone: 'ok' },
            ].map((g) => (
              <div key={g.path} className="p-4 flex items-center justify-between gap-4 text-[13px]">
                <div>
                  <strong className="block">{g.path}</strong>
                  <span className="text-[12px] text-[#667085]">{g.rule}</span>
                </div>
                <StatusBadge tone={g.tone}>{g.state}</StatusBadge>
              </div>
            ))}
          </div>
        </section>

        <aside className="panel p-4">
          <div className="panel-heading">环境漂移摘要</div>
          <div className="p-4 rounded-lg bg-[#fffaeb] border border-[#fedf89] text-center my-3">
            <b className="block text-[28px] text-[#b54708] tabular">3</b>
            <span className="block text-[13px] font-semibold">项配置差异</span>
            <small className="text-[12px] text-[#667085]">staging 与 prod</small>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-wide"
            onClick={() => onToast('已生成环境差异报告', '包含 2 个环境变量与 1 项副本数配置差异')}
          >
            对比环境差异
          </button>
        </aside>
      </div>
    </PageContainer>
  );
};

export default EnvironmentList;
