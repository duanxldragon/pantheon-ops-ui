import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Container,
  FolderUp,
  GitBranch,
  Layers,
  LayoutDashboard,
  Network,
  Rocket,
  Server,
  X,
} from 'lucide-react';
import { navItems, sectionMap } from '../router/modules';
import type { View } from '../router/types';

const sectionIcons: Record<string, React.ReactNode> = {
  dashboard: <LayoutDashboard size={15} />,
  cmdb: <Server size={15} />,
  bizscope: <Layers size={15} />,
  services: <Network size={15} />,
  deploy: <Rocket size={15} />,
  filedist: <FolderUp size={15} />,
  k8s: <Container size={15} />,
  argocd: <GitBranch size={15} />,
  observability: <Activity size={15} />,
};

export interface LayoutSideMenuProps {
  view: View;
  onView: (v: View) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  operatorName: string;
  onOpenProfile: () => void;
}

const LayoutSideMenu: React.FC<LayoutSideMenuProps> = ({
  view,
  onView,
  mobileOpen,
  onCloseMobile,
  operatorName,
  onOpenProfile,
}) => {
  const activeSection = sectionMap[view];
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => ({
    [activeSection]: true,
  }));

  useEffect(() => {
    setExpanded((prev) => ({ ...prev, [activeSection]: true }));
  }, [activeSection]);

  const handleGroupClick = (section: string, defaultView: View, hasChildren: boolean) => {
    if (!hasChildren) {
      onView(defaultView);
      onCloseMobile();
      return;
    }
    setExpanded((prev) => ({ ...prev, [section]: !prev[section] }));
    if (activeSection !== section) {
      onView(defaultView);
    }
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="overlay-scrim subtle lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="主导航">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <strong>Pantheon Ops</strong>
          <button
            type="button"
            className="mobile-menu-btn ml-auto"
            onClick={onCloseMobile}
            aria-label="关闭导航"
          >
            <X size={16} />
          </button>
        </div>
        <nav>
          {navItems.map((item) => {
            const isActive = activeSection === item.section;
            const isOpen = !!expanded[item.section];
            return (
              <div className="nav-section-wrap" key={item.label}>
                {item.sectionHeader && (
                  <span className="nav-section-label">{item.sectionHeader}</span>
                )}
                <div className="nav-group">
                  <button
                    type="button"
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    aria-expanded={item.children ? isOpen : undefined}
                    onClick={() => handleGroupClick(item.section, item.view, !!item.children)}
                  >
                    <span className="nav-icon" aria-hidden="true">
                      {sectionIcons[item.section]}
                    </span>
                    <span>{item.label}</span>
                    {item.children && (
                      <span className="nav-chevron" aria-hidden="true">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </span>
                    )}
                  </button>
                  {isOpen && item.children && (
                    <div className="subnav">
                      {item.children.map((child) => (
                        <button
                          type="button"
                          key={child.view}
                          className={view === child.view ? 'current' : ''}
                          onClick={() => {
                            onView(child.view);
                            onCloseMobile();
                          }}
                        >
                          {child.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </nav>
        <button
          type="button"
          className="sidebar-foot w-full border-0 bg-transparent text-left hover:bg-[#f8fafc] transition-colors"
          onClick={() => {
            onOpenProfile();
            onCloseMobile();
          }}
        >
          <span className="avatar" aria-hidden="true">
            {(operatorName || 'A').slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{operatorName || 'Administrator'}</strong>
            <small>平台管理员 · 个人中心</small>
          </div>
        </button>
      </aside>
    </>
  );
};

export default LayoutSideMenu;
