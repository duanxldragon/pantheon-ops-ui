import React from 'react';
import type { KpiItem } from '../../../core/router/types';

export interface MetricCardGridProps {
  items: KpiItem[];
}

const MetricCardGrid: React.FC<MetricCardGridProps> = ({ items }) => (
  <div className="kpi-row">
    {items.map((item) => (
      <div className={`kpi-card ${item.tone || ''}`} key={item.label}>
        <span className="kpi-label">{item.label}</span>
        <strong className="kpi-value">{item.value}</strong>
        <small className="kpi-note">{item.note}</small>
      </div>
    ))}
  </div>
);

export default MetricCardGrid;
