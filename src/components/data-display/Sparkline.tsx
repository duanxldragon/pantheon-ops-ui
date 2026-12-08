import React from 'react';

export interface SparklineProps {
  values: number[];
  hotAfterIndex?: number;
  ariaLabel?: string;
}

const Sparkline: React.FC<SparklineProps> = ({
  values,
  hotAfterIndex = 15,
  ariaLabel = '趋势分布图',
}) => (
  <div className="spark-bars" aria-label={ariaLabel}>
    {values.map((h, i) => (
      <span key={i} style={{ height: `${h}%` }} className={i > hotAfterIndex ? 'hot' : ''} />
    ))}
  </div>
);

export default Sparkline;
