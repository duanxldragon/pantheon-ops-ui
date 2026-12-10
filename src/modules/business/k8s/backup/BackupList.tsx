import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Trash2 } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../../components';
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
      const tone = verified || p.baseState === '已验证' ? ('ok' as const) : p.baseState === '待演练' ? ('warn' as const) : ('danger' as const);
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

  return (
    <LegacyPageContainer>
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
        items={[
          { label: `${activeCluster.name} 保护计划`, value: `${clusterPlans.length} / ${activeCluster.namespaces.length}`, note: '命名空间覆盖' },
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
            note: clusterPlans.some((p) => p.baseState === '不可用') ? '对象存储超时' : '近 24 小时无失败',
            tone: clusterPlans.some((p) => p.baseState === '不可用') ? 'danger' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left">
            <div className="card-head">
              <div className="card-head-title">
                <strong>保护计划</strong>
                <small>{activeCluster.name} · 按恢复风险排序</small>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${onlyRisk ? 'btn-primary' : ''}`}
                onClick={() => setOnlyRisk((v) => !v)}
              >
                {onlyRisk ? '全部' : '只看风险'}
              </button>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {plans.map((p) => (
                <div
                  key={p.name}
                  onClick={() => setSelectedPlan(p.name)}
                  className={`p-3.5 flex items-center justify-between gap-2 cursor-pointer ${
                    selectedPlan === p.name ? 'bg-[var(--primary-soft)]' : 'hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <div className="min-w-0">
                    <strong className="block text-[14px]">{p.name}</strong>
                    <small className="text-[12px] text-[var(--text-secondary)]">
                      {p.freq} · {p.latest}
                    </small>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <StatusBadge tone={p.tone}>{p.state}</StatusBadge>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditPlanTarget({
                          cluster: p.cluster,
                          name: p.name,
                          freq: p.freq,
                          latest: p.latest,
                          baseState: p.baseState,
                        });
                      }}
                      title="编辑计划"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-[var(--danger)]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlanDefs((prev) =>
                          prev.filter((item) => !(item.cluster === p.cluster && item.name === p.name)),
                        );
                        onToast('已删除备份计划', `${activeCluster.name} / ${p.name}`);
                      }}
                      title="删除计划"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        }
        rightRail={
          <LegacySideRailPanel title="恢复风险">
            <div className={`insight-box ${isCurrentVerified ? 'info' : ''}`}>
              <strong>
                {isCurrentVerified ? '最近恢复点已演练通过' : '最新恢复点未演练'}
              </strong>
              <p>
                {isCurrentVerified
                  ? `已经在 ${activeCluster.name} 临时命名空间内完成 Pod 启动与数据库一致性核验。`
                  : '资源和卷快照已完成，但尚未在隔离命名空间验证应用启动和数据一致性。'}
              </p>
            </div>
            <span className="section-micro-label">演练步骤</span>
            <ol className="pl-5 text-[13px] text-[var(--text-secondary)] space-y-1.5 mb-4">
              <li>恢复到临时隔离命名空间</li>
              <li>执行数据库一致性检查</li>
              <li>验证 Service 与关键接口</li>
              <li>标记恢复点为可恢复</li>
            </ol>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={() => setDrillModalOpen(true)}
            >
              立即恢复演练
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <strong className="text-[15px]">{activeCluster.name} / {selectedPlan} 恢复验证链</strong>
              <small className="block text-[12px] text-[var(--text-secondary)]">最近快照 14:00</small>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setDrillModalOpen(true)}
            >
              发起恢复演练
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { step: '资源快照', desc: '42 个对象', ok: true },
              { step: '卷快照', desc: '3 个 PVC', ok: true },
              { step: '对象存储', desc: 'MinIO / velero', ok: true },
              { step: '隔离恢复', desc: isCurrentVerified ? '演练通过' : '尚未验证', ok: isCurrentVerified },
              { step: '应用校验', desc: isCurrentVerified ? '接口 200' : '等待恢复', ok: isCurrentVerified },
            ].map((s, idx) => (
              <div key={s.step} className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
                <strong className="block text-[13px] mb-1">
                  {idx + 1}. {s.step}
                </strong>
                <StatusBadge tone={s.ok ? 'ok' : 'warn'}>{s.desc}</StatusBadge>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>可用恢复点</strong>
                <small>{activeCluster.name} / {selectedPlan} · 共 {snapshots.length} 个快照点</small>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                <Download size={13} />
                <span>导出快照</span>
              </button>
            </div>
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>备份时间</th>
                  <th>快照 ID</th>
                  <th>快照大小</th>
                  <th>校验状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => (
                  <tr key={s.id}>
                    <td className="mono">{s.time}</td>
                    <td className="mono font-medium">{s.id}</td>
                    <td className="tabular">{s.size}</td>
                    <td>
                      <StatusBadge tone={s.tone}>{s.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setDrillSnapshot(s.time);
                            setDrillModalOpen(true);
                          }}
                        >
                          恢复演练
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setInspectSnap(s)}
                        >
                          详情
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={() => {
                            setDeletedSnapIds((prev) => [...prev, s.id]);
                            onToast('已删除快照恢复点', s.id);
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </LegacyAppTable>
          </div>
        </section>
      </LegacyPageSplitLayout>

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
          { name: 'freq', label: '快照调度周期', type: 'select', options: ['每 30 分钟', '每小时', '每天 02:00', '每周日 03:00'], required: true },
          { name: 'bucket', label: '目标对象存储桶', type: 'select', options: ['MinIO / velero-prod', 'Aliyun OSS / k8s-backup'], required: true },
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
          onToast(`已在 ${activeCluster.name} 创建备份计划「${plan.name}」`, `${plan.freq} · 存储至 ${vals.bucket}`);
        }}
      />

      <LegacyAppModal
        visible={drillModalOpen}
        size="md"
        title={`隔离恢复演练向导 · ${activeCluster.name} / ${selectedPlan}`}
        subtitle="在独立隔离命名空间挂载快照并校验应用接口健康"
        onCancel={() => setDrillModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDrillModalOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={executeDrill}>
              启动沙箱恢复演练
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="insight-box info m-0">
            <strong>非侵入演练隔离说明</strong>
            <p className="mt-1">演练将在独立命名空间中执行恢复，不会覆盖生产实例或生产数据库卷，验证结束后自动清理临时资源。</p>
          </div>
          <label className="form-field m-0">
            <span>选择恢复点快照</span>
            <select value={drillSnapshot} onChange={(e) => setDrillSnapshot(e.target.value)}>
              {['14:00', '13:30', '13:00', '12:30', '12:00'].map((t) => (
                <option key={t} value={t}>
                  {activeCluster.name}-{selectedPlan}-{t.replace(':', '')} ({t})
                </option>
              ))}
            </select>
          </label>
          <label className="form-field m-0">
            <span>目标隔离命名空间</span>
            <input value={drillNamespace} onChange={(e) => setDrillNamespace(e.target.value)} />
          </label>
        </div>
      </LegacyAppModal>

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
            { name: `${selectedPlan}-resources.tar.gz`, kind: 'Kubernetes 清单归档', status: '完整性通过' },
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
    </LegacyPageContainer>
  );
};

export default BackupList;
