import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../shared';

const AlertCenter: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [onlyUnacked, setOnlyUnacked] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState('支付成功率低于 95%');
  const [ackedAlerts, setAckedAlerts] = useState<Record<string, boolean>>({});

  const alerts = [
    { name: '支付成功率低于 95%', meta: 'payment-service · prod · 持续 8 分钟', state: '严重', tone: 'danger', desc: 'payment-service 在生产环境的 5 分钟支付成功率为 81.6%，明显低于 95% SLO 阈值。' },
    { name: 'order-worker 副本不足', meta: 'order-prod · 持续 14 分钟', state: '警告', tone: 'warn', desc: 'order-worker 期望副本 2，当前就绪 0。' },
    { name: '数据库连接使用率过高', meta: 'payment-db · 持续 11 分钟', state: '警告', tone: 'warn', desc: 'MySQL active_connections 达到 100%，请求排队等待。' },
    { name: 'ArgoCD 应用不同步', meta: 'payment-prod · 持续 12 分钟', state: '警告', tone: 'warn', desc: 'Git main@9f3c2a1 与集群运行版本存在 3 项差异。' },
  ];

  const visibleAlerts = alerts.filter((a) => (onlyUnacked ? !ackedAlerts[a.name] : true));
  const activeAlert = visibleAlerts.find((a) => a.name === selectedAlert) ?? visibleAlerts[0] ?? alerts[0];
  const isAcked = !!ackedAlerts[activeAlert.name];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 告警"
        title="告警与事件处置"
        description="从告警规则进入影响评估、确认、协同处理和恢复闭环"
        action="新建告警规则"
        onAction={() => onToast('已打开告警规则编辑器', '支持 PromQL / LogQL 多维收敛规则')}
        onSecondaryAction={(msg) => onToast(msg, '告警中心')}
      />

      <MetricCardGrid
        items={[
          { label: '触发中', value: '12', note: '严重 1 · 警告 11', tone: 'danger' },
          { label: '待确认', value: String(4 - Object.values(ackedAlerts).filter(Boolean).length), note: '最长等待 8 分钟', tone: 'warn' },
          { label: '处理中', value: String(3 + Object.values(ackedAlerts).filter(Boolean).length), note: '已关联负责人' },
          { label: '今日恢复', value: '28', note: '平均恢复 14 分钟', tone: 'ok' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel
            title="事件详情"
            extra={
              <StatusBadge tone={isAcked ? 'run' : activeAlert.tone}>
                {isAcked ? '处理中' : activeAlert.state}
              </StatusBadge>
            }
          >
            <h3 className="text-[16px] font-bold mb-2">{activeAlert.name}</h3>
            <p className="text-[12.5px] text-[#475467] leading-relaxed mb-4">{activeAlert.desc}</p>

            <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-[#f8fafc] border border-[#e6ebf2] mb-4 text-center tabular">
              <div>
                <strong className="block text-[16px] text-[#d92d20]">3</strong>
                <small className="text-[11.5px] text-[#667085]">受影响实例</small>
              </div>
              <div>
                <strong className="block text-[16px] text-[#d92d20]">18.4%</strong>
                <small className="text-[11.5px] text-[#667085]">错误请求</small>
              </div>
              <div>
                <strong className="block text-[16px] text-[#d92d20]">2.8s</strong>
                <small className="text-[11.5px] text-[#667085]">P95 延迟</small>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-wide mb-2"
              disabled={isAcked}
              onClick={() => {
                setAckedAlerts((prev) => ({ ...prev, [activeAlert.name]: true }));
                onToast(`已开始处置「${activeAlert.name}」`, '责任人：Administrator');
              }}
            >
              {isAcked ? '已在处置中' : '确认并开始处理'}
            </button>
            <button type="button" className="btn btn-wide" onClick={() => onView('observability')}>
              打开联合诊断
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <strong className="text-[14px]">事件队列</strong>
            <button
              type="button"
              className={`btn btn-sm ${onlyUnacked ? 'btn-primary' : ''}`}
              onClick={() => setOnlyUnacked((v) => !v)}
            >
              {onlyUnacked ? '显示全部' : '仅看未确认'}
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {visibleAlerts.map((a) => {
              const ack = !!ackedAlerts[a.name];
              return (
                <div
                  key={a.name}
                  onClick={() => setSelectedAlert(a.name)}
                  className={`p-4 flex items-center gap-3 cursor-pointer ${
                    activeAlert.name === a.name ? 'bg-[#fef3f2]' : 'hover:bg-[#f8fafc]'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <strong className="block text-[13.5px]">{a.name}</strong>
                    <small className="text-[12px] text-[#667085]">{a.meta}</small>
                  </div>
                  <StatusBadge tone={ack ? 'run' : a.tone}>{ack ? '处理中' : a.state}</StatusBadge>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={ack}
                    onClick={(e) => {
                      e.stopPropagation();
                      setAckedAlerts((prev) => ({ ...prev, [a.name]: true }));
                      onToast(`已认领告警「${a.name}」`, '已同步至值班记录与处置时间线');
                    }}
                  >
                    {ack ? '已确认' : '确认'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default AlertCenter;
