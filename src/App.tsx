/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppLayout,
  applyPantheonColorMode,
  applyPantheonTheme,
  configureDefaultSiteBrand,
  getAuthUser,
  getStoredColorMode,
  getStoredPantheonTheme,
  Login,
  updateAuthUser,
  useBasePagesController,
} from '@pantheon/base-ui';
import { businessOverlayComponentKeys } from './core/router/businessOverlayComponentRegistry';
import {
  initialNotifications,
  navItems,
  opsOverlayRoutes,
  viewPaths,
  viewPermissions,
} from './core/router/modules';
import {
  opsBusinessStaticModules,
  opsShellRouterContract,
} from './core/router/opsShellContract';
import type {
  NotificationItem,
  OpsBusinessView,
  Overlay,
  View,
} from './core/router/types';
import {
  AdhocExecutionPage,
  AlertCenter,
  ApplicationListPage,
  ArgoCDList,
  ArgoRepoListPage,
  ArgoServerListPage,
  BackupList,
  BizScopeDetail,
  BizScopeList,
  ClusterDetail,
  ClusterList,
  CmdbGroupListPage,
  CmdbHostDetail,
  CmdbHostList,
  CmdbLabelModelPage,
  ComponentCatalogPage,
  ConfigSecretList,
  CredentialListPage,
  DataSourceListPage,
  DeployTaskDetail,
  DeployTaskList,
  EnvironmentList,
  FiledistDetail,
  FiledistList,
  FileLibraryPage,
  FileStoragePage,
  HelmPanel,
  HostBinding,
  IngressList,
  InstanceListPage,
  K8sAccessPage,
  K8sClusterProvider,
  K8sSyncPage,
  LogExplorer,
  MonitoringCenter,
  MonitoringOverview,
  OpsWorkflowProvider,
  PodList,
  ServiceCatalog,
  ServiceList,
  ServiceTopologyCanvas,
  StorageList,
  TemplateDagCanvas,
  TraceExplorer,
  WorkloadList,
} from './modules/business';
import { Dashboard } from './modules/platform';

configureDefaultSiteBrand({
  siteName: 'Pantheon Ops',
  footerText: 'Pantheon Ops · Cloud-Native Operations Platform (Inherits Pantheon Base)',
});

export default function App() {
  const [authenticated, setAuthenticated] = useState(true);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [operatorName, setOperatorName] = useState('Administrator');
  const [tenantViewpoint, setTenantViewpoint] = useState('platform-all');
  const [locked, setLocked] = useState(false);
  const [dashboardMode, setDashboardMode] = useState<'ops' | 'base'>('ops');

  const [view, setView] = useState<View>('dashboard');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [toast, setToast] = useState<{ title: string; desc: string } | null>(
    null,
  );
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    applyPantheonTheme(getStoredPantheonTheme());
    applyPantheonColorMode(getStoredColorMode());
  }, []);

  const showToast = useCallback((title: string, desc: string) => {
    setToast({ title, desc });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view, authenticated]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!authenticated || locked) {
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOverlay('search');
      }
      if (event.key === 'Escape') {
        setOverlay(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authenticated, locked]);

  const handleConfirmDeploy = () => {
    setOverlay(null);
    setView('deployTaskDetail');
    showToast('部署任务草稿已创建', '正在进入任务执行详情台，尚未开始自动变更');
  };

  const handleLogout = (notice?: string) => {
    setLocked(false);
    setOverlay(null);
    setMobileOpen(false);
    setLoginNotice(notice ?? null);
    setAuthenticated(false);
  };

  const handleLoginSuccess = (username: string) => {
    const storeUser = getAuthUser();
    const displayName =
      storeUser.username === username
        ? storeUser.nickname
        : username === 'admin'
          ? 'Administrator'
          : username;
    setOperatorName(displayName);
    setLoginNotice(null);
    setLocked(false);
    setAuthenticated(true);
    setView('dashboard');
    showToast(`欢迎回来，${displayName}`, '已进入 Pantheon Ops 统一运维控制台');
  };

  const dashboardModeToggle = (
    <div className="inline-flex items-center rounded-[2px] border border-[var(--line)] bg-[var(--bg-subtle)] p-0.5 text-[12px]">
      <button
        type="button"
        onClick={() => setDashboardMode('ops')}
        className={`rounded-[2px] px-2.5 py-1 transition-colors ${
          dashboardMode === 'ops'
            ? 'bg-[var(--primary)] font-medium text-white'
            : 'text-[var(--muted)] hover:text-[var(--ink)]'
        }`}
      >
        运维总览 (Ops)
      </button>
      <button
        type="button"
        onClick={() => setDashboardMode('base')}
        className={`rounded-[2px] px-2.5 py-1 transition-colors ${
          dashboardMode === 'base'
            ? 'bg-[var(--primary)] font-medium text-white'
            : 'text-[var(--muted)] hover:text-[var(--ink)]'
        }`}
      >
        底座治理 (Base)
      </button>
    </div>
  );

  // Inherit all 23 Pantheon Base pages directly from @pantheon/base-ui
  const { basePages, baseDashboard } = useBasePagesController<View>({
    onView: setView,
    onOverlay: setOverlay,
    onToast: showToast,
    operatorName,
    onUpdateOperatorName: (nextName) => {
      setOperatorName(nextName);
      updateAuthUser({ nickname: nextName });
    },
    tenantViewpoint,
    onSwitchTenantViewpoint: (nextViewpoint) => {
      setTenantViewpoint(nextViewpoint);
      showToast('租户视角已切换', `当前租户上下文: ${nextViewpoint}`);
    },
    onLockScreen: () => setLocked(true),
    dashboardHeaderExtra: dashboardModeToggle,
    menuContractOverrides: {
      navItems,
      viewPaths,
      viewPermissions,
      overlayRoutes: opsOverlayRoutes,
      extraRegisteredComponentKeys: businessOverlayComponentKeys,
    },
    extraStaticModules: opsBusinessStaticModules,
  });

  if (!authenticated) {
    return (
      <Login
        notice={loginNotice}
        onLoginSuccess={handleLoginSuccess}
        brandOverride={{
          subtitle: 'Cloud-Native Operations & Delivery Console',
          tag: 'PANTHEON OPS · INHERITS PANTHEON BASE',
          headline: '统一云原生运维与交付控制面',
          desc: '继承 Pantheon Base 标准权限治理底座，贯通 CMDB 资产纳管、业务域分批、DAG 部署与全栈可观测闭环。',
        }}
      />
    );
  }

  const businessPages: Record<OpsBusinessView, React.ReactNode> = {
    // Ops Business Overlay: CMDB / BizScope / Service
    cmdb: <CmdbHostList onView={setView} onToast={showToast} />,
    cmdbHostDetail: <CmdbHostDetail onView={setView} onToast={showToast} />,
    cmdbGroups: <CmdbGroupListPage onView={setView} onToast={showToast} />,
    cmdbLabels: <CmdbLabelModelPage onView={setView} onToast={showToast} />,
    bizscope: <BizScopeList onView={setView} onToast={showToast} />,
    bizscopeDetail: <BizScopeDetail onView={setView} onToast={showToast} />,
    environments: <EnvironmentList onView={setView} onToast={showToast} />,
    ownership: <HostBinding onView={setView} onToast={showToast} />,
    applications: <ApplicationListPage onView={setView} onToast={showToast} />,
    services: (
      <ServiceCatalog onView={setView} onOverlay={setOverlay} onToast={showToast} />
    ),
    instances: <InstanceListPage onView={setView} onToast={showToast} />,
    topology: (
      <ServiceTopologyCanvas
        onView={setView}
        onOverlay={setOverlay}
        onToast={showToast}
      />
    ),

    // Ops Business Overlay: Deploy & FileDist
    adhoc: <AdhocExecutionPage onView={setView} onToast={showToast} />,
    components: <ComponentCatalogPage onView={setView} onToast={showToast} />,
    template: <TemplateDagCanvas onView={setView} onToast={showToast} />,
    credentials: <CredentialListPage onView={setView} onToast={showToast} />,
    execution: <DeployTaskList onView={setView} onToast={showToast} />,
    deployTaskDetail: <DeployTaskDetail onView={setView} onToast={showToast} />,
    fileLibrary: <FileLibraryPage onView={setView} onToast={showToast} />,
    filedist: <FiledistList onView={setView} onToast={showToast} />,
    filedistDetail: <FiledistDetail onView={setView} onToast={showToast} />,
    fileStorage: <FileStoragePage onToast={showToast} />,

    // Ops Business Overlay: Kubernetes (11 dedicated sub-pages + ClusterDetail)
    clusters: <ClusterList onView={setView} onToast={showToast} />,
    clusterDetail: <ClusterDetail onView={setView} onToast={showToast} />,
    k8s: <WorkloadList onView={setView} onToast={showToast} />,
    k8sPods: <PodList onView={setView} onToast={showToast} />,
    k8sService: <ServiceList onView={setView} onToast={showToast} />,
    k8sIngress: <IngressList onView={setView} onToast={showToast} />,
    k8sConfig: <ConfigSecretList onView={setView} onToast={showToast} />,
    k8sStorage: <StorageList onView={setView} onToast={showToast} />,
    k8sHelm: <HelmPanel onView={setView} onToast={showToast} />,
    k8sBackup: <BackupList onView={setView} onToast={showToast} />,
    k8sSync: <K8sSyncPage onView={setView} onToast={showToast} />,
    k8sAccess: <K8sAccessPage onView={setView} onToast={showToast} />,

    // Ops Business Overlay: ArgoCD (3 dedicated sub-pages)
    argocd: <ArgoCDList onToast={showToast} />,
    argoRepos: <ArgoRepoListPage onView={setView} onToast={showToast} />,
    argoServers: <ArgoServerListPage onView={setView} onToast={showToast} />,

    // Ops Business Overlay: Observability (6 dedicated sub-pages)
    observability: <MonitoringOverview onView={setView} onToast={showToast} />,
    dataSources: <DataSourceListPage onView={setView} onToast={showToast} />,
    metrics: <MonitoringCenter onView={setView} onToast={showToast} />,
    logs: <LogExplorer onView={setView} onToast={showToast} />,
    traces: <TraceExplorer onView={setView} onToast={showToast} />,
    alerts: <AlertCenter onView={setView} onToast={showToast} />,
  };

  const pages: Record<View, React.ReactNode> = {
    dashboard:
      dashboardMode === 'base' ? (
        baseDashboard
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-end px-1">
            {dashboardModeToggle}
          </div>
          <Dashboard
            onView={setView}
            onOverlay={setOverlay}
            onToast={showToast}
          />
        </div>
      ),
    ...basePages,
    ...businessPages,
  };

  return (
    <OpsWorkflowProvider>
      <K8sClusterProvider>
        <AppLayout<View>
          view={view}
          onView={setView}
          routerContract={opsShellRouterContract}
          overlay={overlay}
          onOverlay={setOverlay}
          mobileOpen={mobileOpen}
          onOpenMobile={() => setMobileOpen(true)}
          onCloseMobile={() => setMobileOpen(false)}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) =>
              prev.map((n) => ({ ...n, unread: false })),
            )
          }
          onMarkRead={(id) =>
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, unread: false } : n)),
            )
          }
          onConfirmDeploy={handleConfirmDeploy}
          toast={toast}
          onDismissToast={() => setToast(null)}
          onNotifyToast={showToast}
          operatorName={operatorName}
          tenantViewpoint={tenantViewpoint}
          onTenantViewpointChange={setTenantViewpoint}
          locked={locked}
          onLockScreen={() => {
            setOverlay(null);
            setLocked(true);
          }}
          onUnlockScreen={() => setLocked(false)}
          onLogout={handleLogout}
        >
          {pages[view]}
        </AppLayout>
      </K8sClusterProvider>
    </OpsWorkflowProvider>
  );
}
