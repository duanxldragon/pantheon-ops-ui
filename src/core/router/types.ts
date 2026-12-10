import type {
  BaseView,
  KpiItem,
  ModuleConfig as GenericModuleConfig,
  NavItem as GenericNavItem,
  NotificationItem as GenericNotificationItem,
  Overlay,
  PantheonLayer,
  RouteContractMeta as GenericRouteContractMeta,
  ShellRouterContract as GenericShellRouterContract,
  Tone,
} from '@pantheon/base-ui';

export type { BaseView, Overlay, Tone, PantheonLayer, KpiItem };

/**
 * 43 dedicated `business/*` views owned exclusively by `pantheon-ops-ui`
 * (38 primary/submenu views + 5 secondary detail route views, 100% aligned with real `pantheon-ops`).
 */
export type OpsBusinessView =
  | 'cmdb'
  | 'cmdbHostDetail'
  | 'cmdbGroups'
  | 'cmdbLabels'
  | 'bizscope'
  | 'bizscopeDetail'
  | 'environments'
  | 'ownership'
  | 'ownershipAllocated'
  | 'dbMysql'
  | 'dbPostgres'
  | 'mwRedis'
  | 'mwMq'
  | 'mwGateway'
  | 'applications'
  | 'services'
  | 'instances'
  | 'appDependencies'
  | 'topology'
  | 'adhoc'
  | 'components'
  | 'template'
  | 'credentials'
  | 'execution'
  | 'deployTaskDetail'
  | 'fileLibrary'
  | 'filedist'
  | 'filedistDetail'
  | 'fileStorage'
  | 'clusters'
  | 'clusterDetail'
  | 'k8s'
  | 'k8sPods'
  | 'k8sService'
  | 'k8sIngress'
  | 'k8sConfig'
  | 'k8sSecrets'
  | 'k8sStorage'
  | 'k8sPv'
  | 'k8sStorageClass'
  | 'k8sHelm'
  | 'k8sAccess'
  | 'k8sBackup'
  | 'k8sSync'
  | 'argocd'
  | 'argoRepos'
  | 'argoServers'
  | 'observability'
  | 'obsTargets'
  | 'dataSources'
  | 'metrics'
  | 'metricsApm'
  | 'logs'
  | 'traces'
  | 'alerts'
  | 'alertRules'
  | 'alertSilences'
  | 'alertChannels';

/**
 * Unified Ops view union: 23 inherited `BaseView`s + 38 `OpsBusinessView`s = 61 total views.
 */
export type View = BaseView | OpsBusinessView;

export type RouteContractMeta = GenericRouteContractMeta<View>;
export type ModuleConfig = GenericModuleConfig<View>;
export type NavItem = GenericNavItem<View>;
export type NotificationItem = GenericNotificationItem<View>;
export type ShellRouterContract = GenericShellRouterContract<View>;

export interface CatalogConfig {
  eyebrow: string;
  title: string;
  desc: string;
  action: string;
  stats: KpiItem[];
  columns: string[];
  rows: string[][];
  insight: {
    heading: string;
    title: string;
    body: string;
    tone?: 'warn' | 'danger' | 'info';
  };
}
