import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, FileText, Upload } from 'lucide-react';
import {
  AppPagination,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../components';
import { catalogConfigs, type CatalogView } from '../../../core/router/modules';
import type { Tone } from '../../../core/router/types';
import BusinessPageHeader from './BusinessPageHeader';
import MetricCardGrid from './MetricCardGrid';
import {
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  DetailAuditDrawer,
  ResourceFormModal,
  type FormFieldDef,
} from './OperationDialogs';
import StatusBadge from './StatusBadge';

function statusToneOf(text: string): Tone {
  if (
    text.includes('健康') ||
    text.includes('可用') ||
    text.includes('生效') ||
    text.includes('合规')
  ) {
    return 'ok';
  }
  if (
    text.includes('失败') ||
    text.includes('异常') ||
    text.includes('严重') ||
    text.includes('过期')
  ) {
    return 'danger';
  }
  return 'warn';
}

export const CatalogResourcePage: React.FC<{
  kind: CatalogView;
  onToast: (title: string, desc: string) => void;
}> = ({ kind, onToast }) => {
  const c = catalogConfigs[kind];
  const [rows, setRows] = useState<string[][]>(c.rows);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedRow, setSelectedRow] = useState<string>(c.rows[0]?.[0] ?? '');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<string[] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);
  const [drawerMode, setDrawerMode] = useState<'detail' | 'audit' | null>(null);

  useEffect(() => {
    setRows(c.rows);
    setQuery('');
    setStatusFilter('全部');
    setSelectedRow(c.rows[0]?.[0] ?? '');
    setPage(1);
    setCreateOpen(false);
    setImportOpen(false);
    setExportOpen(false);
    setEditTarget(null);
    setDeleteTarget(null);
    setDrawerMode(null);
  }, [kind, c.rows]);

  const statusOptions = useMemo(() => {
    const uniq = Array.from(new Set(rows.map((r) => r[r.length - 1])));
    return ['全部', ...uniq];
  }, [rows]);

  const formFields = useMemo<FormFieldDef[]>(() => {
    const uniqStatuses = Array.from(new Set(c.rows.map((r) => r[r.length - 1])));
    const statusChoices = uniqStatuses.length > 0 ? uniqStatuses : ['健康', '待检查', '异常'];
    return c.columns.map((col, idx) => {
      if (idx === c.columns.length - 1) {
        return {
          name: `col_${idx}`,
          label: col,
          type: 'select',
          options: statusChoices,
          required: true,
        };
      }
      return {
        name: `col_${idx}`,
        label: col,
        type: 'text',
        required: idx === 0,
        placeholder: `请输入${col}`,
      };
    });
  }, [c.columns, c.rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery =
        !q || row.some((cell) => cell.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === '全部' || row[row.length - 1] === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [rows, query, statusFilter]);

  const activeRow =
    filteredRows.find((r) => r[0] === selectedRow) ?? filteredRows[0] ?? rows[0];

  const handleCreate = (values: Record<string, string>) => {
    const nextRow = c.columns.map((_, idx) => values[`col_${idx}`]?.trim() || '—');
    setRows((prev) => [nextRow, ...prev]);
    setSelectedRow(nextRow[0]);
    setCreateOpen(false);
    onToast(`已完成「${c.action}」`, `已登记 ${nextRow[0]} 至${c.title}`);
  };

  const handleEdit = (values: Record<string, string>) => {
    if (!editTarget) return;
    const updated = c.columns.map((_, idx) => values[`col_${idx}`]?.trim() || editTarget[idx]);
    setRows((prev) => prev.map((r) => (r[0] === editTarget[0] ? updated : r)));
    setSelectedRow(updated[0]);
    setEditTarget(null);
    onToast(`已更新 ${updated[0]}`, `${c.title}配置变更已保存并写入审计`);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const removedName = deleteTarget[0];
    setRows((prev) => prev.filter((r) => r[0] !== removedName));
    setDeleteTarget(null);
    onToast(`已移除 ${removedName}`, `该条${c.title}记录已归档`);
  };

  const handleImport = (importedRows: string[][], mode: 'append' | 'upsert') => {
    setRows((prev) => {
      if (mode === 'upsert') {
        const next = [...prev];
        importedRows.forEach((row) => {
          const idx = next.findIndex((r) => r[0] === row[0]);
          if (idx >= 0) next[idx] = row;
          else next.unshift(row);
        });
        return next;
      }
      return [...importedRows, ...prev];
    });
    if (importedRows[0]?.[0]) setSelectedRow(importedRows[0][0]);
    setImportOpen(false);
    onToast(`已导入 ${importedRows.length} 条记录`, `${c.title} · 模式：${mode === 'upsert' ? '同主键覆盖' : '新增追加'}`);
  };

  const editInitialValues = useMemo(() => {
    if (!editTarget) return undefined;
    const out: Record<string, string> = {};
    c.columns.forEach((_, idx) => {
      out[`col_${idx}`] = editTarget[idx] ?? '';
    });
    return out;
  }, [editTarget, c.columns]);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={c.eyebrow}
        title={c.title}
        description={c.desc}
        action={c.action}
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, c.title)}
      />

      <MetricCardGrid items={c.stats} />

      <PageSplitLayout
        rightRail={
          <SideRailPanel
            title={c.insight.heading}
            extra={<span className="text-[12px] text-[#667085] font-normal">{activeRow?.[0]}</span>}
          >
            <div className={`insight-box ${c.insight.tone || ''}`}>
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle size={15} className="shrink-0" />
                <strong>{c.insight.title}</strong>
              </div>
              <p>{c.insight.body}</p>
            </div>

            {activeRow && (
              <dl className="kv-dl">
                {c.columns.map((col, idx) => (
                  <React.Fragment key={col}>
                    <dt>{col}</dt>
                    <dd className="tabular">{activeRow[idx]}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}

            <div className="flex flex-col gap-2 mt-4">
              <button
                type="button"
                className="btn btn-primary btn-wide"
                disabled={!activeRow}
                onClick={() => setDrawerMode('detail')}
              >
                查看详情与影响
              </button>
              <button
                type="button"
                className="btn btn-wide"
                disabled={!activeRow}
                onClick={() => setDrawerMode('audit')}
              >
                打开审计记录
              </button>
            </div>

            <div className="mt-4 p-3 rounded-lg bg-[#f8fafc] border border-[#e6ebf2]">
              <strong className="block text-[12.5px] mb-1">治理建议</strong>
              <p className="text-[12px] text-[#667085] m-0 leading-relaxed">
                所有修改均提供变更预览，并在保存后记录操作人与影响对象。
              </p>
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={(val) => {
              setQuery(val);
              setPage(1);
            }}
            filterOptions={statusOptions}
            filterValue={statusFilter}
            onFilterChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部');
            }}
            extra={
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setExportOpen(true)}
                >
                  <Download size={13} />
                  <span>导出</span>
                </button>
              </>
            }
          />

          {filteredRows.length === 0 ? (
            <PageEmpty
              title={`未找到匹配的${c.title}记录`}
              description="尝试调整关键词或清除状态筛选条件"
              action={
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('全部');
                  }}
                >
                  重置筛选
                </button>
              }
            />
          ) : (
            <AppTable>
              <thead>
                <tr>
                  {c.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                  <th className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr
                    key={row[0]}
                    className={activeRow?.[0] === row[0] ? 'selected' : ''}
                    onClick={() => setSelectedRow(row[0])}
                  >
                    {row.map((cell, idx) => (
                      <td key={`${row[0]}-${idx}`} className="tabular">
                        {idx === 0 ? (
                          <div className="cell-primary">
                            <span className="record-badge-icon">
                              <FileText size={14} />
                            </span>
                            <span>{cell}</span>
                          </div>
                        ) : idx === row.length - 1 ? (
                          <StatusBadge tone={statusToneOf(cell)}>{cell}</StatusBadge>
                        ) : (
                          cell
                        )}
                      </td>
                    ))}
                    <td className="text-right">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRow(row[0]);
                            setDrawerMode('detail');
                          }}
                        >
                          详情
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRow(row[0]);
                            setEditTarget(row);
                          }}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[#b42318]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRow(row[0]);
                            setDeleteTarget(row);
                          }}
                        >
                          移除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          )}

          <AppPagination
            total={filteredRows.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </section>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title={c.action}
        subtitle={`${c.title} · 填写对象属性并自动接入基线治理`}
        submitLabel={c.action}
        fields={formFields}
        onCancel={() => setCreateOpen(false)}
        onSubmit={handleCreate}
      />

      <ResourceFormModal
        visible={!!editTarget}
        title={`编辑 ${editTarget?.[0] ?? ''}`}
        subtitle={`${c.title} · 更新字段后将记录变更审计`}
        submitLabel="保存变更"
        fields={formFields}
        initialValues={editInitialValues}
        onCancel={() => setEditTarget(null)}
        onSubmit={handleEdit}
      />

      <DataImportModal
        visible={importOpen}
        title={c.title}
        columns={c.columns}
        sampleRows={c.rows.slice(0, 2).map((r, i) => [
          `${r[0]}-import-${i + 1}`,
          ...r.slice(1),
        ])}
        onCancel={() => setImportOpen(false)}
        onImport={handleImport}
      />

      <DataExportModal
        visible={exportOpen}
        title={c.title}
        columns={c.columns}
        filteredRows={filteredRows}
        allRows={rows}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, c.title)}
      />

      <ConfirmActionModal
        visible={!!deleteTarget}
        tone="danger"
        title={`确认移除「${deleteTarget?.[0] ?? ''}」`}
        subtitle={`${c.title} · 高风险变更确认`}
        summaryRows={
          deleteTarget
            ? c.columns.slice(0, 3).map((col, idx) => ({ label: col, value: deleteTarget[idx] }))
            : []
        }
        warningText="移除记录会解除当前对象与关联流水线/业务域的绑定关系，请确认无运行中依赖后再执行。"
        requireAck
        confirmLabel="确认移除"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      {activeRow && (
        <DetailAuditDrawer
          visible={drawerMode !== null}
          mode={drawerMode ?? 'detail'}
          title={activeRow[0]}
          subtitle={`${c.title} · ${drawerMode === 'audit' ? '最近 30 天审计轨迹' : '关联拓扑与影响分析'}`}
          kvList={c.columns.map((col, idx) => ({ label: col, value: activeRow[idx] }))}
          onClose={() => setDrawerMode(null)}
          onEdit={() => {
            setDrawerMode(null);
            setEditTarget(activeRow);
          }}
        />
      )}
    </PageContainer>
  );
};

export default CatalogResourcePage;
