import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Form,
  Input,
  Menu,
  Radio,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconDown,
  IconDownload,
  IconEdit,
  IconNotification,
  IconNotificationClose,
  IconPlayArrow,
  IconPlus,
  IconSend,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
} from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface AlertItem {
  name: string;
  meta: string;
  targetIp?: string;
  state: string;
  tone: Tone;
  desc: string;
}

interface AlertRuleRecord {
  id: string;
  name: string;
  category: 'PromQL 指标' | 'CMDB 主机探针' | 'Kubernetes 事件' | 'LogQL 日志';
  expr: string;
  forDuration: string;
  severity: '严重' | '警告';
  channel: string;
  enabled: boolean;
}

interface SilenceWindowRecord {
  id: string;
  scope: string;
  matcher: string;
  window: string;
  creator: string;
  reason: string;
  source: 'CMDB 维护态自动联动' | '手动变更静默';
}

interface NotifyChannelRecord {
  id: string;
  name: string;
  kind: '飞书群机器人' | '钉钉告警群' | '企业微信 Webhook' | '值班电话 Pager';
  maskedEndpoint: string;
  subscribedSeverity: string;
  lastSent: string;
}

export type AlertCenterSubMode = 'events' | 'rules' | 'silences' | 'channels';

const AlertCenter: React.FC<{
  fixedTab?: AlertCenterSubMode;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'events', onView, onToast }) => {
  const { hosts, setWorkflowTargetIps } = useOpsWorkflow();

  const tab: AlertCenterSubMode = fixedTab;
  const [onlyUnacked, setOnlyUnacked] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState('支付成功率低于 95%');
  const [ackedAlerts, setAckedAlerts] = useState<Record<string, boolean>>({});

  const [baseAlerts, setBaseAlerts] = useState<AlertItem[]>([
    {
      name: '支付成功率低于 95%',
      meta: 'payment-service · prod · 持续 8 分钟',
      targetIp: '10.24.6.21',
      state: '严重',
      tone: 'danger',
      desc: 'payment-service 在生产环境的 5 分钟支付成功率为 81.6%，明显低于 95% SLO 阈值。',
    },
    {
      name: 'order-worker 副本不足',
      meta: 'prod-k3s / order-prod · 持续 14 分钟',
      state: '警告',
      tone: 'warn',
      desc: 'order-worker 期望副本 2，当前就绪 0，存在消费积压风险。',
    },
    {
      name: '数据库连接使用率过高',
      meta: 'mysql-order-01 (10.24.8.10) · 持续 11 分钟',
      targetIp: '10.24.8.10',
      state: '警告',
      tone: 'warn',
      desc: 'MySQL active_connections 达到 94%，请求开始出现排队等待。',
    },
  ]);

  const [rules, setRules] = useState<AlertRuleRecord[]>([
    {
      id: 'RULE-01',
      name: '核心支付 SLO 成功率跌破 95%',
      category: 'PromQL 指标',
      expr: 'sum(rate(pay_success_total[5m])) / sum(rate(pay_req_total[5m])) < 0.95',
      forDuration: '3m',
      severity: '严重',
      channel: 'SRE 应急飞书群 + 电话 Pager',
      enabled: true,
    },
    {
      id: 'RULE-02',
      name: 'CMDB 宿主机 /data 数据盘超 90%',
      category: 'CMDB 主机探针',
      expr: 'node_filesystem_avail_bytes{mountpoint="/data"} / node_filesystem_size_bytes < 0.10',
      forDuration: '5m',
      severity: '严重',
      channel: '基础架构钉钉告警群',
      enabled: true,
    },
    {
      id: 'RULE-03',
      name: 'K8s Pod 10 分钟内 CrashLoop 重启 > 3',
      category: 'Kubernetes 事件',
      expr: 'increase(kube_pod_container_status_restarts_total[10m]) > 3',
      forDuration: '2m',
      severity: '警告',
      channel: '容器平台飞书群',
      enabled: true,
    },
    {
      id: 'RULE-04',
      name: '网关 5xx 错误日志突增检测',
      category: 'LogQL 日志',
      expr: 'sum(count_over_time({app="ingress-nginx"} |= " 502 "[1m])) > 40',
      forDuration: '1m',
      severity: '警告',
      channel: 'SRE 应急飞书群',
      enabled: false,
    },
  ]);

  const [manualSilences, setManualSilences] = useState<SilenceWindowRecord[]>([
    {
      id: 'SIL-101',
      scope: '订单中心 · 预发环境',
      matcher: 'domain="订单中心", env="staging"',
      window: '今日 14:00 - 18:00 (4h)',
      creator: 'Administrator',
      reason: '订单库索引扩缩容压测窗口屏蔽非致命抖动',
      source: '手动变更静默',
    },
  ]);

  const [channels, setChannels] = useState<NotifyChannelRecord[]>([
    {
      id: 'CH-1',
      name: 'SRE 应急飞书群',
      kind: '飞书群机器人',
      maskedEndpoint: 'https://open.feishu.cn/open-apis/bot/v2/hook/••••••••9a2f',
      subscribedSeverity: '严重 + 警告',
      lastSent: '3 分钟前 (HTTP 200)',
    },
    {
      id: 'CH-2',
      name: '基础架构钉钉告警群',
      kind: '钉钉告警群',
      maskedEndpoint: 'https://oapi.dingtalk.com/robot/send?access_token=••••••••4c1e',
      subscribedSeverity: '严重 + 警告',
      lastSent: '12 分钟前 (HTTP 200)',
    },
    {
      id: 'CH-3',
      name: '核心交易值班电话 Pager',
      kind: '值班电话 Pager',
      maskedEndpoint: 'https://events.pagerduty.internal/v2/enqueue (routing_key=••••••••)',
      subscribedSeverity: '仅严重 (P0/P1)',
      lastSent: '昨天 22:14 (已接听)',
    },
  ]);

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editRuleTarget, setEditRuleTarget] = useState<AlertRuleRecord | null>(null);
  const [silenceModalOpen, setSilenceModalOpen] = useState(false);
  const [editSilenceTarget, setEditSilenceTarget] = useState<SilenceWindowRecord | null>(null);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editChannelTarget, setEditChannelTarget] = useState<NotifyChannelRecord | null>(null);
  const [dismissedAlertNames, setDismissedAlertNames] = useState<string[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [ackTarget, setAckTarget] = useState<AlertItem | null>(null);
  const [ackAssignee, setAckAssignee] = useState('Administrator');
  const [ackNote, setAckNote] = useState('已介入排查连接池与最近发布变更，准备评估回滚。');

  const alerts = useMemo(() => {
    const cmdbHostAlerts: AlertItem[] = hosts
      .filter((h) => h.status === '异常')
      .map((h) => ({
        name: `CMDB 主机异常：${h.name} (${h.ip})`,
        meta: `${h.domain} · ${h.env} · 磁盘 ${h.diskPct}%`,
        targetIp: h.ip,
        state: '严重',
        tone: 'danger' as Tone,
        desc:
          h.alert ||
          `宿主机 ${h.name} (${h.ip}) 资源水位超阈值或 SSH 心跳异常，请执行快速命令清理或扩容。`,
      }));
    return [...cmdbHostAlerts, ...baseAlerts].filter(
      (item) => !dismissedAlertNames.includes(item.name),
    );
  }, [hosts, baseAlerts, dismissedAlertNames]);

  const allSilences = useMemo(() => {
    const cmdbMaintSilences: SilenceWindowRecord[] = hosts
      .filter((h) => h.status === '维护中')
      .map((h) => ({
        id: `CMDB-MAINT-${h.ip}`,
        scope: `${h.name} (${h.ip})`,
        matcher: `instance="${h.ip}", domain="${h.domain}"`,
        window: 'CMDB 维护态持续生效中',
        creator: h.owner,
        reason: 'CMDB 主机处于「维护中」状态，自动抑制节点级告警风暴',
        source: 'CMDB 维护态自动联动',
      }));
    return [...cmdbMaintSilences, ...manualSilences];
  }, [hosts, manualSilences]);

  const visibleAlerts = alerts.filter((a) => (onlyUnacked ? !ackedAlerts[a.name] : true));
  const activeAlert =
    visibleAlerts.find((a) => a.name === selectedAlert) ?? visibleAlerts[0] ?? alerts[0];
  const isAcked = activeAlert ? Boolean(ackedAlerts[activeAlert.name]) : false;

  const alertColumns = ['告警事件', '对象与持续时间', '等级', '状态'];

  const submitAck = () => {
    if (!ackTarget) return;
    setAckedAlerts((prev) => ({ ...prev, [ackTarget.name]: true }));
    onToast(`已认领告警「${ackTarget.name}」`, `处置人：${ackAssignee} · ${ackNote}`);
    setAckTarget(null);
  };

  const toggleRuleEnabled = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
    const target = rules.find((r) => r.id === id);
    if (target) {
      onToast(
        `${target.enabled ? '已停用' : '已启用'}规则「${target.name}」`,
        `规则编号 ${target.id}`,
      );
    }
  };

  const eventColumns: ColumnProps<AlertItem>[] = [
    {
      title: '告警事件',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate font-medium text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '对象与持续时间',
      dataIndex: 'meta',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-body-sm text-[var(--text-secondary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '等级',
      dataIndex: 'state',
      width: 100,
      render: (_: unknown, row: AlertItem) => (
        <StatusBadge tone={row.tone}>{row.state}</StatusBadge>
      ),
    },
    {
      title: '处置状态',
      dataIndex: 'tone',
      width: 112,
      render: (_: unknown, row: AlertItem) => {
        const ack = Boolean(ackedAlerts[row.name]);
        return (
          <StatusBadge tone={ack ? 'run' : 'warn'}>{ack ? '处理中' : '待确认'}</StatusBadge>
        );
      },
    },
    {
      title: '操作',
      width: 196,
      fixed: 'right',
      render: (_: unknown, row: AlertItem) => {
        const ack = Boolean(ackedAlerts[row.name]);
        return (
          <div
            className="whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
            role="presentation"
          >
            <Space size={4}>
              <Button
                type="text"
                size="mini"
                disabled={ack}
                onClick={() => setAckTarget(row)}
              >
                {ack ? '已确认' : '认领'}
              </Button>
              <Button
                type="text"
                size="mini"
                onClick={() => onView('observability')}
              >
                诊断
              </Button>
              <Dropdown
                trigger="click"
                position="br"
                droplist={
                  <Menu>
                    <Menu.Item key="silence" onClick={() => setSilenceModalOpen(true)}>
                      <Space size={6}>
                        <IconNotificationClose />
                        <span>静默屏蔽</span>
                      </Space>
                    </Menu.Item>
                    <Menu.Item
                      key="dismiss"
                      onClick={() => {
                        setDismissedAlertNames((prev) => [...prev, row.name]);
                        onToast('已归档移除告警事件', row.name);
                      }}
                    >
                      <Space size={6} style={{ color: 'var(--color-error)' }}>
                        <IconDelete />
                        <span>删除</span>
                      </Space>
                    </Menu.Item>
                  </Menu>
                }
              >
                <Button type="text" size="mini">
                  更多 <IconDown />
                </Button>
              </Dropdown>
            </Space>
          </div>
        );
      },
    },
  ];

  const ruleColumns: ColumnProps<AlertRuleRecord>[] = [
    {
      title: '规则名称 / ID',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (_: unknown, rule: AlertRuleRecord) => (
        <div className="min-w-0">
          <Tooltip content={rule.name}>
            <span className="block truncate font-medium text-[var(--text-primary)]">
              {rule.name}
            </span>
          </Tooltip>
          <span className="block truncate mono text-caption text-[var(--text-tertiary)]">
            {rule.id}
          </span>
        </div>
      ),
    },
    {
      title: '数据源类型',
      dataIndex: 'category',
      width: 148,
      render: (val: string) => (
        <Tag size="small" color="gray">
          {val}
        </Tag>
      ),
    },
    {
      title: '评估表达式与持续阈值',
      dataIndex: 'expr',
      width: 320,
      ellipsis: true,
      render: (_: unknown, rule: AlertRuleRecord) => (
        <div className="min-w-0">
          <Tooltip content={rule.expr}>
            <code className="block truncate mono text-caption text-[var(--text-primary)]">
              {rule.expr}
            </code>
          </Tooltip>
          <span className="block truncate text-caption text-[var(--text-tertiary)]">
            持续满足 for: {rule.forDuration} 触发
          </span>
        </div>
      ),
    },
    {
      title: '级别',
      dataIndex: 'severity',
      width: 100,
      render: (sev: AlertRuleRecord['severity']) => (
        <StatusBadge tone={sev === '严重' ? 'danger' : 'warn'}>{sev}</StatusBadge>
      ),
    },
    {
      title: '分派通知渠道',
      dataIndex: 'channel',
      width: 200,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-body-sm text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      width: 112,
      render: (enabled: boolean) => (
        <StatusBadge tone={enabled ? 'ok' : 'warn'}>
          {enabled ? '评估中' : '已停用'}
        </StatusBadge>
      ),
    },
    {
      title: '操作',
      width: 204,
      fixed: 'right',
      render: (_: unknown, rule: AlertRuleRecord) => (
        <Space size={4} className="whitespace-nowrap">
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => setEditRuleTarget({ ...rule })}
          >
            编辑
          </Button>
          <Button type="text" size="mini" onClick={() => toggleRuleEnabled(rule.id)}>
            {rule.enabled ? '停用' : '启用'}
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => {
              setRules((prev) => prev.filter((item) => item.id !== rule.id));
              onToast('已删除告警规则', `${rule.id} · ${rule.name}`);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const silenceColumns: ColumnProps<SilenceWindowRecord>[] = [
    {
      title: '静默对象 / 标签匹配',
      dataIndex: 'scope',
      width: 260,
      ellipsis: true,
      render: (_: unknown, s: SilenceWindowRecord) => (
        <div className="min-w-0">
          <Tooltip content={s.scope}>
            <span className="block truncate font-medium text-[var(--text-primary)]">{s.scope}</span>
          </Tooltip>
          <Tooltip content={s.matcher}>
            <span className="block truncate mono text-caption text-[var(--text-tertiary)]">
              {s.matcher}
            </span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '生效窗口',
      dataIndex: 'window',
      width: 196,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-body-sm text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '来源',
      dataIndex: 'source',
      width: 184,
      render: (source: SilenceWindowRecord['source']) => (
        <StatusBadge tone={source === 'CMDB 维护态自动联动' ? 'run' : 'warn'}>
          {source}
        </StatusBadge>
      ),
    },
    {
      title: '原因',
      dataIndex: 'reason',
      width: 280,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-caption text-[var(--text-secondary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      width: 176,
      fixed: 'right',
      render: (_: unknown, s: SilenceWindowRecord) =>
        s.source === '手动变更静默' ? (
          <Space size={4} className="whitespace-nowrap">
            <Button
              type="text"
              size="mini"
              icon={<IconEdit />}
              onClick={() => setEditSilenceTarget({ ...s })}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={() => {
                setManualSilences((prev) => prev.filter((item) => item.id !== s.id));
                onToast('已解除并删除静默窗口', s.scope);
              }}
            >
              删除
            </Button>
          </Space>
        ) : (
          <Button type="text" size="mini" onClick={() => onView('cmdb')}>
            前往主机退出维护
          </Button>
        ),
    },
  ];

  const channelColumns: ColumnProps<NotifyChannelRecord>[] = [
    {
      title: '渠道名称',
      dataIndex: 'name',
      width: 190,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate font-medium text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '渠道类型',
      dataIndex: 'kind',
      width: 160,
      render: (val: string) => <StatusBadge tone="ok">{val}</StatusBadge>,
    },
    {
      title: '脱敏 Webhook 端点',
      dataIndex: 'maskedEndpoint',
      width: 320,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {val}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '订阅等级',
      dataIndex: 'subscribedSeverity',
      width: 148,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-body-sm text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '最近投递状态',
      dataIndex: 'lastSent',
      width: 180,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-caption text-[var(--text-secondary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      width: 228,
      fixed: 'right',
      render: (_: unknown, ch: NotifyChannelRecord) => (
        <Space size={4} className="whitespace-nowrap">
          <Button
            type="text"
            size="mini"
            icon={<IconSend />}
            onClick={() =>
              onToast(
                `测试告警已送达「${ch.name}」`,
                `${ch.kind} 返回 HTTP 200 OK（Webhook 密钥未回显）`,
              )
            }
          >
            测试发送
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={() => setEditChannelTarget({ ...ch })}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => {
              setChannels((prev) => prev.filter((item) => item.id !== ch.id));
              onToast('已删除告警通知渠道', ch.name);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const headerMeta =
    tab === 'rules'
      ? {
          eyebrow: '可观测中心 / 告警中心 / 告警规则',
          title: '告警规则治理',
          desc: '维护 PromQL 指标、主机探针、Kubernetes 事件与 LogQL 日志告警评估规则及热启停状态',
          btn: (
            <Button
              type="primary"
              icon={<IconPlus />}
              onClick={() => setRuleModalOpen(true)}
            >
              新建告警规则
            </Button>
          ),
        }
      : tab === 'silences'
        ? {
            eyebrow: '可观测中心 / 告警中心 / 静默屏蔽',
            title: '维护窗口告警静默',
            desc: '管理计划内变更静默屏蔽规则；CMDB 切换维护态的主机自动同步抑制非致命告警',
            btn: (
              <Button
                type="primary"
                icon={<IconNotificationClose />}
                onClick={() => setSilenceModalOpen(true)}
              >
                新增静默窗口
              </Button>
            ),
          }
        : tab === 'channels'
          ? {
              eyebrow: '可观测中心 / 告警中心 / 通知渠道',
              title: '告警通知分派渠道',
              desc: '管理飞书、钉钉、企业微信 Webhook 与值班电话通知渠道；机器人 Token 全程只写脱敏保护',
              btn: (
                <Button
                  type="primary"
                  icon={<IconNotification />}
                  onClick={() => setChannelModalOpen(true)}
                >
                  接入通知渠道
                </Button>
              ),
            }
          : {
              eyebrow: '可观测中心 / 告警中心 / 告警事件',
              title: '活跃与历史告警事件',
              desc: '实时汇聚主机、数据库、中间件、应用与多集群触发的活跃告警，支持一键认领与根因联动止损',
              btn: (
                <Button
                  icon={<IconNotificationClose />}
                  onClick={() => onView('alertSilences')}
                >
                  配置维护静默
                </Button>
              ),
            };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={headerMeta.eyebrow}
        title={headerMeta.title}
        description={headerMeta.desc}
        extra={<Space size={8}>{headerMeta.btn}</Space>}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '活跃触发告警',
            value: `${alerts.length} 条`,
            tone: 'danger',
          },
          {
            label: '启用中评估规则',
            value: `${rules.filter((r) => r.enabled).length} / ${rules.length}`,
            tone: 'ok',
          },
          {
            label: '生效中静默屏蔽',
            value: `${allSilences.length} 项`,
            tone: 'warn',
          },
          {
            label: '通知分派渠道',
            value: `${channels.length} 个`,
          },
        ]}
      />

      {tab === 'events' && (
        <PageSplitLayout
          rail={
            activeAlert ? (
              <SideRailPanel
                title="事件影响与联动止损"
                extra={
                  <StatusBadge tone={isAcked ? 'run' : activeAlert.tone}>
                    {isAcked ? '处理中' : activeAlert.state}
                  </StatusBadge>
                }
              >
                <h3 className="text-body-lg font-semibold text-[var(--text-primary)] m-0 mb-2">
                  {activeAlert.name}
                </h3>
                <p className="text-body-sm text-[var(--text-secondary)] leading-relaxed m-0 mb-4">
                  {activeAlert.desc}
                </p>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] mb-4 text-center tabular">
                  <div>
                    <span
                      className="block text-body font-semibold"
                      style={{ color: 'var(--color-error)' }}
                    >
                      3
                    </span>
                    <span className="block text-caption text-[var(--text-secondary)]">
                      受影响实例
                    </span>
                  </div>
                  <div>
                    <span
                      className="block text-body font-semibold"
                      style={{ color: 'var(--color-error)' }}
                    >
                      18.4%
                    </span>
                    <span className="block text-caption text-[var(--text-secondary)]">
                      错误请求
                    </span>
                  </div>
                  <div>
                    <span
                      className="block text-body font-semibold"
                      style={{ color: 'var(--color-error)' }}
                    >
                      2.8s
                    </span>
                    <span className="block text-caption text-[var(--text-secondary)]">
                      P95 延迟
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    type="primary"
                    long
                    disabled={isAcked}
                    onClick={() => setAckTarget(activeAlert)}
                  >
                    {isAcked ? '已在处置跟进中' : '确认认领并开始处置'}
                  </Button>
                  {activeAlert.targetIp && (
                    <Button
                      long
                      icon={<IconPlayArrow />}
                      onClick={() => {
                        setWorkflowTargetIps([activeAlert.targetIp!]);
                        onView('adhoc');
                      }}
                    >
                      带入故障主机跑快速诊断脚本
                    </Button>
                  )}
                  <Button long onClick={() => onView('observability')}>
                    打开指标/日志/链路联合诊断
                  </Button>
                </div>
              </SideRailPanel>
            ) : undefined
          }
        >
          <Card
            className="page-panel"
            title={
              <div>
                <span className="block font-medium text-[var(--text-primary)]">
                  实时触发告警队列
                </span>
                <span className="block text-caption font-normal text-[var(--text-secondary)]">
                  共 {visibleAlerts.length} 条触发事件（自动同步 CMDB 异常节点）
                </span>
              </div>
            }
            extra={
              <Space size={8} wrap>
                <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                  导入规则
                </Button>
                <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                  导出告警
                </Button>
                <Radio.Group
                  type="button"
                  size="small"
                  value={onlyUnacked ? 'unacked' : 'all'}
                  onChange={(val) => setOnlyUnacked(val === 'unacked')}
                  options={[
                    { label: '显示全部', value: 'all' },
                    { label: '仅看未确认', value: 'unacked' },
                  ]}
                />
              </Space>
            }
          >
            <AppTable<AlertItem>
              rowKey="name"
              columns={eventColumns}
              data={visibleAlerts}
              pagination={false}
              scroll={{ x: 'max-content' }}
              onRow={(a) => ({
                onClick: () => setSelectedAlert(a.name),
                className:
                  activeAlert?.name === a.name
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
            />
          </Card>
        </PageSplitLayout>
      )}

      {tab === 'rules' && (
        <Card
          className="page-panel"
          title={
            <div>
              <span className="block font-medium text-[var(--text-primary)]">
                多源告警评估规则库
              </span>
              <span className="block text-caption font-normal text-[var(--text-secondary)]">
                支持 PromQL / CMDB 主机水位 / Kubernetes 事件 / LogQL 统一治理与热启停
              </span>
            </div>
          }
          extra={
            <Space size={8}>
              <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
                导入规则
              </Button>
              <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
                导出规则
              </Button>
            </Space>
          }
        >
          <AppTable<AlertRuleRecord>
            rowKey="id"
            columns={ruleColumns}
            data={rules}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      )}

      {tab === 'silences' && (
        <Card
          className="page-panel"
          title={
            <div>
              <span className="block font-medium text-[var(--text-primary)]">
                维护窗口告警静默列表 (Alert Silences)
              </span>
              <span className="block text-caption font-normal text-[var(--text-secondary)]">
                CMDB 切换为「维护中」的主机自动在此生成抑制规则，避免变更期误报风暴
              </span>
            </div>
          }
        >
          <AppTable<SilenceWindowRecord>
            rowKey="id"
            columns={silenceColumns}
            data={allSilences}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      )}

      {tab === 'channels' && (
        <Card
          className="page-panel"
          title={
            <div>
              <span className="block font-medium text-[var(--text-primary)]">
                通知分派渠道列表（Webhook Token 已脱敏）
              </span>
              <span className="block text-caption font-normal text-[var(--text-secondary)]">
                支持按告警等级路由至飞书、钉钉、企微或值班电话，并支持一键连通性测试
              </span>
            </div>
          }
        >
          <AppTable<NotifyChannelRecord>
            rowKey="id"
            columns={channelColumns}
            data={channels}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      )}

      <ResourceFormModal
        visible={ruleModalOpen}
        title="新建告警监控规则"
        subtitle="支持 PromQL / 主机探针 / LogQL 条件表达式与飞书 / 值班 Webhook 路由"
        submitLabel="发布评估规则"
        fields={[
          {
            name: 'name',
            label: '规则名称',
            required: true,
            placeholder: '例如：API 网关 5xx 突增告警',
          },
          {
            name: 'category',
            label: '数据源类别',
            type: 'select',
            options: ['PromQL 指标', 'CMDB 主机探针', 'Kubernetes 事件', 'LogQL 日志'],
            required: true,
          },
          {
            name: 'severity',
            label: '告警等级',
            type: 'select',
            options: ['严重', '警告'],
            required: true,
          },
          {
            name: 'expr',
            label: '触发表达式',
            type: 'code',
            defaultValue: 'rate(http_requests_total{status=~"5.."}[5m]) > 0.05',
            required: true,
          },
        ]}
        onCancel={() => setRuleModalOpen(false)}
        onSubmit={(vals) => {
          const createdRule: AlertRuleRecord = {
            id: `RULE-0${rules.length + 1}`,
            name: vals.name.trim(),
            category: vals.category as AlertRuleRecord['category'],
            expr: vals.expr,
            forDuration: '3m',
            severity: vals.severity as '严重' | '警告',
            channel: 'SRE 应急飞书群',
            enabled: true,
          };
          setRules((prev) => [createdRule, ...prev]);
          setBaseAlerts((prev) => [
            {
              name: createdRule.name,
              meta: `${createdRule.category} · 刚创建规则触发校验`,
              state: createdRule.severity,
              tone: createdRule.severity === '严重' ? 'danger' : 'warn',
              desc: `规则表达式：${createdRule.expr}`,
            },
            ...prev,
          ]);
          setRuleModalOpen(false);
          onToast(`已发布告警规则「${createdRule.name}」`, `${createdRule.id} · 已启动周期评估`);
        }}
      />

      <ResourceFormModal
        visible={silenceModalOpen}
        title="新建变更维护静默窗口"
        subtitle="在计划内发布或扩容期间临时静默指定业务域/主机告警，到期自动恢复"
        submitLabel="创建静默规则"
        fields={[
          {
            name: 'scope',
            label: '静默范围名称',
            required: true,
            placeholder: '例如：订单中心生产夜间发版',
          },
          {
            name: 'matcher',
            label: '标签匹配器 (Matcher)',
            required: true,
            defaultValue: 'domain="订单中心", severity="warn"',
          },
          {
            name: 'window',
            label: '持续时长',
            type: 'select',
            options: ['未来 1 小时', '未来 2 小时', '未来 4 小时'],
            required: true,
          },
          {
            name: 'reason',
            label: '变更工单或静默原因',
            required: true,
            defaultValue: '计划内版本升级维护，屏蔽瞬时重启告警',
          },
        ]}
        onCancel={() => setSilenceModalOpen(false)}
        onSubmit={(vals) => {
          const item: SilenceWindowRecord = {
            id: `SIL-${102 + manualSilences.length}`,
            scope: vals.scope.trim(),
            matcher: vals.matcher.trim(),
            window: vals.window,
            creator: 'Administrator',
            reason: vals.reason.trim(),
            source: '手动变更静默',
          };
          setManualSilences((prev) => [item, ...prev]);
          setSilenceModalOpen(false);
          onView('alertSilences');
          onToast(`已生效告警静默「${item.scope}」`, `${item.window} 到期后自动解除`);
        }}
      />

      <ResourceFormModal
        visible={channelModalOpen}
        title="接入告警通知渠道（Webhook 只写脱敏）"
        subtitle="提交后的机器人 Token 与密钥将自动掩码保护，不在界面明文展示"
        submitLabel="保存通知渠道"
        fields={[
          {
            name: 'name',
            label: '渠道名称',
            required: true,
            placeholder: '例如：支付组飞书值班群',
          },
          {
            name: 'kind',
            label: '渠道类型',
            type: 'select',
            options: ['飞书群机器人', '钉钉告警群', '企业微信 Webhook', '值班电话 Pager'],
            required: true,
          },
          {
            name: 'subscribedSeverity',
            label: '订阅告警等级',
            type: 'select',
            options: ['严重 + 警告', '仅严重 (P0/P1)'],
            required: true,
          },
          {
            name: 'token',
            label: 'Webhook Token / Secret（输入后自动脱敏）',
            required: true,
            placeholder: '粘贴机器人 hook token...',
          },
        ]}
        onCancel={() => setChannelModalOpen(false)}
        onSubmit={(vals) => {
          const ch: NotifyChannelRecord = {
            id: `CH-${channels.length + 1}`,
            name: vals.name.trim(),
            kind: vals.kind as NotifyChannelRecord['kind'],
            maskedEndpoint: `https://webhook.internal/${vals.kind}/•••••••• (已脱敏)`,
            subscribedSeverity: vals.subscribedSeverity,
            lastSent: '刚刚接入并校验通过',
          };
          setChannels((prev) => [ch, ...prev]);
          setChannelModalOpen(false);
          onToast(`已接入通知渠道「${ch.name}」`, 'Token 已脱敏加密保存');
        }}
      />

      <AppModal
        visible={Boolean(ackTarget)}
        size="sm"
        title={`告警认领与处置 · ${ackTarget?.name ?? ''}`}
        onCancel={() => setAckTarget(null)}
        footer={
          <FormModalFooter
            onCancel={() => setAckTarget(null)}
            onSubmit={submitAck}
            submitText="确认认领并开始处置"
          />
        }
      >
        {ackTarget ? (
          <p className="text-caption text-[var(--text-secondary)] m-0 mb-3">{ackTarget.meta}</p>
        ) : null}
        <Form layout="vertical">
          <Form.Item label="指派处置负责人">
            <Select
              value={ackAssignee}
              onChange={(val) => setAckAssignee(val)}
              options={[
                { label: 'Administrator（当前值班）', value: 'Administrator' },
                { label: '王晨（订单研发负责人）', value: '王晨' },
                { label: '李明（支付平台负责人）', value: '李明' },
                { label: '张伟（SRE 应急响应）', value: '张伟' },
              ]}
            />
          </Form.Item>
          <Form.Item label="处置跟进备注" className="mb-0">
            <Input.TextArea
              rows={3}
              value={ackNote}
              onChange={(val) => setAckNote(val)}
              placeholder="记录初步排查方向或升级通知计划"
            />
          </Form.Item>
        </Form>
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
              desc: '从批量告警规则文件导入并已注入事件评估队列。',
            };
          });
          setBaseAlerts((prev) => {
            if (mode === 'upsert') {
              const names = new Set(added.map((a) => a.name));
              return [...added, ...prev.filter((item) => !names.has(item.name))];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(
            `已导入 ${added.length} 条告警规则`,
            mode === 'upsert' ? '同规则名已覆盖' : '已追加到事件队列',
          );
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title="告警事件队列"
        columns={alertColumns}
        filteredRows={visibleAlerts.map((a) => [
          a.name,
          a.meta,
          a.state,
          ackedAlerts[a.name] ? '处理中' : '待确认',
        ])}
        allRows={alerts.map((a) => [
          a.name,
          a.meta,
          a.state,
          ackedAlerts[a.name] ? '处理中' : '待确认',
        ])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />

      <ResourceFormModal
        visible={editRuleTarget !== null}
        title={`编辑告警规则 · ${editRuleTarget?.id ?? ''}`}
        subtitle="调整规则触发阈值、等级或路由通知渠道"
        submitLabel="保存规则"
        fields={[
          {
            name: 'name',
            label: '规则名称',
            required: true,
            defaultValue: editRuleTarget?.name ?? '',
          },
          {
            name: 'severity',
            label: '告警等级',
            type: 'select',
            options: ['严重', '警告'],
            defaultValue: editRuleTarget?.severity ?? '警告',
            required: true,
          },
          {
            name: 'forDuration',
            label: '持续满足时长 (for)',
            required: true,
            defaultValue: editRuleTarget?.forDuration ?? '3m',
          },
          {
            name: 'channel',
            label: '分派通知渠道',
            required: true,
            defaultValue: editRuleTarget?.channel ?? 'SRE 应急飞书群',
          },
          {
            name: 'expr',
            label: '触发表达式',
            type: 'code',
            defaultValue: editRuleTarget?.expr ?? '',
            required: true,
          },
        ]}
        onCancel={() => setEditRuleTarget(null)}
        onSubmit={(vals) => {
          if (!editRuleTarget) return;
          setRules((prev) =>
            prev.map((item) =>
              item.id === editRuleTarget.id
                ? {
                    ...item,
                    name: vals.name.trim() || item.name,
                    severity: vals.severity as '严重' | '警告',
                    forDuration: vals.forDuration.trim() || item.forDuration,
                    channel: vals.channel.trim() || item.channel,
                    expr: vals.expr || item.expr,
                  }
                : item,
            ),
          );
          onToast('告警规则已更新', `${editRuleTarget.id} · ${vals.name}`);
          setEditRuleTarget(null);
        }}
      />

      <ResourceFormModal
        visible={editSilenceTarget !== null}
        title={`编辑静默窗口 · ${editSilenceTarget?.id ?? ''}`}
        subtitle="修改标签匹配器、持续窗口或静默原因"
        submitLabel="保存修改"
        fields={[
          {
            name: 'scope',
            label: '静默范围名称',
            required: true,
            defaultValue: editSilenceTarget?.scope ?? '',
          },
          {
            name: 'matcher',
            label: '标签匹配器 (Matcher)',
            required: true,
            defaultValue: editSilenceTarget?.matcher ?? '',
          },
          {
            name: 'window',
            label: '持续时长',
            type: 'select',
            options: ['今日 14:00 - 18:00 (4h)', '未来 1 小时', '未来 2 小时', '未来 4 小时'],
            defaultValue: editSilenceTarget?.window ?? '未来 2 小时',
            required: true,
          },
          {
            name: 'reason',
            label: '静默原因',
            required: true,
            defaultValue: editSilenceTarget?.reason ?? '',
          },
        ]}
        onCancel={() => setEditSilenceTarget(null)}
        onSubmit={(vals) => {
          if (!editSilenceTarget) return;
          setManualSilences((prev) =>
            prev.map((item) =>
              item.id === editSilenceTarget.id
                ? {
                    ...item,
                    scope: vals.scope.trim() || item.scope,
                    matcher: vals.matcher.trim() || item.matcher,
                    window: vals.window,
                    reason: vals.reason.trim() || item.reason,
                  }
                : item,
            ),
          );
          onToast('静默窗口已更新', vals.scope);
          setEditSilenceTarget(null);
        }}
      />

      <ResourceFormModal
        visible={editChannelTarget !== null}
        title={`编辑告警通知渠道 · ${editChannelTarget?.name ?? ''}`}
        subtitle="支持调整渠道名称与订阅等级（Webhook Token 保持只写脱敏保护）"
        submitLabel="保存修改"
        fields={[
          {
            name: 'name',
            label: '渠道名称',
            required: true,
            defaultValue: editChannelTarget?.name ?? '',
          },
          {
            name: 'kind',
            label: '渠道类型',
            type: 'select',
            options: ['飞书群机器人', '钉钉告警群', '企业微信 Webhook', '值班电话 Pager'],
            defaultValue: editChannelTarget?.kind ?? '飞书群机器人',
            required: true,
          },
          {
            name: 'subscribedSeverity',
            label: '订阅告警等级',
            type: 'select',
            options: ['严重 + 警告', '仅严重 (P0/P1)'],
            defaultValue: editChannelTarget?.subscribedSeverity ?? '严重 + 警告',
            required: true,
          },
        ]}
        onCancel={() => setEditChannelTarget(null)}
        onSubmit={(vals) => {
          if (!editChannelTarget) return;
          setChannels((prev) =>
            prev.map((item) =>
              item.id === editChannelTarget.id
                ? {
                    ...item,
                    name: vals.name.trim() || item.name,
                    kind: vals.kind as NotifyChannelRecord['kind'],
                    subscribedSeverity: vals.subscribedSeverity,
                  }
                : item,
            ),
          );
          onToast('通知渠道已更新', `${vals.name} (${vals.subscribedSeverity})`);
          setEditChannelTarget(null);
        }}
      />
    </PageContainer>
  );
};

export default AlertCenter;
