import React from 'react';
import { X } from 'lucide-react';

export interface AppModalProps {
  visible: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  onCancel?: () => void;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  children: React.ReactNode;
}

const AppModal: React.FC<AppModalProps> = ({
  visible,
  title,
  subtitle,
  onCancel,
  footer,
  size = 'md',
  className,
  children,
}) => {
  if (!visible) return null;

  const sizeClassMap: Record<NonNullable<AppModalProps['size']>, string> = {
    sm: 'app-modal app-modal--sm',
    md: 'app-modal app-modal--md',
    lg: 'app-modal app-modal--lg',
    xl: 'app-modal app-modal--xl',
  };

  return (
    <div className="overlay-scrim" onMouseDown={onCancel}>
      <section
        className={className ? `${sizeClassMap[size]} ${className}` : sizeClassMap[size]}
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {(title || onCancel) && (
          <header className="app-modal__header">
            <div className="min-w-0 flex-1">
              {title ? <h2>{title}</h2> : null}
              {subtitle ? <p>{subtitle}</p> : null}
            </div>
            {onCancel ? (
              <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="关闭">
                <X size={15} />
              </button>
            ) : null}
          </header>
        )}
        <div className="app-modal__body">{children}</div>
        {footer ? <footer className="app-modal__footer">{footer}</footer> : null}
      </section>
    </div>
  );
};

export default AppModal;
