import type { ModuleConfig } from '../core/router/types';

/**
 * Mirrors `pantheon-ops/frontend/src/modules/businessOverlay.ts` (generated from `business-overlay.json`).
 * Declares all 8 Pantheon Ops `business/*` domains overlaid onto the Pantheon Base shell.
 */
export const overlayBusinessModules: ModuleConfig[] = [
  {
    name: 'CmdbModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'cmdb', path: '/business/cmdb/host', title: '主机资产', titleKey: 'business.cmdb.host', componentKey: 'business/cmdb/host/CmdbHostList', layer: 'business', pagePermission: 'business:cmdb:host:view' },
      { view: 'cmdbHostDetail', path: '/business/cmdb/host/:id', title: '主机资产详情', titleKey: 'business.cmdb.hostDetail', componentKey: 'business/cmdb/host/CmdbHostDetail', layer: 'business', pagePermission: 'business:cmdb:host:view', isSecondaryRoute: true, activeMenuView: 'cmdb' },
      { view: 'cmdbGroups', path: '/business/cmdb/group', title: '资产分组', titleKey: 'business.cmdb.group', componentKey: 'business/cmdb/group/CmdbGroupList', layer: 'business', pagePermission: 'business:cmdb:host:view' },
      { view: 'cmdbLabels', path: '/business/cmdb/label', title: '标签模型', titleKey: 'business.cmdb.label', componentKey: 'business/cmdb/label/CmdbLabelSchemaList', layer: 'business', pagePermission: 'business:cmdb:host:view' },
    ],
  },
  {
    name: 'BizScopeModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'bizscope', path: '/business/bizscope/list', title: '业务域总览', titleKey: 'business.bizscope.list', componentKey: 'business/bizscope/BizScopeList', layer: 'business', pagePermission: 'business:bizscope:view' },
      { view: 'bizscopeDetail', path: '/business/bizscope/:id', title: '业务域详情', titleKey: 'business.bizscope.detail', componentKey: 'business/bizscope/BizScopeDetail', layer: 'business', pagePermission: 'business:bizscope:view', isSecondaryRoute: true, activeMenuView: 'bizscope' },
      { view: 'environments', path: '/business/bizscope/environment', title: '环境管理', titleKey: 'business.bizscope.environment', componentKey: 'business/bizscope/EnvironmentList', layer: 'business', pagePermission: 'business:bizscope:view' },
      { view: 'ownership', path: '/business/bizscope/binding', title: '资源归属', titleKey: 'business.bizscope.binding', componentKey: 'business/bizscope/HostBinding', layer: 'business', pagePermission: 'business:bizscope:view' },
    ],
  },
  {
    name: 'ServiceModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'applications', path: '/business/service/application', title: '应用管理', titleKey: 'business.service.application', componentKey: 'business/service/ApplicationListPage', layer: 'business', pagePermission: 'business:service:view' },
      { view: 'services', path: '/business/service/catalog', title: '服务管理', titleKey: 'business.service.catalog', componentKey: 'business/service/ServiceCatalog', layer: 'business', pagePermission: 'business:service:view' },
      { view: 'instances', path: '/business/service/instance', title: '服务实例', titleKey: 'business.service.instance', componentKey: 'business/service/InstanceListPage', layer: 'business', pagePermission: 'business:service:view' },
      { view: 'topology', path: '/business/service/topology', title: '运行拓扑', titleKey: 'business.service.topology', componentKey: 'business/service/ServiceTopologyCanvas', layer: 'business', pagePermission: 'business:service:view' },
    ],
  },
  {
    name: 'DeployModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'adhoc', path: '/business/deploy/adhoc', title: '快速命令执行', titleKey: 'business.deploy.adhoc', componentKey: 'business/deploy/adhoc/AdhocExecutionPage', layer: 'business', pagePermission: 'business:deploy:execute' },
      { view: 'components', path: '/business/deploy/package', title: '软件组件', titleKey: 'business.deploy.package', componentKey: 'business/deploy/package/DeployPackageList', layer: 'business', pagePermission: 'business:deploy:view' },
      { view: 'template', path: '/business/deploy/template', title: '任务模板', titleKey: 'business.deploy.template', componentKey: 'business/deploy/template/DeployTemplateList', layer: 'business', pagePermission: 'business:deploy:view' },
      { view: 'credentials', path: '/business/deploy/credential', title: '部署凭据', titleKey: 'business.deploy.credential', componentKey: 'business/deploy/credential/DeployCredentialList', layer: 'business', pagePermission: 'business:deploy:view' },
      { view: 'execution', path: '/business/deploy/task', title: '部署任务', titleKey: 'business.deploy.task', componentKey: 'business/deploy/task/DeployTaskList', layer: 'business', pagePermission: 'business:deploy:view' },
      { view: 'deployTaskDetail', path: '/business/deploy/task/:id', title: '部署任务详情', titleKey: 'business.deploy.taskDetail', componentKey: 'business/deploy/task/DeployTaskDetail', layer: 'business', pagePermission: 'business:deploy:view', isSecondaryRoute: true, activeMenuView: 'execution' },
    ],
  },
  {
    name: 'FiledistModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'fileLibrary', path: '/business/filedist/library', title: '文件库', titleKey: 'business.filedist.library', componentKey: 'business/filedist/FileLibraryPage', layer: 'business', pagePermission: 'business:filedist:view' },
      { view: 'filedist', path: '/business/filedist/task', title: '分发任务', titleKey: 'business.filedist.task', componentKey: 'business/filedist/DistributionTaskList', layer: 'business', pagePermission: 'business:filedist:view' },
      { view: 'filedistDetail', path: '/business/filedist/task/:id', title: '分发任务详情', titleKey: 'business.filedist.taskDetail', componentKey: 'business/filedist/FiledistDetail', layer: 'business', pagePermission: 'business:filedist:view', isSecondaryRoute: true, activeMenuView: 'filedist' },
      { view: 'fileStorage', path: '/business/filedist/storage', title: '存储配置', titleKey: 'business.filedist.storage', componentKey: 'business/filedist/FiledistStoragePanel', layer: 'business', pagePermission: 'business:filedist:view' },
    ],
  },
  {
    name: 'K8sModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'clusters', path: '/business/k8s/cluster', title: '集群与节点', titleKey: 'business.k8s.cluster', componentKey: 'business/k8s/cluster/ClusterList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'clusterDetail', path: '/business/k8s/cluster/:id', title: '集群详情', titleKey: 'business.k8s.clusterDetail', componentKey: 'business/k8s/cluster/ClusterDetail', layer: 'business', pagePermission: 'business:k8s:view', isSecondaryRoute: true, activeMenuView: 'clusters' },
      { view: 'k8s', path: '/business/k8s/workload', title: '工作负载', titleKey: 'business.k8s.workload', componentKey: 'business/k8s/workload/WorkloadList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sPods', path: '/business/k8s/pod', title: '容器组 (Pods)', titleKey: 'business.k8s.pod', componentKey: 'business/k8s/pod/PodList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sService', path: '/business/k8s/service', title: '服务', titleKey: 'business.k8s.service', componentKey: 'business/k8s/service/ServiceList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sIngress', path: '/business/k8s/ingress', title: '应用路由', titleKey: 'business.k8s.ingress', componentKey: 'business/k8s/ingress/IngressList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sConfig', path: '/business/k8s/config', title: '配置与密文', titleKey: 'business.k8s.config', componentKey: 'business/k8s/config/ConfigSecretList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sStorage', path: '/business/k8s/storage', title: '存储管理', titleKey: 'business.k8s.storage', componentKey: 'business/k8s/storage/StorageList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sHelm', path: '/business/k8s/release', title: 'Helm 发布', titleKey: 'business.k8s.release', componentKey: 'business/k8s/release/ReleaseList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sBackup', path: '/business/k8s/backup', title: '备份与恢复', titleKey: 'business.k8s.backup', componentKey: 'business/k8s/backup/BackupList', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sSync', path: '/business/k8s/sync', title: '资源同步', titleKey: 'business.k8s.sync', componentKey: 'business/k8s/sync/K8sSyncPage', layer: 'business', pagePermission: 'business:k8s:view' },
      { view: 'k8sAccess', path: '/business/k8s/rbac', title: '访问控制', titleKey: 'business.k8s.rbac', componentKey: 'business/k8s/rbac/K8sAccessPage', layer: 'business', pagePermission: 'business:k8s:view' },
    ],
  },
  {
    name: 'CICDModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'argocd', path: '/business/cicd/argocd/applications', title: '应用交付', titleKey: 'business.cicd.argocd.applications', componentKey: 'business/cicd/argocd/ArgoCDList', layer: 'business', pagePermission: 'business:cicd:view' },
      { view: 'argoRepos', path: '/business/cicd/argocd/repositories', title: 'Git/Helm 仓库', titleKey: 'business.cicd.argocd.repositories', componentKey: 'business/cicd/argocd/ArgoRepoListPage', layer: 'business', pagePermission: 'business:cicd:view' },
      { view: 'argoServers', path: '/business/cicd/argocd/servers', title: 'ArgoCD 服务端', titleKey: 'business.cicd.argocd.servers', componentKey: 'business/cicd/argocd/ArgoServerListPage', layer: 'business', pagePermission: 'business:cicd:view' },
    ],
  },
  {
    name: 'ObservabilityModule',
    scope: 'business',
    ownerRepo: 'pantheon-ops',
    routes: [
      { view: 'observability', path: '/business/observability/overview', title: '统一概览', titleKey: 'business.observability.overview', componentKey: 'business/observability/MonitoringOverview', layer: 'business', pagePermission: 'business:observability:view' },
      { view: 'dataSources', path: '/business/observability/datasources', title: '数据源与采集', titleKey: 'business.observability.datasources', componentKey: 'business/observability/DataSourceListPage', layer: 'business', pagePermission: 'business:observability:view' },
      { view: 'metrics', path: '/business/observability/metrics', title: '指标查询', titleKey: 'business.observability.metrics', componentKey: 'business/observability/MonitoringCenter', layer: 'business', pagePermission: 'business:observability:view' },
      { view: 'logs', path: '/business/observability/logs', title: '日志检索', titleKey: 'business.observability.logs', componentKey: 'business/observability/LogExplorer', layer: 'business', pagePermission: 'business:observability:view' },
      { view: 'traces', path: '/business/observability/traces', title: '链路追踪', titleKey: 'business.observability.traces', componentKey: 'business/observability/TraceExplorer', layer: 'business', pagePermission: 'business:observability:view' },
      { view: 'alerts', path: '/business/observability/alerts', title: '告警中心', titleKey: 'business.observability.alerts', componentKey: 'business/observability/AlertCenter', layer: 'business', pagePermission: 'business:observability:view' },
    ],
  },
];

export const businessOverlayRoutes = overlayBusinessModules.flatMap((m) => m.routes);
