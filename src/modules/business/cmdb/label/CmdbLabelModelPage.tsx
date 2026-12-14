import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconTag,
} from '@arco-design/web-react/icon';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '@pantheon/base-ui';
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
  valueMode: '枚举约束 (enum)' | '系统字典 (dict)' | '自由输入 (free)';
  allowedValues: string;
  required: boolean;
  purpose: string;
}

interface LabelCoverageRow {
  key: string;
  schema: LabelSchemaItem;
  covered: number;
  missing: number;
  pct: number;
}

const INITIAL_SCHEMAS: LabelSchemaItem[] = [
  {
    key: 'env',
    title: '环境分类标识',
    valueMode: '枚举约束 (enum)',
    allowedValues: 'prod / staging / test / dev / common',
    required: true,
    purpose: '统一环境标签键名与取值，避免 prod / production 等同义词漂移影响动态分组',
  },
  {
    key: 'os_family',
    title: '操作系统发行版族',
    valueMode: '枚举约束 (enum)',
    allowedValues: 'rocky-9 / ubuntu-24 / debian-12 / almalinux-9',
    required: true,
    purpose: '由一次性 SSH 探测或手工录入写入，支撑按内核与发行版动态筛选主机集合',
  },
  {
    key: 'role',
    title: '基础设施节点角色',
    valueMode: '枚举约束 (enum)',
    allowedValues: 'gateway / api / worker / cache / db / compute',
    required: false,
    purpose: '描述主机技术栈分层角色，与具体上层业务域解耦',
  },
  {
    key: 'zone',
    title: '机房 / 可用区位置',
    valueMode: '系统字典 (dict)',
    allowedValues: 'sh-az1 / sh-az2 / bj-idc1',
    required: false,
    purpose: '标识物理机房或云可用区拓扑位置，供跨机房容灾清点使用',
  },
  {
    key: 'arch',
    title: 'CPU 架构',
    valueMode: '枚举约束 (enum)',
    allowedValues: 'amd64 / arm64',
    required: false,
    purpose: '标识指令集架构，供下游软件包或二进制分发按需读取校验',
  },
];

const CmdbLabelModelPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const { hosts, updateHost } = useOpsWorkflow();
  const [schemas, setSchemas] = useState<LabelSchemaItem[]>(INITIAL_SCHEMAS);
  const [selectedKey, setSelectedKey] = useState<string>('env');
  const [createOpen, setCreateOpen] = useState(false);
  const [editSchema, setEditSchema] = useState<LabelSchemaItem | null>(null);

  const coverageStats = useMemo<LabelCoverageRow[]>(() => {
    return schemas.map((s) => {
      const covered = hosts.filter((h) => Boolean(h.labels?.[s.key])).length;
      const pct = Math.round((covered / Math.max(1, hosts.length)) * 100);
      return {
        key: s.key,
        schema: s,
        covered,
        missing: Math.max(0, hosts.length - covered),
        pct,
      };
    });
  }, [schemas, hosts]);

  const active =
    coverageStats.find((c) => c.schema.key === selectedKey) ?? coverageStats[0];

  const requiredStats = coverageStats.filter((c) => c.schema.required);
  const requiredCompliance = Math.round(
    requiredStats.reduce((acc, c) => acc + c.pct, 0) /
      Math.max(1, requiredStats.length),
  );

  const handleAutoNormalizeOsArch = () => {
    hosts.forEach((h) => {
      const nextOs = h.os.toLowerCase().includes('ubuntu')
        ? 'ubuntu-24'
        : h.os.toLowerCase().includes('debian')
          ? 'debian-12'
          : 'rocky-9';
      updateHost(h.ip, {
        labels: {
          ...(h.labels ?? {}),
          os_family: h.labels?.os_family || nextOs,
          arch: h.labels?.arch || 'amd64',
        },
      });
    });
    onToast(
      '已按硬件事实补齐基础标签',
      `已根据主机 OS 与 CPU 架构自动标准化 ${hosts.length} 台主机的 os_family 与 arch 标签`,
    );
  };

  const columns: ColumnProps<LabelCoverageRow>[] = [
    {
      title: '标签键 (Key)',
      dataIndex: 'key',
      width: 128,
      ellipsis: true,
      render: (_: unknown, item) => (
        <Tooltip content={item.schema.key}>
          <span className="block truncate mono font-medium text-[var(--brand-primary)]">
            {item.schema.key}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '属性说明',
      dataIndex: 'title',
      width: 280,
      ellipsis: true,
      render: (_: unknown, item) => (
        <Tooltip content={`${item.schema.title}：${item.schema.purpose}`}>
          <div className="min-w-0">
            <div className="font-medium text-[var(--text-primary)] truncate">
              {item.schema.title}
            </div>
            <div className="text-caption text-[var(--text-tertiary)] truncate">
              {item.schema.purpose}
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      title: '取值模式',
      dataIndex: 'valueMode',
      width: 148,
      ellipsis: true,
      render: (_: unknown, item) => (
        <span className="whitespace-nowrap text-body-sm text-[var(--text-primary)]">
          {item.schema.valueMode}
        </span>
      ),
    },
    {
      title: '候选值范围',
      dataIndex: 'allowedValues',
      width: 240,
      ellipsis: true,
      render: (_: unknown, item) => (
        <Tooltip content={item.schema.allowedValues}>
          <span className="block truncate mono text-caption text-[var(--text-secondary)]">
            {item.schema.allowedValues}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '必填约束',
      dataIndex: 'required',
      width: 100,
      render: (_: unknown, item) => (
        <StatusBadge tone={item.schema.required ? 'run' : 'idle'}>
          {item.schema.required ? '必填' : '选填'}
        </StatusBadge>
      ),
    },
    {
      title: '当前覆盖主机',
      dataIndex: 'covered',
      width: 148,
      render: (_: unknown, item) => (
        <span className="whitespace-nowrap tabular text-body-sm">
          {item.covered} / {hosts.length} ({item.pct}%)
        </span>
      ),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: TABLE_ACTION_COLUMN_WIDTH.compact,
      fixed: 'right',
      render: (_: unknown, item) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={(e) => {
              e.stopPropagation();
              setEditSchema({ ...item.schema });
            }}
          >
            编辑
          </Button>
          {!item.schema.required && (
            <Button
              type="text"
              size="mini"
              status="danger"
              icon={<IconDelete />}
              onClick={(e) => {
                e.stopPropagation();
                setSchemas((prev) => prev.filter((s) => s.key !== item.schema.key));
                onToast('已删除标签规范', item.schema.key);
              }}
            >
              删除
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 标签模型"
        title="标签规范治理 (LabelSchema)"
        description="统一约束主机键值对标签的键名与候选值域，避免语义漂移；标签仅描述客观资源属性，不耦合业务域或发布流程"
        extra={
          <Space size={8} wrap>
            <Button icon={<IconRefresh />} onClick={handleAutoNormalizeOsArch}>
              从主机硬件事实同步基础标签
            </Button>
            <Button type="primary" icon={<IconPlus />} onClick={() => setCreateOpen(true)}>
              新增标签规范
            </Button>
          </Space>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '已定义标签键 (LabelSchema)',
            value: `${schemas.length} 项`,
            note: `必填规范 ${requiredStats.length} 项 · 选填规范 ${schemas.length - requiredStats.length} 项`,
          },
          {
            label: '必填标签合规率',
            value: `${requiredCompliance}%`,
            note: `受管主机 ${hosts.length} 台`,
            tone: requiredCompliance >= 95 ? 'ok' : 'warn',
          },
          {
            label: '存储模型',
            value: 'Host JSON 键值',
            note: '标签附属于主机事实，动态分组按表达式实时求值',
            tone: 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title="标签规范详情"
              extra={
                <StatusBadge
                  tone={!active.schema.required || active.missing === 0 ? 'ok' : 'warn'}
                >
                  覆盖 {active.pct}%
                </StatusBadge>
              }
            >
              <div className="flex items-center gap-2">
                <IconTag className="text-[var(--brand-primary)]" />
                <strong className="mono text-body font-semibold text-[var(--text-primary)]">
                  {active.schema.key}
                </strong>
              </div>
              <p className="text-body-sm text-[var(--text-secondary)] m-0">
                {active.schema.purpose}
              </p>

              <dl className="kv-dl m-0">
                <dt>规范名称</dt>
                <dd>{active.schema.title}</dd>
                <dt>取值模式</dt>
                <dd>{active.schema.valueMode}</dd>
                <dt>是否必填</dt>
                <dd>{active.schema.required ? '必填' : '选填（按需打标）'}</dd>
                <dt>候选值清单</dt>
                <dd className="mono text-caption">{active.schema.allowedValues}</dd>
                <dt>主机覆盖数</dt>
                <dd className="tabular">
                  {active.covered} / {hosts.length} 台
                </dd>
              </dl>

              {active.missing === 0 ? (
                <Alert
                  type="success"
                  showIcon
                  content={`全部主机均已设置 \`${active.schema.key}\` 标签`}
                />
              ) : (
                <Alert
                  type={active.schema.required ? 'warning' : 'info'}
                  showIcon
                  content={
                    <span>
                      当前有 <strong className="tabular">{active.missing}</strong> 台主机未设置 `
                      {active.schema.key}` 标签
                      {active.schema.required
                        ? '（建议在主机台账编辑补齐）'
                        : '（选填属性，不影响主机独立纳管）'}
                      。
                    </span>
                  }
                />
              )}
            </SideRailPanel>
          ) : undefined
        }
      >
        <Card className="page-panel">
          <AppTable<LabelCoverageRow>
            rowKey="key"
            columns={columns}
            data={coverageStats}
            emptyText="暂无标签规范"
            scroll={{ x: 'max-content' }}
            pagination={false}
            rowClassName={(item) =>
              active?.schema.key === item.schema.key ? 'arco-table-tr-hover' : ''
            }
            onRow={(item) => ({
              onClick: () => setSelectedKey(item.schema.key),
              style: { cursor: 'pointer' },
            })}
          />
        </Card>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title="新增 CMDB 标签规范 (LabelSchema)"
        subtitle="定义标准化标签键名与候选值域，供主机打标与资产动态分组条件使用"
        submitLabel="保存标签规范"
        fields={[
          { name: 'key', label: '标签键名 (英文蛇形)', required: true, placeholder: '例如：rack_slot' },
          { name: 'title', label: '标签中文名称', required: true, placeholder: '例如：机柜位编号' },
          {
            name: 'valueMode',
            label: '取值模式',
            type: 'select',
            options: ['枚举约束 (enum)', '系统字典 (dict)', '自由输入 (free)'],
            required: true,
          },
          {
            name: 'allowedValues',
            label: '候选值清单（自由输入模式可填格式示例）',
            required: true,
            defaultValue: 'R01 / R02 / R03',
          },
          {
            name: 'purpose',
            label: '属性用途说明',
            required: true,
            defaultValue: '记录物理机或宿主机所在机柜位置',
          },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const added: LabelSchemaItem = {
            key: vals.key.trim(),
            title: vals.title.trim(),
            valueMode: vals.valueMode as LabelSchemaItem['valueMode'],
            allowedValues: vals.allowedValues.trim(),
            required: false,
            purpose: vals.purpose.trim(),
          };
          setSchemas((prev) => [...prev, added]);
          setSelectedKey(added.key);
          setCreateOpen(false);
          onToast(`已新增标签规范 ${added.key}`, added.title);
        }}
      />

      <ResourceFormModal
        visible={editSchema !== null}
        title={editSchema ? `编辑标签规范 · ${editSchema.key}` : ''}
        subtitle="调整标签属性名称、候选值范围与用途说明"
        submitLabel="保存修改"
        initialValues={
          editSchema
            ? {
                title: editSchema.title,
                valueMode: editSchema.valueMode,
                allowedValues: editSchema.allowedValues,
                purpose: editSchema.purpose,
              }
            : undefined
        }
        fields={[
          { name: 'title', label: '标签中文名称', required: true },
          {
            name: 'valueMode',
            label: '取值模式',
            type: 'select',
            options: ['枚举约束 (enum)', '系统字典 (dict)', '自由输入 (free)'],
            required: true,
          },
          { name: 'allowedValues', label: '候选值清单', required: true },
          { name: 'purpose', label: '属性用途说明', required: true },
        ]}
        onCancel={() => setEditSchema(null)}
        onSubmit={(vals) => {
          if (!editSchema) return;
          setSchemas((prev) =>
            prev.map((s) =>
              s.key === editSchema.key
                ? {
                    ...s,
                    title: vals.title.trim(),
                    valueMode: vals.valueMode as LabelSchemaItem['valueMode'],
                    allowedValues: vals.allowedValues.trim(),
                    purpose: vals.purpose.trim(),
                  }
                : s,
            ),
          );
          onToast('标签规范已更新', editSchema.key);
          setEditSchema(null);
        }}
      />
    </PageContainer>
  );
};

export default CmdbLabelModelPage;
