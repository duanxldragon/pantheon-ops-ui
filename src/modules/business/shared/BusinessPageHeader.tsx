import React from 'react';
import { Info, RefreshCw } from 'lucide-react';

export interface BusinessPageHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  action?: string;
  onAction?: () => void;
  onSecondaryAction?: (label: string) => void;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
  exportPayload?: Record<string, unknown>;
}

const BusinessPageHeader: React.FC<BusinessPageHeaderProps> = ({
  title,
  description,
  action,
  onAction,
  onSecondaryAction,
  badge,
  extra,
}) => {
  return (
    <div className="page-head">
      <div className="flex items-center gap-2 min-w-0 flex-wrap">
        <h1>
          <span>{title}</span>
          {badge}
        </h1>
        {description && (
          <span
            className="inline-flex items-center text-[var(--text-muted)] hover:text-[var(--primary)] cursor-help shrink-0"
            title={description}
            aria-label="功能说明"
          >
            <Info size={14} />
          </span>
        )}
      </div>
      {extra ?? (
        <div className="head-buttons">
          {onSecondaryAction && (
            <button
              type="button"
              className="btn"
              onClick={() => onSecondaryAction('已同步最新实时状态')}
            >
              <RefreshCw size={13} />
              <span>刷新</span>
            </button>
          )}
          {action && (
            <button type="button" className="btn btn-primary" onClick={onAction}>
              {action}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default BusinessPageHeader;
