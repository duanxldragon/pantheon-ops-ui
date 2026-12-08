import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const ServiceList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 网络与存储"
        title="服务网络与持久化资源"
        description="关联 Service、Ingress、Endpoint、PVC 和实际工作负载，快速发现断链"
        action="创建资源"
        onAction={() => onToast('已打开网络与存储配置', '支持创建 Service、Ingress 与 PVC 声明')}
        onSecondaryAction={(msg) => onToast(msg, '网络与存储')}
      />

      <MetricCardGrid
        items={[
          { label: 'Services', value: '42', note: '无 Endpoint 2', tone: 'warn' },
          { label: 'Ingress', value: '18', note: '证书正常 17' },
          { label: 'PVC', value: '36', note: 'Bound 34' },
          { label: '网络异常', value: '3', note: '断链或端口不匹配', tone: 'danger' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="异常资源">
            <div className="flex flex-col gap-2.5">
              {[
                { name: 'Service/payment', msg: '无可用 Endpoint', state: '严重', tone: 'danger' },
                { name: 'PVC/report-data', msg: 'Pending 12 分钟', state: '警告', tone: 'warn' },
                { name: 'Ingress/legacy-api', msg: '证书 6 天后过期', state: '警告', tone: 'warn' },
              ].map((x) => (
                <div key={x.name} className="p-3 rounded-lg border border-[#e2e7ef]">
                  <div className="flex items-center justify-between mb-1">
                    <strong className="text-[13px]">{x.name}</strong>
                    <StatusBadge tone={x.tone}>{x.state}</StatusBadge>
                  </div>
                  <p className="text-[12px] text-[#667085] mb-2">{x.msg}</p>
                  <button type="button" className="btn btn-sm" onClick={() => onView('k8s')}>
                    进入工作负载诊断 ›
                  </button>
                </div>
              ))}
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <strong className="text-[14px]">order-prod 网络路径</strong>
              <small className="block text-[12px] text-[#667085]">
                从入口到 Pod 的实时资源关系
              </small>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
              onClick={() => setOnlyAbnormal((v) => !v)}
            >
              {onlyAbnormal ? '显示完整链路' : '仅看异常链路'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-5">
            {[
              { type: 'Ingress', val: 'order.example.com', tone: 'ok', state: '健康' },
              { type: 'Service', val: 'order-api:80', tone: 'ok', state: '健康' },
              { type: 'Endpoints', val: '2 / 3 ready', tone: 'warn', state: '警告' },
              { type: 'Pods', val: 'order-api-*', tone: 'warn', state: '警告' },
            ]
              .filter((n) => (onlyAbnormal ? n.tone !== 'ok' : true))
              .map((n) => (
                <div
                  key={n.type}
                  className="p-4 rounded-xl border border-[#e2e7ef] bg-[#f8fafc] flex flex-col gap-2"
                >
                  <span className="text-[12px] text-[#667085]">{n.type}</span>
                  <strong className="text-[14px] mono">{n.val}</strong>
                  <StatusBadge tone={n.tone}>{n.state}</StatusBadge>
                </div>
              ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#f8fafc] border border-[#e6ebf2] text-[13px]">
            <div>
              <span className="text-[12px] text-[#667085] block">PVC</span>
              <strong>order-data</strong>
              <small className="block text-[#667085]">20Gi · Bound</small>
            </div>
            <div>
              <span className="text-[12px] text-[#667085] block">StorageClass</span>
              <strong>local-path</strong>
              <small className="block text-[#667085]">Retain</small>
            </div>
            <div>
              <span className="text-[12px] text-[#667085] block">Node 节点</span>
              <strong>worker-03</strong>
              <small className="block text-[#667085]">磁盘使用 78%</small>
            </div>
          </div>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default ServiceList;
