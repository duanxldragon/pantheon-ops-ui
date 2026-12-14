import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Select,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import { IconDownload, IconFile, IconUpload } from '@arco-design/web-react/icon';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
  TABLE_COLUMN_WIDTH,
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

interface CatalogTableRow {
  rowKey: string;
  cells: string[];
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
  const [pageSize, setPageSize] = useState(10);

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
    const statusChoices =
      uniqStatuses.length > 0 ? uniqStatuses : ['健康', '待检查', '异常'];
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
    filteredRows.find((r) => r[0] === selectedRow) ??
    filteredRows[0] ??
    rows[0];

  const handleCreate = (values: Record<string, string>) => {
    const nextRow = c.columns.map(
      (_, idx) => values[`col_${idx}`]?.trim() || '—',
    );
    setRows((prev) => [nextRow, ...prev]);
    setSelectedRow(nextRow[0]);
    setCreateOpen(false);
    onToast(`已完成「${c.action}」`, `已登记 ${nextRow[0]} 至${c.title}`);
  };

  const handleEdit = (values: Record<string, string>) => {
    if (!editTarget) return;
    const updated = c.columns.map(
      (_, idx) => values[`col_${idx}`]?.trim() || editTarget[idx],
    );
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

  const handleImport = (
    importedRows: string[][],
    mode: 'append' | 'upsert',
  ) => {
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
    onToast(
      `已导入 ${importedRows.length} 条记录`,
      `${c.title} · 模式：${mode === 'upsert' ? '同主键覆盖' : '新增追加'}`,
    );
  };

  const editInitialValues = useMemo(() => {
    if (!editTarget) return undefined;
    const out: Record<string, string> = {};
    c.columns.forEach((_, idx) => {
      out[`col_${idx}`] = editTarget[idx] ?? '';
    });
    return out;
  }, [editTarget, c.columns]);

  const tableData = useMemo<CatalogTableRow[]>(
    () =>
      filteredRows.map((cells, idx) => ({
        rowKey: `${cells[0]}-${idx}`,
        cells,
      })),
    [filteredRows],
  );

  const tableColumns = useMemo<ColumnProps<CatalogTableRow>[]>(
    () => [
      ...c.columns.map((col, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === c.columns.length - 1;
        return {
          title: col,
          key: `col-${idx}`,
          width: isFirst
            ? TABLE_COLUMN_WIDTH.lg
            : isLast
              ? TABLE_COLUMN_WIDTH.sm
              : TABLE_COLUMN_WIDTH.md,
          ellipsis: !isLast,
          render: (_: unknown, record: CatalogTableRow) => {
            const cell = record.cells[idx] ?? '—';
            if (isFirst) {
              return (
                <Tooltip content={cell}>
                  <span className="inline-flex items-center gap-2 max-w-full">
                    <IconFile className="text-[var(--brand-primary)] shrink-0" />
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {cell}
                    </span>
                  </span>
                </Tooltip>
              );
            }
            if (isLast) {
              return <StatusBadge tone={statusToneOf(cell)}>{cell}</StatusBadge>;
            }
            return (
              <Tooltip content={cell}>
                <span className="tabular">{cell}</span>
              </Tooltip>
            );
          },
        };
      }),
      {
        title: '操作',
        key: 'actions',
        width: TABLE_ACTION_COLUMN_WIDTH.compact,
        fixed: 'right',
        render: (_: unknown, record: CatalogTableRow) => (
          <Space size={4}>
            <Button
              type="text"
              size="mini"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRow(record.cells[0]);
                setDrawerMode('detail');
              }}
            >
              详情
            </Button>
            <Button
              type="text"
              size="mini"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRow(record.cells[0]);
                setEditTarget(record.cells);
              }}
            >
              编辑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRow(record.cells[0]);
                setDeleteTarget(record.cells);
              }}
            >
              移除
            </Button>
          </Space>
        ),
      },
    ],
    [c.columns],
  );

  const insightAlertType =
    c.insight.tone === 'danger'
      ? 'error'
      : c.insight.tone === 'info'
        ? 'info'
        : 'warning';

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

      <MetricCardGrid variant="strip" items={c.stats} />

      <PageSplitLayout
        rail={
          <SideRailPanel
            title={c.insight.heading}
            extra={
              <span className="text-caption text-[var(--text-secondary)] font-normal">
                {activeRow?.[0]}
              </span>
            }
          >
            <div className="flex flex-col gap-3">
              <Alert
                type={insightAlertType}
                showIcon
                title={c.insight.title}
                content={c.insight.body}
              />

              {activeRow ? (
                <Descriptions
                  column={1}
                  size="small"
                  border
                  data={c.columns.map((col, idx) => ({
                    label: col,
                    value: <span className="tabular">{activeRow[idx]}</span>,
                  }))}
                />
              ) : null}

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  type="primary"
                  long
                  disabled={!activeRow}
                  onClick={() => setDrawerMode('detail')}
                >
                  查看详情与影响
                </Button>
                <Button
                  long
                  disabled={!activeRow}
                  onClick={() => setDrawerMode('audit')}
                >
                  打开审计记录
                </Button>
              </div>
            </div>
          </SideRailPanel>
        }
      >
        <div className="flex flex-col gap-4">
          <SearchToolbar
            keyword={query}
            keywordPlaceholder={`搜索${c.title}关键词...`}
            onKeywordChange={(val) => {
              setQuery(val);
              setPage(1);
            }}
            inlineFilters={
              <Select
                allowClear
                placeholder="全部状态"
                style={{ width: 144 }}
                value={statusFilter === '全部' ? undefined : statusFilter}
                options={statusOptions
                  .filter((opt) => opt !== '全部')
                  .map((opt) => ({ label: opt, value: opt }))}
                onChange={(val) => {
                  setStatusFilter(val ? String(val) : '全部');
                  setPage(1);
                }}
              />
            }
            hasActiveFilters={Boolean(
              query.trim() || statusFilter !== '全部',
            )}
            onClearAll={() => {
              setQuery('');
              setStatusFilter('全部');
              setPage(1);
            }}
            extra={
              <Space size={8}>
                <Button
                  icon={<IconUpload />}
                  onClick={() => setImportOpen(true)}
                >
                  导入
                </Button>
                <Button
                  icon={<IconDownload />}
                  onClick={() => setExportOpen(true)}
                >
                  导出
                </Button>
              </Space>
            }
          />

          <Card className="page-panel">
            <AppTable<CatalogTableRow>
              rowKey="rowKey"
              data={tableData}
              columns={tableColumns}
              scroll={{ x: 'max-content' }}
              emptyText={`未找到匹配的${c.title}记录`}
              onRow={(record) => ({
                onClick: () => setSelectedRow(record.cells[0]),
                className:
                  activeRow?.[0] === record.cells[0]
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
              pagination={{
                current: page,
                pageSize,
                total: tableData.length,
                sizeCanChange: true,
                showTotal: true,
                size: 'small',
                onChange: (nextPage, nextSize) => {
                  setPage(nextPage);
                  setPageSize(nextSize);
                },
              }}
            />
          </Card>
        </div>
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
        visible={Boolean(editTarget)}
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
        visible={Boolean(deleteTarget)}
        tone="danger"
        title={`确认移除「${deleteTarget?.[0] ?? ''}」`}
        subtitle={`${c.title} · 高风险变更确认`}
        summaryRows={
          deleteTarget
            ? c.columns
                .slice(0, 3)
                .map((col, idx) => ({ label: col, value: deleteTarget[idx] }))
            : []
        }
        warningText="移除记录会解除当前对象与关联流水线/业务域的绑定关系，请确认无运行中依赖后再执行。"
        requireAck
        confirmLabel="确认移除"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      {activeRow ? (
        <DetailAuditDrawer
          visible={drawerMode !== null}
          mode={drawerMode ?? 'detail'}
          title={activeRow[0]}
          subtitle={`${c.title} · ${drawerMode === 'audit' ? '最近 30 天审计轨迹' : '关联拓扑与影响分析'}`}
          kvList={c.columns.map((col, idx) => ({
            label: col,
            value: activeRow[idx],
          }))}
          onClose={() => setDrawerMode(null)}
          onEdit={() => {
            setDrawerMode(null);
            setEditTarget(activeRow);
          }}
        />
      ) : null}
    </PageContainer>
  );
};

export default CatalogResourcePage;
