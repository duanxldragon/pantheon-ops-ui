import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Space,
  Tooltip,
  Upload,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconCheck,
  IconCheckCircle,
  IconClockCircle,
  IconCopy,
  IconDelete,
  IconDownload,
  IconDriveFile,
  IconRefresh,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppDrawer,
  AppModal,
  AppTable,
  FormModalFooter,
  TABLE_ACTION_COLUMN_WIDTH,
  TABLE_COLUMN_WIDTH,
} from '../../../components';
import StatusBadge from './StatusBadge';

export interface FormFieldDef {
  name: string;
  label: string;
  type?: 'text' | 'select' | 'textarea' | 'code' | 'number';
  placeholder?: string;
  options?: string[];
  required?: boolean;
  defaultValue?: string;
}

export const ResourceFormModal: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  submitLabel?: string;
  fields: FormFieldDef[];
  initialValues?: Record<string, string>;
  onCancel: () => void;
  onSubmit: (values: Record<string, string>) => void;
}> = ({
  visible,
  title,
  subtitle,
  submitLabel = '确认提交',
  fields,
  initialValues,
  onCancel,
  onSubmit,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const init: Record<string, string> = {};
    fields.forEach((f) => {
      init[f.name] =
        initialValues?.[f.name] ?? f.defaultValue ?? f.options?.[0] ?? '';
    });
    setValues(init);
    setError(null);
  }, [visible, fields, initialValues]);

  const handleConfirm = () => {
    const missing = fields.find((f) => f.required && !values[f.name]?.trim());
    if (missing) {
      setError(`请填写「${missing.label}」`);
      return;
    }
    onSubmit(values);
  };

  return (
    <AppModal
      visible={visible}
      size="md"
      title={title}
      onCancel={onCancel}
      footer={
        <FormModalFooter
          onCancel={onCancel}
          onSubmit={handleConfirm}
          submitText={submitLabel}
        />
      }
    >
      <div className="flex flex-col gap-3">
        {subtitle ? (
          <p className="m-0 text-body-sm text-[var(--text-secondary)]">{subtitle}</p>
        ) : null}
        {error ? <Alert type="error" showIcon content={error} /> : null}
        <Form layout="vertical">
          {fields.map((f) => (
            <Form.Item
              key={f.name}
              label={f.label}
              required={f.required}
              className="mb-3 last:mb-0"
            >
              {f.type === 'select' ? (
                <Select
                  value={values[f.name] ?? ''}
                  options={(f.options ?? []).map((opt) => ({
                    label: opt,
                    value: opt,
                  }))}
                  onChange={(val) => {
                    setError(null);
                    setValues((prev) => ({ ...prev, [f.name]: String(val ?? '') }));
                  }}
                />
              ) : f.type === 'textarea' || f.type === 'code' ? (
                <Input.TextArea
                  className={f.type === 'code' ? 'mono' : undefined}
                  autoSize={{ minRows: 3, maxRows: 7 }}
                  value={values[f.name] ?? ''}
                  placeholder={f.placeholder}
                  onChange={(val) => {
                    setError(null);
                    setValues((prev) => ({ ...prev, [f.name]: val }));
                  }}
                />
              ) : f.type === 'number' ? (
                <InputNumber
                  className="w-full"
                  value={
                    values[f.name] === undefined || values[f.name] === ''
                      ? undefined
                      : Number(values[f.name])
                  }
                  placeholder={f.placeholder}
                  onChange={(val) => {
                    setError(null);
                    setValues((prev) => ({
                      ...prev,
                      [f.name]: val === undefined ? '' : String(val),
                    }));
                  }}
                />
              ) : (
                <Input
                  value={values[f.name] ?? ''}
                  placeholder={f.placeholder}
                  onChange={(val) => {
                    setError(null);
                    setValues((prev) => ({ ...prev, [f.name]: val }));
                  }}
                />
              )}
            </Form.Item>
          ))}
        </Form>
      </div>
    </AppModal>
  );
};

export const ConfirmActionModal: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  tone?: 'warn' | 'danger' | 'info';
  summaryRows?: Array<{ label: string; value: string }>;
  warningText: string;
  requireAck?: boolean;
  ackLabel?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  visible,
  title,
  subtitle,
  tone = 'warn',
  summaryRows = [],
  warningText,
  requireAck = false,
  ackLabel = '我已核对影响范围并确认继续执行',
  confirmLabel = '确认执行',
  onCancel,
  onConfirm,
}) => {
  const [acked, setAcked] = useState(false);

  useEffect(() => {
    if (visible) setAcked(false);
  }, [visible]);

  const alertType =
    tone === 'danger' ? 'error' : tone === 'info' ? 'info' : 'warning';

  return (
    <AppModal
      visible={visible}
      size="sm"
      title={title}
      onCancel={onCancel}
      footer={
        <Space size={8}>
          <Button onClick={onCancel}>取消</Button>
          <Button
            type="primary"
            status={tone === 'danger' ? 'danger' : undefined}
            disabled={requireAck && !acked}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </Space>
      }
    >
      <div className="flex flex-col gap-3">
        {subtitle ? (
          <p className="m-0 text-body-sm text-[var(--text-secondary)]">{subtitle}</p>
        ) : null}

        {summaryRows.length > 0 ? (
          <Descriptions
            column={1}
            size="small"
            border
            data={summaryRows.map((row) => ({
              label: row.label,
              value: <span className="font-medium tabular">{row.value}</span>,
            }))}
          />
        ) : null}

        <Alert type={alertType} showIcon content={warningText} />

        {requireAck ? (
          <Checkbox
            checked={acked}
            onChange={(checked) => setAcked(Boolean(checked))}
          >
            <span className="text-body-sm text-[var(--text-secondary)]">
              {ackLabel}
            </span>
          </Checkbox>
        ) : null}
      </div>
    </AppModal>
  );
};

export interface AuditRecord {
  time: string;
  actor: string;
  action: string;
  detail: string;
  status?: string;
}

export const DetailAuditDrawer: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  mode: 'detail' | 'audit';
  kvList?: Array<{ label: string; value: string }>;
  relations?: Array<{ name: string; kind: string; status: string }>;
  audits?: AuditRecord[];
  onClose: () => void;
  onEdit?: () => void;
}> = ({
  visible,
  title,
  subtitle,
  mode,
  kvList = [],
  relations = [],
  audits = [
    {
      time: '14:20',
      actor: '王晨',
      action: '更新配置参数',
      detail: '将连接阈值与健康检查策略同步到生产基线',
      status: '成功',
    },
    {
      time: '昨天 18:45',
      actor: 'Administrator',
      action: '验证关联依赖',
      detail: '自动校验 CMDB 资产归属与最小权限边界',
      status: '通过',
    },
    {
      time: '3 天前',
      actor: '系统巡检',
      action: '基线合规扫描',
      detail: '全部 6 项标签及生命周期约束校验合规',
      status: '合规',
    },
  ],
  onClose,
  onEdit,
}) => {
  const effectiveRelations =
    relations.length > 0
      ? relations
      : [
          { name: 'payment-service', kind: '关联服务', status: '严重告警' },
          {
            name: 'order-service-prod #1842',
            kind: '引用部署任务',
            status: '执行受阻',
          },
          { name: '订单中心 / prod', kind: '归属业务域', status: '已绑定' },
        ];

  return (
    <AppDrawer
      visible={visible}
      size="md"
      title={title}
      onCancel={onClose}
      footer={
        <Space size={8}>
          <Button onClick={onClose}>关闭</Button>
          {onEdit ? (
            <Button type="primary" onClick={onEdit}>
              编辑配置
            </Button>
          ) : null}
        </Space>
      }
    >
      <div className="flex flex-col gap-4">
        {subtitle ? (
          <p className="m-0 text-body-sm text-[var(--text-secondary)]">{subtitle}</p>
        ) : null}

        {mode === 'detail' ? (
          <>
            {kvList.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="text-body-sm font-medium text-[var(--text-primary)]">
                  基础属性
                </span>
                <Descriptions
                  column={1}
                  size="small"
                  border
                  data={kvList.map((kv) => ({
                    label: kv.label,
                    value: <span className="tabular">{kv.value}</span>,
                  }))}
                />
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <span className="text-body-sm font-medium text-[var(--text-primary)]">
                上下游影响对象
              </span>
              <div className="flex flex-col gap-2">
                {effectiveRelations.map((rel) => (
                  <div
                    key={rel.name}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-body-sm font-medium text-[var(--text-primary)] truncate">
                        {rel.name}
                      </div>
                      <div className="text-caption text-[var(--text-secondary)]">
                        {rel.kind}
                      </div>
                    </div>
                    <StatusBadge
                      tone={
                        rel.status.includes('告警') || rel.status.includes('受阻')
                          ? 'warn'
                          : 'ok'
                      }
                    >
                      {rel.status}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            {audits.map((item, idx) => (
              <div
                key={`${item.time}-${idx}`}
                className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-bg)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="inline-flex items-center gap-1.5 text-body-sm font-medium text-[var(--text-primary)]">
                    <IconCheckCircle className="text-[var(--color-success)]" />
                    <span>{item.action}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-caption text-[var(--text-secondary)] tabular">
                    <IconClockCircle />
                    <span>{item.time}</span>
                  </span>
                </div>
                <p className="my-1 text-body-sm text-[var(--text-secondary)]">
                  {item.detail}
                </p>
                <div className="mt-2 pt-2 border-t border-[var(--panel-border)] flex items-center justify-between text-caption text-[var(--text-secondary)]">
                  <span>操作人：{item.actor}</span>
                  {item.status ? (
                    <StatusBadge tone="ok">{item.status}</StatusBadge>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppDrawer>
  );
};

interface ImportPreviewRow {
  rowKey: string;
  sourceIdx: number;
  cells: string[];
  valid: boolean;
}

export const DataImportModal: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  columns: string[];
  sampleRows: string[][];
  onCancel: () => void;
  onImport: (rows: string[][], mode: 'append' | 'upsert') => void;
}> = ({
  visible,
  title,
  subtitle,
  columns,
  sampleRows,
  onCancel,
  onImport,
}) => {
  const sampleCsv = useMemo(
    () => [columns.join(','), ...sampleRows.map((r) => r.join(','))].join('\n'),
    [columns, sampleRows],
  );

  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<'append' | 'upsert'>('append');
  const [removedIndices, setRemovedIndices] = useState<number[]>([]);

  useEffect(() => {
    if (visible) {
      setRawText(sampleCsv);
      setRemovedIndices([]);
      setMode('append');
    }
  }, [visible, sampleCsv]);

  const parsedRows = useMemo(() => {
    const trimmed = rawText.trim();
    if (!trimmed) return [] as string[][];
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const json = JSON.parse(trimmed);
        const arr = Array.isArray(json) ? json : [json];
        return arr.map((item) =>
          columns.map((col, idx) => {
            if (Array.isArray(item)) return String(item[idx] ?? '—');
            if (item && typeof item === 'object') {
              const rec = item as Record<string, unknown>;
              return String(rec[col] ?? Object.values(rec)[idx] ?? '—');
            }
            return '—';
          }),
        );
      } catch {
        return [] as string[][];
      }
    }
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const dataLines =
      lines.length > 0 && lines[0].split(',')[0].trim() === columns[0]
        ? lines.slice(1)
        : lines;
    return dataLines.map((line) => {
      const cells = line.split(',').map((c) => c.trim());
      return columns.map((_, idx) => cells[idx] || '—');
    });
  }, [rawText, columns]);

  const previewRows = useMemo<ImportPreviewRow[]>(
    () =>
      parsedRows
        .map((cells, idx) => ({
          rowKey: `${cells[0] ?? 'row'}-${idx}`,
          sourceIdx: idx,
          cells,
          valid: Boolean(cells[0] && cells[0] !== '—'),
        }))
        .filter((item) => !removedIndices.includes(item.sourceIdx)),
    [parsedRows, removedIndices],
  );

  const activeRows = useMemo(
    () => previewRows.map((item) => item.cells),
    [previewRows],
  );

  const readUploadedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
        setRemovedIndices([]);
      }
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const blob = new Blob(['\ufeff' + sampleCsv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}-导入模板.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tableColumns = useMemo<ColumnProps<ImportPreviewRow>[]>(
    () => [
      ...columns.map((col, cIdx) => ({
        title: col,
        key: `col-${cIdx}`,
        width: TABLE_COLUMN_WIDTH.md,
        ellipsis: true,
        render: (_: unknown, row: ImportPreviewRow) => {
          const text = row.cells[cIdx] ?? '—';
          return (
            <Tooltip content={text}>
              <span className="tabular">{text}</span>
            </Tooltip>
          );
        },
      })),
      {
        title: '校验',
        key: 'validation',
        width: 112,
        render: (_: unknown, row: ImportPreviewRow) => (
          <StatusBadge tone={row.valid ? 'ok' : 'danger'}>
            {row.valid ? (mode === 'upsert' ? '就绪/覆盖' : '就绪') : '缺主键'}
          </StatusBadge>
        ),
      },
      {
        title: '操作',
        key: 'actions',
        width: TABLE_ACTION_COLUMN_WIDTH.single,
        fixed: 'right',
        render: (_: unknown, row: ImportPreviewRow) => (
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={() => setRemovedIndices((prev) => [...prev, row.sourceIdx])}
          >
            移除
          </Button>
        ),
      },
    ],
    [columns, mode],
  );

  return (
    <AppModal
      visible={visible}
      size="xl"
      title={`批量导入 · ${title}`}
      onCancel={onCancel}
      footer={
        <div className="flex items-center justify-between gap-2 w-full flex-wrap">
          <Button icon={<IconDriveFile />} onClick={downloadTemplate}>
            下载 CSV 模板
          </Button>
          <Space size={8}>
            <Button onClick={onCancel}>取消</Button>
            <Button
              type="primary"
              icon={<IconUpload />}
              disabled={activeRows.length === 0}
              onClick={() => onImport(activeRows, mode)}
            >
              确认导入 ({activeRows.length} 条)
            </Button>
          </Space>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-body-sm text-[var(--text-secondary)]">
          {subtitle ??
            '支持上传 CSV / JSON 文件或直接粘贴结构化行数据，导入前可实时预览并移除异常行'}
        </p>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Space size={8} wrap>
            <Upload
              accept=".csv,.json,.txt"
              showUploadList={false}
              autoUpload={false}
              beforeUpload={(file) => {
                readUploadedFile(file);
                return false;
              }}
            >
              <Button size="small" icon={<IconUpload />}>
                选择 CSV / JSON 文件
              </Button>
            </Upload>
            <Button
              size="small"
              icon={<IconRefresh />}
              onClick={() => {
                setRawText(sampleCsv);
                setRemovedIndices([]);
              }}
            >
              重置为示例数据
            </Button>
          </Space>
          <Radio.Group
            type="button"
            size="small"
            value={mode}
            onChange={(val) => setMode(val as 'append' | 'upsert')}
            options={[
              { label: '仅新增导入', value: 'append' },
              { label: '同主键覆盖', value: 'upsert' },
            ]}
          />
        </div>

        <Form layout="vertical">
          <Form.Item label="CSV / JSON 导入数据内容" className="mb-0">
            <Input.TextArea
              className="mono"
              autoSize={{ minRows: 4, maxRows: 7 }}
              value={rawText}
              onChange={(val) => {
                setRawText(val);
                setRemovedIndices([]);
              }}
              placeholder={`首行可为表头：${columns.join(',')}`}
            />
          </Form.Item>
        </Form>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-body-sm font-medium text-[var(--text-primary)]">
              待导入预览表格
            </span>
            <span className="text-caption text-[var(--text-secondary)] tabular">
              有效解析 {activeRows.length} 条
            </span>
          </div>
          <AppTable<ImportPreviewRow>
            rowKey="rowKey"
            data={previewRows}
            columns={tableColumns}
            pagination={false}
            scroll={{ x: 'max-content', y: 224 }}
            emptyText="暂无可导入的解析行，请上传文件或输入 CSV / JSON 内容"
          />
        </div>
      </div>
    </AppModal>
  );
};

interface ExportPreviewRow {
  rowKey: string;
  cells: string[];
}

export const DataExportModal: React.FC<{
  visible: boolean;
  title: string;
  columns: string[];
  filteredRows: string[][];
  allRows: string[][];
  onCancel: () => void;
  onExportDone: (summary: string) => void;
}> = ({
  visible,
  title,
  columns,
  filteredRows,
  allRows,
  onCancel,
  onExportDone,
}) => {
  const [scope, setScope] = useState<'filtered' | 'all'>('filtered');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [selectedCols, setSelectedCols] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelectedCols(columns.map((_, idx) => idx));
      setScope('filtered');
      setFormat('csv');
      setCopied(false);
    }
  }, [visible, columns]);

  const sourceRows = scope === 'filtered' ? filteredRows : allRows;
  const activeCols = useMemo(
    () =>
      columns
        .map((col, idx) => ({ col, idx }))
        .filter((c) => selectedCols.includes(c.idx)),
    [columns, selectedCols],
  );

  const exportText = useMemo(() => {
    if (format === 'json') {
      const objects = sourceRows.map((row) => {
        const obj: Record<string, string> = {};
        activeCols.forEach(({ col, idx }) => {
          obj[col] = row[idx] ?? '';
        });
        return obj;
      });
      return JSON.stringify(objects, null, 2);
    }
    const header = activeCols.map((c) => c.col).join(',');
    const body = sourceRows.map((row) =>
      activeCols
        .map((c) => `"${String(row[c.idx] ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    return [header, ...body].join('\n');
  }, [format, sourceRows, activeCols]);

  const handleDownload = () => {
    const mime =
      format === 'csv'
        ? 'text/csv;charset=utf-8;'
        : 'application/json;charset=utf-8;';
    const prefix = format === 'csv' ? '\ufeff' : '';
    const blob = new Blob([prefix + exportText], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}-导出.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    onExportDone(`已导出 ${sourceRows.length} 条记录 (${format.toUpperCase()})`);
    onCancel();
  };

  const handleCopy = () => {
    void navigator.clipboard?.writeText(exportText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
    onExportDone(
      `已复制 ${sourceRows.length} 条 ${format.toUpperCase()} 导出数据`,
    );
  };

  const previewData = useMemo<ExportPreviewRow[]>(
    () =>
      sourceRows.slice(0, 8).map((cells, idx) => ({
        rowKey: `${cells[0] ?? 'export'}-${idx}`,
        cells,
      })),
    [sourceRows],
  );

  const previewColumns = useMemo<ColumnProps<ExportPreviewRow>[]>(
    () =>
      activeCols.map((c) => ({
        title: c.col,
        key: `export-col-${c.idx}`,
        width: TABLE_COLUMN_WIDTH.md,
        ellipsis: true,
        render: (_: unknown, row: ExportPreviewRow) => {
          const text = row.cells[c.idx] ?? '';
          return (
            <Tooltip content={text}>
              <span className="tabular">{text}</span>
            </Tooltip>
          );
        },
      })),
    [activeCols],
  );

  return (
    <AppModal
      visible={visible}
      size="xl"
      title={`导出数据 · ${title}`}
      onCancel={onCancel}
      footer={
        <Space size={8}>
          <Button onClick={onCancel}>取消</Button>
          <Button
            icon={copied ? <IconCheck /> : <IconCopy />}
            disabled={activeCols.length === 0}
            onClick={handleCopy}
          >
            {copied ? '已复制' : `复制 ${format.toUpperCase()}`}
          </Button>
          <Button
            type="primary"
            icon={<IconDownload />}
            disabled={activeCols.length === 0 || sourceRows.length === 0}
            onClick={handleDownload}
          >
            下载 {format.toUpperCase()} ({sourceRows.length} 条)
          </Button>
        </Space>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="m-0 text-body-sm text-[var(--text-secondary)]">
          勾选导出字段、数据范围与文件格式，并实时预览导出表格
        </p>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Radio.Group
            type="button"
            size="small"
            value={scope}
            onChange={(val) => setScope(val as 'filtered' | 'all')}
            options={[
              {
                label: `当前筛选结果 (${filteredRows.length})`,
                value: 'filtered',
              },
              { label: `全部数据 (${allRows.length})`, value: 'all' },
            ]}
          />
          <Radio.Group
            type="button"
            size="small"
            value={format}
            onChange={(val) => setFormat(val as 'csv' | 'json')}
            options={[
              { label: 'CSV 表格', value: 'csv' },
              { label: 'JSON 结构化', value: 'json' },
            ]}
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] px-3 py-2.5">
          <span className="text-caption font-medium text-[var(--text-secondary)]">
            导出列：
          </span>
          {columns.map((col, idx) => (
            <Checkbox
              key={col}
              checked={selectedCols.includes(idx)}
              onChange={(checked) =>
                setSelectedCols((prev) =>
                  checked
                    ? Array.from(new Set([...prev, idx])).sort((a, b) => a - b)
                    : prev.filter((x) => x !== idx),
                )
              }
            >
              <span className="text-body-sm">{col}</span>
            </Checkbox>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-body-sm font-medium text-[var(--text-primary)]">
              导出表格预览（前 {Math.min(sourceRows.length, 8)} 条）
            </span>
            <span className="text-caption text-[var(--text-secondary)] tabular">
              共 {sourceRows.length} 行 × {activeCols.length} 列
            </span>
          </div>
          <AppTable<ExportPreviewRow>
            rowKey="rowKey"
            data={activeCols.length > 0 ? previewData : []}
            columns={previewColumns}
            pagination={false}
            scroll={{ x: 'max-content', y: 224 }}
            emptyText="请至少勾选一个导出字段"
          />
        </div>
      </div>
    </AppModal>
  );
};
