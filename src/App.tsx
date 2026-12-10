/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Shield, Terminal, X } from 'lucide-react';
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
  resolveInitialView,
  useBasePagesController,
  useViewUrlSync,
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
  adminWorkspaceRouterContract,
  isSystemAdminView,
  opsBusinessStaticModules,
  opsShellRouterContract,
  opsWorkspaceRouterContract,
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
  GatewayInstancePage,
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
  MqInstancePage,
  MysqlInstancePage,
  OpsWorkflowProvider,
  PodList,
  PostgresInstancePage,
  RedisInstancePage,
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
  footerText: 'Pantheon Ops · Cloud-Native Operations & Governance Platform',
  enableTabBar: false,
});

export type OpsWorkspaceMode = 'ops' | 'admin';

export default function App() {
  const [authenticated, setAuthenticated] = useState(true);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [operatorName, setOperatorName] = useState('Administrator');
  const [tenantViewpoint, setTenantViewpoint] = useState('platform');
  const [locked, setLocked] = useState(false);

  const [initialView] = useState<View>(() => resolveInitialView<View>(viewPaths, 'dashboard'));
  const [workspaceMode, setWorkspaceMode] = useState<OpsWorkspaceMode>(() =>
    isSystemAdminView(initialView) ? 'admin' : 'ops',
  );
  const [lastOpsView, setLastOpsView] = useState<View>(() =>
    isSystemAdminView(initialView) ? 'dashboard' : initialView,
  );
  const [lastAdminView, setLastAdminView] = useState<View>(() =>
    isSystemAdminView(initialView) ? initialView : 'dashboard',
  );

  const [view, setRawView] = useState<View>(initialView);
  useViewUrlSync(view, viewPaths);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [deployAck, setDeployAck] = useState(false);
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

  const setView = useCallback((nextView: View) => {
    setRawView(nextView);
    if (nextView === 'dashboard') {
      return;
    }
    if (isSystemAdminView(nextView)) {
      setWorkspaceMode('admin');
      setLastAdminView(nextView);
    } else {
      setWorkspaceMode('ops');
      setLastOpsView(nextView);
    }
  }, []);

  const handleSwitchWorkspace = (targetMode: OpsWorkspaceMode) => {
    if (targetMode === workspaceMode) return;
    setWorkspaceMode(targetMode);
    if (targetMode === 'admin') {
      setRawView(isSystemAdminView(lastAdminView) ? lastAdminView : 'dashboard');
    } else {
      setRawView(!isSystemAdminView(lastOpsView) ? lastOpsView : 'dashboard');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view, workspaceMode, authenticated]);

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
    setDeployAck(false);
    setOverlay(null);
    setView('deployTaskDetail');
    showToast('部署任务草稿已创建', '已切入实时 DAG 与主机执行详情台');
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
    setWorkspaceMode('ops');
    setRawView('dashboard');
    showToast(`欢迎回来，${displayName}`, '已进入 Pantheon Ops 统一运维控制台');
  };

  const workspaceSwitcher = (
    <div
      className="inline-flex items-center rounded-[4px] border border-[var(--border)] bg-[var(--surface-subtle)] p-0.5 mr-2 shrink-0"
      role="tablist"
      aria-label="切换业务工作区与后台管理"
    >
      <button
        type="button"
        role="tab"
        aria-selected={workspaceMode === 'ops'}
        onClick={() => handleSwitchWorkspace('ops')}
        className={`inline-flex items-center gap-1.5 rounded-[3px] border-0 px-2.5 py-1 text-[12px] transition-colors ${
          workspaceMode === 'ops'
            ? 'bg-[var(--primary)] font-semibold text-white shadow-xs'
            : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Terminal size={12} />
        <span className="hidden sm:inline">运维控制台</span>
        <span className="sm:hidden">运维</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={workspaceMode === 'admin'}
        onClick={() => handleSwitchWorkspace('admin')}
        className={`inline-flex items-center gap-1.5 rounded-[4px] border-0 px-2.5 py-1 text-[12px] transition-colors ${
          workspaceMode === 'admin'
            ? 'bg-[var(--primary)] font-semibold text-white shadow-xs'
            : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Shield size={12} />
        <span className="hidden sm:inline">系统管理</span>
        <span className="sm:hidden">后台</span>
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
          tag: 'PANTHEON OPS',
          headline: '统一云原生运维与交付控制面',
          desc: '贯通 CMDB 资产纳管、业务域分批、DAG 部署与多集群可观测闭环，并与企业后台权限治理清晰隔离。',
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
    ownership: <HostBinding fixedTab="idle" onView={setView} onToast={showToast} />,
    ownershipAllocated: (
      <HostBinding fixedTab="allocated" onView={setView} onToast={showToast} />
    ),

    // Ops Business Overlay: Independent Stateful Database & Middleware Services
    dbMysql: <MysqlInstancePage onView={setView} onToast={showToast} />,
    dbPostgres: <PostgresInstancePage onView={setView} onToast={showToast} />,
    mwRedis: <RedisInstancePage onView={setView} onToast={showToast} />,
    mwMq: <MqInstancePage onView={setView} onToast={showToast} />,
    mwGateway: <GatewayInstancePage onView={setView} onToast={showToast} />,

    // Ops Business Overlay: Upper-Layer Application Management
    applications: <ApplicationListPage onView={setView} onToast={showToast} />,
    services: (
      <ServiceCatalog onView={setView} onOverlay={setOverlay} onToast={showToast} />
    ),
    instances: (
      <InstanceListPage fixedTab="process" onView={setView} onToast={showToast} />
    ),
    appDependencies: (
      <InstanceListPage fixedTab="deps" onView={setView} onToast={showToast} />
    ),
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

    // Ops Business Overlay: Kubernetes (dedicated 2nd/3rd-level pages + ClusterDetail)
    clusters: <ClusterList onView={setView} onToast={showToast} />,
    clusterDetail: <ClusterDetail onView={setView} onToast={showToast} />,
    k8s: <WorkloadList onView={setView} onToast={showToast} />,
    k8sPods: <PodList onView={setView} onToast={showToast} />,
    k8sService: <ServiceList onView={setView} onToast={showToast} />,
    k8sIngress: <IngressList onView={setView} onToast={showToast} />,
    k8sConfig: (
      <ConfigSecretList fixedTab="configmap" onView={setView} onToast={showToast} />
    ),
    k8sSecrets: (
      <ConfigSecretList fixedTab="secret" onView={setView} onToast={showToast} />
    ),
    k8sStorage: (
      <StorageList fixedTab="pvc" onView={setView} onToast={showToast} />
    ),
    k8sPv: <StorageList fixedTab="pv" onView={setView} onToast={showToast} />,
    k8sStorageClass: (
      <StorageList fixedTab="sc" onView={setView} onToast={showToast} />
    ),
    k8sHelm: <HelmPanel onView={setView} onToast={showToast} />,
    k8sBackup: <BackupList onView={setView} onToast={showToast} />,
    k8sSync: <K8sSyncPage onView={setView} onToast={showToast} />,
    k8sAccess: <K8sAccessPage onView={setView} onToast={showToast} />,

    // Ops Business Overlay: ArgoCD (3 dedicated sub-pages)
    argocd: <ArgoCDList onToast={showToast} />,
    argoRepos: <ArgoRepoListPage onView={setView} onToast={showToast} />,
    argoServers: <ArgoServerListPage onView={setView} onToast={showToast} />,

    // Ops Business Overlay: Observability (11 dedicated 2nd/3rd-level sub-pages)
    observability: (
      <MonitoringOverview fixedMode="host" onView={setView} onToast={showToast} />
    ),
    metricsApm: (
      <MonitoringOverview fixedMode="service" onView={setView} onToast={showToast} />
    ),
    obsTargets: (
      <DataSourceListPage fixedTab="targets" onView={setView} onToast={showToast} />
    ),
    dataSources: (
      <DataSourceListPage fixedTab="backends" onView={setView} onToast={showToast} />
    ),
    metrics: <MonitoringCenter onView={setView} onToast={showToast} />,
    logs: <LogExplorer onView={setView} onToast={showToast} />,
    traces: <TraceExplorer onView={setView} onToast={showToast} />,
    alerts: <AlertCenter fixedTab="events" onView={setView} onToast={showToast} />,
    alertRules: (
      <AlertCenter fixedTab="rules" onView={setView} onToast={showToast} />
    ),
    alertSilences: (
      <AlertCenter fixedTab="silences" onView={setView} onToast={showToast} />
    ),
    alertChannels: (
      <AlertCenter fixedTab="channels" onView={setView} onToast={showToast} />
    ),
  };

  const pages: Record<View, React.ReactNode> = {
    dashboard:
      workspaceMode === 'admin' ? (
        baseDashboard
      ) : (
        <Dashboard
          onView={setView}
          onOverlay={setOverlay}
          onToast={showToast}
        />
      ),
    ...basePages,
    ...businessPages,
  };

  const opsDeployConfirmModal =
    overlay === 'deployConfirm' ? (
      <div className="overlay-scrim" onMouseDown={() => setOverlay(null)}>
        <section
          className="confirm-dialog"
          role="alertdialog"
          aria-label="确认创建生产部署任务"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <header className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[#fffaeb] border border-[#fedf89] text-[#b54708] grid place-items-center shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div className="flex-1">
              <h2>确认发起生产环境变更预检</h2>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setOverlay(null)}
              aria-label="关闭"
            >
              <X size={15} />
            </button>
          </header>

          <div className="confirm-summary">
            <div className="confirm-summary-row">
              <span>变更制品</span>
              <strong>payment-service v2.7.1</strong>
            </div>
            <div className="confirm-summary-row">
              <span>目标环境与范围</span>
              <strong>订单中心 · PROD 生产环境 · 3 台主机</strong>
            </div>
          </div>

          <label className="flex items-start gap-2 text-[13px] text-[var(--text-secondary)] my-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={deployAck}
              onChange={(e) => setDeployAck(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--primary)]"
            />
            <span>我已核对目标生产批次范围与当前活跃告警影响</span>
          </label>

          <footer className="flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => setOverlay(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!deployAck}
              onClick={handleConfirmDeploy}
            >
              确认进入执行台
            </button>
          </footer>
        </section>
      </div>
    ) : null;

  return (
    <OpsWorkflowProvider>
      <K8sClusterProvider>
        <AppLayout<View>
          view={view}
          onView={setView}
          routerContract={
            workspaceMode === 'admin'
              ? adminWorkspaceRouterContract
              : opsWorkspaceRouterContract
          }
          searchContract={opsShellRouterContract}
          headerWorkspaceSwitcher={workspaceSwitcher}
          customOverlayNode={opsDeployConfirmModal}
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
