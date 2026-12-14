import React from 'react';
import { Button, Space, Tooltip } from '@arco-design/web-react';
import { IconInfoCircle, IconRefresh } from '@arco-design/web-react/icon';

export interface BusinessPageHeaderProps {
  eyebrow?: string;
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
  eyebrow,
  title,
  description,
  action,
  onAction,
  onSecondaryAction,
  badge,
  extra,
}) => {
  const tooltipText = [eyebrow, description].filter(Boolean).join(' · ');

  return (
    <header className="page-header flex flex-wrap items-start justify-between gap-3">
      <div className="page-header__meta min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h1 className="m-0 text-heading-sm font-semibold text-[var(--text-primary)]">
            {title}
          </h1>
          {badge}
          {tooltipText ? (
            <Tooltip content={tooltipText}>
              <span
                className="inline-flex items-center text-[var(--text-tertiary)] hover:text-[var(--brand-primary)] cursor-help shrink-0"
                aria-label="功能说明"
              >
                <IconInfoCircle />
              </span>
            </Tooltip>
          ) : null}
        </div>
        {description ? (
          <p className="m-0 text-body-sm text-[var(--text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      <div className="page-header__extra flex items-center gap-2 flex-wrap">
        {extra ?? (
          <Space size={8} wrap>
            {onSecondaryAction ? (
              <Button
                icon={<IconRefresh />}
                onClick={() => onSecondaryAction('已同步最新实时状态')}
              >
                刷新
              </Button>
            ) : null}
            {action ? (
              <Button type="primary" onClick={onAction}>
                {action}
              </Button>
            ) : null}
          </Space>
        )}
      </div>
    </header>
  );
};

export default BusinessPageHeader;
