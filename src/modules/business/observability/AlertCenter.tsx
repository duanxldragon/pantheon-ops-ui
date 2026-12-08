import React, { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { AppModal, AppTable, PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../shared';

interface AlertItem {
  name: string;
  meta: string;
  state: string;
  tone: Tone;
  desc: string;
}

const AlertCenter: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [onlyUnacked, setOnlyUnacked] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState('支付成功率低于 95%');
  const [ackedAlerts, setAckedAlerts] = useState<Record<string, boolean>>({});
  const [alerts, setAlerts] = useState<AlertItem[]>([
    { name: '支付成功率低于 95%', meta: 'payment-service · prod · 持续 8 分钟', state: '严重', tone: 'danger', desc: 'payment-service 在生产环境的 5 分钟支付成功率为 81.6%，明显低于 95% SLO 阈值。' },
    { name: 'order-worker 副本不足', meta: 'order-prod · 持续 14 分钟', state: '警告', tone: 'warn', desc: 'order-worker 期望副本 2，当前就绪 0。' },
    { name: '数据库连接使用率过高', meta: 'payment-db · 持续 11 分钟', state: '警告', tone: 'warn', desc: 'MySQL active_connections 达到 100%，请求排队等待。' },
    { name: 'ArgoCD 应用不同步', meta: 'payment-prod · 持续 12 分钟', state: '警告', tone: 'warn', desc: 'Git main@9f3c2a1 与集群运行版本存在 3 项差异。' },
  ]);

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [ackTarget, setAckTarget] = useState<AlertItem | null>(null);
  const [ackAssignee, setAckAssignee] = useState('Administrator');
  const [ackNote, setAckNote] = useState('已介入排查连接池与最近发布变更，准备评估回滚。');

  const visibleAlerts = alerts.filter((a) => (onlyUnacked ? !ackedAlerts[a.name] : true));
  const activeAlert = visibleAlerts.find((a) => a.name === selectedAlert) ?? visibleAlerts[0] ?? alerts[0];
  const isAcked = !!ackedAlerts[activeAlert.name];

  const alertColumns = ['告警事件', '对象与持续时间', '等级', '状态'];

  const submitAck = () => {
    if (!ackTarget) return;
    setAckedAlerts((prev) => ({ ...prev, [ackTarget.name]: true }));
    onToast(`已认领告警「${ackTarget.name}」`, `处置人：${ackAssignee} · ${ackNote}`);
    setAckTarget(null);
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 告警"
        title="告警与事件处置"
        description="从告警规则进入影响评估、确认、协同处理和恢复闭环"
        action="新建告警规则"
        onAction={() => setRuleModalOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '告警中心')}
      />

      <MetricCardGrid
        items={[
          { label: '触发中', value: String(8 + alerts.length), note: '严重 1 · 警告 11', tone: 'danger' },
          { label: '待确认', value: String(Math.max(0, alerts.length - Object.values(ackedAlerts).filter(Boolean).length)), note: '最长等待 8 分钟', tone: 'warn' },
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
              onClick={() => setAckTarget(activeAlert)}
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
            <div className="card-head-title">
              <strong>事件队列</strong>
              <small>共 {visibleAlerts.length} 条触发事件</small>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                <Upload size={13} />
                <span>导入规则</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                <Download size={13} />
                <span>导出告警</span>
              </button>
              <button
                type="button"
                className={`btn btn-sm ${onlyUnacked ? 'btn-primary' : ''}`}
                onClick={() => setOnlyUnacked((v) => !v)}
              >
                {onlyUnacked ? '显示全部' : '仅看未确认'}
              </button>
            </div>
          </div>
          <AppTable>
            <thead>
              <tr>
                <th>告警事件</th>
                <th>对象与持续时间</th>
                <th>等级</th>
                <th>状态</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleAlerts.map((a) => {
                const ack = !!ackedAlerts[a.name];
                return (
                  <tr
                    key={a.name}
                    onClick={() => setSelectedAlert(a.name)}
                    className={`cursor-pointer ${activeAlert.name === a.name ? 'bg-[#fef3f2]' : ''}`}
                  >
                    <td>
                      <strong>{a.name}</strong>
                    </td>
                    <td className="text-[12.5px] text-[#667085]">{a.meta}</td>
                    <td>
                      <StatusBadge tone={a.tone}>{a.state}</StatusBadge>
                    </td>
                    <td>
                      <StatusBadge tone={ack ? 'run' : 'warn'}>
                        {ack ? '处理中' : '待确认'}
                      </StatusBadge>
                    </td>
                    <td className="text-right">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={ack}
                          onClick={(e) => {
                            e.stopPropagation();
                            setAckTarget(a);
                          }}
                        >
                          {ack ? '已确认' : '确认'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onView('observability');
                          }}
                        >
                          诊断
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={ruleModalOpen}
        title="新建告警监控规则"
        subtitle="支持 PromQL / LogQL 条件表达式与飞书 / 值班 Webhook 路由"
        submitLabel="发布规则"
        fields={[
          { name: 'name', label: '规则名称', required: true, placeholder: '例如：API 网关 5xx 突增告警' },
          { name: 'service', label: '监控目标对象', required: true, defaultValue: 'payment-service · prod' },
          { name: 'severity', label: '告警等级', type: 'select', options: ['严重', '警告'], required: true },
          { name: 'expr', label: '触发表达式', type: 'code', defaultValue: 'rate(http_requests_total{status=~"5.."}[5m]) > 0.05', required: true },
        ]}
        onCancel={() => setRuleModalOpen(false)}
        onSubmit={(vals) => {
          const newItem: AlertItem = {
            name: vals.name.trim(),
            meta: `${vals.service.trim()} · 刚创建规则触发校验`,
            state: vals.severity,
            tone: vals.severity === '严重' ? 'danger' : 'warn',
            desc: `规则条件：${vals.expr}`,
          };
          setAlerts((prev) => [newItem, ...prev]);
          setSelectedAlert(newItem.name);
          setRuleModalOpen(false);
          onToast(`已新建告警规则「${newItem.name}」`, `${vals.severity} · 已接入值班通知路由`);
        }}
      />

      <AppModal
        visible={!!ackTarget}
        size="sm"
        title={`告警认领与处置 · ${ackTarget?.name ?? ''}`}
        subtitle={ackTarget?.meta}
        onCancel={() => setAckTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setAckTarget(null)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={submitAck}>
              确认认领并开始处置
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="form-field m-0">
            <span>指派处置负责人</span>
            <select value={ackAssignee} onChange={(e) => setAckAssignee(e.target.value)}>
              <option value="Administrator">Administrator（当前值班）</option>
              <option value="王晨">王晨（订单研发负责人）</option>
              <option value="李明">李明（支付平台负责人）</option>
              <option value="张伟">张伟（SRE 应急响应）</option>
            </select>
          </label>
          <label className="form-field m-0">
            <span>处置跟进备注</span>
            <textarea
              value={ackNote}
              onChange={(e) => setAckNote(e.target.value)}
              placeholder="记录初步排查方向或升级通知计划"
            />
          </label>
        </div>
      </AppModal>

      <DataImportModal
        visible={importOpen}
        title="Prometheus / Alertmanager 告警规则"
        columns={alertColumns}
        sampleRows={[
          ['网关 502 异常率 > 3%', 'ingress-nginx · prod · 实时导入', '严重', '待确认'],
          ['Redis 内存水位超 85%', 'order-redis-01 · 实时导入', '警告', '待确认'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const added: AlertItem[] = importedRows.map((cells) => {
            const sev = cells[2] || '警告';
            return {
              name: cells[0] || `导入规则-${Date.now().toString().slice(-4)}`,
              meta: cells[1] || 'prod · 批量导入规则',
              state: sev,
              tone: sev.includes('严重') ? 'danger' : 'warn',
              desc: `从批量告警规则文件导入并已注入事件评估队列。`,
            };
          });
          setAlerts((prev) => {
            if (mode === 'upsert') {
              const names = new Set(added.map((a) => a.name));
              return [...added, ...prev.filter((item) => !names.has(item.name))];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(`已导入 ${added.length} 条告警规则`, mode === 'upsert' ? '同规则名已覆盖' : '已追加到事件队列');
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title="告警事件队列"
        columns={alertColumns}
        filteredRows={visibleAlerts.map((a) => [a.name, a.meta, a.state, ackedAlerts[a.name] ? '处理中' : '待确认'])}
        allRows={alerts.map((a) => [a.name, a.meta, a.state, ackedAlerts[a.name] ? '处理中' : '待确认'])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </PageContainer>
  );
};

export default AlertCenter;
