import React, { createContext, useContext, useMemo, useState } from 'react';
import type { Tone } from '../../../../core/router/types';

export type ClusterAuthMode = 'kubeconfig' | 'token' | 'agent';

export interface K8sClusterNamespace {
  name: string;
  status: string;
  count: string;
  tone: Tone;
}

export interface K8sClusterRecord {
  id: string;
  name: string;
  version: string;
  authMode: ClusterAuthMode;
  endpoint: string;
  nodesReady: number;
  nodesTotal: number;
  domainScope: string;
  envTag: '生产' | '边缘' | '预发' | '测试';
  cpuUtil: number;
  memUtil: number;
  status: string;
  tone: Tone;
  latencyMs: number;
  certDaysLeft: number;
  namespaces: K8sClusterNamespace[];
}

const INITIAL_CLUSTERS: K8sClusterRecord[] = [
  {
    id: 'prod-k3s',
    name: 'prod-k3s',
    version: 'v1.31.4',
    authMode: 'kubeconfig',
    endpoint: 'https://10.24.0.10:6443',
    nodesReady: 12,
    nodesTotal: 12,
    domainScope: '订单中心 / 生产核心业务',
    envTag: '生产',
    cpuUtil: 68,
    memUtil: 72,
    status: '健康',
    tone: 'ok',
    latencyMs: 11,
    certDaysLeft: 240,
    namespaces: [
      { name: 'order-prod', status: '3 异常', count: '26 workloads', tone: 'danger' },
      { name: 'payment-prod', status: '1 警告', count: '18 workloads', tone: 'warn' },
      { name: 'inventory-prod', status: '健康', count: '14 workloads', tone: 'ok' },
      { name: 'observability', status: '健康', count: '22 workloads', tone: 'ok' },
    ],
  },
  {
    id: 'prod-edge',
    name: 'prod-edge',
    version: 'v1.30.8',
    authMode: 'agent',
    endpoint: 'agent://edge-pop-hz-01.pantheon.internal',
    nodesReady: 8,
    nodesTotal: 8,
    domainScope: '边缘网关 / 门店 IoT',
    envTag: '边缘',
    cpuUtil: 72,
    memUtil: 64,
    status: '健康',
    tone: 'ok',
    latencyMs: 28,
    certDaysLeft: 180,
    namespaces: [
      { name: 'edge-gateway', status: '健康', count: '12 workloads', tone: 'ok' },
      { name: 'iot-ingest', status: '1 警告', count: '9 workloads', tone: 'warn' },
      { name: 'cdn-relay', status: '健康', count: '7 workloads', tone: 'ok' },
    ],
  },
  {
    id: 'staging-k8s',
    name: 'staging-k8s',
    version: 'v1.31.2',
    authMode: 'token',
    endpoint: 'https://10.28.4.12:6443',
    nodesReady: 6,
    nodesTotal: 6,
    domainScope: '全业务域 / 预发联调',
    envTag: '预发',
    cpuUtil: 42,
    memUtil: 51,
    status: '健康',
    tone: 'ok',
    latencyMs: 9,
    certDaysLeft: 310,
    namespaces: [
      { name: 'order-staging', status: '健康', count: '16 workloads', tone: 'ok' },
      { name: 'payment-staging', status: '健康', count: '11 workloads', tone: 'ok' },
      { name: 'qa-sandbox', status: '健康', count: '8 workloads', tone: 'ok' },
    ],
  },
  {
    id: 'legacy-prod',
    name: 'legacy-prod',
    version: 'v1.28.9',
    authMode: 'kubeconfig',
    endpoint: 'https://10.18.2.88:6443',
    nodesReady: 9,
    nodesTotal: 10,
    domainScope: '存量账务与报表服务',
    envTag: '生产',
    cpuUtil: 81,
    memUtil: 84,
    status: '警告',
    tone: 'warn',
    latencyMs: 46,
    certDaysLeft: 38,
    namespaces: [
      { name: 'default', status: '1 异常', count: '10 workloads', tone: 'danger' },
      { name: 'legacy-billing', status: '1 警告', count: '8 workloads', tone: 'warn' },
      { name: 'old-cron', status: '健康', count: '6 workloads', tone: 'ok' },
    ],
  },
];

interface K8sClusterContextValue {
  clusters: K8sClusterRecord[];
  activeClusterId: string;
  activeCluster: K8sClusterRecord;
  setActiveClusterId: (id: string) => void;
  addCluster: (cluster: K8sClusterRecord) => void;
  updateCluster: (id: string, patch: Partial<K8sClusterRecord>) => void;
  removeCluster: (id: string) => void;
}

const K8sClusterContext = createContext<K8sClusterContextValue | null>(null);

export const K8sClusterProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [clusters, setClusters] = useState<K8sClusterRecord[]>(INITIAL_CLUSTERS);
  const [activeClusterId, setActiveClusterId] = useState<string>('prod-k3s');

  const activeCluster = useMemo(
    () => clusters.find((c) => c.id === activeClusterId) ?? clusters[0],
    [clusters, activeClusterId],
  );

  const addCluster = (cluster: K8sClusterRecord) => {
    setClusters((prev) => {
      const exists = prev.some((c) => c.id === cluster.id);
      if (exists) {
        return prev.map((c) => (c.id === cluster.id ? cluster : c));
      }
      return [cluster, ...prev];
    });
    setActiveClusterId(cluster.id);
  };

  const updateCluster = (id: string, patch: Partial<K8sClusterRecord>) => {
    setClusters((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeCluster = (id: string) => {
    setClusters((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeClusterId === id && next[0]) {
        setActiveClusterId(next[0].id);
      }
      return next;
    });
  };

  const value = useMemo<K8sClusterContextValue>(
    () => ({
      clusters,
      activeClusterId: activeCluster?.id ?? activeClusterId,
      activeCluster,
      setActiveClusterId,
      addCluster,
      updateCluster,
      removeCluster,
    }),
    [clusters, activeClusterId, activeCluster],
  );

  return (
    <K8sClusterContext.Provider value={value}>
      {children}
    </K8sClusterContext.Provider>
  );
};

export function useK8sClusters(): K8sClusterContextValue {
  const ctx = useContext(K8sClusterContext);
  if (!ctx) {
    throw new Error('useK8sClusters must be used within K8sClusterProvider');
  }
  return ctx;
}
