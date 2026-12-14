import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Select,
  Space,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconDownload,
  IconEdit,
  IconExperiment,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  FormModalFooter,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DetailAuditDrawer,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

interface BackupPlanDef {
  cluster: string;
  name: string;
  freq: string;
  latest: string;
  baseState: '已验证' | '待演练' | '不可用';
}

interface SnapshotRecord {
  time: string;
  id: string;
  size: string;
  status: string;
  tone: 'ok' | 'warn';
}

const BackupList: React.FC<{
  onView?: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const { activeCluster } = useK8sClusters();
  const [onlyRisk, setOnlyRisk] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('payment-prod');
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [planDefs, setPlanDefs] = useState<BackupPlanDef[]>([
    { cluster: 'prod-k3s', name: 'order-prod', freq: '每小时', latest: '14:00', baseState: '已验证' },
    { cluster: 'prod-k3s', name: 'payment-prod', freq: '每 30 分钟', latest: '14:00', baseState: '待演练' },
    { cluster: 'prod-k3s', name: 'observability', freq: '每天 02:00', latest: '02:00', baseState: '已验证' },
    { cluster: 'prod-k3s', name: 'legacy-app', freq: '每天 03:00', latest: '失败', baseState: '不可用' },
    { cluster: 'prod-edge', name: 'edge-gateway', freq: '每小时', latest: '14:00', baseState: '已验证' },
    { cluster: 'prod-edge', name: 'iot-ingest', freq: '每 30 分钟', latest: '13:30', baseState: '待演练' },
    { cluster: 'staging-k8s', name: 'order-staging', freq: '每天 01:00', latest: '01:00', baseState: '已验证' },
    { cluster: 'legacy-prod', name: 'legacy-billing', freq: '每天 03:00', latest: '失败', baseState: '不可用' },
  ]);

  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [editPlanTarget, setEditPlanTarget] = useState<BackupPlanDef | null>(null);
  const [deletedSnapIds, setDeletedSnapIds] = useState<string[]>([]);
  const [drillModalOpen, setDrillModalOpen] = useState(false);
  const [drillSnapshot, setDrillSnapshot] = useState('14:00');
  const [drillNamespace, setDrillNamespace] = useState('velero-drill-tmp');
  const [exportOpen, setExportOpen] = useState(false);
  const [inspectSnap, setInspectSnap] = useState<SnapshotRecord | null>(null);

  const clusterPlans = useMemo(() => {
    const matched = planDefs.filter((p) => p.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: defaultNs,
        freq: '每小时',
        latest: '14:00',
        baseState: '待演练' as const,
      },
    ];
  }, [planDefs, activeCluster]);

  useEffect(() => {
    setSelectedPlan(clusterPlans[0]?.name ?? '');
  }, [activeCluster.id]);

  const plans = clusterPlans
    .map((p) => {
      const planKey = `${activeCluster.id}:${p.name}`;
      const verified = verifiedMap[planKey];
      const state = verified ? '演练通过' : p.baseState;
      const tone =
        verified || p.baseState === '已验证'
          ? ('ok' as const)
          : p.baseState === '待演练'
            ? ('warn' as const)
            : ('danger' as const);
      return { ...p, state, tone };
    })
    .filter((p) => (onlyRisk ? p.tone !== 'ok' : true));

  const currentPlanKey = `${activeCluster.id}:${selectedPlan}`;
  const isCurrentVerified = !!verifiedMap[currentPlanKey];

  const snapshots: SnapshotRecord[] = ['14:00', '13:30', '13:00', '12:30', '12:00']
    .map((t, i) => ({
      time: t,
      id: `${activeCluster.name}-${selectedPlan}-${t.replace(':', '')}`,
      size: i === 0 ? '1.2 GB' : '1.1 GB',
      status: i === 0 && !isCurrentVerified ? ('待验证' as const) : ('可恢复' as const),
      tone: i === 0 && !isCurrentVerified ? ('warn' as const) : ('ok' as const),
    }))
    .filter((s) => !deletedSnapIds.includes(s.id));

  const snapshotColumns = ['备份时间', '快照 ID', '快照大小', '校验状态'];

  const executeDrill = () => {
    setVerifiedMap((prev) => ({ ...prev, [currentPlanKey]: true }));
    setDrillModalOpen(false);
    onToast(
      `已完成 ${activeCluster.name} / ${selectedPlan} 隔离恢复演练`,
      `快照 ${drillSnapshot} 已恢复至 ${drillNamespace}，Pod 与数据一致性校验全部通过`,
    );
  };

  const columns: ColumnProps<SnapshotRecord>[] = [
    {
      title: '备份时间',
      dataIndex: 'time',
      width: 112,
      render: (v: string) => <span className="mono tabular whitespace-nowrap">{v}</span>,
    },
    {
      title: '快照 ID',
      dataIndex: 'id',
      width: 240,
      ellipsis: true,
      render: (v: string) => (
        <Tooltip content={v}>
          <span className="mono font-medium block truncate">{v}</span>
        </Tooltip>
      ),
    },
    {
      title: '快照大小',
      dataIndex: 'size',
      width: 112,
      render: (v: string) => <span className="tabular whitespace-nowrap">{v}</span>,
    },
    {
      title: '校验状态',
      dataIndex: 'status',
      width: 120,
      render: (_: unknown, s) => <StatusBadge tone={s.tone}>{s.status}</StatusBadge>,
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, s) => (
        <Space size={0}>
          <Button
            type="text"
            size="mini"
            onClick={() => {
              setDrillSnapshot(s.time);
              setDrillModalOpen(true);
            }}
          >
            恢复演练
          </Button>
          <Button type="text" size="mini" onClick={() => setInspectSnap(s)}>
            详情
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            onClick={() => {
              setDeletedSnapIds((prev) => [...prev, s.id]);
              onToast('已删除快照恢复点', s.id);
            }}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow={`Kubernetes / ${activeCluster.name} / 备份与恢复`}
        title="备份与恢复工作台"
        description="不要只看备份是否完成，更要持续验证恢复点是否真的可恢复"
        action="新建备份计划"
        onAction={() => setCreatePlanOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, `备份与恢复 (${activeCluster.name})`)}
      />

      <ClusterContextBar onView={onView} onToast={onToast} />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: `${activeCluster.name} 保护计划`,
            value: `${clusterPlans.length} / ${activeCluster.namespaces.length}`,
            note: '命名空间覆盖',
          },
          { label: '最近恢复点', value: '14:00', note: 'RPO 目标 1 小时' },
          {
            label: '可恢复验证',
            value: `${plans.filter((p) => p.tone === 'ok').length} / ${clusterPlans.length}`,
            note: plans.some((p) => p.tone === 'warn') ? '存在待演练计划' : '演练校验通过',
            tone: plans.some((p) => p.tone === 'warn') ? 'warn' : 'ok',
          },
          {
            label: '失败任务',
            value: String(clusterPlans.filter((p) => p.baseState === '不可用').length),
            note: clusterPlans.some((p) => p.baseState === '不可用')
              ? '对象存储超时'
              : '近 24 小时无失败',
            tone: clusterPlans.some((p) => p.baseState === '不可用') ? 'danger' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel title="恢复风险">
            <Alert
              type={isCurrentVerified ? 'success' : 'warning'}
              title={isCurrentVerified ? '最近恢复点已演练通过' : '最新恢复点未演练'}
              content={
                isCurrentVerified
                  ? `已经在 ${activeCluster.name} 临时命名空间内完成 Pod 启动与数据库一致性核验。`
                  : '资源和卷快照已完成，但尚未在隔离命名空间验证应用启动和数据一致性。'
              }
            />
            <Typography.Text className="block text-caption font-medium text-[var(--text-secondary)]">
              演练步骤
            </Typography.Text>
            <ol className="pl-5 m-0 text-body-sm text-[var(--text-secondary)] space-y-1.5">
              <li>恢复到临时隔离命名空间</li>
              <li>执行数据库一致性检查</li>
              <li>验证 Service 与关键接口</li>
              <li>标记恢复点为可恢复</li>
            </ol>
            <Button
              type="primary"
              long
              icon={<IconExperiment />}
              onClick={() => setDrillModalOpen(true)}
            >
              立即恢复演练
            </Button>
          </SideRailPanel>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[248px_minmax(0,1fr)] gap-4 items-start">
          <Card
            className="page-panel"
            title="保护计划"
            extra={
              <Button
                size="mini"
                type={onlyRisk ? 'primary' : 'secondary'}
                onClick={() => setOnlyRisk((v) => !v)}
              >
                {onlyRisk ? '全部' : '只看风险'}
              </Button>
            }
            bodyStyle={{ padding: 0 }}
          >
            <div className="px-4 py-1.5 text-caption text-[var(--text-tertiary)] border-b border-[var(--panel-border)]">
              {activeCluster.name} · 按恢复风险排序
            </div>
            <div className="divide-y divide-[var(--panel-border)]">
              {plans.map((p) => (
                <div
                  key={p.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedPlan(p.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPlan(p.name);
                    }
                  }}
                  className={`px-3.5 py-3 flex items-center justify-between gap-2 cursor-pointer ${
                    selectedPlan === p.name
                      ? 'bg-[var(--brand-primary-soft)]'
                      : 'hover:bg-[var(--panel-muted)]'
                  }`}
                >
                  <Tooltip content={`${p.name} · ${p.freq} · ${p.latest}`}>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-caption text-[var(--text-secondary)] truncate">
                        {p.freq} · {p.latest}
                      </div>
                    </div>
                  </Tooltip>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <StatusBadge tone={p.tone}>{p.state}</StatusBadge>
                    <Tooltip content="编辑计划">
                      <Button
                        type="text"
                        size="mini"
                        icon={<IconEdit />}
                        aria-label="编辑计划"
                        onClick={() =>
                          setEditPlanTarget({
                            cluster: p.cluster,
                            name: p.name,
                            freq: p.freq,
                            latest: p.latest,
                            baseState: p.baseState,
                          })
                        }
                      />
                    </Tooltip>
                    <Tooltip content="删除计划">
                      <Button
                        type="text"
                        size="mini"
                        status="danger"
                        icon={<IconDelete />}
                        aria-label="删除计划"
                        onClick={() => {
                          setPlanDefs((prev) =>
                            prev.filter(
                              (item) => !(item.cluster === p.cluster && item.name === p.name),
                            ),
                          );
                          onToast('已删除备份计划', `${activeCluster.name} / ${p.name}`);
                        }}
                      />
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="page-panel">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <Typography.Text className="block font-semibold">
                    {activeCluster.name} / {selectedPlan} 恢复验证链
                  </Typography.Text>
                  <span className="text-caption text-[var(--text-secondary)]">最近快照 14:00</span>
                </div>
                <Button
                  type="primary"
                  size="small"
                  icon={<IconExperiment />}
                  onClick={() => setDrillModalOpen(true)}
                >
                  发起恢复演练
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                {[
                  { step: '资源快照', desc: '42 个对象', ok: true },
                  { step: '卷快照', desc: '3 个 PVC', ok: true },
                  { step: '对象存储', desc: 'MinIO / velero', ok: true },
                  {
                    step: '隔离恢复',
                    desc: isCurrentVerified ? '演练通过' : '尚未验证',
                    ok: isCurrentVerified,
                  },
                  {
                    step: '应用校验',
                    desc: isCurrentVerified ? '接口 200' : '等待恢复',
                    ok: isCurrentVerified,
                  },
                ].map((s, idx) => (
                  <div
                    key={s.step}
                    className="p-3 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-muted)]"
                  >
                    <div className="text-body-sm font-medium mb-1">
                      {idx + 1}. {s.step}
                    </div>
                    <StatusBadge tone={s.ok ? 'ok' : 'warn'}>{s.desc}</StatusBadge>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--panel-border)]">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div>
                    <Typography.Text className="block font-medium">可用恢复点</Typography.Text>
                    <span className="text-caption text-[var(--text-secondary)]">
                      {activeCluster.name} / {selectedPlan} · 共 {snapshots.length} 个快照点
                    </span>
                  </div>
                  <Button
                    size="small"
                    icon={<IconDownload />}
                    onClick={() => setExportOpen(true)}
                  >
                    导出快照
                  </Button>
                </div>
                <AppTable<SnapshotRecord>
                  rowKey="id"
                  columns={columns}
                  data={snapshots}
                  pagination={false}
                />
              </div>
            </div>
          </Card>
        </div>
      </PageSplitLayout>

      <ResourceFormModal
        visible={createPlanOpen}
        title={`新建 Velero 备份保护计划 · ${activeCluster.name}`}
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})`}
        submitLabel="保存并启用计划"
        fields={[
          {
            name: 'name',
            label: '命名空间 / 计划名称',
            type: 'select',
            options: activeCluster.namespaces.map((n) => n.name),
            required: true,
          },
          {
            name: 'freq',
            label: '快照调度周期',
            type: 'select',
            options: ['每 30 分钟', '每小时', '每天 02:00', '每周日 03:00'],
            required: true,
          },
          {
            name: 'bucket',
            label: '目标对象存储桶',
            type: 'select',
            options: ['MinIO / velero-prod', 'Aliyun OSS / k8s-backup'],
            required: true,
          },
        ]}
        onCancel={() => setCreatePlanOpen(false)}
        onSubmit={(vals) => {
          const plan: BackupPlanDef = {
            cluster: activeCluster.id,
            name: vals.name.trim(),
            freq: vals.freq,
            latest: '刚刚',
            baseState: '待演练',
          };
          setPlanDefs((prev) => [plan, ...prev]);
          setSelectedPlan(plan.name);
          setCreatePlanOpen(false);
          onToast(
            `已在 ${activeCluster.name} 创建备份计划「${plan.name}」`,
            `${plan.freq} · 存储至 ${vals.bucket}`,
          );
        }}
      />

      <AppModal
        visible={drillModalOpen}
        size="md"
        title={`隔离恢复演练向导 · ${activeCluster.name} / ${selectedPlan}`}
        onCancel={() => setDrillModalOpen(false)}
        footer={
          <FormModalFooter
            onCancel={() => setDrillModalOpen(false)}
            onSubmit={executeDrill}
            submitText="启动沙箱恢复演练"
          />
        }
      >
        <div className="flex flex-col gap-3">
          <Alert
            type="info"
            title="非侵入演练隔离说明"
            content="演练将在独立命名空间中执行恢复，不会覆盖生产实例或生产数据库卷，验证结束后自动清理临时资源。"
          />
          <Form layout="vertical">
            <Form.Item label="选择恢复点快照">
              <Select
                value={drillSnapshot}
                onChange={(v: string) => setDrillSnapshot(v)}
                options={['14:00', '13:30', '13:00', '12:30', '12:00'].map((t) => ({
                  label: `${activeCluster.name}-${selectedPlan}-${t.replace(':', '')} (${t})`,
                  value: t,
                }))}
              />
            </Form.Item>
            <Form.Item label="目标隔离命名空间" className="mb-0">
              <Input
                value={drillNamespace}
                onChange={(v) => setDrillNamespace(v)}
                placeholder="例如 velero-drill-tmp"
              />
            </Form.Item>
          </Form>
        </div>
      </AppModal>

      {inspectSnap && (
        <DetailAuditDrawer
          visible={true}
          mode="detail"
          title={inspectSnap.id}
          subtitle={`${activeCluster.name} / ${selectedPlan} · 备份时间 ${inspectSnap.time}`}
          kvList={[
            { label: '所属集群', value: activeCluster.name },
            { label: '快照 ID', value: inspectSnap.id },
            { label: '保护命名空间', value: selectedPlan },
            { label: '备份大小', value: inspectSnap.size },
            { label: '存储后端', value: 'MinIO / velero-prod' },
            { label: '校验状态', value: inspectSnap.status },
          ]}
          relations={[
            {
              name: `${selectedPlan}-resources.tar.gz`,
              kind: 'Kubernetes 清单归档',
              status: '完整性通过',
            },
            { name: `${selectedPlan}-pvc-csi`, kind: 'CSI 卷快照', status: inspectSnap.status },
          ]}
          onClose={() => setInspectSnap(null)}
        />
      )}

      <DataExportModal
        visible={exportOpen}
        title={`${activeCluster.name} / ${selectedPlan} 可用恢复点清单`}
        columns={snapshotColumns}
        filteredRows={snapshots.map((s) => [s.time, s.id, s.size, s.status])}
        allRows={snapshots.map((s) => [s.time, s.id, s.size, s.status])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />

      <ResourceFormModal
        visible={editPlanTarget !== null}
        title={`编辑备份保护计划 · ${editPlanTarget?.name ?? ''}`}
        subtitle={`所属集群：${activeCluster.name}`}
        submitLabel="保存计划"
        fields={[
          {
            name: 'freq',
            label: '快照调度周期',
            type: 'select',
            options: ['每 30 分钟', '每小时', '每天 02:00', '每周日 03:00'],
            defaultValue: editPlanTarget?.freq ?? '每小时',
            required: true,
          },
          {
            name: 'baseState',
            label: '演练基线状态',
            type: 'select',
            options: ['已验证', '待演练', '不可用'],
            defaultValue: editPlanTarget?.baseState ?? '待演练',
            required: true,
          },
        ]}
        onCancel={() => setEditPlanTarget(null)}
        onSubmit={(vals) => {
          if (!editPlanTarget) return;
          setPlanDefs((prev) =>
            prev.map((item) =>
              item.cluster === editPlanTarget.cluster && item.name === editPlanTarget.name
                ? {
                    ...item,
                    freq: vals.freq,
                    baseState: vals.baseState as BackupPlanDef['baseState'],
                  }
                : item,
            ),
          );
          onToast('备份计划已更新', `${editPlanTarget.name} (${vals.freq})`);
          setEditPlanTarget(null);
        }}
      />
    </PageContainer>
  );
};

export default BackupList;
