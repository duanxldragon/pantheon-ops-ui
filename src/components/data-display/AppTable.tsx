import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export const AppPagination: React.FC<PaginationProps> = ({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <div className="pagination">
      <span className="tabular">
        共 <strong>{total}</strong> 条记录 · 第 {page} / {totalPages} 页
      </span>
      <div className="flex items-center gap-3 flex-wrap">
        {onPageSizeChange && (
          <label className="flex items-center gap-1.5">
            <span>每页</span>
            <select
              className="filter-select"
              style={{ height: 30, padding: '0 8px' }}
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {[10, 20, 50].map((s) => (
                <option key={s} value={s}>
                  {s} 条
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="pagination-controls">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="上一页"
          >
            <ChevronLeft size={14} />
          </button>
          {pages.map((p) => (
            <button
              type="button"
              key={p}
              className={p === page ? 'active' : ''}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="下一页"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

interface AppTableProps {
  children: React.ReactNode;
  className?: string;
}

const AppTable: React.FC<AppTableProps> = ({ children, className }) => (
  <div className={className ? `data-table-wrap ${className}` : 'data-table-wrap'}>
    <table className="data-table">{children}</table>
  </div>
);

export default AppTable;
