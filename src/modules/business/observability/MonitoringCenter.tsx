import React, { useState } from 'react';
import { PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, ResourceFormModal, StatusBadge } from '../shared';

export const MonitoringOverview: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [windowLabel, setWindowLabel] = useState('最近 30 分钟');
  const [pinModalOpen, setPinModalOpen] = useState(false);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 统一查询"
        title="服务观测工作台"
        description="在同一时间范围内关联指标、日志、链路和变更事件"
        action="新建查询"
        onAction={() => onView('metrics')}
        onSecondaryAction={(msg) => onToast(msg, '服务观测工作台')}
      />

      <div className="panel p-3.5 mb-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <small className="block text-[11.5px] text-[#667085]">观测对象</small>
            <strong className="text-[14px]">payment-service / prod</strong>
          </div>
          <select
            className="filter-select"
            value={windowLabel}
            onChange={(e) => setWindowLabel(e.target.value)}
            aria-label="选择观测时间窗"
          >
            <option value="最近 15 分钟">最近 15 分钟</option>
            <option value="最近 30 分钟">最近 30 分钟</option>
            <option value="最近 2 小时">最近 2 小时</option>
          </select>
        </div>

        <div className="view-switch" role="tablist">
          <button type="button" className="selected" onClick={() => onView('observability')}>
            概览
          </button>
          <button type="button" onClick={() => onView('metrics')}>
            指标
          </button>
          <button type="button" onClick={() => onView('logs')}>
            日志
          </button>
          <button type="button" onClick={() => onView('traces')}>
            链路
          </button>
          <button type="button" onClick={() => onView('alerts')}>
            告警
          </button>
        </div>
      </div>

      <MetricCardGrid
        items={[
          { label: '可用性', value: '98.24%', note: '目标 99.9%', tone: 'danger' },
          { label: '请求速率', value: '2.4k rpm', note: '较上期 +8.2%' },
          { label: 'P95 延迟', value: '2.8s', note: '基线 146ms', tone: 'danger' },
          { label: '错误率', value: '18.4%', note: '基线 0.8%', tone: 'danger' },
        ]}
      />

      <div className="dashboard-grid">
        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>请求与错误率趋势（{windowLabel}）</strong>
              <small>发布事件已叠加在时间轴</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPinModalOpen(true)}
            >
              添加到仪表盘
            </button>
          </div>
          <div className="p-4">
            <div className="flex items-center gap-4 text-[12px] text-[#475467] mb-2">
              <span>
                <i className="legend-dot run" />
                请求速率
              </span>
              <span>
                <i className="legend-dot fail" />
                错误率
              </span>
            </div>
            <svg viewBox="0 0 700 210" className="w-full h-52">
              <path
                d="M40 30H680M40 80H680M40 130H680M40 180H680"
                stroke="#edf1f6"
                strokeWidth="1"
              />
              <path
                d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65 L680 180 L40 180Z"
                fill="rgba(21,94,239,0.08)"
              />
              <path
                d="M40 155 C110 140 140 150 200 132 S290 140 350 120 S420 110 470 102 S530 80 570 78 S630 88 680 65"
                fill="none"
                stroke="#155eef"
                strokeWidth="2.5"
              />
              <path
                d="M40 168 C190 167 310 170 430 164 S495 158 530 110 S570 42 610 58 S650 62 680 70"
                fill="none"
                stroke="#d92d20"
                strokeWidth="2.5"
              />
              <line
                x1="505"
                y1="18"
                x2="505"
                y2="180"
                stroke="#d97706"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              <text x="512" y="30" fill="#b54708" fontSize="12" fontWeight="600">
                发布 v2.7.1
              </text>
            </svg>
          </div>
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>信号关联</strong>
              <small>同一异常窗口内</small>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('topology')}>
              联合诊断
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {[
              { tag: '告警', title: '支付成功率低于 95%', meta: '14:26', tone: 'danger' as const, view: 'alerts' as View },
              { tag: '日志', title: 'connection timeout', meta: '284 条', tone: 'warn' as const, view: 'logs' as View },
              { tag: '链路', title: 'DB acquire > 2s', meta: '42 条', tone: 'warn' as const, view: 'traces' as View },
              { tag: 'K8s', title: 'Pod 重启 4 次', meta: '14:23', tone: 'danger' as const, view: 'k8s' as View },
              { tag: '变更', title: '发布 payment v2.7.1', meta: '14:20', tone: 'run' as const, view: 'execution' as View },
            ].map((row) => (
              <button
                type="button"
                key={row.tag}
                className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-[#f8fafc] border-0 bg-white"
                onClick={() => onView(row.view)}
              >
                <StatusBadge tone={row.tone}>{row.tag}</StatusBadge>
                <strong className="flex-1 text-[13px] truncate">{row.title}</strong>
                <span className="text-[12px] text-[#667085] tabular">{row.meta}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>最慢链路</strong>
              <small>按总耗时排序</small>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('traces')}>
              打开 Trace
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {[
              { op: 'POST /api/pay', path: 'payment-api → mysql', dur: '3.42s', tone: 'danger' as const, state: '错误' },
              { op: 'POST /api/order', path: 'order-api → payment-api', dur: '2.86s', tone: 'danger' as const, state: '错误' },
              { op: 'GET /api/inventory', path: 'order-api → inventory', dur: '840ms', tone: 'ok' as const, state: '正常' },
            ].map((t) => (
              <div
                key={t.op}
                className="p-3.5 flex items-center gap-3 text-[13px] cursor-pointer hover:bg-[#f8fafc]"
                onClick={() => onView('traces')}
              >
                <div className="flex-1 min-w-0">
                  <strong className="block mono">{t.op}</strong>
                  <small className="text-[12px] text-[#667085]">{t.path}</small>
                </div>
                <b className="mono">{t.dur}</b>
                <StatusBadge tone={t.tone}>{t.state}</StatusBadge>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="card-head">
            <div className="card-head-title">
              <strong>日志模式聚合</strong>
              <small>自动聚合重复异常</small>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onView('logs')}>
              日志查询
            </button>
          </div>
          <div className="divide-y divide-[#edf1f6]">
            {[
              { count: 284, msg: 'connection timeout after ?ms', meta: 'payment-service · 1 分钟前' },
              { count: 62, msg: 'failed to acquire db connection', meta: 'payment-service · 3 分钟前' },
              { count: 18, msg: 'readiness probe failed', meta: 'kubelet · 5 分钟前' },
            ].map((p) => (
              <div key={p.msg} className="p-3.5 flex items-center gap-3 text-[13px]">
                <strong className="text-[18px] text-[#d92d20] w-11 text-center tabular">
                  {p.count}
                </strong>
                <div className="flex-1 min-w-0">
                  <code className="block mono text-[12px] truncate">{p.msg}</code>
                  <small className="text-[12px] text-[#667085]">{p.meta}</small>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => onView('logs')}>
                  上下文
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <ResourceFormModal
        visible={pinModalOpen}
        title="添加图表到团队仪表盘"
        subtitle="将当前「请求与错误率趋势」卡片固定至运维值班视图"
        submitLabel="固定到仪表盘"
        fields={[
          { name: 'panelTitle', label: '卡片标题', required: true, defaultValue: 'payment-service 黄金指标趋势' },
          { name: 'dashboard', label: '目标仪表盘', type: 'select', options: ['订单中心生产大盘', '支付平台值班面板', '我的个人视图'], required: true },
          { name: 'refresh', label: '默认刷新频率', type: 'select', options: ['每 15 秒', '每 30 秒', '每 1 分钟'], required: true },
        ]}
        onCancel={() => setPinModalOpen(false)}
        onSubmit={(vals) => {
          setPinModalOpen(false);
          onToast(`已固定至「${vals.dashboard}」`, `${vals.panelTitle} · 刷新周期 ${vals.refresh}`);
        }}
      />
    </PageContainer>
  );
};

export const MonitoringCenter: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [promql, setPromql] = useState(
    'sum(rate(http_requests_total{service="payment-service"}[5m])) by (status)',
  );
  const [visibleSeries, setVisibleSeries] = useState<Record<string, boolean>>({
    '2xx': true,
    '4xx': true,
    '5xx': true,
  });
  const [saveQueryOpen, setSaveQueryOpen] = useState(false);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 指标"
        title="指标查询与对比"
        description="用 PromQL 查询、服务模板和变更标记分析运行趋势"
        action="保存查询"
        onAction={() => setSaveQueryOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '指标查询')}
      />

      <div className="query-bar">
        <span className="query-bar-tag">PromQL</span>
        <input value={promql} onChange={(e) => setPromql(e.target.value)} aria-label="PromQL 查询语句" />
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onToast('指标查询已执行', '耗时 42ms · 返回 3 条状态码时间序列')}
        >
          执行查询
        </button>
      </div>

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="查询序列">
            <div className="flex flex-col gap-2">
              {[
                { key: '2xx', val: '1.92k rpm', delta: '-12%', color: '#155eef' },
                { key: '4xx', val: '42 rpm', delta: '+18%', color: '#16a34a' },
                { key: '5xx', val: '438 rpm', delta: '+860%', color: '#d92d20' },
              ].map((s) => (
                <button
                  type="button"
                  key={s.key}
                  onClick={() =>
                    setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                  }
                  className={`p-3 rounded-lg border text-left flex items-center gap-3 ${
                    visibleSeries[s.key]
                      ? 'border-[#dce2ec] bg-white'
                      : 'border-[#edf1f6] bg-[#f8fafc] opacity-55'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <div className="flex-1">
                    <strong className="block text-[13px]">{s.key}</strong>
                    <small className="text-[12px] text-[#667085] tabular">{s.val}</small>
                  </div>
                  <b className="text-[13px] tabular">{s.delta}</b>
                </button>
              ))}
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main p-4">
          <div className="flex items-center justify-between mb-3">
            <strong className="text-[14px]">payment-service 请求状态分布（req/min）</strong>
            <span className="text-[12px] text-[#667085]">点击右侧序列可显隐曲线</span>
          </div>

          <svg viewBox="0 0 740 310" className="w-full h-80">
            {[
              { y: 40, label: '2.5k' },
              { y: 105, label: '1.8k' },
              { y: 170, label: '1.0k' },
              { y: 235, label: '0.4k' },
              { y: 270, label: '0' },
            ].map((g) => (
              <g key={g.label}>
                <line x1="48" y1={g.y} x2="720" y2={g.y} stroke="#edf1f6" strokeWidth="1" />
                <text x="8" y={g.y + 4} fill="#667085" fontSize="11">
                  {g.label}
                </text>
              </g>
            ))}
            {['14:05', '14:12', '14:20', '14:26', '14:32'].map((t, i) => (
              <text key={t} x={60 + i * 160} y="294" fill="#667085" fontSize="11">
                {t}
              </text>
            ))}

            {visibleSeries['2xx'] && (
              <path
                d="M48 76 C160 74 260 80 380 82 S490 92 540 112 S630 124 720 120"
                fill="none"
                stroke="#155eef"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['4xx'] && (
              <path
                d="M48 250 C200 248 360 245 480 240 S600 232 720 228"
                fill="none"
                stroke="#16a34a"
                strokeWidth="2.5"
              />
            )}
            {visibleSeries['5xx'] && (
              <path
                d="M48 264 C220 264 380 262 460 256 S530 140 590 128 S660 135 720 145"
                fill="none"
                stroke="#d92d20"
                strokeWidth="2.5"
              />
            )}

            <line
              x1="465"
              y1="26"
              x2="465"
              y2="270"
              stroke="#d97706"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text x="472" y="38" fill="#b54708" fontSize="12" fontWeight="600">
              发布 v2.7.1（14:20）
            </text>
          </svg>
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={saveQueryOpen}
        title="保存 PromQL 指标查询"
        subtitle="保存为团队共享模板或直接关联到监控告警规则"
        submitLabel="保存查询模板"
        fields={[
          { name: 'name', label: '查询模板名称', required: true, placeholder: '例如：支付网关 5xx 状态分布' },
          { name: 'expr', label: 'PromQL 表达式', type: 'code', defaultValue: promql, required: true },
          { name: 'group', label: '归属团队面板', type: 'select', options: ['订单中心 SLO 看板', '支付网关日常巡检', '个人收藏查询'], required: true },
        ]}
        onCancel={() => setSaveQueryOpen(false)}
        onSubmit={(vals) => {
          setPromql(vals.expr);
          setSaveQueryOpen(false);
          onToast(`已保存 PromQL 查询「${vals.name}」`, `归属：${vals.group}`);
        }}
      />
    </PageContainer>
  );
};
