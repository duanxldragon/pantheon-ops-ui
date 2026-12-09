import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Tag } from 'lucide-react';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../../shared';

interface LabelSchemaItem {
  key: string;
  title: string;
  valueType: '枚举约束' | '业务域引用' | '自动探针标签';
  allowedValues: string;
  requiredForProd: boolean;
  purpose: string;
}

const INITIAL_SCHEMAS: LabelSchemaItem[] = [
  {
    key: 'environment',
    title: '运行环境标识',
    valueType: '枚举约束',
    allowedValues: 'dev / test / staging / prod / pool',
    requiredForProd: true,
    purpose: '驱动环境门禁策略与 Prometheus 告警分级路由',
  },
  {
    key: 'biz_domain',
    title: '归属业务域',
    valueType: '业务域引用',
    allowedValues: '订单中心 / 会员中心 / 商品中心 / 基础设施',
    requiredForProd: true,
    purpose: '控制 RBAC 权限边界与成本核算归集',
  },
  {
    key: 'deploy_batch',
    title: '发布分批批次',
    valueType: '枚举约束',
    allowedValues: 'batch-1 (灰度) / batch-2 (主力) / stateful',
    requiredForProd: true,
    purpose: '支撑组件与服务按第一批灰度、第二批全量分批滚动部署',
  },
  {
    key: 'service_role',
    title: '节点分层角色',
    valueType: '枚举约束',
    allowedValues: 'api / worker / web / db',
    requiredForProd: true,
    purpose: '匹配对应中间件基线模板与日志采集 Pipeline',
  },
  {
    key: 'owner',
    title: '责任团队',
    valueType: '业务域引用',
    allowedValues: '订单研发组 / 支付平台组 / DBA 团队',
    requiredForProd: true,
    purpose: '告警触发时自动定位值班升级负责人',
  },
  {
    key: 'monitor_agent',
    title: '观测采集器状态',
    valueType: '自动探针标签',
    allowedValues: 'installed / missing',
    requiredForProd: false,
    purpose: '标记主机是否已完成 Node Exporter + Promtail 接入',
  },
];

const CmdbLabelModelPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { hosts, backfillHostLabels } = useOpsWorkflow();
  const [schemas, setSchemas] = useState<LabelSchemaItem[]>(INITIAL_SCHEMAS);
  const [selectedKey, setSelectedKey] = useState<string>('deploy_batch');
  const [createOpen, setCreateOpen] = useState(false);

  const coverageStats = useMemo(() => {
    return schemas.map((s) => {
      const covered = hosts.filter((h) => Boolean(h.labels?.[s.key])).length;
      const pct = Math.round((covered / Math.max(1, hosts.length)) * 100);
      return {
        schema: s,
        covered,
        missing: Math.max(0, hosts.length - covered),
        pct,
      };
    });
  }, [schemas, hosts]);

  const active =
    coverageStats.find((c) => c.schema.key === selectedKey) ?? coverageStats[0];

  const avgCoverage = Math.round(
    coverageStats.reduce((acc, c) => acc + c.pct, 0) /
      Math.max(1, coverageStats.length),
  );
  const totalMissingSlots = coverageStats.reduce((acc, c) => acc + c.missing, 0);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 标签模型（Prometheus & 发布路由元数据字典）"
        title="资产标签字典与合规回填"
        description="统一约束主机标签键与允许值范围；新批量导入的主机在完成业务域分批划转后，可一键自动回填标准环境、批次与监控标签并同步至 Prometheus Target Labels"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => {
                const count = backfillHostLabels();
                onToast(
                  '已完成全量主机标准标签自动回填',
                  `共扫描 ${hosts.length} 台主机，补齐 ${count} 台新机器的业务域/批次/采集状态标签`,
                );
              }}
            >
              <Sparkles size={14} />
              <span>一键从业务域自动回填标签</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={14} />
              <span>新增标签字段</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '标准标签字段',
            value: `${schemas.length} 项`,
            note: '自动注入部署变量与监控 Target Labels',
          },
          {
            label: '全库标签平均覆盖率',
            value: `${avgCoverage}%`,
            note: `受管主机 ${hosts.length} 台`,
            tone: avgCoverage >= 90 ? 'ok' : 'warn',
          },
          {
            label: '待回填标签缺口',
            value: `${totalMissingSlots} 处`,
            note:
              totalMissingSlots > 0
                ? '多为刚批量导入尚未回填的新机器'
                : '全部主机标签 100% 合规',
            tone: totalMissingSlots > 0 ? 'warn' : 'ok',
          },
          {
            label: 'Prometheus 标签同步',
            value: '实时生效',
            note: 'relabel_configs 已绑定标准键名',
            tone: 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          active ? (
            <SideRailPanel
              title="标签合规审查"
              extra={
                <StatusBadge tone={active.missing === 0 ? 'ok' : 'warn'}>
                  覆盖 {active.pct}%
                </StatusBadge>
              }
            >
              <div className="flex items-center gap-2 mb-2">
                <Tag size={15} className="text-[var(--primary)]" />
                <strong className="mono text-[14.5px]">{active.schema.key}</strong>
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0 mb-3">
                {active.schema.purpose}
              </p>

              <dl className="kv-dl">
                <dt>中文名称</dt>
                <dd>{active.schema.title}</dd>
                <dt>取值类型</dt>
                <dd>{active.schema.valueType}</dd>
                <dt>允许值域</dt>
                <dd className="mono text-[11.5px]">{active.schema.allowedValues}</dd>
                <dt>已覆盖主机</dt>
                <dd>
                  {active.covered} / {hosts.length} 台
                </dd>
              </dl>

              {active.missing > 0 ? (
                <div className="insight-box mt-3">
                  <strong>存在 {active.missing} 台主机缺失 `{active.schema.key}` 标签</strong>
                  <p>可点击上方「一键从业务域自动回填标签」或前往资源归属完成分批确权。</p>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#ecfdf3] border border-[#abefc6] text-[#067647] text-[12px] flex items-center gap-2 mt-3">
                  <CheckCircle2 size={15} />
                  <span>当前所有受管主机均已合规写入此标签</span>
                </div>
              )}

              <div className="flex flex-col gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => {
                    backfillHostLabels();
                    onToast(
                      `已自动补齐 ${active.schema.key} 标签`,
                      '标签已同步至 CMDB 与监控采集发现服务',
                    );
                  }}
                >
                  自动回填缺失主机
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => onView('ownership')}
                >
                  前往业务域分批归属
                </button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>CMDB 受控标签模型</strong>
              <small>所有标签键值统一服务于资产分组、分批发布编排与可观测维度切片</small>
            </div>
          </div>

          <AppTable>
            <thead>
              <tr>
                <th>标签键 (Key)</th>
                <th>业务含义</th>
                <th>约束类型</th>
                <th>允许值范围</th>
                <th>CMDB 主机覆盖</th>
                <th>治理状态</th>
              </tr>
            </thead>
            <tbody>
              {coverageStats.map((item) => (
                <tr
                  key={item.schema.key}
                  className={active?.schema.key === item.schema.key ? 'selected' : ''}
                  onClick={() => setSelectedKey(item.schema.key)}
                >
                  <td className="mono font-semibold text-[var(--primary)]">
                    {item.schema.key}
                  </td>
                  <td>
                    <strong className="block text-[13px]">{item.schema.title}</strong>
                    <small className="text-[11.5px] text-[var(--text-muted)]">
                      {item.schema.purpose}
                    </small>
                  </td>
                  <td>{item.schema.valueType}</td>
                  <td className="mono text-[12px]">{item.schema.allowedValues}</td>
                  <td className="tabular">
                    {item.covered} / {hosts.length} ({item.pct}%)
                  </td>
                  <td>
                    <StatusBadge tone={item.missing === 0 ? 'ok' : 'warn'}>
                      {item.missing === 0 ? '100% 合规' : `待补齐 ${item.missing} 台`}
                    </StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title="新增受控资产标签字段"
        subtitle="定义后可用于主机动态分组、分批部署筛选与 Prometheus 监控维度"
        submitLabel="创建标签模型"
        fields={[
          { name: 'key', label: '标签键名 (英文蛇形)', required: true, placeholder: '例如：idc_zone' },
          { name: 'title', label: '标签中文名称', required: true, placeholder: '例如：可用区机房' },
          {
            name: 'valueType',
            label: '约束类型',
            type: 'select',
            options: ['枚举约束', '业务域引用', '自动探针标签'],
            required: true,
          },
          {
            name: 'allowedValues',
            label: '允许取值枚举',
            required: true,
            defaultValue: 'cn-east-1a / cn-east-1b',
          },
          {
            name: 'purpose',
            label: '治理用途说明',
            required: true,
            defaultValue: '用于同城双活跨可用区分批灰度发布隔离',
          },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const added: LabelSchemaItem = {
            key: vals.key.trim(),
            title: vals.title.trim(),
            valueType: vals.valueType as LabelSchemaItem['valueType'],
            allowedValues: vals.allowedValues.trim(),
            requiredForProd: true,
            purpose: vals.purpose.trim(),
          };
          setSchemas((prev) => [...prev, added]);
          setSelectedKey(added.key);
          setCreateOpen(false);
          onToast(`已新增标签字段 ${added.key}`, added.title);
        }}
      />
    </PageContainer>
  );
};

export default CmdbLabelModelPage;
