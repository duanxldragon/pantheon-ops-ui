import React from 'react';
import { Card, Tooltip } from '@arco-design/web-react';
import type { KpiItem, Tone } from '../../../core/router/types';

export interface MetricCardGridProps {
  items: Array<Omit<KpiItem, 'note'> & { note?: string }>;
  variant?: 'cards' | 'strip';
  className?: string;
}

function toneValueClass(tone?: Tone): string {
  switch (tone) {
    case 'danger':
      return 'text-[var(--color-error)]';
    case 'warn':
      return 'text-[var(--color-warning)]';
    case 'ok':
      return 'text-[var(--color-success)]';
    case 'run':
      return 'text-[var(--color-info)]';
    default:
      return 'text-[var(--text-primary)]';
  }
}

const MetricCardGrid: React.FC<MetricCardGridProps> = ({
  items,
  variant = 'cards',
  className,
}) => {
  if (variant === 'strip') {
    return (
      <div
        className={[
          'flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[var(--radius-lg)] border border-[var(--panel-border)] bg-[var(--panel-bg)] px-4 py-2.5',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {items.map((item, idx) => {
          const itemNode = (
            <div className="inline-flex items-baseline gap-2 min-w-0">
              <span className="text-body-sm font-normal text-[var(--text-secondary)]">
                {item.label}
              </span>
              <span
                className={`text-body font-semibold tabular ${toneValueClass(item.tone)}`}
              >
                {item.value}
              </span>
              {item.note ? (
                <span className="hidden xl:inline text-caption text-[var(--text-tertiary)] truncate max-w-48">
                  {item.note}
                </span>
              ) : null}
            </div>
          );

          return (
            <React.Fragment key={item.label}>
              {idx > 0 ? (
                <span
                  className="hidden sm:inline-block h-3.5 w-px bg-[var(--panel-border)]"
                  aria-hidden="true"
                />
              ) : null}
              {item.note ? (
                <Tooltip content={item.note}>{itemNode}</Tooltip>
              ) : (
                itemNode
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={[
        'grid grid-cols-2 lg:grid-cols-4 gap-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => (
        <Card
          key={item.label}
          bordered
          className="page-panel"
          bodyStyle={{ padding: '12px 16px' }}
        >
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-body-sm font-medium text-[var(--text-secondary)] truncate">
              {item.label}
            </span>
            <span
              className={`text-heading font-semibold tabular leading-tight ${toneValueClass(item.tone)}`}
            >
              {item.value}
            </span>
            {item.note ? (
              <Tooltip content={item.note}>
                <span className="text-caption text-[var(--text-tertiary)] truncate">
                  {item.note}
                </span>
              </Tooltip>
            ) : null}
          </div>
        </Card>
      ))}
    </div>
  );
};

export default MetricCardGrid;
