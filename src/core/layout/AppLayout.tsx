import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  Plus,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import {
  TenantViewpointBanner,
  TenantViewpointSwitcher,
} from '../../modules/auth/tenant/TenantViewpointSwitcher';
import type { NotificationItem, Overlay, View } from '../router/types';
import {
  applyDensityMode,
  getStoredDensityMode,
  usePantheonTheme,
  type PantheonThemeKey,
  type ShellDensityMode,
} from '../theme/theme';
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
  operatorName: string;
  tenantViewpoint: string;
  onTenantViewpointChange: (id: string) => void;
  locked: boolean;
  onLockScreen: () => void;
  onUnlockScreen: () => void;
  onLogout: (notice?: string) => void;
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
  operatorName,
  tenantViewpoint,
  onTenantViewpointChange,
  locked,
  onLockScreen,
  onUnlockScreen,
  onLogout,
  children,
}) => {
  const unreadCount = notifications.filter((n) => n.unread).length;
  const showDeploySwitch = view === 'template' || view === 'execution';
  const showServiceSwitch = view === 'services' || view === 'topology';

  const { theme, setTheme, options: themeOptions } = usePantheonTheme();
  const [densityMode, setDensityMode] = useState<ShellDensityMode>(() =>
    getStoredDensityMode(),
  );
  const [locale, setLocale] = useState<'zh-CN' | 'en-US'>('zh-CN');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [prefOpen, setPrefOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const prefRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    applyDensityMode(densityMode);
  }, [densityMode]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (prefRef.current && !prefRef.current.contains(e.target as Node)) {
        setPrefOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      onNotifyToast('浏览器限制全屏切换', '当前嵌入式预览环境可能禁止脚本全屏');
    }
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPassword.trim()) {
      setUnlockError('请输入登录密码解锁（演示环境输入任意字符即可）');
      return;
    }
    setUnlockPassword('');
    setUnlockError(null);
    onUnlockScreen();
    onNotifyToast('屏幕已解锁', '会话活动状态已恢复');
  };

  const avatarInitial = (operatorName || 'A').slice(0, 1).toUpperCase();

  return (
    <div className="app-shell">
      <LayoutSideMenu
        view={view}
        onView={onView}
        mobileOpen={mobileOpen}
        onCloseMobile={onCloseMobile}
        operatorName={operatorName}
        onOpenProfile={() => onView('profile')}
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
              <span className="hidden sm:inline">快捷操作</span>
            </button>

            <TenantViewpointSwitcher
              value={tenantViewpoint}
              onChange={(nextId) => {
                onTenantViewpointChange(nextId);
                onNotifyToast(
                  nextId === 'platform' ? '已切换回平台视角' : '已切换业务域视角',
                  nextId === 'platform'
                    ? '当前展示全局基础设施与全量资产'
                    : '界面数据上下文已对齐选定业务租户边界',
                );
              }}
            />

            <button
              type="button"
              className="btn notify-button"
              onClick={() => onOverlay('notifications')}
              aria-label={`通知中心，${unreadCount} 条未读`}
              title="通知中心"
            >
              <Bell size={15} />
              {unreadCount > 0 && <span className="notify-badge">{unreadCount}</span>}
            </button>

            <button
              type="button"
              className="btn hidden md:inline-flex px-2.5"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? '退出全屏' : '进入全屏'}
              title={isFullscreen ? '退出全屏' : '全屏显示'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            <div className="relative" ref={prefRef}>
              <button
                type="button"
                className="btn px-2.5"
                onClick={() => {
                  setPrefOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-expanded={prefOpen}
                aria-label="控制台偏好设置"
                title="主题、密度与语言偏好"
              >
                <Settings size={15} />
              </button>

              {prefOpen && (
                <div className="shell-popover-menu preference-panel right-0 mt-1.5" role="dialog" aria-label="偏好设置">
                  <div className="pb-2.5 mb-2.5 border-b border-[#edf1f6]">
                    <strong className="block text-[13.5px] text-[#151e2e]">控制台偏好设置</strong>
                    <small className="text-[11.5px] text-[#667085]">
                      继承 Pantheon Base 的外观、密度与语言设置
                    </small>
                  </div>

                  <div className="mb-3">
                    <span className="block text-[11.5px] font-semibold text-[#667085] mb-1.5">
                      信息密度
                    </span>
                    <div className="preference-pills">
                      {(
                        [
                          { key: 'comfortable', label: '标准', desc: '均衡留白' },
                          { key: 'compact', label: '紧凑', desc: '高频操作' },
                        ] as const
                      ).map((item) => (
                        <button
                          type="button"
                          key={item.key}
                          className={`preference-pill ${densityMode === item.key ? 'active' : ''}`}
                          onClick={() => setDensityMode(item.key)}
                        >
                          <strong>{item.label}</strong>
                          <small>{item.desc}</small>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mb-3">
                    <span className="block text-[11.5px] font-semibold text-[#667085] mb-1.5">
                      界面语言
                    </span>
                    <div className="preference-pills">
                      {(
                        [
                          { key: 'zh-CN', label: '简体中文' },
                          { key: 'en-US', label: 'English' },
                        ] as const
                      ).map((lang) => (
                        <button
                          type="button"
                          key={lang.key}
                          className={`preference-pill flex items-center gap-1.5 ${
                            locale === lang.key ? 'active' : ''
                          }`}
                          onClick={() => {
                            setLocale(lang.key);
                            onNotifyToast(
                              '语言偏好已记录',
                              lang.key === 'zh-CN' ? '当前控制台语言：简体中文' : 'Locale: English (EN)',
                            );
                          }}
                        >
                          <Globe size={13} className="text-[#667085] shrink-0" />
                          <strong className="m-0">{lang.label}</strong>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11.5px] font-semibold text-[#667085] mb-1.5">
                      外观主题色
                    </span>
                    <div className="flex flex-col gap-1">
                      {themeOptions.map((item) => {
                        const active = theme === item.key;
                        return (
                          <button
                            type="button"
                            key={item.key}
                            className={`shell-menu-item ${active ? 'active' : ''}`}
                            onClick={() => setTheme(item.key as PantheonThemeKey)}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                              style={{ backgroundColor: item.accent }}
                            />
                            <span className="flex-1 min-w-0">
                              <strong className="block text-[12.5px] font-medium text-[#151e2e]">
                                {item.label}
                              </strong>
                              <small className="block text-[11px] text-[#667085] truncate">
                                {item.description}
                              </small>
                            </span>
                            {active && <Check size={14} className="text-[var(--primary)] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                className="user-trigger-btn"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setPrefOpen(false);
                }}
                aria-expanded={userMenuOpen}
                aria-label="当前操作员菜单"
              >
                <span className="user-trigger-avatar" aria-hidden="true">
                  {avatarInitial}
                </span>
                <span className="hidden lg:inline font-medium max-w-[110px] truncate">
                  {operatorName}
                </span>
                <ChevronDown size={13} className="text-[#667085]" />
              </button>

              {userMenuOpen && (
                <div className="shell-popover-menu right-0 mt-1.5 w-52 p-1.5" role="menu">
                  <div className="px-2.5 py-2 border-b border-[#edf1f6] mb-1">
                    <strong className="block text-[13px] text-[#151e2e] truncate">
                      {operatorName}
                    </strong>
                    <small className="block text-[11.5px] text-[#667085]">
                      平台超级管理员 · admin
                    </small>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="shell-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onView('profile');
                    }}
                  >
                    <User size={14} className="text-[#667085]" />
                    <span>个人中心</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="shell-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onView('credentials');
                    }}
                  >
                    <KeyRound size={14} className="text-[#667085]" />
                    <span>安全与凭据</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="shell-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLockScreen();
                    }}
                  >
                    <Lock size={14} className="text-[#667085]" />
                    <span>锁定屏幕</span>
                  </button>
                  <div className="my-1 border-t border-[#edf1f6]" />
                  <button
                    type="button"
                    role="menuitem"
                    className="shell-menu-item danger"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={14} />
                    <span>退出登录（登录页）</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <TenantViewpointBanner
          value={tenantViewpoint}
          onExit={() => {
            onTenantViewpointChange('platform');
            onNotifyToast('已返回平台视角', '已恢复全平台资源可见性');
          }}
        />

        {children}
      </div>

      <CommandAndOverlayHost
        overlay={overlay}
        onClose={() => onOverlay(null)}
        onOpen={onOverlay}
        onConfirm={onConfirmDeploy}
        onNavigate={onView}
        onNotifyToast={onNotifyToast}
        onLockScreen={onLockScreen}
        onLogout={() => onLogout()}
        notifications={notifications}
        onMarkAllRead={onMarkAllRead}
        onMarkRead={onMarkRead}
      />

      {locked && (
        <div className="overlay-scrim" style={{ placeItems: 'center' }}>
          <section
            className="confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="屏幕已锁定"
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] grid place-items-center shrink-0">
                <Lock size={18} />
              </div>
              <div>
                <h2>屏幕已锁定</h2>
                <p className="text-[12.5px] text-[#667085] mt-1">
                  当前操作员：{operatorName}。为保障生产变更安全，请输入登录密码恢复会话。
                </p>
              </div>
            </div>

            <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-3">
              <div className="search-input-wrap max-w-none w-full h-10">
                <Lock size={14} />
                <input
                  autoFocus
                  type="password"
                  value={unlockPassword}
                  onChange={(e) => {
                    setUnlockPassword(e.target.value);
                    setUnlockError(null);
                  }}
                  placeholder="输入密码解锁（演示可输入任意字符）"
                />
              </div>

              {unlockError && (
                <p className="text-[12px] text-[#d92d20] m-0">{unlockError}</p>
              )}

              <div className="flex items-center justify-between gap-2 mt-1">
                <button
                  type="button"
                  className="btn"
                  onClick={() => onLogout('会话已安全登出，请重新验证身份')}
                >
                  退出并切换账号
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setUnlockPassword('');
                      setUnlockError(null);
                      onUnlockScreen();
                      onNotifyToast('已快速解锁', '演示快捷通道已恢复操作会话');
                    }}
                  >
                    快捷解锁
                  </button>
                  <button type="submit" className="btn btn-primary">
                    确认解锁
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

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
