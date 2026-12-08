import React from 'react';
import { Bell, Check, Menu, Plus, Search, X } from 'lucide-react';
import type { NotificationItem, Overlay, View } from '../router/types';
import { CommandAndOverlayHost } from './commandPaletteRegistry';
import LayoutBreadcrumb from './LayoutBreadcrumb';
import LayoutSideMenu from './LayoutSideMenu';

export interface AppLayoutProps {
  view: View;
  onView: (v: View) => void;
  overlay: Overlay;
  onOverlay: (v: Overlay) => void;
  mobileOpen: boolean;
  onOpenMobile: () => void;
  onCloseMobile: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
  onConfirmDeploy: () => void;
  toast: { title: string; desc: string } | null;
  onDismissToast: () => void;
  onNotifyToast: (title: string, desc: string) => void;
  children: React.ReactNode;
}

const AppLayout: React.FC<AppLayoutProps> = ({
  view,
  onView,
  overlay,
  onOverlay,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
  notifications,
  onMarkAllRead,
  onMarkRead,
  onConfirmDeploy,
  toast,
  onDismissToast,
  onNotifyToast,
  children,
}) => {
  const unreadCount = notifications.filter((n) => n.unread).length;
  const showDeploySwitch = view === 'template' || view === 'execution';
  const showServiceSwitch = view === 'services' || view === 'topology';

  return (
    <div className={`app-shell ${view === 'execution' ? 'dark-app' : ''}`}>
      <LayoutSideMenu
        view={view}
        onView={onView}
        mobileOpen={mobileOpen}
        onCloseMobile={onCloseMobile}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={onOpenMobile}
              aria-label="打开菜单"
            >
              <Menu size={18} />
            </button>
            <LayoutBreadcrumb view={view} onView={onView} />
          </div>

          {(showDeploySwitch || showServiceSwitch) && (
            <div className="view-switch" role="tablist" aria-label="视图切换">
              {showDeploySwitch ? (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'template'}
                    className={view === 'template' ? 'selected' : ''}
                    onClick={() => onView('template')}
                  >
                    模板编排
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'execution'}
                    className={view === 'execution' ? 'selected' : ''}
                    onClick={() => onView('execution')}
                  >
                    任务执行
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'services'}
                    className={view === 'services' ? 'selected' : ''}
                    onClick={() => onView('services')}
                  >
                    服务管理
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'topology'}
                    className={view === 'topology' ? 'selected' : ''}
                    onClick={() => onView('topology')}
                  >
                    运行拓扑
                  </button>
                </>
              )}
            </div>
          )}

          <div className="top-actions">
            <button
              type="button"
              className="btn global-search"
              onClick={() => onOverlay('search')}
            >
              <Search size={15} />
              <span className="global-search-label">搜索资源、服务、任务…</span>
              <kbd className="kbd-chip">⌘K</kbd>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOverlay('quick')}
            >
              <Plus size={15} />
              <span>快捷操作</span>
            </button>
            <button
              type="button"
              className="btn notify-button"
              onClick={() => onOverlay('notifications')}
              aria-label={`通知中心，${unreadCount} 条未读`}
            >
              <Bell size={15} />
              <span>通知</span>
              {unreadCount > 0 && <span className="notify-badge">{unreadCount}</span>}
            </button>
          </div>
        </header>

        {children}
      </div>

      <CommandAndOverlayHost
        overlay={overlay}
        onClose={() => onOverlay(null)}
        onOpen={onOverlay}
        onConfirm={onConfirmDeploy}
        onNavigate={onView}
        onNotifyToast={onNotifyToast}
        notifications={notifications}
        onMarkAllRead={onMarkAllRead}
        onMarkRead={onMarkRead}
      />

      {toast && (
        <div className="global-toast" role="status" aria-live="polite">
          <span className="w-7 h-7 rounded-full bg-[#ecfdf3] text-[#067647] grid place-items-center shrink-0">
            <Check size={15} />
          </span>
          <div className="flex-1 min-w-0">
            <strong>{toast.title}</strong>
            <small>{toast.desc}</small>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm p-1"
            onClick={onDismissToast}
            aria-label="关闭提示"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default AppLayout;
