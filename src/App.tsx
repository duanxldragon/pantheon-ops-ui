/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import AppLayout from './core/layout/AppLayout';
import { initialNotifications } from './core/router/modules';
import type { NotificationItem, Overlay, View } from './core/router/types';
import {
  AlertCenter,
  ArgoCDList,
  BackupList,
  BizScopeList,
  CatalogResourcePage,
  CmdbHostList,
  DeployExecutionWorkbench,
  EnvironmentList,
  FiledistList,
  HelmPanel,
  HostBinding,
  K8sAccessPage,
  K8sSyncPage,
  LogExplorer,
  MonitoringCenter,
  MonitoringOverview,
  ServiceCatalog,
  ServiceList,
  ServiceTopologyCanvas,
  TemplateDagCanvas,
  TraceExplorer,
  WorkloadList,
} from './modules/business';
import { Dashboard } from './modules/platform';

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [toast, setToast] = useState<{ title: string; desc: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((title: string, desc: string) => {
    setToast({ title, desc });
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
    }, 3800);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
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
  }, []);

  const handleConfirmDeploy = () => {
    setOverlay(null);
    setView('execution');
    showToast('部署任务草稿已创建', '正在进入执行预览，尚未开始自动变更');
  };

  const pages: Record<View, React.ReactNode> = {
    dashboard: <Dashboard onView={setView} onOverlay={setOverlay} onToast={showToast} />,
    cmdb: <CmdbHostList onView={setView} onToast={showToast} />,
    cmdbGroups: <CatalogResourcePage key="cmdbGroups" kind="cmdbGroups" onToast={showToast} />,
    cmdbLabels: <CatalogResourcePage key="cmdbLabels" kind="cmdbLabels" onToast={showToast} />,
    bizscope: <BizScopeList onView={setView} onToast={showToast} />,
    environments: <EnvironmentList onToast={showToast} />,
    ownership: <HostBinding onToast={showToast} />,
    applications: <CatalogResourcePage key="applications" kind="applications" onToast={showToast} />,
    services: <ServiceCatalog onView={setView} onOverlay={setOverlay} onToast={showToast} />,
    instances: <CatalogResourcePage key="instances" kind="instances" onToast={showToast} />,
    topology: <ServiceTopologyCanvas onView={setView} onOverlay={setOverlay} onToast={showToast} />,
    components: <CatalogResourcePage key="components" kind="components" onToast={showToast} />,
    template: <TemplateDagCanvas onView={setView} onToast={showToast} />,
    credentials: <CatalogResourcePage key="credentials" kind="credentials" onToast={showToast} />,
    execution: <DeployExecutionWorkbench onView={setView} onToast={showToast} />,
    fileLibrary: <CatalogResourcePage key="fileLibrary" kind="fileLibrary" onToast={showToast} />,
    filedist: <FiledistList onToast={showToast} />,
    fileStorage: <CatalogResourcePage key="fileStorage" kind="fileStorage" onToast={showToast} />,
    clusters: <CatalogResourcePage key="clusters" kind="clusters" onToast={showToast} />,
    k8s: <WorkloadList onView={setView} onToast={showToast} />,
    k8sNetwork: <ServiceList onView={setView} onToast={showToast} />,
    k8sHelm: <HelmPanel onView={setView} onToast={showToast} />,
    k8sBackup: <BackupList onToast={showToast} />,
    k8sSync: <K8sSyncPage onToast={showToast} />,
    k8sAccess: <K8sAccessPage onToast={showToast} />,
    argocd: <ArgoCDList onToast={showToast} />,
    argoRepos: <CatalogResourcePage key="argoRepos" kind="argoRepos" onToast={showToast} />,
    argoServers: <CatalogResourcePage key="argoServers" kind="argoServers" onToast={showToast} />,
    observability: <MonitoringOverview onView={setView} onToast={showToast} />,
    dataSources: <CatalogResourcePage key="dataSources" kind="dataSources" onToast={showToast} />,
    metrics: <MonitoringCenter onToast={showToast} />,
    logs: <LogExplorer onView={setView} onToast={showToast} />,
    traces: <TraceExplorer onView={setView} onToast={showToast} />,
    alerts: <AlertCenter onView={setView} onToast={showToast} />,
  };

  return (
    <AppLayout
      view={view}
      onView={setView}
      overlay={overlay}
      onOverlay={setOverlay}
      mobileOpen={mobileOpen}
      onOpenMobile={() => setMobileOpen(true)}
      onCloseMobile={() => setMobileOpen(false)}
      notifications={notifications}
      onMarkAllRead={() =>
        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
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
    >
      {pages[view]}
    </AppLayout>
  );
}
