import React, { useMemo, useState } from 'react';
import { AlertTriangle, FileText, MoreHorizontal } from 'lucide-react';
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
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedRow, setSelectedRow] = useState<string>(c.rows[0]?.[0] ?? '');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const statusOptions = useMemo(() => {
    const uniq = Array.from(new Set(c.rows.map((r) => r[r.length - 1])));
    return ['全部', ...uniq];
  }, [c.rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return c.rows.filter((row) => {
      const matchesQuery =
        !q || row.some((cell) => cell.toLowerCase().includes(q));
      const matchesStatus =
        statusFilter === '全部' || row[row.length - 1] === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [c.rows, query, statusFilter]);

  const activeRow =
    filteredRows.find((r) => r[0] === selectedRow) ?? filteredRows[0] ?? c.rows[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={c.eyebrow}
        title={c.title}
        description={c.desc}
        action={c.action}
        onAction={() => onToast(`已打开「${c.action}」向导`, `${c.title} · 请填写名称与所属业务域`)}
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
                onClick={() =>
                  onToast(`正在查看 ${activeRow?.[0]} 影响范围`, '已关联上下游依赖与历史变更')
                }
              >
                查看详情与影响
              </button>
              <button
                type="button"
                className="btn btn-wide"
                onClick={() =>
                  onToast(`已打开 ${activeRow?.[0]} 审计记录`, '最近 30 天共 12 条变更操作')
                }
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
                  <th aria-label="操作" />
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
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRow(row[0]);
                          onToast(`已选中 ${row[0]}`, '右侧详情面板已更新');
                        }}
                        aria-label={`操作 ${row[0]}`}
                      >
                        <MoreHorizontal size={15} />
                      </button>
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
    </PageContainer>
  );
};

export default CatalogResourcePage;
