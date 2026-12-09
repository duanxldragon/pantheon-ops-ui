import React from 'react';
import type { KpiItem } from '../../../core/router/types';

export interface MetricCardGridProps {
  items: Array<Omit<KpiItem, 'note'> & { note?: string }>;
  variant?: 'cards' | 'strip';
}

const MetricCardGrid: React.FC<MetricCardGridProps> = ({
  items,
  variant = 'cards',
}) => {
  if (variant === 'strip') {
    return (
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[12.5px]">
        {items.map((item, idx) => (
          <React.Fragment key={item.label}>
            {idx > 0 && (
              <span
                className="h-3.5 w-px bg-[var(--border)] hidden sm:inline-block"
                aria-hidden="true"
              />
            )}
            <div
              className="inline-flex items-center gap-2"
              title={item.note}
            >
              <span className="text-[var(--text-secondary)]">{item.label}</span>
              <strong
                className={`mono text-[13.5px] font-bold ${
                  item.tone === 'danger'
                    ? 'text-[var(--danger)]'
                    : item.tone === 'warn'
                      ? 'text-[var(--warning)]'
                      : item.tone === 'ok'
                        ? 'text-[var(--success)]'
                        : 'text-[var(--text-primary)]'
                }`}
              >
                {item.value}
              </strong>
            </div>
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <div className="kpi-row">
      {items.map((item) => (
        <div
          className={`kpi-card ${item.tone || ''}`}
          key={item.label}
          title={item.note}
        >
          <span className="kpi-label">{item.label}</span>
          <strong className="kpi-value">{item.value}</strong>
        </div>
      ))}
    </div>
  );
};

export default MetricCardGrid;
