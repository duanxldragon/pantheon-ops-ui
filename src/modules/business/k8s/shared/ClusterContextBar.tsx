import React from 'react';
import { Button, Card, Select, Space, Typography } from '@arco-design/web-react';
import { IconApps, IconPlus, IconStorage } from '@arco-design/web-react/icon';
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
    <Card className="mb-4" bodyStyle={{ padding: '12px 16px' }}>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap min-w-0">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <IconApps style={{ color: 'var(--brand-primary)', fontSize: 16 }} />
            <span className="text-[var(--text-secondary)] whitespace-nowrap">当前集群上下文</span>
            <Select
              style={{ width: 280 }}
              value={activeCluster.id}
              aria-label="切换当前 Kubernetes 集群"
              options={clusters.map((c) => ({
                label: `${c.name} (${c.envTag} · ${c.version})`,
                value: c.id,
              }))}
              onChange={(nextId: string) => {
                const target = clusters.find((c) => c.id === nextId);
                setActiveClusterId(nextId);
                if (target) {
                  onToast?.(
                    `已切换集群上下文：${target.name}`,
                    `${target.version} · ${target.domainScope} · 节点 ${target.nodesReady}/${target.nodesTotal}`,
                  );
                }
              }}
            />
            <StatusBadge tone={activeCluster.tone}>
              {activeCluster.status === '健康' ? '连接正常' : activeCluster.status}
            </StatusBadge>
          </div>

          <div className="hidden md:flex items-center gap-4 text-[var(--text-secondary)]">
            <span className="whitespace-nowrap">
              <span className="mr-1.5">接入方式</span>
              <span className="font-medium text-[var(--text-primary)]">{authModeLabel}</span>
            </span>
            <span className="whitespace-nowrap">
              <span className="mr-1.5">节点</span>
              <span className="font-medium tabular text-[var(--text-primary)]">
                {activeCluster.nodesReady} / {activeCluster.nodesTotal} Ready
              </span>
            </span>
            <span className="whitespace-nowrap">
              <span className="mr-1.5">业务范围</span>
              <span className="font-medium text-[var(--text-primary)]">
                {activeCluster.domainScope}
              </span>
            </span>
            <Typography.Text type="secondary" className="tabular whitespace-nowrap">
              RTT {activeCluster.latencyMs}ms
            </Typography.Text>
          </div>
        </div>

        <Space wrap>
          {extra}
          {onView && (
            <>
              <Button icon={<IconStorage />} onClick={() => onView('clusters')}>
                多集群管理
              </Button>
              <Button type="primary" icon={<IconPlus />} onClick={() => onView('clusters')}>
                接入集群
              </Button>
            </>
          )}
        </Space>
      </div>
    </Card>
  );
};
