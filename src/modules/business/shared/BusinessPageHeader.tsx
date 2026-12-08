import React from 'react';
import { RefreshCw } from 'lucide-react';

export interface BusinessPageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
  onSecondaryAction?: (label: string) => void;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
}

const BusinessPageHeader: React.FC<BusinessPageHeaderProps> = ({
  eyebrow,
  title,
  description,
  action,
  onAction,
  onSecondaryAction,
  badge,
  extra,
}) => (
  <div className="page-head">
    <div>
      <div className="eyebrow">{eyebrow}</div>
      <h1>
        <span>{title}</span>
        {badge}
      </h1>
      <p>{description}</p>
    </div>
    {extra ?? (
      <div className="head-buttons">
        <button
          type="button"
          className="btn"
          onClick={() => onSecondaryAction?.('视图配置已导出为 JSON')}
        >
          导出视图
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => onSecondaryAction?.('已同步最新实时状态')}
        >
          <RefreshCw size={14} />
          <span>刷新</span>
        </button>
        {action && (
          <button type="button" className="btn btn-primary" onClick={onAction}>
            {action}
          </button>
        )}
      </div>
    )}
  </div>
);

export default BusinessPageHeader;
