import React, { createContext, useContext, useMemo, useState } from 'react';
import type { Tone } from '../../../core/router/types';

export type HostLifecycleStatus = '在线' | '离线' | '异常' | '维护中' | '待分配';
export type HostMonitoringStatus = '采集中' | '未装采集器' | '采集异常';

export interface OpsHostAsset {
  id: string;
  name: string;
  ip: string;
  sshPort: number;
  sshUser: string;
  credentialName: string;
  env: string;
  domain: string;
  role: string;
  batchGroup?: string;
  installedComponents?: string[];
  monitoringStatus?: HostMonitoringStatus;
  labels?: Record<string, string>;
  cpuCores: number;
  memGb: number;
  diskGb: number;
  cpuPct: number;
  memPct: number;
  diskPct: number;
  os: string;
  kernel: string;
  status: HostLifecycleStatus;
  tone: Tone;
  seen: string;
  owner: string;
  boundServices: string[];
  alert: string;
}

export type CredentialKind =
  | 'SSH 密码'
  | 'SSH 私钥'
  | 'SSH + Sudo 提权'
  | 'Harbor 镜像仓'
  | 'Agent Token';

export interface OpsCredentialRecord {
  id: string;
  name: string;
  kind: CredentialKind;
  username: string;
  scope: string;
  source: '手动创建' | '密钥轮换同步' | 'CMDB 批量纳管沉淀';
  lastVerified: string;
  expiresDays: number;
  status: '可用' | '即将过期' | '验证失败';
  tone: Tone;
}

export interface OpsServiceInstanceRecord {
  id: string;
  serviceName: string;
  appName: string;
  domain: string;
  carrier: '主机进程 (VM)' | 'Kubernetes Pod';
  hostOrPod: string;
  endpoint: string;
  env: string;
  version: string;
  baselineVersion: string;
  status: '健康' | '版本漂移' | '异常';
  tone: Tone;
}

export type DatabaseEngineKind = 'MySQL' | 'PostgreSQL';

export interface OpsDatabaseInstanceRecord {
  id: string;
  name: string;
  engine: DatabaseEngineKind;
  version: string;
  clusterName: string;
  role: 'Primary 主库' | 'Replica 只读从库' | 'Standalone 单机';
  hostName: string;
  hostIp: string;
  port: number;
  connections: string;
  replicationLag: string;
  qps: string;
  slowQueries24h: number;
  storageUsed: string;
  backupPolicy: string;
  exporterEndpoint: string;
  owner: string;
  status: '健康' | '连接池高负载' | '主从延迟';
  tone: Tone;
}

export type MiddlewareEngineKind = 'Redis' | 'MQ' | 'Nginx';

export interface OpsMiddlewareInstanceRecord {
  id: string;
  name: string;
  kind: MiddlewareEngineKind;
  engineLabel: string;
  version: string;
  modeRole: string;
  hostName: string;
  hostIp: string;
  port: number;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
  configPath: string;
  exporterEndpoint: string;
  owner: string;
  status: '健康' | '消费堆积' | '内存高水位' | '异常';
  tone: Tone;
}

export interface OpsAppInfraRefRecord {
  id: string;
  appName: string;
  category: '数据库' | 'Redis 缓存' | 'MQ 消息队列' | 'Nginx 网关';
  targetId: string;
  targetName: string;
  endpoint: string;
  purpose: string;
  targetView: 'dbMysql' | 'dbPostgres' | 'mwRedis' | 'mwMq' | 'mwGateway';
}

export type SoftwareComponentCategory =
  | '监控与可观测采集'
  | '基础运行时与中间件'
  | '业务应用制品';

export interface OpsSoftwareComponent {
  id: string;
  name: string;
  displayName: string;
  category: SoftwareComponentCategory;
  version: string;
  availableVersions: string[];
  sourceRepo: string;
  arch: string;
  defaultPort: string;
  healthCheck: string;
  description: string;
  isObservabilityAgent?: boolean;
  serviceBindingName?: string;
  status: '已验证可用' | '存在安全更新';
  tone: Tone;
}

export type DeployJobStatus =
  | '部分失败'
  | '执行中'
  | '待审批'
  | '全部成功'
  | '草稿'
  | '已暂停'
  | '已取消';

export interface OpsDeployJobRecord {
  id: string;
  name: string;
  kind: '组件安装' | '采集器接入' | '服务发布';
  service: string;
  fromVer: string;
  targetVer: string;
  domain: string;
  env: string;
  template: string;
  strategy: string;
  credentialName: string;
  targetIps: string[];
  status: DeployJobStatus;
  createdAt: string;
  duration: string;
  note: string;
}

export interface OpsHostGroupRecord {
  id: string;
  name: string;
  kind: '发布批次分组' | '动态规则分组' | '静态人工分组';
  domain: string;
  ruleExpr: string;
  batchMatch?: string;
  roleMatch?: string;
  manualIps: string[];
  description: string;
}

export interface OpsObservabilityDataSource {
  id: string;
  name: string;
  kind: 'Prometheus' | 'VictoriaMetrics' | 'Loki' | 'Tempo' | 'Alertmanager';
  signal: '指标 (Metrics)' | '日志 (Logs)' | '链路 (Traces)' | '告警路由';
  endpoint: string;
  scope: string;
  scrapeInterval: string;
  latencyMs: number;
  status: '健康' | '查询偏慢' | '连接异常';
  tone: Tone;
}

export interface OpsFiledistTargetItem {
  host: string;
  ip: string;
  conn: string;
  pct: number;
  hash: string;
  result: string;
  tone: 'ok' | 'run' | 'danger';
  errorDiagnostic?: string;
}

export interface OpsFiledistJobRecord {
  id: string;
  name: string;
  fileName: string;
  fileVersion: string;
  fileSize: string;
  sha256: string;
  remotePath: string;
  fileMode: string;
  ownerGroup: string;
  batchPolicy: string;
  rateLimit: string;
  status: '分发中' | '部分阻塞' | '已完成' | '已取消';
  tone: Tone;
  createdAt: string;
  operator: string;
  targets: OpsFiledistTargetItem[];
}

const INITIAL_FILEDIST_JOBS: OpsFiledistJobRecord[] = [
  {
    id: 'FD-2841',
    name: 'nginx-prod-config',
    fileName: 'nginx.conf',
    fileVersion: 'v18',
    fileSize: '12.8 KB',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    remotePath: '/etc/nginx/nginx.conf',
    fileMode: '0644',
    ownerGroup: 'root:root',
    batchPolicy: '每批 8 台 · 间隔 10s',
    rateLimit: '20 MB/s',
    status: '部分阻塞',
    tone: 'danger',
    createdAt: '2026-12-09 14:18:06',
    operator: 'order_ops',
    targets: [
      { host: 'ops-prod-01', ip: '10.24.6.21', conn: '已连接 (prod-deploy-key)', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
      { host: 'ops-prod-02', ip: '10.24.6.22', conn: '已连接 (prod-deploy-key)', pct: 72, hash: '分片传输中', result: '传输中', tone: 'run' },
      {
        host: 'ops-prod-03',
        ip: '10.24.6.23',
        conn: 'HostKey 指纹变化',
        pct: 0,
        hash: '待核验指纹',
        result: '已阻塞',
        tone: 'danger',
        errorDiagnostic: 'SSH_HOSTKEY_CHANGED: 远端 ED25519 公钥指纹与基线不一致，需人工复核后放行',
      },
    ],
  },
  {
    id: 'FD-2840',
    name: 'otel-collector-binary-sync',
    fileName: 'node_exporter',
    fileVersion: '1.8.2',
    fileSize: '11.2 MB',
    sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    remotePath: '/usr/local/bin/node_exporter',
    fileMode: '0755',
    ownerGroup: 'root:root',
    batchPolicy: '每批 10 台 · 间隔 5s',
    rateLimit: '50 MB/s',
    status: '已完成',
    tone: 'ok',
    createdAt: '2026-12-09 11:05:22',
    operator: 'admin',
    targets: [
      { host: 'ops-prod-01', ip: '10.24.6.21', conn: '已连接', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
      { host: 'mysql-order-01', ip: '10.24.8.10', conn: '已连接', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
    ],
  },
  {
    id: 'FD-2838',
    name: 'systemd-logrotate-policy',
    fileName: 'logrotate.sh',
    fileVersion: 'v4',
    fileSize: '3.2 KB',
    sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
    remotePath: '/etc/cron.daily/pantheon-logrotate.sh',
    fileMode: '0750',
    ownerGroup: 'root:root',
    batchPolicy: '全量并发',
    rateLimit: '不限速',
    status: '已完成',
    tone: 'ok',
    createdAt: '2026-12-08 16:40:10',
    operator: 'admin',
    targets: [
      { host: 'ops-prod-01', ip: '10.24.6.21', conn: '已连接', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
      { host: 'ops-prod-02', ip: '10.24.6.22', conn: '已连接', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
      { host: 'ops-prod-03', ip: '10.24.6.23', conn: '已连接', pct: 100, hash: 'SHA-256 一致', result: '落盘成功', tone: 'ok' },
    ],
  },
];

export interface ObservabilityFocusState {
  mode: 'host' | 'service';
  domain: string;
  hostIp: string;
  serviceName: string;
}

const INITIAL_HOSTS: OpsHostAsset[] = [
  {
    id: 'host-ops-prod-01',
    name: 'ops-prod-01',
    ip: '10.24.6.21',
    sshPort: 22,
    sshUser: 'deploy',
    credentialName: 'prod-deploy-key',
    env: '生产环境',
    domain: '订单中心',
    role: 'api',
    batchGroup: '第 1 批 · 灰度先行',
    installedComponents: ['otel-obs-agent', 'jdk-21', 'nginx-gateway', 'order-api'],
    monitoringStatus: '采集中',
    labels: {
      env: 'prod',
      os_family: 'rocky-9',
      role: 'api',
      zone: 'sh-az1',
    },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 42,
    memPct: 58,
    diskPct: 44,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '在线',
    tone: 'ok',
    seen: '15 秒前',
    owner: '订单研发组',
    boundServices: ['order-api', 'payment-service'],
    alert: '',
  },
  {
    id: 'host-ops-prod-02',
    name: 'ops-prod-02',
    ip: '10.24.6.22',
    sshPort: 22,
    sshUser: 'deploy',
    credentialName: 'prod-deploy-key',
    env: '生产环境',
    domain: '订单中心',
    role: 'api',
    batchGroup: '第 2 批 · 生产主力',
    installedComponents: ['otel-obs-agent', 'jdk-21', 'order-api'],
    monitoringStatus: '采集异常',
    labels: {
      env: 'prod',
      os_family: 'rocky-9',
      role: 'api',
      zone: 'sh-az2',
    },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 78,
    memPct: 81,
    diskPct: 93,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '异常',
    tone: 'danger',
    seen: '8 分钟前',
    owner: '订单研发组',
    boundServices: ['order-api'],
    alert: '/data 数据盘使用率达 93%，且最近一次 Exporter 指标拉取延迟偏高。',
  },
  {
    id: 'host-ops-prod-03',
    name: 'ops-prod-03',
    ip: '10.24.6.23',
    sshPort: 22,
    sshUser: 'deploy',
    credentialName: 'prod-deploy-key',
    env: '生产环境',
    domain: '订单中心',
    role: 'worker',
    batchGroup: '第 2 批 · 生产主力',
    installedComponents: ['otel-obs-agent', 'jdk-21', 'redis-server'],
    monitoringStatus: '采集中',
    labels: {
      env: 'prod',
      os_family: 'ubuntu-24',
      role: 'cache',
      zone: 'sh-az1',
    },
    cpuCores: 16,
    memGb: 64,
    diskGb: 800,
    cpuPct: 36,
    memPct: 49,
    diskPct: 40,
    os: 'Ubuntu 24.04 LTS',
    kernel: '6.8.0-45-generic',
    status: '在线',
    tone: 'ok',
    seen: '12 秒前',
    owner: '订单研发组',
    boundServices: ['inventory-service'],
    alert: '',
  },
  {
    id: 'host-mysql-order-01',
    name: 'mysql-order-01',
    ip: '10.24.8.10',
    sshPort: 22,
    sshUser: 'dba_ops',
    credentialName: 'dba-sudo-ticket',
    env: '生产环境',
    domain: '订单中心',
    role: 'db',
    batchGroup: '独立存储批次',
    installedComponents: ['otel-obs-agent', 'mysql-server'],
    monitoringStatus: '采集中',
    labels: {
      env: 'prod',
      os_family: 'debian-12',
      role: 'db',
      zone: 'sh-az1',
    },
    cpuCores: 16,
    memGb: 128,
    diskGb: 2000,
    cpuPct: 54,
    memPct: 76,
    diskPct: 62,
    os: 'Debian 12.7',
    kernel: '6.1.0-25-amd64',
    status: '在线',
    tone: 'ok',
    seen: '10 秒前',
    owner: 'DBA 团队',
    boundServices: ['mysql-order'],
    alert: '',
  },
  {
    id: 'host-infra-gw-01',
    name: 'infra-gateway-01',
    ip: '10.24.9.41',
    sshPort: 22,
    sshUser: 'ops',
    credentialName: 'infra-ssh-key',
    env: '生产环境',
    domain: '未关联',
    role: 'gateway',
    installedComponents: ['otel-obs-agent', 'nginx-gateway'],
    monitoringStatus: '采集中',
    labels: { env: 'prod', os_family: 'rocky-9', role: 'gateway', zone: 'sh-az1' },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 24,
    memPct: 38,
    diskPct: 22,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '在线',
    tone: 'ok',
    seen: '10 秒前',
    owner: '基础架构组',
    boundServices: ['nginx-gateway'],
    alert: '',
  },
  {
    id: 'host-vm-pool-02',
    name: 'vm-compute-02',
    ip: '10.24.9.42',
    sshPort: 22,
    sshUser: 'root',
    credentialName: 'infra-ssh-key',
    env: '通用环境',
    domain: '未关联',
    role: 'compute',
    installedComponents: [],
    monitoringStatus: '未装采集器',
    labels: { env: 'common', os_family: 'rocky-9', role: 'compute', zone: 'sh-az2' },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 3,
    memPct: 10,
    diskPct: 12,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '在线',
    tone: 'ok',
    seen: '1 分钟前',
    owner: '基础设施管理员',
    boundServices: [],
    alert: '',
  },
  {
    id: 'host-qa-runner-02',
    name: 'qa-runner-02',
    ip: '10.25.2.18',
    sshPort: 22,
    sshUser: 'ops',
    credentialName: 'init-delivery-batch-pass',
    env: '测试环境',
    domain: '会员中心',
    role: 'worker',
    batchGroup: '第 1 批 · 灰度先行',
    installedComponents: ['otel-obs-agent'],
    monitoringStatus: '采集中',
    labels: {
      env: 'test',
      os_family: 'rocky-9',
      role: 'worker',
      zone: 'sh-az1',
    },
    cpuCores: 4,
    memGb: 16,
    diskGb: 200,
    cpuPct: 12,
    memPct: 34,
    diskPct: 48,
    os: 'Rocky Linux 9.3',
    kernel: '5.14.0-362.el9',
    status: '维护中',
    tone: 'warn',
    seen: '5 分钟前',
    owner: '效能工程组',
    boundServices: [],
    alert: '',
  },
];

const INITIAL_CREDENTIALS: OpsCredentialRecord[] = [
  {
    id: 'cred-1',
    name: 'prod-deploy-key',
    kind: 'SSH 私钥',
    username: 'deploy',
    scope: '订单中心 / 生产环境',
    source: '手动创建',
    lastVerified: '2 分钟前',
    expiresDays: 180,
    status: '可用',
    tone: 'ok',
  },
  {
    id: 'cred-2',
    name: 'infra-ssh-key',
    kind: 'SSH 私钥',
    username: 'ops',
    scope: '通用虚拟机与接入网关节点',
    source: '密钥轮换同步',
    lastVerified: '1 分钟前',
    expiresDays: 90,
    status: '可用',
    tone: 'ok',
  },
  {
    id: 'cred-3',
    name: 'dba-sudo-ticket',
    kind: 'SSH + Sudo 提权',
    username: 'dba_ops',
    scope: '订单中心 / 数据库主机',
    source: '手动创建',
    lastVerified: '10 分钟前',
    expiresDays: 90,
    status: '可用',
    tone: 'ok',
  },
  {
    id: 'cred-4',
    name: 'legacy-root-pass',
    kind: 'SSH 密码',
    username: 'root',
    scope: '存量账务主机',
    source: '手动创建',
    lastVerified: '2 天前',
    expiresDays: 12,
    status: '即将过期',
    tone: 'warn',
  },
  {
    id: 'cred-5',
    name: 'vm-agent-bootstrap-token',
    kind: 'Agent Token',
    username: 'pantheon-agent',
    scope: '虚拟机软件组件与采集器接入',
    source: '手动创建',
    lastVerified: '25 分钟前',
    expiresDays: 240,
    status: '可用',
    tone: 'ok',
  },
];

const INITIAL_SERVICE_INSTANCES: OpsServiceInstanceRecord[] = [
  {
    id: 'inst-order-vm-01',
    serviceName: 'order-api',
    appName: '订单应用',
    domain: '订单中心',
    carrier: '主机进程 (VM)',
    hostOrPod: 'ops-prod-01',
    endpoint: '10.24.6.21:8080',
    env: '生产环境',
    version: 'v4.12.0',
    baselineVersion: 'v4.12.0',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'inst-order-vm-02',
    serviceName: 'order-api',
    appName: '订单应用',
    domain: '订单中心',
    carrier: '主机进程 (VM)',
    hostOrPod: 'ops-prod-02',
    endpoint: '10.24.6.22:8080',
    env: '生产环境',
    version: 'v4.12.0',
    baselineVersion: 'v4.12.0',
    status: '异常',
    tone: 'danger',
  },
  {
    id: 'inst-worker-vm-01',
    serviceName: 'order-worker',
    appName: '订单应用',
    domain: '订单中心',
    carrier: '主机进程 (VM)',
    hostOrPod: 'ops-prod-03',
    endpoint: '10.24.6.23:8088',
    env: '生产环境',
    version: 'v4.12.0',
    baselineVersion: 'v4.12.0',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'inst-pay-vm-01',
    serviceName: 'payment-service',
    appName: '支付应用',
    domain: '订单中心',
    carrier: '主机进程 (VM)',
    hostOrPod: 'ops-prod-01',
    endpoint: '10.24.6.21:8090',
    env: '生产环境',
    version: 'v2.7.0',
    baselineVersion: 'v2.7.1',
    status: '版本漂移',
    tone: 'warn',
  },
];

const INITIAL_DATABASE_INSTANCES: OpsDatabaseInstanceRecord[] = [
  {
    id: 'db-mysql-trade-m',
    name: 'mysql-trade-primary',
    engine: 'MySQL',
    version: '8.4.3',
    clusterName: 'mysql-trade-ha',
    role: 'Primary 主库',
    hostName: 'mysql-order-01',
    hostIp: '10.24.8.10',
    port: 3306,
    connections: '482 / 500 (96%)',
    replicationLag: '0ms (GTID 半同步)',
    qps: '4,260 QPS',
    slowQueries24h: 34,
    storageUsed: '1.18 / 2.0 TiB',
    backupPolicy: '每日 02:30 XtraBackup 全量 + Binlog 归档',
    exporterEndpoint: '10.24.8.10:9104/metrics',
    owner: 'DBA 团队',
    status: '连接池高负载',
    tone: 'warn',
  },
  {
    id: 'db-mysql-trade-r1',
    name: 'mysql-trade-replica-01',
    engine: 'MySQL',
    version: '8.4.3',
    clusterName: 'mysql-trade-ha',
    role: 'Replica 只读从库',
    hostName: 'ops-prod-03',
    hostIp: '10.24.6.23',
    port: 3307,
    connections: '164 / 500 (33%)',
    replicationLag: '8ms',
    qps: '2,890 QPS',
    slowQueries24h: 2,
    storageUsed: '1.18 / 1.6 TiB',
    backupPolicy: '从库冷备快照',
    exporterEndpoint: '10.24.6.23:9104/metrics',
    owner: 'DBA 团队',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'db-mysql-member-01',
    name: 'mysql-member-standalone',
    engine: 'MySQL',
    version: '8.0.39',
    clusterName: 'mysql-member',
    role: 'Standalone 单机',
    hostName: 'vm-compute-02',
    hostIp: '10.24.9.42',
    port: 3306,
    connections: '58 / 300 (19%)',
    replicationLag: '单机无从库',
    qps: '740 QPS',
    slowQueries24h: 0,
    storageUsed: '186 / 500 GiB',
    backupPolicy: '每日 03:00 逻辑备份',
    exporterEndpoint: '10.24.9.42:9104/metrics',
    owner: 'DBA 团队',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'db-pg-analytics-m',
    name: 'pg-billing-primary',
    engine: 'PostgreSQL',
    version: '16.4',
    clusterName: 'pg-billing-patroni',
    role: 'Primary 主库',
    hostName: 'ops-prod-01',
    hostIp: '10.24.6.21',
    port: 5432,
    connections: '112 / 400 (28%)',
    replicationLag: '0B (WAL Streaming)',
    qps: '1,950 TPS',
    slowQueries24h: 3,
    storageUsed: '240 / 500 GiB',
    backupPolicy: 'pgBackRest 增量 + WAL 连续归档',
    exporterEndpoint: '10.24.6.21:9187/metrics',
    owner: 'DBA 团队',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'db-pg-analytics-r1',
    name: 'pg-billing-standby-01',
    engine: 'PostgreSQL',
    version: '16.4',
    clusterName: 'pg-billing-patroni',
    role: 'Replica 只读从库',
    hostName: 'ops-prod-02',
    hostIp: '10.24.6.22',
    port: 5432,
    connections: '74 / 400 (18%)',
    replicationLag: '14ms (WAL Replay)',
    qps: '1,120 QPS',
    slowQueries24h: 1,
    storageUsed: '240 / 500 GiB',
    backupPolicy: 'Patroni 自动故障切换候选节点',
    exporterEndpoint: '10.24.6.22:9187/metrics',
    owner: 'DBA 团队',
    status: '健康',
    tone: 'ok',
  },
];

const INITIAL_MIDDLEWARE_INSTANCES: OpsMiddlewareInstanceRecord[] = [
  {
    id: 'mw-redis-trade-m',
    name: 'redis-trade-sentinel-m',
    kind: 'Redis',
    engineLabel: 'Redis 7',
    version: '7.4.1',
    modeRole: 'Sentinel 哨兵主节点',
    hostName: 'ops-prod-03',
    hostIp: '10.24.6.23',
    port: 6379,
    primaryMetricLabel: '内存水位 / 淘汰',
    primaryMetricValue: '18.4 / 32 GiB (volatile-lru)',
    secondaryMetricLabel: '命中率 / 吞吐',
    secondaryMetricValue: '99.4% · 26.8k ops/s',
    configPath: '/etc/redis/redis.conf',
    exporterEndpoint: '10.24.6.23:9121/metrics',
    owner: '中间件平台组',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'mw-redis-trade-r1',
    name: 'redis-trade-sentinel-r1',
    kind: 'Redis',
    engineLabel: 'Redis 7',
    version: '7.4.1',
    modeRole: 'Sentinel 哨兵从节点',
    hostName: 'ops-prod-01',
    hostIp: '10.24.6.21',
    port: 6379,
    primaryMetricLabel: '内存水位 / 同步',
    primaryMetricValue: '18.4 / 32 GiB (offset 0B)',
    secondaryMetricLabel: '命中率 / 吞吐',
    secondaryMetricValue: '99.2% · 14.1k ops/s',
    configPath: '/etc/redis/redis.conf',
    exporterEndpoint: '10.24.6.21:9121/metrics',
    owner: '中间件平台组',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'mw-redis-session',
    name: 'redis-session-standalone',
    kind: 'Redis',
    engineLabel: 'Redis 7',
    version: '7.2.6',
    modeRole: 'Standalone 独立缓存',
    hostName: 'vm-compute-02',
    hostIp: '10.24.9.42',
    port: 6380,
    primaryMetricLabel: '内存水位 / 淘汰',
    primaryMetricValue: '14.9 / 16 GiB (allkeys-lru)',
    secondaryMetricLabel: '命中率 / 吞吐',
    secondaryMetricValue: '97.8% · 9.4k ops/s',
    configPath: '/etc/redis/redis-6380.conf',
    exporterEndpoint: '10.24.9.42:9121/metrics',
    owner: '中间件平台组',
    status: '内存高水位',
    tone: 'warn',
  },
  {
    id: 'mw-mq-kafka-01',
    name: 'kafka-trade-broker-01',
    kind: 'MQ',
    engineLabel: 'Apache Kafka (KRaft)',
    version: '3.8.0',
    modeRole: 'Controller + Broker #1',
    hostName: 'ops-prod-01',
    hostIp: '10.24.6.21',
    port: 9092,
    primaryMetricLabel: 'Topic / 分区数',
    primaryMetricValue: '24 Topics · 72 Partitions',
    secondaryMetricLabel: '消费积压 / 吞吐',
    secondaryMetricValue: 'Lag 128 msg · 21.4 MB/s',
    configPath: '/etc/kafka/kraft/server.properties',
    exporterEndpoint: '10.24.6.21:9308/metrics',
    owner: '中间件平台组',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'mw-mq-kafka-02',
    name: 'kafka-trade-broker-02',
    kind: 'MQ',
    engineLabel: 'Apache Kafka (KRaft)',
    version: '3.8.0',
    modeRole: 'Broker #2',
    hostName: 'ops-prod-03',
    hostIp: '10.24.6.23',
    port: 9092,
    primaryMetricLabel: 'Topic / 分区数',
    primaryMetricValue: '24 Topics · 72 Partitions',
    secondaryMetricLabel: '消费积压 / 吞吐',
    secondaryMetricValue: 'Lag 16,420 msg (order.paid)',
    configPath: '/etc/kafka/kraft/server.properties',
    exporterEndpoint: '10.24.6.23:9308/metrics',
    owner: '中间件平台组',
    status: '消费堆积',
    tone: 'warn',
  },
  {
    id: 'mw-mq-rabbit-01',
    name: 'rabbitmq-notify-01',
    kind: 'MQ',
    engineLabel: 'RabbitMQ',
    version: '3.13.6',
    modeRole: 'Quorum 队列节点',
    hostName: 'qa-runner-02',
    hostIp: '10.25.2.18',
    port: 5672,
    primaryMetricLabel: '队列 / 交换机',
    primaryMetricValue: '18 Queues · 6 Exchanges',
    secondaryMetricLabel: '未确认消息 / 速率',
    secondaryMetricValue: 'Unacked 14 · 640 msg/s',
    configPath: '/etc/rabbitmq/rabbitmq.conf',
    exporterEndpoint: '10.25.2.18:15692/metrics',
    owner: '中间件平台组',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'mw-gw-edge-01',
    name: 'nginx-edge-gw-01',
    kind: 'Nginx',
    engineLabel: 'Nginx Enterprise',
    version: '1.26.2',
    modeRole: '南北向 TLS 接入网关',
    hostName: 'infra-gateway-01',
    hostIp: '10.24.9.41',
    port: 443,
    primaryMetricLabel: '活跃连接 / QPS',
    primaryMetricValue: '1,840 conns · 2,420 rps',
    secondaryMetricLabel: 'Upstream / TLS 证书',
    secondaryMetricValue: '上游 3/3 健康 · 证书剩 68 天',
    configPath: '/etc/nginx/nginx.conf',
    exporterEndpoint: '10.24.9.41:9113/metrics',
    owner: '基础架构组',
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'mw-gw-internal-01',
    name: 'openresty-internal-gw',
    kind: 'Nginx',
    engineLabel: 'OpenResty',
    version: '1.25.3',
    modeRole: '内网 API 路由网关',
    hostName: 'ops-prod-01',
    hostIp: '10.24.6.21',
    port: 80,
    primaryMetricLabel: '活跃连接 / QPS',
    primaryMetricValue: '620 conns · 980 rps',
    secondaryMetricLabel: 'Upstream / 状态',
    secondaryMetricValue: '上游 2/2 健康 · HTTP 内网',
    configPath: '/usr/local/openresty/nginx/conf/nginx.conf',
    exporterEndpoint: '10.24.6.21:9113/metrics',
    owner: '基础架构组',
    status: '健康',
    tone: 'ok',
  },
];

const INITIAL_APP_INFRA_REFS: OpsAppInfraRefRecord[] = [
  {
    id: 'ref-1',
    appName: '订单应用',
    category: 'Nginx 网关',
    targetId: 'mw-gw-edge-01',
    targetName: 'nginx-edge-gw-01',
    endpoint: '10.24.9.41:443',
    purpose: '南北向 HTTPS 入口反向代理',
    targetView: 'mwGateway',
  },
  {
    id: 'ref-2',
    appName: '订单应用',
    category: '数据库',
    targetId: 'db-mysql-trade-m',
    targetName: 'mysql-trade-primary',
    endpoint: '10.24.8.10:3306',
    purpose: '核心订单主库读写事务',
    targetView: 'dbMysql',
  },
  {
    id: 'ref-3',
    appName: '订单应用',
    category: 'Redis 缓存',
    targetId: 'mw-redis-trade-m',
    targetName: 'redis-trade-sentinel-m',
    endpoint: '10.24.6.23:6379',
    purpose: '分布式库存锁与订单热点缓存',
    targetView: 'mwRedis',
  },
  {
    id: 'ref-4',
    appName: '订单应用',
    category: 'MQ 消息队列',
    targetId: 'mw-mq-kafka-01',
    targetName: 'kafka-trade-broker-01',
    endpoint: '10.24.6.21:9092',
    purpose: '下单成功与履约解耦事件总线 (order.paid)',
    targetView: 'mwMq',
  },
  {
    id: 'ref-5',
    appName: '支付应用',
    category: '数据库',
    targetId: 'db-pg-analytics-m',
    targetName: 'pg-billing-primary',
    endpoint: '10.24.6.21:5432',
    purpose: '清结算账务流水主库',
    targetView: 'dbPostgres',
  },
];

const INITIAL_SOFTWARE_COMPONENTS: OpsSoftwareComponent[] = [
  {
    id: 'comp-obs-agent',
    name: 'otel-obs-agent',
    displayName: 'Pantheon 观测采集套件 (Node Exporter + Promtail + OTel)',
    category: '监控与可观测采集',
    version: 'v2.6.0',
    availableVersions: ['v2.6.0', 'v2.5.4'],
    sourceRepo: 'Harbor & S3 / base/otel-obs-bundle',
    arch: 'Linux x86_64 / ARM64',
    defaultPort: '9100 / 9080 / 4317',
    healthCheck: 'http://127.0.0.1:9100/metrics',
    description:
      '新机器上架必装底座组件：一键拉起主机 CPU/内存/磁盘/网络指标采集、systemd 日志采集与 OTel Trace Agent，并自动注册 Prometheus/Loki 抓取目标。',
    isObservabilityAgent: true,
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-nginx',
    name: 'nginx-gateway',
    displayName: 'Nginx 企业级接入网关',
    category: '基础运行时与中间件',
    version: '1.26.2',
    availableVersions: ['1.26.2', '1.24.0'],
    sourceRepo: 'Harbor / base/nginx-enterprise',
    arch: 'Linux x86_64',
    defaultPort: '80 / 443',
    healthCheck: 'http://127.0.0.1:80/nginx_status',
    description: '带 Prometheus StubStatus 模块与 TLS 1.3 基线加固的反向代理组件。',
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-jdk21',
    name: 'jdk-21',
    displayName: 'OpenJDK 21 LTS 运行时环境',
    category: '基础运行时与中间件',
    version: '21.0.6',
    availableVersions: ['21.0.6', '21.0.5'],
    sourceRepo: 'Nexus / runtime/temurin-jdk21',
    arch: 'Linux x86_64 / ARM64',
    defaultPort: 'JMX 9404',
    healthCheck: 'java -version',
    description: 'Java 微服务标准运行环境，内置 JMX Exporter 字节码探针与 GC 日志滚动配置。',
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-redis',
    name: 'redis-server',
    displayName: 'Redis 7 高性能缓存节点',
    category: '基础运行时与中间件',
    version: '7.4.1',
    availableVersions: ['7.4.1', '7.2.6'],
    sourceRepo: 'Harbor / base/redis-exporter-bundle',
    arch: 'Linux x86_64 / ARM64',
    defaultPort: '6379 / 9121',
    healthCheck: 'redis-cli ping',
    description: '含 redis_exporter 边车指标导出器与持久化 AOF 安全基线配置。',
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-mysql',
    name: 'mysql-server',
    displayName: 'MySQL 8.4 数据库实例套件',
    category: '基础运行时与中间件',
    version: '8.4.3',
    availableVersions: ['8.4.3', '8.0.39'],
    sourceRepo: 'S3 Artifacts / db/mysql-8.4',
    arch: 'Linux x86_64',
    defaultPort: '3306 / 9104',
    healthCheck: 'mysqladmin ping',
    description: '标准 InnoDB 缓冲池自适应模板与 mysqld_exporter 慢查询指标采集。',
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-order-api',
    name: 'order-api',
    displayName: 'order-api 订单核心服务制品',
    category: '业务应用制品',
    version: 'v4.12.0',
    availableVersions: ['v4.12.0', 'v4.11.8'],
    sourceRepo: 'Harbor / order/order-api',
    arch: 'Linux x86_64',
    defaultPort: '8080',
    healthCheck: 'http://127.0.0.1:8080/actuator/health',
    description: '订单中心核心交易微服务，部署后自动向服务实例注册表与 APM 链路汇报。',
    serviceBindingName: 'order-api',
    status: '已验证可用',
    tone: 'ok',
  },
  {
    id: 'comp-payment-svc',
    name: 'payment-service',
    displayName: 'payment-service 支付网关服务制品',
    category: '业务应用制品',
    version: 'v2.7.1',
    availableVersions: ['v2.7.1', 'v2.7.0'],
    sourceRepo: 'Harbor / order/payment-service',
    arch: 'Linux x86_64',
    defaultPort: '8090',
    healthCheck: 'http://127.0.0.1:8090/actuator/health',
    description: '支付结算与渠道路由核心服务，支持按业务域第一批灰度、第二批全量分批滚动升级。',
    serviceBindingName: 'payment-service',
    status: '已验证可用',
    tone: 'ok',
  },
];

const INITIAL_DEPLOY_JOBS: OpsDeployJobRecord[] = [
  {
    id: '1842',
    name: 'order-service-prod',
    kind: '服务发布',
    service: 'order-api',
    fromVer: 'v4.11.8',
    targetVer: 'v4.12.0',
    domain: '订单中心',
    env: '生产环境 (prod)',
    template: '主机进程滚动升级模板 v4',
    strategy: '串行滚动 (每次 1 台主机)',
    credentialName: 'prod-deploy-key',
    targetIps: ['10.24.6.21', '10.24.6.22', '10.24.6.23'],
    status: '部分失败',
    createdAt: '14:12',
    duration: '08:32',
    note: '订单主链路优化连接池与超时熔断参数，10.24.6.22 端口占用待重试。',
  },
  {
    id: '1841',
    name: 'payment-service-canary',
    kind: '服务发布',
    service: 'payment-service',
    fromVer: 'v2.7.0',
    targetVer: 'v2.7.1',
    domain: '订单中心',
    env: '生产环境 (prod)',
    template: '单机先行验证模板 v2',
    strategy: '单机先行验证 (1 台)',
    credentialName: 'prod-deploy-key',
    targetIps: ['10.24.6.21'],
    status: '待审批',
    createdAt: '13:48',
    duration: '等待门禁',
    note: '升级 ops-prod-01 上 payment-service systemd 二进制至 v2.7.1，消除主机实例版本漂移。',
  },
  {
    id: '1840',
    name: 'otel-agent-order-baseline',
    kind: '采集器接入',
    service: 'otel-obs-agent',
    fromVer: '未安装',
    targetVer: 'v2.6.0',
    domain: '订单中心',
    env: '生产环境 (prod)',
    template: '可观测采集器标准安装模板 v2',
    strategy: '全量并发安装 + Prometheus 自动注册',
    credentialName: 'prod-deploy-key',
    targetIps: ['10.24.6.21', '10.24.6.23', '10.24.8.10'],
    status: '全部成功',
    createdAt: '11:20',
    duration: '01:46',
    note: '完成 Node Exporter + Promtail + OTel Collector 安装并验证指标回传。',
  },
];

const INITIAL_HOST_GROUPS: OpsHostGroupRecord[] = [
  {
    id: 'grp-rocky-prod',
    name: '生产环境 Rocky Linux 主机组',
    kind: '动态规则分组',
    domain: '全平台',
    ruleExpr: 'env="prod" AND os_family="rocky-9"',
    manualIps: [],
    description: '基于主机 OS 与环境标签动态聚合，供基线加固、配置下发与监控采集按需引用。',
  },
  {
    id: 'grp-db-stateful',
    name: '有状态存储与缓存主机组',
    kind: '动态规则分组',
    domain: '全平台',
    ruleExpr: 'role IN ("db", "cache")',
    roleMatch: 'db',
    manualIps: [],
    description: '聚合 MySQL / Redis 等有状态虚拟机节点，与业务域归属解耦。',
  },
  {
    id: 'grp-az1-gateway',
    name: '华东 AZ1 接入网关静态集合',
    kind: '静态人工分组',
    domain: '全平台',
    ruleExpr: '静态成员列表 (2 台)',
    manualIps: ['10.24.9.41', '10.24.6.21'],
    description: '跨业务域人工固定的边缘与网关主机集合。',
  },
];

const INITIAL_DATA_SOURCES: OpsObservabilityDataSource[] = [
  {
    id: 'ds-prom',
    name: 'prod-prometheus',
    kind: 'Prometheus',
    signal: '指标 (Metrics)',
    endpoint: 'http://prom.prod.pantheon.internal:9090',
    scope: '全平台主机 Node Exporter & 微服务 /metrics',
    scrapeInterval: '15s',
    latencyMs: 18,
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'ds-vm',
    name: 'victoria-longterm',
    kind: 'VictoriaMetrics',
    signal: '指标 (Metrics)',
    endpoint: 'http://vmselect.pantheon.internal:8481',
    scope: '365 天长期容量趋势与同比基线存储',
    scrapeInterval: 'RemoteWrite 实时',
    latencyMs: 26,
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'ds-loki',
    name: 'prod-loki-cluster',
    kind: 'Loki',
    signal: '日志 (Logs)',
    endpoint: 'http://loki-gateway.pantheon.internal:3100',
    scope: 'Promtail 宿主机日志与 K8s 容器标准输出',
    scrapeInterval: '流式推送 (<2s)',
    latencyMs: 34,
    status: '健康',
    tone: 'ok',
  },
  {
    id: 'ds-tempo',
    name: 'prod-tempo-traces',
    kind: 'Tempo',
    signal: '链路 (Traces)',
    endpoint: 'http://tempo.pantheon.internal:3200',
    scope: 'OTel Collector 分布式调用链 Span 存储',
    scrapeInterval: 'OTLP gRPC 4317',
    latencyMs: 45,
    status: '健康',
    tone: 'ok',
  },
];

function normalizeHost(h: OpsHostAsset): OpsHostAsset {
  const isUnbound = !h.domain || h.domain === '未关联' || h.domain === '待分配空闲机';
  return {
    ...h,
    domain: isUnbound ? '未关联' : h.domain,
    installedComponents: h.installedComponents ?? [],
    monitoringStatus: h.monitoringStatus ?? '未装采集器',
    labels: h.labels ?? {
      env: h.env === '生产环境' ? 'prod' : h.env === '测试环境' ? 'test' : 'common',
      role: h.role || 'compute',
    },
  };
}

interface OpsWorkflowContextValue {
  hosts: OpsHostAsset[];
  credentials: OpsCredentialRecord[];
  databaseInstances: OpsDatabaseInstanceRecord[];
  middlewareInstances: OpsMiddlewareInstanceRecord[];
  appInfraRefs: OpsAppInfraRefRecord[];
  registerDatabaseInstance: (
    inst: Omit<OpsDatabaseInstanceRecord, 'id'>,
  ) => OpsDatabaseInstanceRecord;
  removeDatabaseInstance: (id: string) => void;
  registerMiddlewareInstance: (
    inst: Omit<OpsMiddlewareInstanceRecord, 'id'>,
  ) => OpsMiddlewareInstanceRecord;
  removeMiddlewareInstance: (id: string) => void;
  bindAppInfraRef: (
    ref: Omit<OpsAppInfraRefRecord, 'id'>,
  ) => OpsAppInfraRefRecord;
  unbindAppInfraRef: (id: string) => void;
  serviceInstances: OpsServiceInstanceRecord[];
  softwareComponents: OpsSoftwareComponent[];
  deployJobs: OpsDeployJobRecord[];
  activeDeployJobId: string;
  setActiveDeployJobId: (id: string) => void;
  activeHostId: string;
  setActiveHostId: (id: string) => void;
  activeBizDomain: string;
  setActiveBizDomain: (domain: string) => void;
  filedistJobs: OpsFiledistJobRecord[];
  activeFiledistId: string;
  setActiveFiledistId: (id: string) => void;
  addFiledistJob: (job: Omit<OpsFiledistJobRecord, 'id'>) => OpsFiledistJobRecord;
  updateFiledistJob: (id: string, patch: Partial<OpsFiledistJobRecord>) => void;
  hostGroups: OpsHostGroupRecord[];
  dataSources: OpsObservabilityDataSource[];
  observabilityFocus: ObservabilityFocusState;
  setObservabilityFocus: React.Dispatch<React.SetStateAction<ObservabilityFocusState>>;
  workflowTargetIps: string[];
  setWorkflowTargetIps: (ips: string[]) => void;
  upsertHostsBatch: (newHosts: OpsHostAsset[], mode?: 'upsert' | 'append') => void;
  updateHost: (ip: string, patch: Partial<OpsHostAsset>) => void;
  removeHost: (ip: string) => void;
  allocateHostsToDomain: (
    ips: string[],
    target: {
      domain: string;
      env: string;
      role: string;
      owner: string;
      batchGroup?: string;
    },
  ) => void;
  recycleHostToIdlePool: (ip: string) => { ok: boolean; reason?: string };
  addCredential: (cred: Omit<OpsCredentialRecord, 'id'>) => OpsCredentialRecord;
  updateCredential: (id: string, patch: Partial<OpsCredentialRecord>) => void;
  rotateCredential: (id: string) => void;
  removeCredential: (id: string) => void;
  registerServiceInstance: (
    inst: Omit<OpsServiceInstanceRecord, 'id'>,
    bindHostIp?: string,
  ) => void;
  updateServiceInstance: (id: string, patch: Partial<OpsServiceInstanceRecord>) => void;
  removeServiceInstance: (id: string) => void;
  addSoftwareComponent: (
    comp: Omit<OpsSoftwareComponent, 'id'>,
  ) => OpsSoftwareComponent;
  updateSoftwareComponent: (id: string, patch: Partial<OpsSoftwareComponent>) => void;
  removeSoftwareComponent: (id: string) => void;
  deployComponentToHosts: (params: {
    componentId: string;
    version: string;
    targetIps: string[];
    domain: string;
    env: string;
    strategy: string;
    credentialName: string;
  }) => OpsDeployJobRecord;
  addDeployJob: (job: Omit<OpsDeployJobRecord, 'id'>) => OpsDeployJobRecord;
  updateDeployJob: (id: string, patch: Partial<OpsDeployJobRecord>) => void;
  removeDeployJob: (id: string) => void;
  addHostGroup: (grp: Omit<OpsHostGroupRecord, 'id'>) => OpsHostGroupRecord;
  updateHostGroup: (id: string, patch: Partial<OpsHostGroupRecord>) => void;
  removeHostGroup: (id: string) => void;
  addDataSource: (
    ds: Omit<OpsObservabilityDataSource, 'id'>,
  ) => OpsObservabilityDataSource;
  updateDataSource: (id: string, patch: Partial<OpsObservabilityDataSource>) => void;
  removeDataSource: (id: string) => void;
  removeFiledistJob: (id: string) => void;
  updateDatabaseInstance: (id: string, patch: Partial<OpsDatabaseInstanceRecord>) => void;
  updateMiddlewareInstance: (id: string, patch: Partial<OpsMiddlewareInstanceRecord>) => void;
  updateAppInfraRef: (id: string, patch: Partial<OpsAppInfraRefRecord>) => void;
  backfillHostLabels: () => number;
}

const OpsWorkflowContext = createContext<OpsWorkflowContextValue | null>(null);

export const OpsWorkflowProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hosts, setHosts] = useState<OpsHostAsset[]>(INITIAL_HOSTS);
  const [credentials, setCredentials] =
    useState<OpsCredentialRecord[]>(INITIAL_CREDENTIALS);
  const [databaseInstances, setDatabaseInstances] = useState<
    OpsDatabaseInstanceRecord[]
  >(INITIAL_DATABASE_INSTANCES);
  const [middlewareInstances, setMiddlewareInstances] = useState<
    OpsMiddlewareInstanceRecord[]
  >(INITIAL_MIDDLEWARE_INSTANCES);
  const [appInfraRefs, setAppInfraRefs] = useState<OpsAppInfraRefRecord[]>(
    INITIAL_APP_INFRA_REFS,
  );
  const [serviceInstances, setServiceInstances] = useState<OpsServiceInstanceRecord[]>(
    INITIAL_SERVICE_INSTANCES,
  );
  const [softwareComponents, setSoftwareComponents] = useState<OpsSoftwareComponent[]>(
    INITIAL_SOFTWARE_COMPONENTS,
  );
  const [deployJobs, setDeployJobs] =
    useState<OpsDeployJobRecord[]>(INITIAL_DEPLOY_JOBS);
  const [activeDeployJobId, setActiveDeployJobId] = useState<string>('1842');
  const [activeHostId, setActiveHostId] = useState<string>('host-ops-prod-01');
  const [activeBizDomain, setActiveBizDomain] = useState<string>('订单中心');
  const [filedistJobs, setFiledistJobs] =
    useState<OpsFiledistJobRecord[]>(INITIAL_FILEDIST_JOBS);
  const [activeFiledistId, setActiveFiledistId] = useState<string>('FD-2841');
  const [hostGroups, setHostGroups] =
    useState<OpsHostGroupRecord[]>(INITIAL_HOST_GROUPS);
  const [dataSources, setDataSources] = useState<OpsObservabilityDataSource[]>(
    INITIAL_DATA_SOURCES,
  );
  const [observabilityFocus, setObservabilityFocus] =
    useState<ObservabilityFocusState>({
      mode: 'host',
      domain: '订单中心',
      hostIp: '10.24.6.21',
      serviceName: 'order-api',
    });
  const [workflowTargetIps, setWorkflowTargetIps] = useState<string[]>([]);

  const upsertHostsBatch = (
    newHosts: OpsHostAsset[],
    mode: 'upsert' | 'append' = 'upsert',
  ) => {
    const normalized = newHosts.map(normalizeHost);
    setHosts((prev) => {
      if (mode === 'append') {
        const existingIps = new Set(prev.map((h) => h.ip));
        const onlyNew = normalized.filter((h) => !existingIps.has(h.ip));
        return [...onlyNew, ...prev];
      }
      const map = new Map(normalized.map((h) => [h.ip, h]));
      const updatedExisting = prev.map((item) =>
        map.has(item.ip) ? { ...item, ...map.get(item.ip)! } : item,
      );
      const existingIps = new Set(prev.map((h) => h.ip));
      const brandNew = normalized.filter((h) => !existingIps.has(h.ip));
      return [...brandNew, ...updatedExisting];
    });
  };

  const updateHost = (ip: string, patch: Partial<OpsHostAsset>) => {
    setHosts((prev) => prev.map((h) => (h.ip === ip ? { ...h, ...patch } : h)));
  };

  const removeHost = (ip: string) => {
    setHosts((prev) => prev.filter((h) => h.ip !== ip));
  };

  const allocateHostsToDomain = (
    ips: string[],
    target: {
      domain: string;
      env: string;
      role: string;
      owner: string;
      batchGroup?: string;
    },
  ) => {
    const ipSet = new Set(ips);
    setHosts((prev) =>
      prev.map((h) =>
        ipSet.has(h.ip)
          ? {
              ...h,
              domain: target.domain,
              env: target.env,
              role: target.role || h.role,
              owner: target.owner,
            }
          : h,
      ),
    );
  };

  const recycleHostToIdlePool = (ip: string): { ok: boolean; reason?: string } => {
    const target = hosts.find((h) => h.ip === ip);
    if (!target) return { ok: false, reason: '目标主机不存在' };
    if (target.boundServices.length > 0) {
      return {
        ok: false,
        reason: `主机 ${target.name} (${target.ip}) 仍承载运行中的服务实例 [${target.boundServices.join(', ')}]，请先在「服务实例」解绑或下线实例后再回收到空闲机池。`,
      };
    }
    setHosts((prev) =>
      prev.map((h) =>
        h.ip === ip
          ? {
              ...h,
              domain: '未关联',
            }
          : h,
      ),
    );
    return { ok: true };
  };

  const addCredential = (
    cred: Omit<OpsCredentialRecord, 'id'>,
  ): OpsCredentialRecord => {
    const created: OpsCredentialRecord = {
      ...cred,
      id: `cred-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setCredentials((prev) => {
      const idx = prev.findIndex((c) => c.name === created.name);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...created, id: prev[idx].id };
        return copy;
      }
      return [created, ...prev];
    });
    return created;
  };

  const rotateCredential = (id: string) => {
    setCredentials((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              lastVerified: '刚刚轮换并测活通过',
              expiresDays: 180,
              status: '可用',
              tone: 'ok',
            }
          : c,
      ),
    );
  };

  const removeCredential = (id: string) => {
    setCredentials((prev) => prev.filter((c) => c.id !== id));
  };

  const registerServiceInstance = (
    inst: Omit<OpsServiceInstanceRecord, 'id'>,
    bindHostIp?: string,
  ) => {
    const created: OpsServiceInstanceRecord = {
      ...inst,
      id: `inst-${Date.now().toString().slice(-5)}`,
    };
    setServiceInstances((prev) => [created, ...prev]);
    if (bindHostIp) {
      setHosts((prev) =>
        prev.map((h) =>
          h.ip === bindHostIp && !h.boundServices.includes(inst.serviceName)
            ? { ...h, boundServices: [...h.boundServices, inst.serviceName] }
            : h,
        ),
      );
    }
  };

  const removeServiceInstance = (id: string) => {
    const target = serviceInstances.find((i) => i.id === id);
    setServiceInstances((prev) => prev.filter((i) => i.id !== id));
    if (target && target.carrier === '主机进程 (VM)') {
      setHosts((prev) =>
        prev.map((h) =>
          h.name === target.hostOrPod
            ? {
                ...h,
                boundServices: h.boundServices.filter((s) => s !== target.serviceName),
              }
            : h,
        ),
      );
    }
  };

  const addSoftwareComponent = (
    comp: Omit<OpsSoftwareComponent, 'id'>,
  ): OpsSoftwareComponent => {
    const created: OpsSoftwareComponent = {
      ...comp,
      id: `comp-${Date.now().toString().slice(-5)}`,
    };
    setSoftwareComponents((prev) => [created, ...prev]);
    return created;
  };

  const deployComponentToHosts = (params: {
    componentId: string;
    version: string;
    targetIps: string[];
    domain: string;
    env: string;
    strategy: string;
    credentialName: string;
  }): OpsDeployJobRecord => {
    const comp =
      softwareComponents.find((c) => c.id === params.componentId) ??
      softwareComponents[0];
    const maxId = deployJobs.reduce(
      (acc, j) => Math.max(acc, Number(j.id) || 1842),
      1842,
    );
    const nextId = String(maxId + 1);
    const ipSet = new Set(params.targetIps);

    // Update target hosts: install component, enable monitoring if observability bundle, and bind service if business app
    setHosts((prev) =>
      prev.map((h) => {
        if (!ipSet.has(h.ip)) return h;
        const prevComps = h.installedComponents ?? [];
        const nextComps = prevComps.includes(comp.name)
          ? prevComps
          : [...prevComps, comp.name];
        const nextBound =
          comp.serviceBindingName && !h.boundServices.includes(comp.serviceBindingName)
            ? [...h.boundServices, comp.serviceBindingName]
            : h.boundServices;
        return {
          ...h,
          installedComponents: nextComps,
          boundServices: nextBound,
          monitoringStatus: comp.isObservabilityAgent
            ? '采集中'
            : h.monitoringStatus ?? '未装采集器',
          seen: comp.isObservabilityAgent ? '刚刚（指标/日志实时采集中）' : '刚刚',
        };
      }),
    );

    // Also auto-register service instances when deploying a business application package
    if (comp.serviceBindingName) {
      const targetHosts = hosts.filter((h) => ipSet.has(h.ip));
      const newInstances: OpsServiceInstanceRecord[] = targetHosts.map((h, idx) => ({
        id: `inst-${nextId}-${idx + 1}`,
        serviceName: comp.serviceBindingName!,
        appName: comp.serviceBindingName === 'payment-service' ? '支付应用' : '订单应用',
        domain: h.domain === '待分配空闲机' ? params.domain : h.domain,
        carrier: '主机进程 (VM)',
        hostOrPod: h.name,
        endpoint: `${h.ip}:${comp.defaultPort}`,
        env: params.env,
        version: params.version,
        baselineVersion: params.version,
        status: '健康',
        tone: 'ok',
      }));
      setServiceInstances((prev) => {
        const existingEndpoints = new Set(prev.map((i) => i.endpoint));
        const filteredNew = newInstances.filter(
          (ni) => !existingEndpoints.has(ni.endpoint),
        );
        return [...filteredNew, ...prev];
      });
    }

    const jobKind: OpsDeployJobRecord['kind'] = comp.isObservabilityAgent
      ? '采集器接入'
      : comp.category === '业务应用制品'
        ? '服务发布'
        : '组件安装';

    const createdJob: OpsDeployJobRecord = {
      id: nextId,
      name: `${comp.name}-${params.domain}-rollout`,
      kind: jobKind,
      service: comp.name,
      fromVer: '新装 / 基线',
      targetVer: params.version,
      domain: params.domain,
      env: params.env,
      template: comp.isObservabilityAgent
        ? '可观测采集器标准安装模板 v2'
        : '组件分批灰度编排模板 v4',
      strategy: params.strategy,
      credentialName: params.credentialName,
      targetIps: params.targetIps,
      status: '全部成功',
      createdAt: '刚刚',
      duration: '01:18',
      note: `向 ${params.targetIps.length} 台主机下发安装 ${comp.displayName} (${params.version}) 并通过健康探针校验。`,
    };

    setDeployJobs((prev) => [createdJob, ...prev]);
    setActiveDeployJobId(createdJob.id);

    if (params.targetIps[0]) {
      setObservabilityFocus({
        mode: comp.serviceBindingName ? 'service' : 'host',
        domain: params.domain,
        hostIp: params.targetIps[0],
        serviceName: comp.serviceBindingName || 'order-api',
      });
    }

    return createdJob;
  };

  const addDeployJob = (
    job: Omit<OpsDeployJobRecord, 'id'>,
  ): OpsDeployJobRecord => {
    const maxId = deployJobs.reduce(
      (acc, j) => Math.max(acc, Number(j.id) || 1842),
      1842,
    );
    const created: OpsDeployJobRecord = {
      ...job,
      id: String(maxId + 1),
    };
    setDeployJobs((prev) => [created, ...prev]);
    setActiveDeployJobId(created.id);
    return created;
  };

  const updateDeployJob = (id: string, patch: Partial<OpsDeployJobRecord>) => {
    setDeployJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  };

  const removeDeployJob = (id: string) => {
    setDeployJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const addHostGroup = (
    grp: Omit<OpsHostGroupRecord, 'id'>,
  ): OpsHostGroupRecord => {
    const created: OpsHostGroupRecord = {
      ...grp,
      id: `grp-${Date.now().toString().slice(-5)}`,
    };
    setHostGroups((prev) => [created, ...prev]);
    return created;
  };

  const addDataSource = (
    ds: Omit<OpsObservabilityDataSource, 'id'>,
  ): OpsObservabilityDataSource => {
    const created: OpsObservabilityDataSource = {
      ...ds,
      id: `ds-${Date.now().toString().slice(-4)}`,
    };
    setDataSources((prev) => [created, ...prev]);
    return created;
  };

  const backfillHostLabels = (): number => {
    let fixedCount = 0;
    setHosts((prev) =>
      prev.map((h) => {
        const cur = h.labels ?? {};
        if (!cur.owner || !cur.environment || !cur.biz_domain) {
          fixedCount += 1;
        }
        return {
          ...h,
          labels: {
            ...cur,
            environment:
              h.env === '生产环境'
                ? 'prod'
                : h.env === '预发环境'
                  ? 'staging'
                  : h.env === '测试环境'
                    ? 'test'
                    : 'pool',
            biz_domain: h.domain,
            service_role: h.role,
            deploy_batch:
              h.batchGroup && h.batchGroup.includes('2') ? 'batch-2' : 'batch-1',
            owner: h.owner,
            monitor_agent:
              h.monitoringStatus === '采集中' ? 'installed' : 'missing',
          },
        };
      }),
    );
    return fixedCount;
  };

  const addFiledistJob = (
    job: Omit<OpsFiledistJobRecord, 'id'>,
  ): OpsFiledistJobRecord => {
    const created: OpsFiledistJobRecord = {
      ...job,
      id: `FD-${2842 + filedistJobs.length}`,
    };
    setFiledistJobs((prev) => [created, ...prev]);
    setActiveFiledistId(created.id);
    return created;
  };

  const updateFiledistJob = (
    id: string,
    patch: Partial<OpsFiledistJobRecord>,
  ) => {
    setFiledistJobs((prev) =>
      prev.map((j) => (j.id === id ? { ...j, ...patch } : j)),
    );
  };

  const registerDatabaseInstance = (
    inst: Omit<OpsDatabaseInstanceRecord, 'id'>,
  ): OpsDatabaseInstanceRecord => {
    const created: OpsDatabaseInstanceRecord = {
      ...inst,
      id: `db-${Date.now().toString().slice(-5)}`,
    };
    setDatabaseInstances((prev) => [created, ...prev]);
    return created;
  };

  const removeDatabaseInstance = (id: string) => {
    setDatabaseInstances((prev) => prev.filter((d) => d.id !== id));
  };

  const registerMiddlewareInstance = (
    inst: Omit<OpsMiddlewareInstanceRecord, 'id'>,
  ): OpsMiddlewareInstanceRecord => {
    const created: OpsMiddlewareInstanceRecord = {
      ...inst,
      id: `mw-${Date.now().toString().slice(-5)}`,
    };
    setMiddlewareInstances((prev) => [created, ...prev]);
    return created;
  };

  const removeMiddlewareInstance = (id: string) => {
    setMiddlewareInstances((prev) => prev.filter((m) => m.id !== id));
  };

  const bindAppInfraRef = (
    ref: Omit<OpsAppInfraRefRecord, 'id'>,
  ): OpsAppInfraRefRecord => {
    const created: OpsAppInfraRefRecord = {
      ...ref,
      id: `ref-${Date.now().toString().slice(-5)}`,
    };
    setAppInfraRefs((prev) => [created, ...prev]);
    return created;
  };

  const unbindAppInfraRef = (id: string) => {
    setAppInfraRefs((prev) => prev.filter((r) => r.id !== id));
  };

  const updateHostGroup = (id: string, patch: Partial<OpsHostGroupRecord>) => {
    setHostGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const removeHostGroup = (id: string) => {
    setHostGroups((prev) => prev.filter((g) => g.id !== id));
  };

  const updateDatabaseInstance = (
    id: string,
    patch: Partial<OpsDatabaseInstanceRecord>,
  ) => {
    setDatabaseInstances((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  };

  const updateMiddlewareInstance = (
    id: string,
    patch: Partial<OpsMiddlewareInstanceRecord>,
  ) => {
    setMiddlewareInstances((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    );
  };

  const updateServiceInstance = (
    id: string,
    patch: Partial<OpsServiceInstanceRecord>,
  ) => {
    setServiceInstances((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    );
  };

  const updateAppInfraRef = (
    id: string,
    patch: Partial<OpsAppInfraRefRecord>,
  ) => {
    setAppInfraRefs((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  };

  const updateSoftwareComponent = (
    id: string,
    patch: Partial<OpsSoftwareComponent>,
  ) => {
    setSoftwareComponents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  };

  const removeSoftwareComponent = (id: string) => {
    setSoftwareComponents((prev) => prev.filter((c) => c.id !== id));
  };

  const updateCredential = (id: string, patch: Partial<OpsCredentialRecord>) => {
    setCredentials((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  };

  const updateDataSource = (
    id: string,
    patch: Partial<OpsObservabilityDataSource>,
  ) => {
    setDataSources((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  };

  const removeDataSource = (id: string) => {
    setDataSources((prev) => prev.filter((d) => d.id !== id));
  };

  const removeFiledistJob = (id: string) => {
    setFiledistJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const value = useMemo<OpsWorkflowContextValue>(
    () => ({
      hosts,
      credentials,
      databaseInstances,
      middlewareInstances,
      appInfraRefs,
      registerDatabaseInstance,
      removeDatabaseInstance,
      registerMiddlewareInstance,
      removeMiddlewareInstance,
      bindAppInfraRef,
      unbindAppInfraRef,
      serviceInstances,
      softwareComponents,
      deployJobs,
      activeDeployJobId,
      setActiveDeployJobId,
      activeHostId,
      setActiveHostId,
      activeBizDomain,
      setActiveBizDomain,
      filedistJobs,
      activeFiledistId,
      setActiveFiledistId,
      addFiledistJob,
      updateFiledistJob,
      hostGroups,
      dataSources,
      observabilityFocus,
      setObservabilityFocus,
      workflowTargetIps,
      setWorkflowTargetIps,
      upsertHostsBatch,
      updateHost,
      removeHost,
      allocateHostsToDomain,
      recycleHostToIdlePool,
      addCredential,
      updateCredential,
      rotateCredential,
      removeCredential,
      registerServiceInstance,
      updateServiceInstance,
      removeServiceInstance,
      addSoftwareComponent,
      updateSoftwareComponent,
      removeSoftwareComponent,
      deployComponentToHosts,
      addDeployJob,
      updateDeployJob,
      removeDeployJob,
      addHostGroup,
      updateHostGroup,
      removeHostGroup,
      addDataSource,
      updateDataSource,
      removeDataSource,
      removeFiledistJob,
      updateDatabaseInstance,
      updateMiddlewareInstance,
      updateAppInfraRef,
      backfillHostLabels,
    }),
    [
      hosts,
      credentials,
      databaseInstances,
      middlewareInstances,
      appInfraRefs,
      serviceInstances,
      softwareComponents,
      deployJobs,
      activeDeployJobId,
      activeHostId,
      activeBizDomain,
      filedistJobs,
      activeFiledistId,
      hostGroups,
      dataSources,
      observabilityFocus,
      workflowTargetIps,
    ],
  );

  return (
    <OpsWorkflowContext.Provider value={value}>
      {children}
    </OpsWorkflowContext.Provider>
  );
};

export function useOpsWorkflow(): OpsWorkflowContextValue {
  const ctx = useContext(OpsWorkflowContext);
  if (!ctx) {
    throw new Error('useOpsWorkflow must be used within OpsWorkflowProvider');
  }
  return ctx;
}
