import React from 'react';
import { Layers, Plus, Server } from 'lucide-react';
import type { View } from '../../../../core/router/types';
import { StatusBadge } from '../../shared';
import { useK8sClusters } from './K8sClusterContext';

export const ClusterContextBar: React.FC<{
  onView?: (v: View) => void;
  onToast?: (title: string, desc: string) => void;
  extra?: React.ReactNode;
}> = ({ onView, onToast, extra }) => {
  const { clusters, activeCluster, setActiveClusterId } = useK8sClusters();

  const authModeLabel =
    activeCluster.authMode === 'kubeconfig'
      ? 'Kubeconfig'
      : activeCluster.authMode === 'token'
        ? 'APIServer Token'
        : 'Pantheon Agent';

  return (
    <div className="panel p-3.5 mb-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
      <div className="flex items-center gap-4 flex-wrap min-w-0">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[var(--primary-soft)] text-[#155eef] grid place-items-center shrink-0">
            <Layers size={15} />
          </span>
          <span className="text-[var(--text-secondary)] whitespace-nowrap">当前集群上下文</span>
          <select
            className="filter-select font-semibold text-[var(--text-primary)] max-w-full"
            value={activeCluster.id}
            aria-label="切换当前 Kubernetes 集群"
            onChange={(e) => {
              const nextId = e.target.value;
              const target = clusters.find((c) => c.id === nextId);
              setActiveClusterId(nextId);
              if (target) {
                onToast?.(
                  `已切换集群上下文：${target.name}`,
                  `${target.version} · ${target.domainScope} · 节点 ${target.nodesReady}/${target.nodesTotal}`,
                );
              }
            }}
          >
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.envTag} · {c.version})
              </option>
            ))}
          </select>
          <StatusBadge tone={activeCluster.tone}>
            {activeCluster.status === '健康' ? '连接正常' : activeCluster.status}
          </StatusBadge>
        </div>

        <div className="hidden md:flex items-center gap-4 text-[13px] text-[var(--text-secondary)]">
          <span>
            <span className="text-[var(--text-secondary)] mr-1.5">接入方式</span>
            <strong>{authModeLabel}</strong>
          </span>
          <span>
            <span className="text-[var(--text-secondary)] mr-1.5">节点</span>
            <strong className="tabular">
              {activeCluster.nodesReady} / {activeCluster.nodesTotal} Ready
            </strong>
          </span>
          <span>
            <span className="text-[var(--text-secondary)] mr-1.5">业务范围</span>
            <strong>{activeCluster.domainScope}</strong>
          </span>
          <span className="mono text-[12px] text-[var(--text-secondary)]">
            RTT {activeCluster.latencyMs}ms
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {extra}
        {onView && (
          <>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onView('clusters')}
            >
              <Server size={13} />
              <span>多集群管理</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onView('clusters')}
            >
              <Plus size={13} />
              <span>接入集群</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
