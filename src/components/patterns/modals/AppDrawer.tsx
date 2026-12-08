import React from 'react';
import { X } from 'lucide-react';

export interface AppDrawerProps {
  visible: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  width?: 'sm' | 'md' | 'lg';
  className?: string;
  children: React.ReactNode;
}

const AppDrawer: React.FC<AppDrawerProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  footer,
  width = 'md',
  className,
  children,
}) => {
  if (!visible) return null;

  const widthStyle =
    width === 'lg'
      ? { width: 'min(580px, calc(100vw - 24px))' }
      : width === 'sm'
        ? { width: 'min(380px, calc(100vw - 24px))' }
        : undefined;

  return (
    <>
      <div className="overlay-scrim subtle" onClick={onClose} />
      <aside
        className={className ? `notification-drawer ${className}` : 'notification-drawer'}
        style={widthStyle}
        role="dialog"
        aria-modal="true"
      >
        <header>
          <div className="min-w-0 pr-3">
            {title ? <h2>{title}</h2> : null}
            {subtitle ? <small className="tabular">{subtitle}</small> : null}
          </div>
          <button type="button" className="btn btn-sm shrink-0" onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </header>
        {children}
        {footer ? (
          <footer className="min-h-[54px] px-4 py-2.5 border-t border-[#e6ebf2] flex items-center justify-end gap-2 bg-[#f8fafc] shrink-0">
            {footer}
          </footer>
        ) : null}
      </aside>
    </>
  );
};

export default AppDrawer;
