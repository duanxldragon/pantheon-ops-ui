import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Descriptions,
  Input,
  Radio,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import { IconLink, IconSearch } from '@arco-design/web-react/icon';
import {
  AppDrawer,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailNote,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../components';
import type { View } from '../../../core/router/types';
import { BusinessPageHeader, ResourceFormModal, StatusBadge, useOpsWorkflow } from '../shared';

interface LogLine {
  time: string;
  level: string;
  pod: string;
  msg: string;
  traceId: string;
  logger: string;
}

const HISTOGRAM_BUCKETS = [12, 18, 14, 22, 19, 28, 35, 31, 44, 62, 88, 76, 58, 71, 48, 32];

const LogExplorer: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, observabilityFocus } = useOpsWorkflow();
  const [selectedHostFilter, setSelectedHostFilter] = useState<string>('全部节点');
  const [logQuery, setLogQuery] = useState('{domain="订单中心"} |= ""');
  const [logLevelFilter, setLogLevelFilter] = useState<'ALL' | 'ERROR' | 'WARN'>('ALL');
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [activeLog, setActiveLog] = useState<LogLine | null>(null);

  const allLogLines = useMemo<LogLine[]>(() => {
    const dynamicHostLogs: LogLine[] = hosts
      .filter((h) => h.monitoringStatus === '采集中')
      .slice(0, 4)
      .map((h, idx) => ({
        time: `14:33:0${9 - idx}.120`,
        level: 'INFO',
        pod: h.name,
        msg: `[promtail@${h.ip}] scraping systemd & ${(h.installedComponents ?? ['otel-obs-agent']).join(', ')} logs cleanly`,
        traceId: `host-${h.ip.split('.').pop()}`,
        logger: 'pantheon.otel.hostagent',
      }));
    const appLogs: LogLine[] = [
      {
        time: '14:32:19.102',
        level: 'ERROR',
        pod: 'payment-7d9f',
        msg: 'failed to acquire db connection after 2400ms',
        traceId: 'a84f…291c',
        logger: 'com.pantheon.pay.PoolManager',
      },
      {
        time: '14:32:18.731',
        level: 'WARN',
        pod: 'ops-prod-02',
        msg: '/data disk usage reached 93% watermark',
        traceId: 'disk-warn-02',
        logger: 'node_exporter.filesystem',
      },
      {
        time: '14:32:17.408',
        level: 'ERROR',
        pod: 'payment-a81c',
        msg: 'payment transaction timeout order=92841',
        traceId: 'b19e…8a72',
        logger: 'com.pantheon.pay.PayService',
      },
    ];
    return [...dynamicHostLogs, ...appLogs];
  }, [hosts]);

  const logLines = allLogLines.filter((l) => {
    const levelOk = logLevelFilter === 'ALL' ? true : l.level === logLevelFilter;
    const hostOk = selectedHostFilter === '全部节点' ? true : l.pod === selectedHostFilter;
    return levelOk && hostOk;
  });

  const hostSelectOptions = useMemo(
    () => [
      { label: '全部已采集主机/Pod', value: '全部节点' },
      ...hosts
        .filter((h) => h.monitoringStatus === '采集中')
        .map((h) => ({
          label: `${h.name} (${h.ip})`,
          value: h.name,
        })),
    ],
    [hosts],
  );

  const columns: ColumnProps<LogLine>[] = [
    {
      title: '时间',
      dataIndex: 'time',
      width: 124,
      render: (val: string) => (
        <span className="mono text-caption text-[var(--text-secondary)] whitespace-nowrap">
          {val}
        </span>
      ),
    },
    {
      title: '级别',
      dataIndex: 'level',
      width: 92,
      render: (level: string) => (
        <Tag
          size="small"
          color={level === 'ERROR' ? 'red' : level === 'WARN' ? 'orange' : 'arcoblue'}
        >
          {level}
        </Tag>
      ),
    },
    {
      title: '节点 / Pod',
      dataIndex: 'pod',
      width: 148,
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
      title: '日志消息',
      dataIndex: 'msg',
      width: 440,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <code className="block truncate mono text-caption text-[var(--text-primary)]">{val}</code>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      width: TABLE_ACTION_COLUMN_WIDTH.single,
      fixed: 'right',
      render: (_: unknown, row: LogLine) => (
        <Button
          type="text"
          size="mini"
          onClick={(e) => {
            e.stopPropagation();
            setActiveLog(row);
          }}
        >
          上下文
        </Button>
      ),
    },
  ];

  const errorCount = allLogLines.filter((l) => l.level === 'ERROR').length;
  const warnCount = allLogLines.filter((l) => l.level === 'WARN').length;

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="可观测中心 / 日志"
        title="日志检索与模式分析"
        description="从海量日志中聚合异常模式，并与服务、主机和 Trace 建立上下文"
        action="保存查询"
        onAction={() => setSaveModalOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '日志检索')}
      />

      <Card className="page-panel">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Tag color="arcoblue" className="mono">
            LogQL
          </Tag>
          <Select
            style={{ width: 224 }}
            value={selectedHostFilter}
            options={hostSelectOptions}
            aria-label="筛选 CMDB 主机日志"
            onChange={(v) => {
              setSelectedHostFilter(v);
              setLogQuery(
                v === '全部节点' ? `{domain="${observabilityFocus.domain}"}` : `{host="${v}"}`,
              );
            }}
          />
          <Input
            className="flex-1 min-w-[240px] mono"
            value={logQuery}
            onChange={(val) => setLogQuery(val)}
            aria-label="LogQL 查询语句"
            onPressEnter={() =>
              onToast('日志检索完成', `共命中 ${logLines.length} 条示例错误日志`)
            }
          />
          <Button
            type="primary"
            icon={<IconSearch />}
            onClick={() => onToast('日志检索完成', `共命中 ${logLines.length} 条示例错误日志`)}
          >
            执行查询
          </Button>
        </div>
      </Card>

      <PageSplitLayout
        rail={
          <div className="flex flex-col gap-3">
            <SideRailPanel title="异常模式">
              <div className="mb-3">
                <span
                  className="block text-display font-semibold tabular leading-tight"
                  style={{ color: 'var(--color-error)' }}
                >
                  284
                </span>
                <p className="mono text-body-sm font-medium text-[var(--text-primary)] my-1">
                  connection timeout
                </p>
                <span className="block text-caption text-[var(--text-secondary)]">
                  集中出现在发布 v2.7.1 之后
                </span>
              </div>
              <div className="mb-3">
                <SideRailNote
                  tone="danger"
                  title="根因下钻建议"
                  description="异常堆栈指向支付库连接池获取超时，可一键跳转关联 Trace 瀑布图核对慢 Span。"
                />
              </div>
              <Button
                type="primary"
                long
                icon={<IconLink />}
                onClick={() => onView('traces')}
              >
                关联 Trace 链路
              </Button>
            </SideRailPanel>

            <SideRailPanel title="高频字段">
              <div className="flex flex-col divide-y divide-[var(--panel-border)]">
                {[
                  ['pod', '3 values'],
                  ['trace_id', '246 values'],
                  ['host', '2 values'],
                  ['logger', '8 values'],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="py-2 flex items-center justify-between text-body-sm"
                  >
                    <span className="mono font-medium text-[var(--text-primary)]">{k}</span>
                    <span className="text-caption text-[var(--text-secondary)] tabular">{v}</span>
                  </div>
                ))}
              </div>
            </SideRailPanel>
          </div>
        }
      >
        <Card className="page-panel">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <Radio.Group
              type="button"
              value={logLevelFilter}
              onChange={(val) => setLogLevelFilter(val as 'ALL' | 'ERROR' | 'WARN')}
              options={[
                { label: `全部日志 (${allLogLines.length})`, value: 'ALL' },
                { label: `ERROR (${errorCount})`, value: 'ERROR' },
                { label: `WARN (${warnCount})`, value: 'WARN' },
              ]}
            />
            <span className="text-caption text-[var(--text-secondary)] tabular">
              当前命中 {logLines.length} 条日志记录
            </span>
          </div>

          <div
            className="h-20 flex items-end gap-1.5 px-3 py-2.5 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] mb-3"
            aria-label="日志吞吐与错误突增直方图"
          >
            {HISTOGRAM_BUCKETS.map((h, i) => {
              const isHot = i > 8 && i < 13;
              return (
                <span
                  key={`${i}-${h}`}
                  className="flex-1 rounded-t-[2px]"
                  style={{
                    height: `${Math.round((h / 92) * 100)}%`,
                    backgroundColor: isHot ? 'var(--color-error)' : 'var(--brand-primary)',
                    opacity: isHot ? 0.9 : 0.65,
                  }}
                />
              );
            })}
          </div>

          <AppTable<LogLine>
            rowKey={(r) => `${r.time}-${r.pod}`}
            columns={columns}
            data={logLines}
            pagination={false}
            scroll={{ x: 'max-content' }}
            onRow={(row) => ({
              onClick: () => setActiveLog(row),
              className:
                row.level === 'ERROR'
                  ? 'cursor-pointer bg-[var(--color-error-bg)]'
                  : 'cursor-pointer',
            })}
          />
        </Card>
      </PageSplitLayout>

      <ResourceFormModal
        visible={saveModalOpen}
        title="保存 LogQL 检索视图"
        subtitle="将常用错误关键字过滤与正则提取保存为快捷视图"
        submitLabel="保存日志视图"
        fields={[
          {
            name: 'name',
            label: '视图名称',
            required: true,
            placeholder: '例如：支付连接池超时专项排查',
          },
          {
            name: 'query',
            label: 'LogQL 查询表达式',
            type: 'code',
            defaultValue: logQuery,
            required: true,
          },
          {
            name: 'retention',
            label: '检索归档标签',
            type: 'select',
            options: ['生产故障排查', '安全审计追踪', '常规性能分析'],
            required: true,
          },
        ]}
        onCancel={() => setSaveModalOpen(false)}
        onSubmit={(vals) => {
          setLogQuery(vals.query);
          setSaveModalOpen(false);
          onToast(`已保存日志视图「${vals.name}」`, `分类：${vals.retention}`);
        }}
      />

      <AppDrawer
        visible={Boolean(activeLog)}
        size="md"
        title="结构化日志上下文"
        onCancel={() => setActiveLog(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setActiveLog(null)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setActiveLog(null);
                onView('traces');
              }}
            >
              跳转 Trace 瀑布图
            </Button>
          </Space>
        }
      >
        {activeLog && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <StatusBadge
                tone={
                  activeLog.level === 'ERROR'
                    ? 'danger'
                    : activeLog.level === 'WARN'
                      ? 'warn'
                      : 'ok'
                }
              >
                {activeLog.level}
              </StatusBadge>
              <span className="mono text-caption text-[var(--text-secondary)]">
                {activeLog.time} · trace_id: {activeLog.traceId}
              </span>
            </div>

            <div>
              <span className="block text-body-sm font-medium text-[var(--text-primary)] mb-2">
                结构化标签字段
              </span>
              <Descriptions
                column={1}
                border
                size="small"
                data={[
                  { label: 'service', value: 'payment-service' },
                  { label: 'env', value: 'prod' },
                  { label: 'pod', value: <span className="mono">{activeLog.pod}</span> },
                  {
                    label: 'logger',
                    value: <span className="mono text-caption">{activeLog.logger}</span>,
                  },
                  { label: 'trace_id', value: <span className="mono">{activeLog.traceId}</span> },
                ]}
              />
            </div>

            <div>
              <span className="block text-body-sm font-medium text-[var(--text-primary)] mb-2">
                完整原始日志载荷
              </span>
              <pre className="p-3 rounded-[var(--radius-md)] bg-[var(--panel-muted)] border border-[var(--panel-border)] text-[var(--text-primary)] mono text-caption whitespace-pre-wrap m-0">
                {JSON.stringify(
                  {
                    ts: activeLog.time,
                    level: activeLog.level,
                    service: 'payment-service',
                    pod: activeLog.pod,
                    trace_id: activeLog.traceId,
                    logger: activeLog.logger,
                    message: activeLog.msg,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </div>
        )}
      </AppDrawer>
    </PageContainer>
  );
};

export default LogExplorer;
