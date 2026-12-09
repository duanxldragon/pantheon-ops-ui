import React, { createContext, useContext, useMemo, useState } from 'react';
import type { Tone } from '../../../core/router/types';

export type HostLifecycleStatus = '在线' | '待分配' | '异常' | '维护中';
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
  source: '手动创建' | 'CMDB 批量纳管沉淀';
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
      environment: 'prod',
      biz_domain: 'order',
      service_role: 'api',
      deploy_batch: 'batch-1',
      owner: '订单研发组',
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
      environment: 'prod',
      biz_domain: 'order',
      service_role: 'api',
      deploy_batch: 'batch-2',
      owner: '订单研发组',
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
      environment: 'prod',
      biz_domain: 'order',
      service_role: 'worker',
      deploy_batch: 'batch-2',
      owner: '订单研发组',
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
      environment: 'prod',
      biz_domain: 'order',
      service_role: 'db',
      deploy_batch: 'stateful',
      owner: 'DBA 团队',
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
    id: 'host-idle-pool-01',
    name: 'pool-node-10-24-9-41',
    ip: '10.24.9.41',
    sshPort: 22,
    sshUser: 'root',
    credentialName: 'init-delivery-batch-pass',
    env: '未分配资源池',
    domain: '待分配空闲机',
    role: 'unassigned',
    batchGroup: '未分批',
    installedComponents: [],
    monitoringStatus: '未装采集器',
    labels: { lifecycle: 'idle-pool' },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 4,
    memPct: 11,
    diskPct: 12,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '待分配',
    tone: 'warn',
    seen: '1 分钟前',
    owner: '资源池管理员',
    boundServices: [],
    alert: '',
  },
  {
    id: 'host-idle-pool-02',
    name: 'pool-node-10-24-9-42',
    ip: '10.24.9.42',
    sshPort: 22,
    sshUser: 'root',
    credentialName: 'init-delivery-batch-pass',
    env: '未分配资源池',
    domain: '待分配空闲机',
    role: 'unassigned',
    batchGroup: '未分批',
    installedComponents: [],
    monitoringStatus: '未装采集器',
    labels: { lifecycle: 'idle-pool' },
    cpuCores: 8,
    memGb: 32,
    diskGb: 500,
    cpuPct: 3,
    memPct: 10,
    diskPct: 12,
    os: 'Rocky Linux 9.4',
    kernel: '5.14.0-427.el9',
    status: '待分配',
    tone: 'warn',
    seen: '1 分钟前',
    owner: '资源池管理员',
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
      environment: 'test',
      biz_domain: 'member',
      service_role: 'worker',
      deploy_batch: 'batch-1',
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
    name: 'init-delivery-batch-pass',
    kind: 'SSH 密码',
    username: 'root',
    scope: '资源池新交付主机（初始纳管）',
    source: 'CMDB 批量纳管沉淀',
    lastVerified: '1 分钟前',
    expiresDays: 30,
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
    name: 'harbor-prod-pull',
    kind: 'Harbor 镜像仓',
    username: 'robot$pantheon-prod',
    scope: '全平台生产环境',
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
    id: 'inst-order-k8s-01',
    serviceName: 'order-api',
    appName: '订单应用',
    domain: '订单中心',
    carrier: 'Kubernetes Pod',
    hostOrPod: 'prod-k3s/order-api-6d8f-a12c',
    endpoint: '10.244.1.18:8080',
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
  {
    id: 'inst-pay-k8s-01',
    serviceName: 'payment-service',
    appName: '支付应用',
    domain: '订单中心',
    carrier: 'Kubernetes Pod',
    hostOrPod: 'prod-k3s/payment-service-7d9f-x8p2k',
    endpoint: '10.244.1.53:8080',
    env: '生产环境',
    version: 'v2.7.1',
    baselineVersion: 'v2.7.1',
    status: '异常',
    tone: 'danger',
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
    template: '标准分批滚动发布 v4',
    strategy: '分批滚动 (第1批灰度 → 第2批主力)',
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
    template: '金丝雀灰度发布 v2',
    strategy: '第 1 批灰度 10% 先行',
    credentialName: 'prod-deploy-key',
    targetIps: ['10.24.6.21'],
    status: '待审批',
    createdAt: '13:48',
    duration: '等待门禁',
    note: '对齐 VM 与 K8s 版本漂移，待发布负责人审批后触发执行。',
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
    id: 'grp-batch-1',
    name: '订单中心 · 第 1 批灰度先行组',
    kind: '发布批次分组',
    domain: '订单中心',
    ruleExpr: 'domain="订单中心" AND batch="第 1 批 · 灰度先行"',
    batchMatch: '第 1 批 · 灰度先行',
    manualIps: [],
    description: '所有新组件升级与服务发版必须先在此分组完成金丝雀浸泡验证。',
  },
  {
    id: 'grp-batch-2',
    name: '订单中心 · 第 2 批生产主力组',
    kind: '发布批次分组',
    domain: '订单中心',
    ruleExpr: 'domain="订单中心" AND batch="第 2 批 · 生产主力"',
    batchMatch: '第 2 批 · 生产主力',
    manualIps: [],
    description: '承载核心交易大流量，待第 1 批验证无严重告警后按批次滚动部署。',
  },
  {
    id: 'grp-db-stateful',
    name: '核心有状态数据库主机组',
    kind: '动态规则分组',
    domain: '订单中心',
    ruleExpr: 'role="db"',
    roleMatch: 'db',
    manualIps: [],
    description: '绑定 DBA Sudo 专有凭据与慢查询/连接池专项监控策略。',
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
  const isIdle = h.domain === '待分配空闲机' || h.status === '待分配';
  return {
    ...h,
    batchGroup: h.batchGroup ?? (isIdle ? '未分批' : '第 1 批 · 灰度先行'),
    installedComponents: h.installedComponents ?? [],
    monitoringStatus: h.monitoringStatus ?? '未装采集器',
    labels: h.labels ?? {
      environment: isIdle ? 'pool' : 'prod',
      biz_domain: h.domain,
      service_role: h.role,
      owner: h.owner,
    },
  };
}

interface OpsWorkflowContextValue {
  hosts: OpsHostAsset[];
  credentials: OpsCredentialRecord[];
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
  rotateCredential: (id: string) => void;
  removeCredential: (id: string) => void;
  registerServiceInstance: (
    inst: Omit<OpsServiceInstanceRecord, 'id'>,
    bindHostIp?: string,
  ) => void;
  removeServiceInstance: (id: string) => void;
  addSoftwareComponent: (
    comp: Omit<OpsSoftwareComponent, 'id'>,
  ) => OpsSoftwareComponent;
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
  addDataSource: (
    ds: Omit<OpsObservabilityDataSource, 'id'>,
  ) => OpsObservabilityDataSource;
  backfillHostLabels: () => number;
}

const OpsWorkflowContext = createContext<OpsWorkflowContextValue | null>(null);

export const OpsWorkflowProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hosts, setHosts] = useState<OpsHostAsset[]>(INITIAL_HOSTS);
  const [credentials, setCredentials] =
    useState<OpsCredentialRecord[]>(INITIAL_CREDENTIALS);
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
    const batchLabel = target.batchGroup || '第 1 批 · 灰度先行';
    setHosts((prev) =>
      prev.map((h) =>
        ipSet.has(h.ip)
          ? {
              ...h,
              domain: target.domain,
              env: target.env,
              role: target.role,
              owner: target.owner,
              batchGroup: batchLabel,
              labels: {
                ...(h.labels ?? {}),
                environment:
                  target.env === '生产环境'
                    ? 'prod'
                    : target.env === '预发环境'
                      ? 'staging'
                      : 'test',
                biz_domain: target.domain,
                service_role: target.role,
                deploy_batch: batchLabel.includes('2') ? 'batch-2' : 'batch-1',
                owner: target.owner,
              },
              status: h.status === '待分配' ? '在线' : h.status,
              tone: h.status === '待分配' ? 'ok' : h.tone,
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
              domain: '待分配空闲机',
              env: '未分配资源池',
              role: 'unassigned',
              batchGroup: '未分批',
              owner: '资源池管理员',
              status: '待分配',
              tone: 'warn',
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

  const value = useMemo<OpsWorkflowContextValue>(
    () => ({
      hosts,
      credentials,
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
      allocateHostsToDomain,
      recycleHostToIdlePool,
      addCredential,
      rotateCredential,
      removeCredential,
      registerServiceInstance,
      removeServiceInstance,
      addSoftwareComponent,
      deployComponentToHosts,
      addDeployJob,
      updateDeployJob,
      removeDeployJob,
      addHostGroup,
      addDataSource,
      backfillHostLabels,
    }),
    [
      hosts,
      credentials,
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
