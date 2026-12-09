import React from 'react';
import type { KpiItem } from '../../../core/router/types';

export interface MetricCardGridProps {
  items: KpiItem[];
}

const MetricCardGrid: React.FC<MetricCardGridProps> = ({ items }) => (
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

export default MetricCardGrid;
