import React from 'react';
import {
  Activity,
  Box,
  Boxes,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Network,
  Rocket,
  Server,
  Terminal,
} from 'lucide-react';
import {
  baseNavItems,
  baseViewPaths,
  type BaseView,
  type DynamicModuleRecord,
} from '@pantheon/base-ui';
import {
  activeMenuMap,
  navItems,
  opsBusinessNavItems,
  sectionMap,
  sectionTitles,
  viewPaths,
  viewPermissions,
  viewTitles,
} from './modules';
import type { NavItem, ShellRouterContract, View } from './types';

export const opsSectionIcons: Record<string, React.ReactNode> = {
  cmdb: <Server size={15} />,
  bizscope: <Layers size={15} />,
  database: <Database size={15} />,
  middleware: <Cpu size={15} />,
  services: <Network size={15} />,
  deploy: <Rocket size={15} />,
  k8s: <Boxes size={15} />,
  argocd: <GitBranch size={15} />,
  observability: <Activity size={15} />,
};

export const opsOnlyNavItems: NavItem[] = [
  {
    label: '运维工作台',
    view: 'dashboard',
    section: 'dashboard',
    sectionHeader: '态势总览',
    layer: 'platform',
  },
  ...opsBusinessNavItems,
];

export const adminOnlyNavItems: NavItem[] = (baseNavItems as NavItem[]).map(
  (item, idx) =>
    idx === 0
      ? { ...item, label: '平台治理概览', sectionHeader: '后台管理总览' }
      : item,
);

const sharedQuickActions: ShellRouterContract['quickActions'] = [
  {
    title: '批量录入 CMDB 主机',
    desc: '支持手工清单或一次性 SSH 硬件规格探测',
    icon: <Server size={15} />,
    targetView: 'cmdb',
  },
  {
    title: '快速命令执行 (Ad-hoc)',
    desc: '复用托管凭据批量执行巡检脚本',
    icon: <Terminal size={15} />,
    targetView: 'adhoc',
  },
  {
    title: '发起主机部署任务',
    desc: '面向虚拟机下发软件包、组件或进程升级',
    icon: <Rocket size={15} />,
    openOverlay: 'deployConfirm',
  },
  {
    title: '查看 K8s 工作负载',
    desc: '多集群 Deployment / Pod 实时状态',
    icon: <Box size={15} />,
    targetView: 'k8s',
  },
];

const sharedRecentSearch: ShellRouterContract['recentSearchEntries'] = [
  {
    id: 'ops-rec-1',
    title: '主机资产台账 (CMDB)',
    subtitle: '7 台受管主机 · 支持 SSH 批量导入',
    targetView: 'cmdb',
  },
  {
    id: 'ops-rec-2',
    title: '部署任务列表与 DAG 执行台',
    subtitle: '分批灰度滚动发布与单机回滚',
    targetView: 'execution',
  },
  {
    id: 'ops-rec-3',
    title: 'K8s 工作负载与容器组',
    subtitle: 'prod-k3s · 多集群容器编排',
    targetView: 'k8s',
  },
  {
    id: 'ops-rec-4',
    title: '告警中心与可观测概览',
    subtitle: '基础设施指标与服务 RED 信号联动',
    targetView: 'alerts',
  },
];

/**
 * Full unified contract (used for global `⌘K` search, opened tabs & breadcrumbs across workspaces).
 */
export const opsShellRouterContract: ShellRouterContract = {
  homeView: 'dashboard',
  navItems,
  sectionMap,
  sectionTitles,
  sectionIcons: opsSectionIcons,
  viewTitles,
  viewPaths,
  viewPermissions,
  activeMenuMap,
  searchPlaceholder: '搜索主机 IP、服务、集群、系统菜单…',
  showQuickActionButton: true,
  quickActionLabel: '运维操作',
  topViewSwitches: [
    {
      views: ['instances', 'topology'],
      labels: ['组件与实例', '服务依赖图'],
    },
  ],
  quickActions: sharedQuickActions,
  recentSearchEntries: sharedRecentSearch,
};

/**
 * Scenario B: High-frequency Cloud-Native Operations Console workspace.
 */
export const opsWorkspaceRouterContract: ShellRouterContract = {
  ...opsShellRouterContract,
  navItems: opsOnlyNavItems,
  searchPlaceholder: '搜索主机 IP、服务、集群、任务…',
  showQuickActionButton: true,
  quickActionLabel: '运维操作',
};

/**
 * Scenario A: Low-frequency Back-Office System Governance Admin workspace.
 */
export const adminWorkspaceRouterContract: ShellRouterContract = {
  ...opsShellRouterContract,
  navItems: adminOnlyNavItems,
  searchPlaceholder: '搜索后台菜单、权限、配置…',
  showQuickActionButton: false,
  quickActions: undefined,
  topViewSwitches: [],
};

export function isSystemAdminView(v: View): boolean {
  return v !== 'dashboard' && Object.prototype.hasOwnProperty.call(baseViewPaths, v as BaseView);
}

export const opsBusinessStaticModules: DynamicModuleRecord[] = [
  {
    id: 'ops-mod-cmdb',
    code: 'business-cmdb',
    name: 'CMDB 资产分组与标签模型',
    kind: 'business_static',
    layer: 'business/cmdb',
    tableName: 'cmdb_hosts, cmdb_groups, cmdb_labels',
    routePrefix: '/business/cmdb/*',
    permPrefix: 'business:cmdb:*',
    status: 'mounted',
    updatedAt: '2026-12-09 09:00:00',
  },
  {
    id: 'ops-mod-deploy',
    code: 'business-deploy-filedist',
    name: '安装部署 DAG 与受控文件分发',
    kind: 'business_static',
    layer: 'business/deploy · business/filedist',
    tableName: 'deploy_tasks, deploy_templates, filedist_tasks',
    routePrefix: '/business/deploy/* · /business/filedist/*',
    permPrefix: 'business:deploy:*',
    status: 'mounted',
    updatedAt: '2026-12-09 09:00:00',
  },
  {
    id: 'ops-mod-k8s-obs',
    code: 'business-k8s-observability',
    name: '多集群 K8s / ArgoCD 与统一可观测中心',
    kind: 'business_static',
    layer: 'business/k8s · business/observability',
    tableName: 'k8s_clusters, argo_servers, obs_datasources',
    routePrefix: '/business/k8s/* · /business/observability/*',
    permPrefix: 'business:k8s:*',
    status: 'mounted',
    updatedAt: '2026-12-09 09:00:00',
  },
];
