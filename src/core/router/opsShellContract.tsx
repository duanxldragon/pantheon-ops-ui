import React from 'react';
import {
  Activity,
  Box,
  Boxes,
  FolderSync,
  GitBranch,
  Layers,
  Network,
  Rocket,
  Server,
  Terminal,
} from 'lucide-react';
import type { DynamicModuleRecord } from '@pantheon/base-ui';
import {
  activeMenuMap,
  navItems,
  sectionMap,
  sectionTitles,
  viewPaths,
  viewPermissions,
  viewTitles,
} from './modules';
import type { ShellRouterContract } from './types';

export const opsSectionIcons: Record<string, React.ReactNode> = {
  cmdb: <Server size={15} />,
  bizscope: <Layers size={15} />,
  services: <Network size={15} />,
  deploy: <Rocket size={15} />,
  filedist: <FolderSync size={15} />,
  k8s: <Boxes size={15} />,
  argocd: <GitBranch size={15} />,
  observability: <Activity size={15} />,
};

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
  topViewSwitches: [
    {
      views: ['services', 'topology'],
      labels: ['服务目录', '运行拓扑'],
    },
  ],
  quickActions: [
    {
      title: '批量导入 CMDB 主机',
      desc: '支持 SSH 免 Agent 清单批量纳管',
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
      title: '发起分批部署任务',
      desc: '进入部署变更预检与分批执行台',
      icon: <Rocket size={15} />,
      openOverlay: 'deployConfirm',
    },
    {
      title: '查看 K8s 工作负载',
      desc: '多集群 Deployment / Pod 实时状态',
      icon: <Box size={15} />,
      targetView: 'k8s',
    },
  ],
  recentSearchEntries: [
    {
      id: 'ops-rec-1',
      title: '主机资产台账 (CMDB)',
      subtitle: '/business/cmdb/host · 7 台受管主机',
      targetView: 'cmdb',
    },
    {
      id: 'ops-rec-2',
      title: '部署任务执行工作台',
      subtitle: '/business/deploy/task · 分批灰度与回滚',
      targetView: 'execution',
    },
    {
      id: 'ops-rec-3',
      title: 'K8s 工作负载与容器组',
      subtitle: '/business/k8s/workload · prod-k3s',
      targetView: 'k8s',
    },
    {
      id: 'ops-rec-4',
      title: '告警中心与可观测概览',
      subtitle: '/business/observability/alerts',
      targetView: 'alerts',
    },
  ],
};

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
