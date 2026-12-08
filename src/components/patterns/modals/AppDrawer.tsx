import React from 'react';
import { X } from 'lucide-react';

export interface AppDrawerProps {
  visible: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

const AppDrawer: React.FC<AppDrawerProps> = ({
  visible,
  title,
  subtitle,
  onClose,
  footer,
  className,
  children,
}) => {
  if (!visible) return null;

  return (
    <>
      <div className="overlay-scrim subtle" onClick={onClose} />
      <aside
        className={className ? `notification-drawer ${className}` : 'notification-drawer'}
        role="dialog"
        aria-modal="true"
      >
        <header>
          <div>
            {title ? <h2>{title}</h2> : null}
            {subtitle ? <small className="tabular">{subtitle}</small> : null}
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </header>
        {children}
        {footer ? (
          <footer className="h-[52px] px-4 border-t border-[#e6ebf2] flex items-center justify-end gap-2 bg-[#f8fafc]">
            {footer}
          </footer>
        ) : null}
      </aside>
    </>
  );
};

export default AppDrawer;
