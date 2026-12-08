export type View =
  | 'dashboard'
  | 'cmdb'
  | 'cmdbGroups'
  | 'cmdbLabels'
  | 'bizscope'
  | 'environments'
  | 'ownership'
  | 'applications'
  | 'services'
  | 'instances'
  | 'topology'
  | 'components'
  | 'template'
  | 'credentials'
  | 'execution'
  | 'fileLibrary'
  | 'filedist'
  | 'fileStorage'
  | 'clusters'
  | 'k8s'
  | 'k8sNetwork'
  | 'k8sHelm'
  | 'k8sAccess'
  | 'k8sBackup'
  | 'k8sSync'
  | 'argocd'
  | 'argoRepos'
  | 'argoServers'
  | 'observability'
  | 'dataSources'
  | 'metrics'
  | 'logs'
  | 'traces'
  | 'alerts'
  | 'profile';

export type Overlay = null | 'search' | 'notifications' | 'quick' | 'deployConfirm';

export type Tone = 'ok' | 'warn' | 'danger' | 'run' | 'idle';

export interface KpiItem {
  label: string;
  value: string;
  note: string;
  tone?: Tone;
}

export interface NavItem {
  label: string;
  view: View;
  section: string;
  sectionHeader?: string;
  children?: Array<{ label: string; view: View }>;
}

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

export interface NotificationItem {
  id: string;
  category: '待处理' | '变更' | '系统';
  title: string;
  desc: string;
  time: string;
  tone: Tone;
  unread: boolean;
  targetView?: View;
}
