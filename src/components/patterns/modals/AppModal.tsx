import React from 'react';
import { X } from 'lucide-react';

export interface AppModalProps {
  visible: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  onCancel?: () => void;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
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

  const sizeClass =
    size === 'sm' ? 'confirm-dialog' : size === 'lg' ? 'quick-modal' : 'quick-modal';

  return (
    <div className="overlay-scrim" onMouseDown={onCancel}>
      <section
        className={className ? `${sizeClass} ${className}` : sizeClass}
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {(title || onCancel) && (
          <header className="flex items-start justify-between gap-3">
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
        {children}
        {footer ? <footer>{footer}</footer> : null}
      </section>
    </div>
  );
};

export default AppModal;
