import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Clock, Copy, Download, FileSpreadsheet, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { LegacyAppDrawer, LegacyAppModal, LegacyAppTable } from '../../../components';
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

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !values[f.name]?.trim());
    if (missing) {
      setError(`请填写「${missing.label}」`);
      return;
    }
    onSubmit(values);
  };

  return (
    <LegacyAppModal
      visible={visible}
      size="md"
      title={title}
      subtitle={subtitle}
      onCancel={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button
            type="submit"
            form="resource-form-modal"
            className="btn btn-primary"
          >
            {submitLabel}
          </button>
        </>
      }
    >
      <form id="resource-form-modal" onSubmit={handleConfirm} className="flex flex-col gap-3">
        {error && (
          <div className="insight-box danger m-0">
            <p className="text-[#b42318]">{error}</p>
          </div>
        )}
        {fields.map((f) => (
          <label key={f.name} className="form-field m-0">
            <span>
              {f.label}
              {f.required && <em className="text-[#d92d20] not-italic ml-1">*</em>}
            </span>
            {f.type === 'select' ? (
              <select
                value={values[f.name] ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                }
              >
                {(f.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : f.type === 'textarea' || f.type === 'code' ? (
              <textarea
                className={f.type === 'code' ? 'code' : ''}
                value={values[f.name] ?? ''}
                placeholder={f.placeholder}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                }
              />
            ) : (
              <input
                type={f.type === 'number' ? 'number' : 'text'}
                value={values[f.name] ?? ''}
                placeholder={f.placeholder}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                }
              />
            )}
          </label>
        ))}
      </form>
    </LegacyAppModal>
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

  return (
    <LegacyAppModal
      visible={visible}
      size="sm"
      onCancel={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            disabled={requireAck && !acked}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3 mb-4">
        <span
          className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${
            tone === 'danger'
              ? 'bg-[#fef3f2] text-[#d92d20] border border-[#fecdca]'
              : tone === 'info'
                ? 'bg-[var(--primary-soft)] text-[#155eef] border border-[#c7d9ff]'
                : 'bg-[#fffaeb] text-[#b54708] border border-[#fedf89]'
          }`}
        >
          {tone === 'info' ? <ShieldCheck size={19} /> : <AlertTriangle size={19} />}
        </span>
        <div>
          <h3 className="text-[16px] font-bold m-0 text-[var(--text-primary)]">{title}</h3>
          {subtitle && <p className="text-[13px] text-[var(--text-secondary)] mt-1 mb-0">{subtitle}</p>}
        </div>
      </div>

      {summaryRows.length > 0 && (
        <div className="confirm-summary mt-0 mb-3">
          {summaryRows.map((row) => (
            <div key={row.label} className="confirm-summary-row">
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
        </div>
      )}

      <div className={`insight-box m-0 ${tone === 'danger' ? 'danger' : tone === 'info' ? 'info' : ''}`}>
        <p>{warningText}</p>
      </div>

      {requireAck && (
        <label className="flex items-start gap-2.5 text-[13px] text-[var(--text-secondary)] mt-4 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acked}
            onChange={(e) => setAcked(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
          />
          <span>{ackLabel}</span>
        </label>
      )}
    </LegacyAppModal>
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
    { time: '14:20', actor: '王晨', action: '更新配置参数', detail: '将连接阈值与健康检查策略同步到生产基线', status: '成功' },
    { time: '昨天 18:45', actor: 'Administrator', action: '验证关联依赖', detail: '自动校验 CMDB 资产归属与最小权限边界', status: '通过' },
    { time: '3 天前', actor: '系统巡检', action: '基线合规扫描', detail: '全部 6 项标签及生命周期约束校验合规', status: '合规' },
  ],
  onClose,
  onEdit,
}) => (
  <LegacyAppDrawer
    visible={visible}
    title={title}
    subtitle={subtitle}
    onClose={onClose}
    footer={
      <>
        <button type="button" className="btn btn-sm" onClick={onClose}>
          关闭
        </button>
        {onEdit && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onEdit}>
            编辑配置
          </button>
        )}
      </>
    }
  >
    <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
      {mode === 'detail' ? (
        <>
          {kvList.length > 0 && (
            <div className="panel p-3.5">
              <strong className="block text-[13px] mb-2">基础属性</strong>
              <dl className="kv-dl m-0">
                {kvList.map((kv) => (
                  <React.Fragment key={kv.label}>
                    <dt>{kv.label}</dt>
                    <dd>{kv.value}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </div>
          )}

          <div className="panel p-3.5">
            <strong className="block text-[13px] mb-2.5">上下游影响对象</strong>
            <div className="flex flex-col gap-2">
              {(relations.length > 0
                ? relations
                : [
                    { name: 'payment-service', kind: '关联服务', status: '严重告警' },
                    { name: 'order-service-prod #1842', kind: '引用部署任务', status: '执行受阻' },
                    { name: '订单中心 / prod', kind: '归属业务域', status: '已绑定' },
                  ]
              ).map((rel) => (
                <div
                  key={rel.name}
                  className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-subtle)] flex items-center justify-between text-[13px]"
                >
                  <div>
                    <strong className="block text-[var(--text-primary)]">{rel.name}</strong>
                    <small className="text-[var(--text-secondary)]">{rel.kind}</small>
                  </div>
                  <StatusBadge tone={rel.status.includes('告警') || rel.status.includes('受阻') ? 'warn' : 'ok'}>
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
            <div key={idx} className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <strong className="text-[13px] text-[var(--text-primary)] flex items-center gap-1.5">
                  <Check size={14} className="text-[#16a34a]" />
                  <span>{item.action}</span>
                </strong>
                <span className="text-[12px] text-[var(--text-secondary)] flex items-center gap-1 tabular">
                  <Clock size={12} />
                  {item.time}
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] my-1">{item.detail}</p>
              <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)] mt-2 pt-2 border-t border-[var(--border-subtle)]">
                <span>操作人：{item.actor}</span>
                {item.status && <StatusBadge tone="ok">{item.status}</StatusBadge>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </LegacyAppDrawer>
);

export const DataImportModal: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  columns: string[];
  sampleRows: string[][];
  onCancel: () => void;
  onImport: (rows: string[][], mode: 'append' | 'upsert') => void;
}> = ({ visible, title, subtitle, columns, sampleRows, onCancel, onImport }) => {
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

  const activeRows = parsedRows.filter((_, idx) => !removedIndices.includes(idx));

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
    const blob = new Blob(['\ufeff' + sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}-导入模板.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <LegacyAppModal
      visible={visible}
      size="xl"
      title={`批量导入 · ${title}`}
      subtitle={subtitle ?? '支持上传 CSV / JSON 文件或直接粘贴结构化行数据，导入前可实时预览并移除异常行'}
      onCancel={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={downloadTemplate}>
            <FileSpreadsheet size={14} />
            <span>下载 CSV 模板</span>
          </button>
          <div className="flex-1" />
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={activeRows.length === 0}
            onClick={() => onImport(activeRows, mode)}
          >
            <Upload size={14} />
            <span>确认导入 ({activeRows.length} 条)</span>
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <label className="btn btn-sm cursor-pointer">
              <Upload size={14} />
              <span>选择 CSV / JSON 文件</span>
              <input
                type="file"
                accept=".csv,.json,.txt"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setRawText(sampleCsv);
                setRemovedIndices([]);
              }}
            >
              重置为示例数据
            </button>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={mode === 'append' ? 'on-blue' : ''}
              onClick={() => setMode('append')}
            >
              仅新增导入
            </button>
            <button
              type="button"
              className={mode === 'upsert' ? 'on-blue' : ''}
              onClick={() => setMode('upsert')}
            >
              同主键覆盖
            </button>
          </div>
        </div>

        <label className="form-field m-0">
          <span>CSV / JSON 导入数据内容</span>
          <textarea
            className="code min-h-[96px]"
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setRemovedIndices([]);
            }}
            placeholder={`首行可为表头：${columns.join(',')}`}
          />
        </label>

        <div>
          <div className="flex items-center justify-between mb-2">
            <strong className="text-[13px]">待导入预览表格</strong>
            <span className="text-[12px] text-[var(--text-secondary)] tabular">
              有效解析 {activeRows.length} 条
            </span>
          </div>
          <div className="panel max-h-56 overflow-y-auto">
            <LegacyAppTable>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                  <th>校验</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {parsedRows.map((row, idx) => {
                  if (removedIndices.includes(idx)) return null;
                  const valid = Boolean(row[0] && row[0] !== '—');
                  return (
                    <tr key={`${row[0]}-${idx}`}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="tabular">
                          {cell}
                        </td>
                      ))}
                      <td>
                        <StatusBadge tone={valid ? 'ok' : 'danger'}>
                          {valid ? (mode === 'upsert' ? '就绪/覆盖' : '就绪') : '缺主键'}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-[#b42318]"
                            onClick={() => setRemovedIndices((prev) => [...prev, idx])}
                          >
                            <Trash2 size={13} />
                            <span>移除</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {activeRows.length === 0 && (
                  <tr>
                    <td colSpan={columns.length + 2} className="text-center text-[var(--text-secondary)] py-6">
                      暂无可导入的解析行，请上传文件或输入 CSV / JSON 内容
                    </td>
                  </tr>
                )}
              </tbody>
            </LegacyAppTable>
          </div>
        </div>
      </div>
    </LegacyAppModal>
  );
};

export const DataExportModal: React.FC<{
  visible: boolean;
  title: string;
  columns: string[];
  filteredRows: string[][];
  allRows: string[][];
  onCancel: () => void;
  onExportDone: (summary: string) => void;
}> = ({ visible, title, columns, filteredRows, allRows, onCancel, onExportDone }) => {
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
  const activeCols = columns
    .map((col, idx) => ({ col, idx }))
    .filter((c) => selectedCols.includes(c.idx));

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
      activeCols.map((c) => `"${String(row[c.idx] ?? '').replace(/"/g, '""')}"`).join(','),
    );
    return [header, ...body].join('\n');
  }, [format, sourceRows, activeCols]);

  const handleDownload = () => {
    const mime = format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;';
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
    onExportDone(`已复制 ${sourceRows.length} 条 ${format.toUpperCase()} 导出数据`);
  };

  return (
    <LegacyAppModal
      visible={visible}
      size="xl"
      title={`导出数据 · ${title}`}
      subtitle="勾选导出字段、数据范围与文件格式，并实时预览导出表格"
      onCancel={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="btn" onClick={handleCopy} disabled={activeCols.length === 0}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? '已复制' : `复制 ${format.toUpperCase()}`}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={activeCols.length === 0 || sourceRows.length === 0}
            onClick={handleDownload}
          >
            <Download size={14} />
            <span>下载 {format.toUpperCase()} ({sourceRows.length} 条)</span>
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="segmented">
            <button
              type="button"
              className={scope === 'filtered' ? 'on-blue' : ''}
              onClick={() => setScope('filtered')}
            >
              当前筛选结果 ({filteredRows.length})
            </button>
            <button
              type="button"
              className={scope === 'all' ? 'on-blue' : ''}
              onClick={() => setScope('all')}
            >
              全部数据 ({allRows.length})
            </button>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={format === 'csv' ? 'on-blue' : ''}
              onClick={() => setFormat('csv')}
            >
              CSV 表格
            </button>
            <button
              type="button"
              className={format === 'json' ? 'on-blue' : ''}
              onClick={() => setFormat('json')}
            >
              JSON 结构化
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
          <span className="text-[12px] font-semibold text-[var(--text-secondary)] mr-1">导出列：</span>
          {columns.map((col, idx) => (
            <label key={col} className="inline-flex items-center gap-1.5 text-[13px] cursor-pointer mr-2">
              <input
                type="checkbox"
                className="w-3.5 h-3.5 accent-[var(--primary)]"
                checked={selectedCols.includes(idx)}
                onChange={() =>
                  setSelectedCols((prev) =>
                    prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx].sort((a, b) => a - b),
                  )
                }
              />
              <span>{col}</span>
            </label>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <strong className="text-[13px]">导出表格预览（前 {Math.min(sourceRows.length, 8)} 条）</strong>
            <span className="text-[12px] text-[var(--text-secondary)] tabular">
              共 {sourceRows.length} 行 × {activeCols.length} 列
            </span>
          </div>
          <div className="panel max-h-56 overflow-y-auto">
            <LegacyAppTable>
              <thead>
                <tr>
                  {activeCols.map((c) => (
                    <th key={c.col}>{c.col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sourceRows.slice(0, 8).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {activeCols.map((c) => (
                      <td key={c.idx} className="tabular">
                        {row[c.idx]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </LegacyAppTable>
          </div>
        </div>
      </div>
    </LegacyAppModal>
  );
};

