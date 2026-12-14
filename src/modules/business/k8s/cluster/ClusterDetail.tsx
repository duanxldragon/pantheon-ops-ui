import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  Select,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconArrowLeft,
  IconDesktop,
  IconPlus,
  IconRefresh,
  IconSafe,
  IconStorage,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  GovernanceSummaryBar,
  PageContainer,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { K8sClusterNamespace } from '../shared/K8sClusterContext';
import { useK8sClusters } from '../shared/K8sClusterContext';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, StatusBadge } from '../../shared';

const NAMESPACE_ACTION_GROUPS: Array<{
  key: string;
  label: string;
  perms: string;
}> = [
  { key: 'workload', label: '工作负载扩缩容与滚动重启', perms: 'workload:scale, workload:restart' },
  { key: 'service', label: 'Service 与 Ingress 暴露管理', perms: 'service:*, ingress:*' },
  { key: 'configmap', label: 'ConfigMap 热配置变更', perms: 'configmap:create, configmap:delete' },
  { key: 'secret', label: 'Secret 密文只写托管', perms: 'secret:create, secret:delete' },
  { key: 'pvc', label: 'PVC 持久卷声明管理', perms: 'pvc:create, pvc:delete' },
  { key: 'release', label: 'Helm Chart 版本发布', perms: 'release:create' },
];

interface ClusterNodeRow {
  name: string;
  role: string;
  internalIp: string;
  kubelet: string;
  cpuPct: number;
  memPct: number;
  pods: string;
  ready: boolean;
}

export interface ClusterDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const ClusterDetail: React.FC<ClusterDetailProps> = ({ onView, onToast }) => {
  const { clusters, activeCluster, setActiveClusterId, updateCluster } = useK8sClusters();

  const [tab, setTab] = useState<'nodes' | 'namespaces' | 'addons'>('nodes');
  const [cordonedMap, setCordonedMap] = useState<Record<string, boolean>>({});
  const [nsModalOpen, setNsModalOpen] = useState(false);
  const [newNsName, setNewNsName] = useState('');
  const [checkedGroups, setCheckedGroups] = useState<string[]>([
    'workload',
    'service',
    'configmap',
  ]);

  const clusterNodes = useMemo<ClusterNodeRow[]>(() => {
    const count = Math.min(activeCluster.nodesTotal, 6);
    return Array.from({ length: count }, (_, idx) => {
      const isControl = idx < 2;
      const notReady =
        activeCluster.nodesReady < activeCluster.nodesTotal && idx === count - 1;
      const nodeName = `${activeCluster.name}-${isControl ? 'master' : 'worker'}-0${idx + 1}`;
      return {
        name: nodeName,
        role: isControl ? 'control-plane,etcd' : 'worker',
        internalIp: `10.24.${activeCluster.id === 'prod-k3s' ? 20 : 28}.${11 + idx}`,
        kubelet: activeCluster.version,
        cpuPct: Math.min(94, activeCluster.cpuUtil + (idx % 3) * 6 - 5),
        memPct: Math.min(92, activeCluster.memUtil + (idx % 2) * 5 - 3),
        pods: `${14 + idx * 3} / 110`,
        ready: !notReady,
      };
    });
  }, [activeCluster]);

  const handleCreateNamespace = () => {
    const trimmed = newNsName.trim();
    if (!trimmed) return;
    updateCluster(activeCluster.id, {
      namespaces: [
        ...activeCluster.namespaces,
        {
          name: trimmed,
          status: '健康',
          count: `0 workloads · 授权 ${checkedGroups.length} 组`,
          tone: 'ok',
        },
      ],
    });
    setNewNsName('');
    setNsModalOpen(false);
    onToast(
      `受管命名空间「${trimmed}」已创建`,
      `已写入集群 ${activeCluster.name} 并绑定 ${checkedGroups.length} 组 RBAC 动作白名单`,
    );
  };

  const nodeColumns: ColumnProps<ClusterNodeRow>[] = [
    {
      title: '节点名称 / 内网 IP',
      dataIndex: 'name',
      width: 240,
      ellipsis: true,
      render: (_: unknown, r) => (
        <div className="flex items-center gap-2 min-w-0">
          <IconDesktop className="text-[var(--brand-primary)] shrink-0" />
          <div className="min-w-0">
            <Tooltip content={r.name}>
              <div className="font-medium mono truncate">{r.name}</div>
            </Tooltip>
            <div className="mono text-caption text-[var(--text-tertiary)] truncate">
              {r.internalIp} · {r.kubelet}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '角色',
      dataIndex: 'role',
      width: 170,
      render: (v: string) => (
        <Tag size="small" className="mono">
          {v}
        </Tag>
      ),
    },
    {
      title: 'CPU / 内存分配率',
      key: 'usage',
      width: 176,
      render: (_: unknown, r) => (
        <span className="tabular whitespace-nowrap">
          CPU {r.cpuPct}% · 内存 {r.memPct}%
        </span>
      ),
    },
    {
      title: 'Pod 密度',
      dataIndex: 'pods',
      width: 116,
      render: (v: string) => <span className="tabular whitespace-nowrap">{v}</span>,
    },
    {
      title: '调度状态',
      key: 'status',
      width: 164,
      render: (_: unknown, r) => {
        const cordoned = cordonedMap[r.name];
        return (
          <StatusBadge tone={!r.ready ? 'danger' : cordoned ? 'warn' : 'ok'}>
            {!r.ready ? 'NotReady' : cordoned ? 'SchedulingDisabled' : 'Ready'}
          </StatusBadge>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.single,
      render: (_: unknown, r) => {
        const cordoned = Boolean(cordonedMap[r.name]);
        return (
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setCordonedMap((prev) => ({
                ...prev,
                [r.name]: !cordoned,
              }));
              onToast(
                cordoned ? '已恢复节点调度 (Uncordon)' : '已封锁节点新调度 (Cordon)',
                r.name,
              );
            }}
          >
            {cordoned ? '恢复调度' : 'Cordon 封锁'}
          </Button>
        );
      },
    },
  ];

  const nsColumns: ColumnProps<K8sClusterNamespace>[] = [
    {
      title: 'Namespace',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="font-medium mono block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '承载工作负载与授权策略',
      dataIndex: 'count',
      width: 210,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '受控写操作白名单',
      key: 'allowList',
      width: 280,
      render: () => (
        <Space size={4} wrap>
          <Tag size="small" color="arcoblue" className="mono">
            workload:*
          </Tag>
          <Tag size="small" color="arcoblue" className="mono">
            service:*
          </Tag>
          <Tag size="small" color="gray" className="mono">
            configmap:*
          </Tag>
        </Space>
      ),
    },
    {
      title: '健康状态',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, r) => <StatusBadge tone={r.tone}>{r.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'action',
      fixed: 'right',
      width: 132,
      render: () => (
        <Button type="text" size="mini" onClick={() => onView('k8sConfig')}>
          管理配置/密文
        </Button>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 集群详情"
        title={`集群详情 · ${activeCluster.name}`}
        badge={<StatusBadge tone={activeCluster.tone}>{activeCluster.status}</StatusBadge>}
        description="检视控制面连接与证书健康、节点池调度状态、受管命名空间及写操作授权范围。"
        extra={
          <Space wrap>
            <Button icon={<IconArrowLeft />} onClick={() => onView('clusters')}>
              返回集群列表
            </Button>
            <Select
              style={{ width: 240 }}
              aria-label="切换 Kubernetes 集群"
              value={activeCluster.id}
              onChange={(v: string) => setActiveClusterId(v)}
              options={clusters.map((c) => ({
                label: `${c.name} (${c.version} · ${c.envTag})`,
                value: c.id,
              }))}
            />
            <Button
              icon={<IconRefresh />}
              onClick={() =>
                onToast(
                  '集群元数据同步完成',
                  `${activeCluster.name} 节点、Namespace 与工作负载快照已刷新`,
                )
              }
            >
              同步元数据
            </Button>
            <Button type="primary" icon={<IconApps />} onClick={() => onView('k8s')}>
              查看工作负载
            </Button>
          </Space>
        }
      />

      <GovernanceSummaryBar
        className="mb-4"
        metrics={[
          {
            key: 'version',
            label: 'K8s 版本 / RTT 延迟',
            value: `${activeCluster.version} · ${activeCluster.latencyMs}ms`,
          },
          {
            key: 'nodes',
            label: '节点就绪状态',
            value: `${activeCluster.nodesReady} / ${activeCluster.nodesTotal} Ready`,
          },
          {
            key: 'resource',
            label: '集群资源水位',
            value: `CPU ${activeCluster.cpuUtil}% · 内存 ${activeCluster.memUtil}%`,
          },
          {
            key: 'cert',
            label: 'APIServer 证书有效期',
            value: `剩余 ${activeCluster.certDaysLeft} 天`,
          },
        ]}
      />

      <Card
        className="page-panel mb-4"
        title={
          <span className="inline-flex items-center gap-2">
            <IconStorage className="text-[var(--brand-primary)]" />
            <span>控制面接入契约与快捷工作台跳转</span>
          </span>
        }
        extra={
          <Tag color="arcoblue" className="mono">
            {activeCluster.authMode}
          </Tag>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-body-sm mb-3">
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">
              APIServer / Agent 端点
            </span>
            <Typography.Text className="font-medium mono">{activeCluster.endpoint}</Typography.Text>
          </div>
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">业务承载范围</span>
            <span>
              {activeCluster.domainScope} ({activeCluster.envTag})
            </span>
          </div>
          <div>
            <span className="block text-caption text-[var(--text-tertiary)]">受管命名空间数</span>
            <span className="tabular">{activeCluster.namespaces.length} 个 Namespace</span>
          </div>
        </div>
        <div className="pt-3 border-t border-[var(--panel-border)]">
          <Space wrap>
            <Button size="small" onClick={() => onView('k8sPods')}>
              容器组 (Pods)
            </Button>
            <Button size="small" onClick={() => onView('k8sService')}>
              服务 (Service)
            </Button>
            <Button size="small" onClick={() => onView('k8sIngress')}>
              应用路由 (Ingress)
            </Button>
            <Button size="small" onClick={() => onView('k8sConfig')}>
              配置与密文 (ConfigMap/Secret)
            </Button>
            <Button size="small" onClick={() => onView('k8sStorage')}>
              存储管理 (PVC/SC)
            </Button>
            <Button size="small" onClick={() => onView('k8sHelm')}>
              Helm 发布
            </Button>
            <Button size="small" icon={<IconSafe />} onClick={() => onView('k8sAccess')}>
              集群 RBAC 访问控制
            </Button>
          </Space>
        </div>
      </Card>

      <Card className="page-panel">
        <Tabs
          activeTab={tab}
          onChange={(k) => setTab(k as 'nodes' | 'namespaces' | 'addons')}
          extra={
            tab === 'namespaces' ? (
              <Button
                type="primary"
                size="small"
                icon={<IconPlus />}
                onClick={() => setNsModalOpen(true)}
              >
                新建受管命名空间
              </Button>
            ) : null
          }
        >
          <Tabs.TabPane key="nodes" title={`节点池明细 (${clusterNodes.length})`} />
          <Tabs.TabPane
            key="namespaces"
            title={`受管命名空间与写白名单 (${activeCluster.namespaces.length})`}
          />
          <Tabs.TabPane key="addons" title="核心系统组件健康" />
        </Tabs>

        {tab === 'nodes' && (
          <AppTable<ClusterNodeRow>
            data={clusterNodes}
            rowKey="name"
            columns={nodeColumns}
            pagination={false}
          />
        )}

        {tab === 'namespaces' && (
          <AppTable<K8sClusterNamespace>
            data={activeCluster.namespaces}
            rowKey="name"
            columns={nsColumns}
            pagination={false}
          />
        )}

        {tab === 'addons' && (
          <div className="pt-2 grid grid-cols-1 md:grid-cols-3 gap-3 text-body-sm">
            {[
              { name: 'CoreDNS & Calico CNI', ver: 'v1.11.3 / v3.28', state: '运行正常' },
              {
                name: 'Ingress-Nginx Controller',
                ver: 'v1.11.2 (DaemonSet)',
                state: '运行正常',
              },
              {
                name: 'Pantheon K8s Metrics Agent',
                ver: 'v2.6.0',
                state: '指标与事件实时同步中',
              },
            ].map((addon) => (
              <div
                key={addon.name}
                className="rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)] p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{addon.name}</div>
                  <div className="mono text-caption text-[var(--text-tertiary)] truncate">
                    {addon.ver} · {addon.state}
                  </div>
                </div>
                <StatusBadge tone="ok">Healthy</StatusBadge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <AppModal
        visible={nsModalOpen}
        size="md"
        title={`新建受管命名空间 · ${activeCluster.name}`}
        onCancel={() => setNsModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setNsModalOpen(false)}
            onSubmit={handleCreateNamespace}
            submitText="创建并绑定授权策略"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <div className="text-caption text-[var(--text-secondary)]">
            勾选允许平台在该命名空间执行的受控写操作白名单组
          </div>
          <Form layout="vertical">
            <Form.Item label="Namespace 名称" required>
              <Input
                className="mono"
                placeholder="例如 settlement-prod"
                value={newNsName}
                onChange={(v) => setNewNsName(v)}
                onPressEnter={handleCreateNamespace}
              />
            </Form.Item>
            <Form.Item
              label="允许的业务写操作组 (RBAC Binding Allow-List)"
              className="mb-0"
            >
              <div className="rounded-[var(--radius-md)] border border-[var(--panel-border)] divide-y divide-[var(--panel-border)]">
                {NAMESPACE_ACTION_GROUPS.map((grp) => {
                  const checked = checkedGroups.includes(grp.key);
                  return (
                    <div
                      key={grp.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-body-sm"
                    >
                      <Checkbox
                        checked={checked}
                        onChange={(nextChecked) =>
                          setCheckedGroups((prev) =>
                            nextChecked
                              ? [...prev, grp.key]
                              : prev.filter((k) => k !== grp.key),
                          )
                        }
                      >
                        {grp.label}
                      </Checkbox>
                      <code className="mono text-caption text-[var(--text-tertiary)]">
                        {grp.perms}
                      </code>
                    </div>
                  );
                })}
              </div>
            </Form.Item>
          </Form>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default ClusterDetail;
