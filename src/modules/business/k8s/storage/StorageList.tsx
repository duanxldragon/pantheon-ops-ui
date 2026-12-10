import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Database,
  Download,
  HardDrive,
  Layers,
  Maximize2,
  RotateCcw,
  Star,
  Upload,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageEmpty,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  type AuditRecord,
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  DetailAuditDrawer,
  MetricCardGrid,
  StatusBadge,
} from '../../shared';
import { ClusterContextBar } from '../shared/ClusterContextBar';
import { useK8sClusters } from '../shared/K8sClusterContext';

export type StorageTab = 'pvc' | 'pv' | 'sc';
export type StorageAccessMode = 'RWO' | 'RWX' | 'ROX';
export type ReclaimPolicy = 'Retain' | 'Delete';
export type VolumeBindingMode = 'WaitForFirstConsumer' | 'Immediate';

export interface K8sPvcRow {
  cluster: string;
  name: string;
  ns: string;
  storageClass: string;
  accessModes: StorageAccessMode;
  volumeMode: 'Filesystem' | 'Block';
  capacityGi: number;
  usedPct: number;
  pvName: string;
  mountedWorkload: string;
  resourceVersion: string;
  status: 'Bound' | 'Pending' | '扩容就绪';
  tone: Tone;
  diagnosis: string;
}

export interface K8sPvRow {
  cluster: string;
  name: string;
  capacityGi: number;
  accessModes: StorageAccessMode;
  reclaimPolicy: ReclaimPolicy;
  volumeMode: 'Filesystem' | 'Block';
  storageClass: string;
  claimRef: string;
  backendTarget: string;
  status: 'Bound' | 'Available' | 'Released';
  tone: Tone;
  diagnosis: string;
}

export interface K8sStorageClassRow {
  cluster: string;
  name: string;
  provisioner: string;
  reclaimPolicy: ReclaimPolicy;
  volumeBindingMode: VolumeBindingMode;
  allowVolumeExpansion: boolean;
  isDefault: boolean;
  diagnosis: string;
}

const INITIAL_STORAGE_CLASSES: K8sStorageClassRow[] = [
  {
    cluster: 'prod-k3s',
    name: 'ceph-rbd-ssd',
    provisioner: 'rbd.csi.ceph.com',
    reclaimPolicy: 'Retain',
    volumeBindingMode: 'WaitForFirstConsumer',
    allowVolumeExpansion: true,
    isDefault: true,
    diagnosis: '默认高性能块存储类，支持在线文件系统热扩容且删除 PVC 时自动保留底层数据卷。',
  },
  {
    cluster: 'prod-k3s',
    name: 'nfs-shared-csi',
    provisioner: 'nfs.csi.k8s.io',
    reclaimPolicy: 'Retain',
    volumeBindingMode: 'Immediate',
    allowVolumeExpansion: true,
    isDefault: false,
    diagnosis: '多副本共享读写 (RWX) 文件存储，适用于对账导出、证书分发与归档目录。',
  },
  {
    cluster: 'prod-k3s',
    name: 'local-path',
    provisioner: 'rancher.io/local-path',
    reclaimPolicy: 'Delete',
    volumeBindingMode: 'WaitForFirstConsumer',
    allowVolumeExpansion: false,
    isDefault: false,
    diagnosis: '节点本地主机目录存储，不支持跨节点漂移与在线卷扩容，仅建议用于无状态缓存。',
  },
  {
    cluster: 'prod-edge',
    name: 'openebs-hostpath',
    provisioner: 'openebs.io/local',
    reclaimPolicy: 'Retain',
    volumeBindingMode: 'WaitForFirstConsumer',
    allowVolumeExpansion: false,
    isDefault: true,
    diagnosis: '边缘门店单机本地持久化存储类，绑定边缘宿主机 NVMe 分区。',
  },
  {
    cluster: 'staging-k8s',
    name: 'nfs-csi',
    provisioner: 'nfs.csi.k8s.io',
    reclaimPolicy: 'Delete',
    volumeBindingMode: 'Immediate',
    allowVolumeExpansion: true,
    isDefault: true,
    diagnosis: '预发联调动态共享存储，环境销毁时自动回收临时测试卷。',
  },
  {
    cluster: 'legacy-prod',
    name: 'ceph-rbd',
    provisioner: 'kubernetes.io/rbd',
    reclaimPolicy: 'Retain',
    volumeBindingMode: 'Immediate',
    allowVolumeExpansion: true,
    isDefault: true,
    diagnosis: '存量集群内置 in-tree RBD 驱动，后续升级 v1.30+ 前需迁移至 CSI Provisioner。',
  },
];

const INITIAL_PVCS: K8sPvcRow[] = [
  {
    cluster: 'prod-k3s',
    name: 'mysql-order-data-0',
    ns: 'order-prod',
    storageClass: 'ceph-rbd-ssd',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 200,
    usedPct: 88,
    pvName: 'pvc-8f21a9e0',
    mountedWorkload: 'StatefulSet/mysql-order',
    resourceVersion: '2849102',
    status: 'Bound',
    tone: 'warn',
    diagnosis: '当前磁盘空间使用率已达 88%（176 Gi / 200 Gi），所属 ceph-rbd-ssd 支持在线热扩容。',
  },
  {
    cluster: 'prod-k3s',
    name: 'order-export-shared',
    ns: 'order-prod',
    storageClass: 'nfs-shared-csi',
    accessModes: 'RWX',
    volumeMode: 'Filesystem',
    capacityGi: 100,
    usedPct: 46,
    pvName: 'pvc-4c19d7b2',
    mountedWorkload: 'Deployment/order-api',
    resourceVersion: '2840811',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '3 个 order-api 副本通过 RWX 共享挂载正常，IOPS 与吞吐处于稳态区间。',
  },
  {
    cluster: 'prod-k3s',
    name: 'report-warehouse-pvc',
    ns: 'payment-prod',
    storageClass: 'ceph-rbd-ssd',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 150,
    usedPct: 0,
    pvName: '等待动态供给',
    mountedWorkload: 'CronJob/settlement-job',
    resourceVersion: '2849650',
    status: 'Pending',
    tone: 'warn',
    diagnosis:
      'StorageClass 绑定模式为 WaitForFirstConsumer，正等待下游消费者 Pod 成功调度至目标节点后触发动态建卷。',
  },
  {
    cluster: 'prod-k3s',
    name: 'loki-chunks-cache',
    ns: 'observability',
    storageClass: 'local-path',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 80,
    usedPct: 61,
    pvName: 'pvc-local-9921',
    mountedWorkload: 'Deployment/loki-gateway',
    resourceVersion: '2819004',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '绑定于 worker-03 本地缓存卷，回收策略为 Delete，请注意不可用于核心交易状态。',
  },
  {
    cluster: 'prod-edge',
    name: 'edge-cache-vol',
    ns: 'cdn-relay',
    storageClass: 'openebs-hostpath',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 120,
    usedPct: 54,
    pvName: 'pvc-edge-301a',
    mountedWorkload: 'CronJob/static-cache-sync',
    resourceVersion: '940018',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '门店离线包缓存卷挂载正常。',
  },
  {
    cluster: 'staging-k8s',
    name: 'qa-mysql-pvc',
    ns: 'qa-sandbox',
    storageClass: 'nfs-csi',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 40,
    usedPct: 33,
    pvName: 'pvc-stg-114c',
    mountedWorkload: 'Deployment/risk-engine-mock',
    resourceVersion: '518112',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '预发沙箱数据库持久化卷状态健康。',
  },
  {
    cluster: 'legacy-prod',
    name: 'legacy-archive-pvc',
    ns: 'legacy-billing',
    storageClass: 'ceph-rbd',
    accessModes: 'RWO',
    volumeMode: 'Filesystem',
    capacityGi: 500,
    usedPct: 79,
    pvName: 'pv-legacy-ceph-01',
    mountedWorkload: 'CronJob/tax-reconcile',
    resourceVersion: '1904210',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '500Gi 存量财务归档卷挂载正常，每晚 03:00 执行 Velero 快照保护。',
  },
];

const INITIAL_PVS: K8sPvRow[] = [
  {
    cluster: 'prod-k3s',
    name: 'pvc-8f21a9e0',
    capacityGi: 200,
    accessModes: 'RWO',
    reclaimPolicy: 'Retain',
    volumeMode: 'Filesystem',
    storageClass: 'ceph-rbd-ssd',
    claimRef: 'order-prod/mysql-order-data-0',
    backendTarget: 'ceph-prod-pool/csi-vol-8f21a9e0',
    status: 'Bound',
    tone: 'ok',
    diagnosis: 'Ceph RBD 块设备健康，Retain 策略确保误删 PVC 时底层数据块不被销毁。',
  },
  {
    cluster: 'prod-k3s',
    name: 'pvc-4c19d7b2',
    capacityGi: 100,
    accessModes: 'RWX',
    reclaimPolicy: 'Retain',
    volumeMode: 'Filesystem',
    storageClass: 'nfs-shared-csi',
    claimRef: 'order-prod/order-export-shared',
    backendTarget: 'nfs://10.24.9.10/exports/order-shared',
    status: 'Bound',
    tone: 'ok',
    diagnosis: 'NFS v4.1 挂载点响应延迟 1.8ms，多节点并发读写锁正常。',
  },
  {
    cluster: 'prod-k3s',
    name: 'pv-retained-pay-2026q3',
    capacityGi: 100,
    accessModes: 'RWO',
    reclaimPolicy: 'Retain',
    volumeMode: 'Filesystem',
    storageClass: 'ceph-rbd-ssd',
    claimRef: 'payment-prod/old-ledger-pvc (已删除)',
    backendTarget: 'ceph-prod-pool/csi-vol-old-ledger',
    status: 'Released',
    tone: 'warn',
    diagnosis:
      '原 PVC 已删除，因 Retain 策略保留历史残留 ClaimRef；确认数据已归档后可清理 ClaimRef 重新转为 Available。',
  },
  {
    cluster: 'prod-k3s',
    name: 'pvc-local-9921',
    capacityGi: 80,
    accessModes: 'RWO',
    reclaimPolicy: 'Delete',
    volumeMode: 'Filesystem',
    storageClass: 'local-path',
    claimRef: 'observability/loki-chunks-cache',
    backendTarget: 'worker-03:/var/lib/rancher/k3s/storage/pvc-9921',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '节点亲和固定于 worker-03，Delete 策略随声明生命周期自动销毁。',
  },
  {
    cluster: 'prod-edge',
    name: 'pvc-edge-301a',
    capacityGi: 120,
    accessModes: 'RWO',
    reclaimPolicy: 'Retain',
    volumeMode: 'Filesystem',
    storageClass: 'openebs-hostpath',
    claimRef: 'cdn-relay/edge-cache-vol',
    backendTarget: 'edge-01:/var/openebs/local/pvc-edge-301a',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '边缘本地 NVMe 卷读写健康。',
  },
  {
    cluster: 'staging-k8s',
    name: 'pvc-stg-114c',
    capacityGi: 40,
    accessModes: 'RWO',
    reclaimPolicy: 'Delete',
    volumeMode: 'Filesystem',
    storageClass: 'nfs-csi',
    claimRef: 'qa-sandbox/qa-mysql-pvc',
    backendTarget: 'nfs://10.28.9.15/stg/pvc-stg-114c',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '预发动态供给卷绑定正常。',
  },
  {
    cluster: 'legacy-prod',
    name: 'pv-legacy-ceph-01',
    capacityGi: 500,
    accessModes: 'RWO',
    reclaimPolicy: 'Retain',
    volumeMode: 'Filesystem',
    storageClass: 'ceph-rbd',
    claimRef: 'legacy-billing/legacy-archive-pvc',
    backendTarget: 'ceph-legacy-pool/rbd-image-billing-01',
    status: 'Bound',
    tone: 'ok',
    diagnosis: '静态预分配 500Gi 归档卷运行正常。',
  },
];

const accessModeFullName: Record<StorageAccessMode, string> = {
  RWO: 'ReadWriteOnce',
  RWX: 'ReadWriteMany',
  ROX: 'ReadOnlyMany',
};

function buildStorageYaml(
  clusterName: string,
  clusterEndpoint: string,
  target:
    | { kind: 'PVC'; row: K8sPvcRow }
    | { kind: 'PV'; row: K8sPvRow }
    | { kind: 'StorageClass'; row: K8sStorageClassRow },
): string {
  if (target.kind === 'PVC') {
    const r = target.row;
    return `# Cluster Context: ${clusterName} (${clusterEndpoint})
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: ${r.name}
  namespace: ${r.ns}
  resourceVersion: "${r.resourceVersion}"
spec:
  storageClassName: ${r.storageClass}
  volumeMode: ${r.volumeMode}
  accessModes:
    - ${accessModeFullName[r.accessModes]}
  resources:
    requests:
      storage: ${r.capacityGi}Gi`;
  }

  if (target.kind === 'PV') {
    const r = target.row;
    return `# Cluster Context: ${clusterName} (${clusterEndpoint})
apiVersion: v1
kind: PersistentVolume
metadata:
  name: ${r.name}
spec:
  capacity:
    storage: ${r.capacityGi}Gi
  volumeMode: ${r.volumeMode}
  accessModes:
    - ${accessModeFullName[r.accessModes]}
  persistentVolumeReclaimPolicy: ${r.reclaimPolicy}
  storageClassName: ${r.storageClass}
  csi:
    volumeHandle: "${r.backendTarget}"`;
  }

  const sc = target.row;
  return `# Cluster Context: ${clusterName} (${clusterEndpoint})
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: ${sc.name}
  annotations:
    storageclass.kubernetes.io/is-default-class: "${sc.isDefault ? 'true' : 'false'}"
provisioner: ${sc.provisioner}
reclaimPolicy: ${sc.reclaimPolicy}
volumeBindingMode: ${sc.volumeBindingMode}
allowVolumeExpansion: ${sc.allowVolumeExpansion ? 'true' : 'false'}`;
}

const pvcExportCols = [
  'PVC 名称',
  '命名空间',
  'StorageClass',
  '访问模式',
  '申请容量',
  '使用率',
  '绑定 PV',
  '状态',
];

const StorageList: React.FC<{
  fixedTab?: StorageTab;
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ fixedTab = 'pvc', onView, onToast }) => {
  const { activeCluster } = useK8sClusters();

  const [pvcs, setPvcs] = useState<K8sPvcRow[]>(INITIAL_PVCS);
  const [pvs, setPvs] = useState<K8sPvRow[]>(INITIAL_PVS);
  const [storageClasses, setStorageClasses] =
    useState<K8sStorageClassRow[]>(INITIAL_STORAGE_CLASSES);

  const tab: StorageTab = fixedTab;
  const [createKind, setCreateKind] = useState<StorageTab>('pvc');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedNs, setSelectedNs] = useState('全部');

  const [selectedPvcName, setSelectedPvcName] = useState('mysql-order-data-0');
  const [selectedPvName, setSelectedPvName] = useState('pvc-8f21a9e0');
  const [selectedScName, setSelectedScName] = useState('ceph-rbd-ssd');

  const [createOpen, setCreateOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'form' | 'yaml'>('form');
  const [formName, setFormName] = useState('');
  const [formNs, setFormNs] = useState('default');
  const [formSc, setFormSc] = useState('ceph-rbd-ssd');
  const [formAccessMode, setFormAccessMode] = useState<StorageAccessMode>('RWO');
  const [formCapacityGi, setFormCapacityGi] = useState(50);
  const [formReclaim, setFormReclaim] = useState<ReclaimPolicy>('Retain');
  const [formBindingMode, setFormBindingMode] =
    useState<VolumeBindingMode>('WaitForFirstConsumer');
  const [formProvisioner, setFormProvisioner] = useState('rbd.csi.ceph.com');
  const [formAllowExpand, setFormAllowExpand] = useState(true);
  const [yamlDraft, setYamlDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [expandTarget, setExpandTarget] = useState<K8sPvcRow | null>(null);
  const [targetCapacityGi, setTargetCapacityGi] = useState(250);

  const [yamlPreview, setYamlPreview] = useState<
    | { kind: 'PVC'; row: K8sPvcRow }
    | { kind: 'PV'; row: K8sPvRow }
    | { kind: 'StorageClass'; row: K8sStorageClassRow }
    | null
  >(null);
  const [copiedYaml, setCopiedYaml] = useState(false);
  const [drawerTarget, setDrawerTarget] = useState<{
    pvc: K8sPvcRow;
    mode: 'detail' | 'audit';
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<
    | { kind: 'PVC'; name: string; ns?: string; detail: string; requireAck: boolean }
    | { kind: 'PV'; name: string; detail: string; requireAck: boolean }
    | { kind: 'StorageClass'; name: string; detail: string; requireAck: boolean }
    | null
  >(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const clusterScs = useMemo(() => {
    const matched = storageClasses.filter((s) => s.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    return [
      {
        cluster: activeCluster.id,
        name: 'standard-csi',
        provisioner: 'ebs.csi.pantheon.io',
        reclaimPolicy: 'Retain' as const,
        volumeBindingMode: 'WaitForFirstConsumer' as const,
        allowVolumeExpansion: true,
        isDefault: true,
        diagnosis: `集群 ${activeCluster.name} 默认 CSI 动态块存储类。`,
      },
    ];
  }, [storageClasses, activeCluster]);

  const clusterPvcs = useMemo(() => {
    const matched = pvcs.filter((p) => p.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const defaultNs = activeCluster.namespaces[0]?.name ?? 'default';
    return [
      {
        cluster: activeCluster.id,
        name: `${activeCluster.name}-data-pvc`,
        ns: defaultNs,
        storageClass: clusterScs[0]?.name ?? 'standard-csi',
        accessModes: 'RWO' as const,
        volumeMode: 'Filesystem' as const,
        capacityGi: 50,
        usedPct: 24,
        pvName: `pvc-${activeCluster.id}-01`,
        mountedWorkload: `Deployment/${activeCluster.name}-ingress-controller`,
        resourceVersion: '100310',
        status: 'Bound' as const,
        tone: 'ok' as Tone,
        diagnosis: `集群 ${activeCluster.name} 默认持久化声明已就绪绑定。`,
      },
    ];
  }, [pvcs, activeCluster, clusterScs]);

  const clusterPvs = useMemo(() => {
    const matched = pvs.filter((p) => p.cluster === activeCluster.id);
    if (matched.length > 0) return matched;
    const samplePvc = clusterPvcs[0];
    return [
      {
        cluster: activeCluster.id,
        name: samplePvc.pvName,
        capacityGi: samplePvc.capacityGi,
        accessModes: 'RWO' as const,
        reclaimPolicy: 'Retain' as const,
        volumeMode: 'Filesystem' as const,
        storageClass: samplePvc.storageClass,
        claimRef: `${samplePvc.ns}/${samplePvc.name}`,
        backendTarget: `csi://${activeCluster.name}/vol-01`,
        status: 'Bound' as const,
        tone: 'ok' as Tone,
        diagnosis: `动态分配持久卷运行正常。`,
      },
    ];
  }, [pvs, activeCluster, clusterPvcs]);

  useEffect(() => {
    setQuery('');
    setStatusFilter('全部');
    setSelectedNs('全部');
    setSelectedPvcName(clusterPvcs[0]?.name ?? '');
    setSelectedPvName(clusterPvs[0]?.name ?? '');
    setSelectedScName(clusterScs[0]?.name ?? '');
  }, [activeCluster.id]);

  const visiblePvcs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterPvcs.filter((p) => {
      if (selectedNs !== '全部' && p.ns !== selectedNs) return false;
      if (statusFilter === 'Bound' && p.status !== 'Bound') return false;
      if (statusFilter === 'Pending' && p.status !== 'Pending') return false;
      if (statusFilter === '高水位 (>=80%)' && p.usedPct < 80) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.ns.toLowerCase().includes(q) ||
        p.storageClass.toLowerCase().includes(q) ||
        p.pvName.toLowerCase().includes(q) ||
        p.mountedWorkload.toLowerCase().includes(q)
      );
    });
  }, [clusterPvcs, query, selectedNs, statusFilter]);

  const visiblePvs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterPvs.filter((p) => {
      if (
        statusFilter !== '全部' &&
        (statusFilter === 'Bound' || statusFilter === 'Available' || statusFilter === 'Released') &&
        p.status !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.storageClass.toLowerCase().includes(q) ||
        p.claimRef.toLowerCase().includes(q) ||
        p.backendTarget.toLowerCase().includes(q)
      );
    });
  }, [clusterPvs, query, statusFilter]);

  const visibleScs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clusterScs.filter((sc) => {
      if (!q) return true;
      return (
        sc.name.toLowerCase().includes(q) ||
        sc.provisioner.toLowerCase().includes(q) ||
        sc.volumeBindingMode.toLowerCase().includes(q)
      );
    });
  }, [clusterScs, query]);

  const activePvc =
    visiblePvcs.find((p) => p.name === selectedPvcName) ??
    clusterPvcs.find((p) => p.name === selectedPvcName) ??
    visiblePvcs[0] ??
    clusterPvcs[0];
  const activePv =
    visiblePvs.find((p) => p.name === selectedPvName) ??
    clusterPvs.find((p) => p.name === selectedPvName) ??
    visiblePvs[0] ??
    clusterPvs[0];
  const activeSc =
    visibleScs.find((s) => s.name === selectedScName) ??
    clusterScs.find((s) => s.name === selectedScName) ??
    visibleScs[0] ??
    clusterScs[0];

  const totalAllocatedGi = clusterPvcs.reduce((acc, p) => acc + p.capacityGi, 0);
  const pendingPvcCount = clusterPvcs.filter((p) => p.status === 'Pending').length;
  const highUsagePvcCount = clusterPvcs.filter((p) => p.usedPct >= 80).length;
  const releasedPvCount = clusterPvs.filter((p) => p.status === 'Released').length;
  const defaultSc = clusterScs.find((s) => s.isDefault) ?? clusterScs[0];

  const canExpandPvc = (pvc: K8sPvcRow) => {
    const sc = clusterScs.find((s) => s.name === pvc.storageClass);
    return sc ? sc.allowVolumeExpansion : true;
  };

  const openCreateForCurrentTab = (presetScName?: string) => {
    const defaultNs =
      selectedNs !== '全部'
        ? selectedNs
        : activeCluster.namespaces[0]?.name ?? 'default';
    const chosenSc = presetScName ?? defaultSc?.name ?? 'ceph-rbd-ssd';
    setEditorMode('form');
    setFormName('');
    setFormNs(defaultNs);
    setFormSc(chosenSc);
    setFormAccessMode('RWO');
    setFormCapacityGi(50);
    setFormReclaim('Retain');
    setFormBindingMode('WaitForFirstConsumer');
    setFormProvisioner('rbd.csi.ceph.com');
    setFormAllowExpand(true);
    setFormError(null);

    const targetKind: StorageTab = presetScName ? 'pvc' : tab;
    setCreateKind(targetKind);

    if (targetKind === 'pvc') {
      setYamlDraft(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: order-audit-pvc
  namespace: ${defaultNs}
spec:
  storageClassName: ${chosenSc}
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 50Gi`);
    } else if (targetKind === 'pv') {
      setYamlDraft(`apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-static-archive-01
spec:
  capacity:
    storage: 100Gi
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ${chosenSc}`);
    } else {
      setYamlDraft(`apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-nvme-csi
provisioner: rbd.csi.ceph.com
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true`);
    }
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName =
      editorMode === 'form'
        ? formName.trim()
        : yamlDraft.match(/name:\s*([^\s\n]+)/)?.[1]?.trim() ?? '';

    if (!resolvedName) {
      setFormError('请填写合法的存储资源名称');
      return;
    }

    if (createKind === 'pvc') {
      const targetSc = clusterScs.find((s) => s.name === formSc);
      const isWaitFirst = targetSc?.volumeBindingMode === 'WaitForFirstConsumer';
      const generatedPv = isWaitFirst
        ? '等待消费者调度供给'
        : `pvc-${Math.random().toString(16).slice(2, 10)}`;
      const createdPvc: K8sPvcRow = {
        cluster: activeCluster.id,
        name: resolvedName,
        ns: formNs,
        storageClass: formSc,
        accessModes: formAccessMode,
        volumeMode: 'Filesystem',
        capacityGi: formCapacityGi,
        usedPct: isWaitFirst ? 0 : 12,
        pvName: generatedPv,
        mountedWorkload: '未挂载工作负载',
        resourceVersion: String(2856000 + Math.floor(Math.random() * 4000)),
        status: isWaitFirst ? 'Pending' : 'Bound',
        tone: isWaitFirst ? 'warn' : 'ok',
        diagnosis: isWaitFirst
          ? `存储类 ${formSc} 为延迟绑定模式 (WaitForFirstConsumer)，挂载工作负载启动后将自动建卷。`
          : `已由 ${formSc} 动态分配 ${formCapacityGi}Gi 持久卷 ${generatedPv}。`,
      };
      setPvcs((prev) => [createdPvc, ...prev]);
      if (!isWaitFirst) {
        setPvs((prev) => [
          {
            cluster: activeCluster.id,
            name: generatedPv,
            capacityGi: formCapacityGi,
            accessModes: formAccessMode,
            reclaimPolicy: targetSc?.reclaimPolicy ?? 'Retain',
            volumeMode: 'Filesystem',
            storageClass: formSc,
            claimRef: `${formNs}/${resolvedName}`,
            backendTarget: `${targetSc?.provisioner ?? 'csi'}/${generatedPv}`,
            status: 'Bound',
            tone: 'ok',
            diagnosis: `由 PVC ${formNs}/${resolvedName} 触发动态创建。`,
          },
          ...prev,
        ]);
      }
      setSelectedPvcName(createdPvc.name);
      setCreateOpen(false);
      if (tab !== 'pvc') {
        onView('k8sStorage');
      }
      onToast(
        `已在 ${activeCluster.name} 创建 PVC/${createdPvc.name}`,
        `${createdPvc.ns} · ${createdPvc.capacityGi}Gi (${createdPvc.storageClass})`,
      );
      return;
    }

    if (createKind === 'pv') {
      const createdPv: K8sPvRow = {
        cluster: activeCluster.id,
        name: resolvedName,
        capacityGi: formCapacityGi,
        accessModes: formAccessMode,
        reclaimPolicy: formReclaim,
        volumeMode: 'Filesystem',
        storageClass: formSc,
        claimRef: '未绑定 (Available)',
        backendTarget: `static://${activeCluster.name}/${resolvedName}`,
        status: 'Available',
        tone: 'ok',
        diagnosis: `静态持久卷已登记就绪，可被 ${formSc} 下的同名容量 PVC 绑定消费。`,
      };
      setPvs((prev) => [createdPv, ...prev]);
      setSelectedPvName(createdPv.name);
      setCreateOpen(false);
      onToast(
        `已在 ${activeCluster.name} 登记静态 PV/${createdPv.name}`,
        `容量 ${createdPv.capacityGi}Gi · 回收策略 ${createdPv.reclaimPolicy}`,
      );
      return;
    }

    const createdSc: K8sStorageClassRow = {
      cluster: activeCluster.id,
      name: resolvedName,
      provisioner: formProvisioner.trim() || 'rbd.csi.ceph.com',
      reclaimPolicy: formReclaim,
      volumeBindingMode: formBindingMode,
      allowVolumeExpansion: formAllowExpand,
      isDefault: false,
      diagnosis: `CSI 驱动 ${formProvisioner} 已就绪，${
        formAllowExpand ? '支持' : '不支持'
      }在线热扩容。`,
    };
    setStorageClasses((prev) => [createdSc, ...prev]);
    setSelectedScName(createdSc.name);
    setCreateOpen(false);
    onToast(
      `已在 ${activeCluster.name} 创建 StorageClass/${createdSc.name}`,
      `Provisioner: ${createdSc.provisioner} · ${createdSc.volumeBindingMode}`,
    );
  };

  const handleConfirmExpand = () => {
    if (!expandTarget) return;
    if (targetCapacityGi <= expandTarget.capacityGi) {
      onToast('容量校验未通过', 'Kubernetes PVC 仅支持向上扩容，目标容量必须大于当前容量');
      return;
    }
    const newUsedPct = Math.max(
      5,
      Math.round((expandTarget.usedPct * expandTarget.capacityGi) / targetCapacityGi),
    );
    setPvcs((prev) =>
      prev.map((item) =>
        item.cluster === activeCluster.id &&
        item.name === expandTarget.name &&
        item.ns === expandTarget.ns
          ? {
              ...item,
              capacityGi: targetCapacityGi,
              usedPct: newUsedPct,
              tone: newUsedPct >= 80 ? 'warn' : 'ok',
              diagnosis: `已完成 CSI 在线卷热扩容（${expandTarget.capacityGi}Gi -> ${targetCapacityGi}Gi），文件系统自动扩展完成，使用率降至 ${newUsedPct}%。`,
            }
          : item,
      ),
    );
    setPvs((prev) =>
      prev.map((pv) =>
        pv.cluster === activeCluster.id && pv.name === expandTarget.pvName
          ? { ...pv, capacityGi: targetCapacityGi }
          : pv,
      ),
    );
    onToast(
      `PVC ${expandTarget.ns}/${expandTarget.name} 在线扩容完成`,
      `容量已由 ${expandTarget.capacityGi}Gi 扩展至 ${targetCapacityGi}Gi，无需重启挂载 Pod`,
    );
    setExpandTarget(null);
  };

  const handleReleasePvToAvailable = (pv: K8sPvRow) => {
    setPvs((prev) =>
      prev.map((item) =>
        item.cluster === activeCluster.id && item.name === pv.name
          ? {
              ...item,
              claimRef: '未绑定 (Available)',
              status: 'Available',
              tone: 'ok',
              diagnosis: '已清理历史残留 ClaimRef，该持久卷现已恢复为 Available 可复用状态。',
            }
          : item,
      ),
    );
    onToast(
      `已清理 PV/${pv.name} 残留 ClaimRef`,
      '持久卷状态已由 Released 转为 Available，可被新 PVC 绑定',
    );
  };

  const handleSetDefaultSc = (scName: string) => {
    setStorageClasses((prev) =>
      prev.map((sc) =>
        sc.cluster === activeCluster.id
          ? { ...sc, isDefault: sc.name === scName }
          : sc,
      ),
    );
    onToast(
      `已将 ${scName} 设为 ${activeCluster.name} 默认存储类`,
      '未显式指定 storageClassName 的新建 PVC 将默认使用该存储类',
    );
  };

  const namespaceOptions = [
    '全部',
    ...Array.from(
      new Set([
        ...activeCluster.namespaces.map((n) => n.name),
        ...clusterPvcs.map((p) => p.ns),
      ]),
    ),
  ];

  const primaryActionLabel =
    tab === 'pvc' ? '创建 PVC 声明' : tab === 'pv' ? '登记静态 PV' : '新建存储类';
  const createModalLabel =
    createKind === 'pvc'
      ? '创建 PVC 声明'
      : createKind === 'pv'
        ? '登记静态 PV'
        : '新建存储类';

  const pvcAudits = (pvc: K8sPvcRow): AuditRecord[] => [
    {
      time: '今天 14:15',
      actor: 'kubelet-csi-probe',
      action: '采集卷空间水位与挂载状态',
      detail: `${pvc.ns}/${pvc.name} 当前容量 ${pvc.capacityGi}Gi，已用 ${pvc.usedPct}%`,
      status: pvc.status,
    },
    {
      time: '4 天前',
      actor: 'Administrator',
      action: '绑定持久化存储卷',
      detail: `通过 ${pvc.storageClass} 绑定 ${pvc.pvName} (${pvc.accessModes})`,
      status: '成功',
    },
  ];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow={
          tab === 'pvc'
            ? `Kubernetes / ${activeCluster.name} / 存储管理 / 持久卷声明`
            : tab === 'pv'
              ? `Kubernetes / ${activeCluster.name} / 存储管理 / 持久卷`
              : `Kubernetes / ${activeCluster.name} / 存储管理 / 存储类`
        }
        title={
          tab === 'pvc'
            ? '持久卷声明治理 (PersistentVolumeClaims)'
            : tab === 'pv'
              ? '底层持久卷治理 (PersistentVolumes)'
              : '动态供给存储类治理 (StorageClasses)'
        }
        description={
          tab === 'pvc'
            ? '管理命名空间级持久化存储声明，追踪挂载工作负载、空间水位与 CSI 在线热扩容'
            : tab === 'pv'
              ? '纳管集群底层静态与动态持久卷生命周期，支持 Released 残留卷清理释放与回收策略核验'
              : '治理集群 CSI 存储驱动、默认 StorageClass 策略、延迟绑定时机与在线卷扩容开关'
        }
        action={primaryActionLabel}
        onAction={() => openCreateForCurrentTab()}
        onSecondaryAction={(msg) => onToast(msg, `存储管理 (${activeCluster.name})`)}
      />

      <ClusterContextBar
        onView={onView}
        onToast={onToast}
        extra={
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onView('k8sBackup')}
          >
            <RotateCcw size={13} />
            <span>卷快照与备份恢复</span>
          </button>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: 'PVC 存储声明',
            value: String(clusterPvcs.length),
            note: `Bound ${clusterPvcs.length - pendingPvcCount} · Pending ${pendingPvcCount}`,
            tone: pendingPvcCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '已声明总容量',
            value: `${totalAllocatedGi} GiB`,
            note:
              highUsagePvcCount > 0
                ? `${highUsagePvcCount} 个卷空间水位 >= 80%`
                : '全部卷空间水位平稳',
            tone: highUsagePvcCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '底层持久卷 (PV)',
            value: String(clusterPvs.length),
            note:
              releasedPvCount > 0
                ? `${releasedPvCount} 个 Released 待回收清理`
                : '无孤立未回收持久卷',
            tone: releasedPvCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '存储类 (StorageClass)',
            value: String(clusterScs.length),
            note: defaultSc
              ? `默认 ${defaultSc.name} · ${defaultSc.allowVolumeExpansion ? '支持扩容' : '固定容量'}`
              : '请指定集群默认存储类',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel
            title="存储绑定链路与容量诊断"
            extra={
              tab === 'pvc' && activePvc ? (
                <StatusBadge tone={activePvc.tone}>{activePvc.status}</StatusBadge>
              ) : tab === 'pv' && activePv ? (
                <StatusBadge tone={activePv.tone}>{activePv.status}</StatusBadge>
              ) : (
                <StatusBadge tone="ok">CSI Ready</StatusBadge>
              )
            }
          >
            {tab === 'pvc' && activePvc && (
              <>
                <div className="mb-3">
                  <strong className="block text-[15px] text-[var(--text-primary)] mono">
                    {activePvc.name}
                  </strong>
                  <small className="text-[12px] text-[var(--text-muted)]">
                    {activeCluster.name} / {activePvc.ns} · {activePvc.accessModes} ·{' '}
                    {activePvc.capacityGi}Gi
                  </small>
                </div>

                <div className="p-3 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] mb-3">
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="text-[var(--text-muted)]">文件系统空间水位</span>
                    <strong
                      className={`tabular ${
                        activePvc.usedPct >= 80
                          ? 'text-[var(--warning)]'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {activePvc.usedPct}% ({Math.round((activePvc.capacityGi * activePvc.usedPct) / 100)} /{' '}
                      {activePvc.capacityGi} GiB)
                    </strong>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--border)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        activePvc.usedPct >= 85
                          ? 'bg-[#d92d20]'
                          : activePvc.usedPct >= 75
                            ? 'bg-[#d97706]'
                            : 'bg-[var(--primary)]'
                      }`}
                      style={{ width: `${Math.min(100, activePvc.usedPct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 text-[13px] mb-3">
                  <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-[12px] text-[var(--text-muted)]">
                        挂载消费工作负载
                      </span>
                      <strong className="mono text-[12px]">{activePvc.mountedWorkload}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-[var(--primary)]"
                      onClick={() => onView('k8s')}
                    >
                      <span>负载</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </div>

                  <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                  <div className="p-2.5 rounded-lg bg-[var(--primary-soft)] border border-[#c7d9ff]">
                    <span className="block text-[12px] text-[var(--primary)] font-semibold">
                      PVC ({activePvc.volumeMode})
                    </span>
                    <strong className="block mono text-[13px] mt-0.5">
                      {activePvc.ns}/{activePvc.name}
                    </strong>
                  </div>

                  <div className="text-center text-[var(--text-muted)] leading-none">↓</div>

                  <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                    <span className="block text-[12px] text-[var(--text-muted)]">
                      底层 PV 与存储类供给
                    </span>
                    <strong className="block mono text-[12px] mt-0.5">{activePvc.pvName}</strong>
                    <small className="block mono text-[12px] text-[var(--text-secondary)] mt-0.5">
                      StorageClass: {activePvc.storageClass} (
                      {canExpandPvc(activePvc) ? '支持在线扩容' : '不支持扩容'})
                    </small>
                  </div>
                </div>

                <div className={`insight-box ${activePvc.tone === 'warn' ? '' : 'info'}`}>
                  <strong>存储卷状态诊断</strong>
                  <p>{activePvc.diagnosis}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!canExpandPvc(activePvc)}
                    title={
                      canExpandPvc(activePvc)
                        ? '发起 CSI 在线容量扩展'
                        : `存储类 ${activePvc.storageClass} 未开启 allowVolumeExpansion`
                    }
                    onClick={() => {
                      setExpandTarget(activePvc);
                      setTargetCapacityGi(activePvc.capacityGi + 50);
                    }}
                  >
                    <Maximize2 size={13} />
                    <span>在线扩容</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setYamlPreview({ kind: 'PVC', row: activePvc })}
                  >
                    查看 YAML
                  </button>
                </div>

                <div className="flex flex-col gap-2 mt-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-wide"
                    onClick={() => onView('k8sBackup')}
                  >
                    配置该命名空间卷快照备份
                  </button>
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => setDrawerTarget({ pvc: activePvc, mode: 'audit' })}
                  >
                    查看变更审计记录
                  </button>
                </div>
              </>
            )}

            {tab === 'pv' && activePv && (
              <>
                <div className="mb-3">
                  <strong className="block text-[15px] text-[var(--text-primary)] mono">
                    {activePv.name}
                  </strong>
                  <small className="text-[12px] text-[var(--text-muted)]">
                    {activePv.capacityGi}Gi · {activePv.accessModes} · 回收策略{' '}
                    {activePv.reclaimPolicy}
                  </small>
                </div>

                <dl className="kv-dl mb-3">
                  <dt>所属存储类</dt>
                  <dd className="mono">{activePv.storageClass}</dd>
                  <dt>绑定声明 (ClaimRef)</dt>
                  <dd className="mono break-all">{activePv.claimRef}</dd>
                  <dt>卷设备模式</dt>
                  <dd>{activePv.volumeMode}</dd>
                  <dt>回收保护策略</dt>
                  <dd>{activePv.reclaimPolicy}</dd>
                  <dt>后端存储位置</dt>
                  <dd className="mono text-[12px] break-all">{activePv.backendTarget}</dd>
                </dl>

                <div className={`insight-box ${activePv.tone === 'warn' ? '' : 'info'}`}>
                  <strong>持久卷生命周期诊断</strong>
                  <p>{activePv.diagnosis}</p>
                </div>

                <div className="flex flex-col gap-2 mt-3">
                  {activePv.status === 'Released' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-wide"
                      onClick={() => handleReleasePvToAvailable(activePv)}
                    >
                      清理残留 ClaimRef 转为可复用
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => setYamlPreview({ kind: 'PV', row: activePv })}
                  >
                    查看 PV Manifest YAML
                  </button>
                </div>
              </>
            )}

            {tab === 'sc' && activeSc && (
              <>
                <div className="mb-3">
                  <div className="flex items-center gap-2">
                    <strong className="text-[15px] text-[var(--text-primary)] mono">
                      {activeSc.name}
                    </strong>
                    {activeSc.isDefault && <StatusBadge tone="run">默认存储类</StatusBadge>}
                  </div>
                  <small className="block mono text-[12px] text-[var(--text-muted)] mt-0.5">
                    {activeSc.provisioner}
                  </small>
                </div>

                <dl className="kv-dl mb-3">
                  <dt>绑定时机 (BindingMode)</dt>
                  <dd className="mono">{activeSc.volumeBindingMode}</dd>
                  <dt>回收策略 (ReclaimPolicy)</dt>
                  <dd>{activeSc.reclaimPolicy}</dd>
                  <dt>在线卷扩容</dt>
                  <dd>{activeSc.allowVolumeExpansion ? '允许 (true)' : '禁止 (false)'}</dd>
                  <dt>当前关联 PVC 数</dt>
                  <dd className="tabular">
                    {clusterPvcs.filter((p) => p.storageClass === activeSc.name).length} 个声明
                  </dd>
                </dl>

                <div className="insight-box info">
                  <strong>供给策略说明</strong>
                  <p>{activeSc.diagnosis}</p>
                </div>

                <div className="flex flex-col gap-2 mt-3">
                  <button
                    type="button"
                    className="btn btn-primary btn-wide"
                    onClick={() => openCreateForCurrentTab(activeSc.name)}
                  >
                    使用该存储类创建 PVC
                  </button>
                  {!activeSc.isDefault && (
                    <button
                      type="button"
                      className="btn btn-wide"
                      onClick={() => handleSetDefaultSc(activeSc.name)}
                    >
                      <Star size={13} />
                      <span>设为当前集群默认存储类</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => setYamlPreview({ kind: 'StorageClass', row: activeSc })}
                  >
                    查看 StorageClass YAML
                  </button>
                </div>
              </>
            )}
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder={
              tab === 'pvc'
                ? '搜索 PVC 名称、存储类、绑定 PV 或挂载工作负载'
                : tab === 'pv'
                  ? '搜索 PV 名称、绑定 ClaimRef 或后端存储路径'
                  : '搜索 StorageClass 名称或 CSI Provisioner'
            }
            filterOptions={
              tab === 'pvc'
                ? ['全部', 'Bound', 'Pending', '高水位 (>=80%)']
                : tab === 'pv'
                  ? ['全部', 'Bound', 'Available', 'Released']
                  : undefined
            }
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部');
              setSelectedNs('全部');
            }}
            extra={
              <div className="flex items-center gap-2 flex-wrap">
                {tab === 'pvc' && (
                  <select
                    className="filter-select"
                    value={selectedNs}
                    onChange={(e) => setSelectedNs(e.target.value)}
                    aria-label="按命名空间筛选 PVC"
                  >
                    {namespaceOptions.map((ns) => (
                      <option key={ns} value={ns}>
                        {ns === '全部' ? '命名空间：全部' : `NS: ${ns}`}
                      </option>
                    ))}
                  </select>
                )}
                {tab === 'pvc' && (
                  <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                    <Upload size={13} />
                    <span>导入</span>
                  </button>
                )}
                <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                  <Download size={13} />
                  <span>导出</span>
                </button>
              </div>
            }
          />

          {tab === 'pvc' &&
            (visiblePvcs.length === 0 ? (
              <LegacyPageEmpty
                title="没有匹配的 PVC 存储声明"
                description="请尝试调整命名空间或状态筛选条件，或创建新的持久卷声明。"
                action={
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setQuery('');
                      setStatusFilter('全部');
                      setSelectedNs('全部');
                    }}
                  >
                    重置筛选条件
                  </button>
                }
              />
            ) : (
              <LegacyAppTable>
                <thead>
                  <tr>
                    <th>PVC 声明 / 命名空间</th>
                    <th>存储类与卷绑定</th>
                    <th>容量与空间水位</th>
                    <th>状态</th>
                    <th className="whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePvcs.map((pvc) => {
                    const isSelected =
                      activePvc?.name === pvc.name && activePvc?.ns === pvc.ns;
                    const expandable = canExpandPvc(pvc);
                    return (
                      <tr
                        key={`${pvc.ns}-${pvc.name}`}
                        onClick={() => setSelectedPvcName(pvc.name)}
                        className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                      >
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span className="record-badge-icon">
                              <Database size={14} />
                            </span>
                            <div className="min-w-0">
                              <strong className="block mono whitespace-nowrap">{pvc.name}</strong>
                              <small className="block mono text-[12px] text-[var(--text-muted)] truncate max-w-[220px]">
                                {pvc.ns} · {pvc.mountedWorkload}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="block mono text-[13px] whitespace-nowrap">
                            {pvc.storageClass} ({pvc.accessModes})
                          </span>
                          <small className="block mono text-[12px] text-[var(--text-muted)] whitespace-nowrap">
                            {pvc.pvName}
                          </small>
                        </td>
                        <td>
                          <div className="min-w-[124px]">
                            <div className="flex items-center justify-between text-[12px] tabular mb-1">
                              <strong>{pvc.capacityGi} Gi</strong>
                              <span
                                className={
                                  pvc.usedPct >= 80
                                    ? 'text-[var(--warning)] font-semibold'
                                    : 'text-[var(--text-muted)]'
                                }
                              >
                                {pvc.status === 'Pending' ? '未挂载' : `${pvc.usedPct}%`}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pvc.usedPct >= 85
                                    ? 'bg-[#d92d20]'
                                    : pvc.usedPct >= 75
                                      ? 'bg-[#d97706]'
                                      : 'bg-[var(--primary)]'
                                }`}
                                style={{ width: `${Math.min(100, pvc.usedPct)}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          <StatusBadge tone={pvc.tone}>{pvc.status}</StatusBadge>
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={!expandable}
                              title={
                                expandable
                                  ? '在线扩容该 PVC'
                                  : `存储类 ${pvc.storageClass} 不支持在线扩容`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandTarget(pvc);
                                setTargetCapacityGi(pvc.capacityGi + 50);
                              }}
                            >
                              扩容
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setYamlPreview({ kind: 'PVC', row: pvc });
                              }}
                            >
                              YAML
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDrawerTarget({ pvc, mode: 'detail' });
                              }}
                            >
                              详情
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-[var(--danger)]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemoveTarget({
                                  kind: 'PVC',
                                  name: pvc.name,
                                  ns: pvc.ns,
                                  detail: `${pvc.capacityGi}Gi · 挂载于 ${pvc.mountedWorkload}`,
                                  requireAck: pvc.mountedWorkload !== '未挂载工作负载',
                                });
                              }}
                            >
                              移除
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </LegacyAppTable>
            ))}

          {tab === 'pv' &&
            (visiblePvs.length === 0 ? (
              <LegacyPageEmpty
                title="没有匹配的持久卷 (PV)"
                description="请调整搜索关键字或状态筛选条件。"
              />
            ) : (
              <LegacyAppTable>
                <thead>
                  <tr>
                    <th>持久卷 (PV) / 后端位置</th>
                    <th>容量与模式</th>
                    <th>存储类 / 回收</th>
                    <th>绑定声明 (ClaimRef)</th>
                    <th>状态</th>
                    <th className="whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePvs.map((pv) => {
                    const isSelected = activePv?.name === pv.name;
                    return (
                      <tr
                        key={pv.name}
                        onClick={() => setSelectedPvName(pv.name)}
                        className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                      >
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span className="record-badge-icon">
                              <HardDrive size={14} />
                            </span>
                            <div className="min-w-0">
                              <strong className="block mono whitespace-nowrap">{pv.name}</strong>
                              <small className="block mono text-[12px] text-[var(--text-muted)] truncate max-w-[200px]">
                                {pv.backendTarget}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap">
                          <strong className="tabular">{pv.capacityGi} Gi</strong>
                          <small className="block mono text-[12px] text-[var(--text-muted)]">
                            {pv.accessModes}
                          </small>
                        </td>
                        <td className="whitespace-nowrap">
                          <span className="block mono text-[13px]">{pv.storageClass}</span>
                          <small className="block text-[12px] text-[var(--text-muted)]">
                            {pv.reclaimPolicy}
                          </small>
                        </td>
                        <td className="mono text-[12px]">{pv.claimRef}</td>
                        <td className="whitespace-nowrap">
                          <StatusBadge tone={pv.tone}>{pv.status}</StatusBadge>
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="table-actions">
                            {pv.status === 'Released' && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm text-[var(--primary)]"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReleasePvToAvailable(pv);
                                }}
                              >
                                释放复用
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setYamlPreview({ kind: 'PV', row: pv });
                              }}
                            >
                              YAML
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-[var(--danger)]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemoveTarget({
                                  kind: 'PV',
                                  name: pv.name,
                                  detail: `${pv.capacityGi}Gi · ClaimRef: ${pv.claimRef}`,
                                  requireAck: pv.status === 'Bound',
                                });
                              }}
                            >
                              移除
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </LegacyAppTable>
            ))}

          {tab === 'sc' &&
            (visibleScs.length === 0 ? (
              <LegacyPageEmpty
                title="没有匹配的 StorageClass"
                description="请清空搜索条件或新建存储类。"
              />
            ) : (
              <LegacyAppTable>
                <thead>
                  <tr>
                    <th>存储类名称</th>
                    <th>CSI Provisioner / 绑定模式</th>
                    <th>回收与扩容能力</th>
                    <th>关联 PVC</th>
                    <th className="whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleScs.map((sc) => {
                    const isSelected = activeSc?.name === sc.name;
                    const boundCount = clusterPvcs.filter(
                      (p) => p.storageClass === sc.name,
                    ).length;
                    return (
                      <tr
                        key={sc.name}
                        onClick={() => setSelectedScName(sc.name)}
                        className={`cursor-pointer ${isSelected ? 'bg-[var(--surface-selected)]' : ''}`}
                      >
                        <td className="whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="record-badge-icon">
                              <Layers size={14} />
                            </span>
                            <strong className="mono">{sc.name}</strong>
                            {sc.isDefault && <StatusBadge tone="run">默认</StatusBadge>}
                          </div>
                        </td>
                        <td>
                          <span className="block mono text-[13px] whitespace-nowrap">
                            {sc.provisioner}
                          </span>
                          <small className="block mono text-[12px] text-[var(--text-muted)]">
                            {sc.volumeBindingMode}
                          </small>
                        </td>
                        <td className="whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge tone={sc.reclaimPolicy === 'Retain' ? 'ok' : 'warn'}>
                              {sc.reclaimPolicy}
                            </StatusBadge>
                            <StatusBadge tone={sc.allowVolumeExpansion ? 'ok' : 'idle'}>
                              {sc.allowVolumeExpansion ? '支持扩容' : '不可扩容'}
                            </StatusBadge>
                          </div>
                        </td>
                        <td className="tabular font-semibold">{boundCount}</td>
                        <td className="whitespace-nowrap">
                          <div className="table-actions">
                            {!sc.isDefault && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSetDefaultSc(sc.name);
                                }}
                              >
                                设为默认
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setYamlPreview({ kind: 'StorageClass', row: sc });
                              }}
                            >
                              YAML
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-[var(--danger)]"
                              disabled={sc.isDefault && clusterScs.length > 1}
                              title={
                                sc.isDefault
                                  ? '请先指定其他默认存储类后再移除'
                                  : '移除该 StorageClass'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemoveTarget({
                                  kind: 'StorageClass',
                                  name: sc.name,
                                  detail: `${sc.provisioner} · 关联 ${boundCount} 个 PVC`,
                                  requireAck: boundCount > 0,
                                });
                              }}
                            >
                              移除
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </LegacyAppTable>
            ))}
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={createOpen}
        size="lg"
        title={`${createModalLabel} · ${activeCluster.name}`}
        subtitle={`目标集群：${activeCluster.name} (${activeCluster.version})`}
        onCancel={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              取消
            </button>
            <button type="submit" form="k8s-storage-create-form" className="btn btn-primary">
              创建并下发
            </button>
          </>
        }
      >
        <div className="segmented w-full mb-4">
          <button
            type="button"
            className={`flex-1 ${editorMode === 'form' ? 'on-blue' : ''}`}
            onClick={() => setEditorMode('form')}
          >
            结构化表单创建
          </button>
          <button
            type="button"
            className={`flex-1 ${editorMode === 'yaml' ? 'on-blue' : ''}`}
            onClick={() => setEditorMode('yaml')}
          >
            YAML 清单编辑
          </button>
        </div>

        <form id="k8s-storage-create-form" onSubmit={handleCreateSubmit} className="flex flex-col gap-3">
          {formError && (
            <div className="insight-box danger m-0">
              <p className="text-[var(--danger)]">{formError}</p>
            </div>
          )}

          {editorMode === 'form' ? (
            createKind === 'pvc' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="form-field m-0">
                    <span>PVC 声明名称</span>
                    <input
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="例如：order-audit-pvc"
                    />
                  </label>
                  <label className="form-field m-0">
                    <span>所属命名空间</span>
                    <select value={formNs} onChange={(e) => setFormNs(e.target.value)}>
                      {(activeCluster.namespaces.length > 0
                        ? activeCluster.namespaces.map((n) => n.name)
                        : ['default']
                      ).map((ns) => (
                        <option key={ns} value={ns}>
                          {ns}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="form-field m-0">
                    <span>存储类 (StorageClass)</span>
                    <select value={formSc} onChange={(e) => setFormSc(e.target.value)}>
                      {clusterScs.map((sc) => (
                        <option key={sc.name} value={sc.name}>
                          {sc.name} {sc.isDefault ? '(默认)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>访问模式 (AccessMode)</span>
                    <select
                      value={formAccessMode}
                      onChange={(e) => setFormAccessMode(e.target.value as StorageAccessMode)}
                    >
                      <option value="RWO">RWO（单节点读写）</option>
                      <option value="RWX">RWX（多节点共享读写）</option>
                      <option value="ROX">ROX（多节点只读）</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>申请容量 (GiB)</span>
                    <input
                      type="number"
                      min={1}
                      max={16384}
                      value={formCapacityGi}
                      onChange={(e) =>
                        setFormCapacityGi(Math.max(1, Number(e.target.value) || 10))
                      }
                    />
                  </label>
                </div>
              </>
            ) : createKind === 'pv' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="form-field m-0">
                    <span>静态 PV 名称</span>
                    <input
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="例如：pv-static-archive-01"
                    />
                  </label>
                  <label className="form-field m-0">
                    <span>匹配 StorageClass</span>
                    <select value={formSc} onChange={(e) => setFormSc(e.target.value)}>
                      {clusterScs.map((sc) => (
                        <option key={sc.name} value={sc.name}>
                          {sc.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="form-field m-0">
                    <span>卷容量 (GiB)</span>
                    <input
                      type="number"
                      min={1}
                      value={formCapacityGi}
                      onChange={(e) =>
                        setFormCapacityGi(Math.max(1, Number(e.target.value) || 50))
                      }
                    />
                  </label>
                  <label className="form-field m-0">
                    <span>访问模式</span>
                    <select
                      value={formAccessMode}
                      onChange={(e) => setFormAccessMode(e.target.value as StorageAccessMode)}
                    >
                      <option value="RWO">RWO (ReadWriteOnce)</option>
                      <option value="RWX">RWX (ReadWriteMany)</option>
                      <option value="ROX">ROX (ReadOnlyMany)</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>回收策略 (ReclaimPolicy)</span>
                    <select
                      value={formReclaim}
                      onChange={(e) => setFormReclaim(e.target.value as ReclaimPolicy)}
                    >
                      <option value="Retain">Retain（保留底层数据）</option>
                      <option value="Delete">Delete（随声明联动删除）</option>
                    </select>
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="form-field m-0">
                    <span>StorageClass 名称</span>
                    <input
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="例如：fast-nvme-csi"
                    />
                  </label>
                  <label className="form-field m-0">
                    <span>CSI Provisioner 驱动</span>
                    <input
                      className="mono"
                      value={formProvisioner}
                      onChange={(e) => setFormProvisioner(e.target.value)}
                      placeholder="rbd.csi.ceph.com"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="form-field m-0">
                    <span>卷绑定模式 (VolumeBindingMode)</span>
                    <select
                      value={formBindingMode}
                      onChange={(e) =>
                        setFormBindingMode(e.target.value as VolumeBindingMode)
                      }
                    >
                      <option value="WaitForFirstConsumer">
                        WaitForFirstConsumer（推荐，等 Pod 调度后建卷）
                      </option>
                      <option value="Immediate">Immediate（创建声明后立即建卷）</option>
                    </select>
                  </label>
                  <label className="form-field m-0">
                    <span>回收策略 (ReclaimPolicy)</span>
                    <select
                      value={formReclaim}
                      onChange={(e) => setFormReclaim(e.target.value as ReclaimPolicy)}
                    >
                      <option value="Retain">Retain（保留数据块）</option>
                      <option value="Delete">Delete（自动销毁卷）</option>
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2.5 text-[13px] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formAllowExpand}
                    onChange={(e) => setFormAllowExpand(e.target.checked)}
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span>开启在线热扩容 (allowVolumeExpansion: true)</span>
                </label>
              </>
            )
          ) : (
            <label className="form-field m-0">
              <span>Kubernetes Storage Manifest YAML</span>
              <textarea
                className="code min-h-[220px]"
                value={yamlDraft}
                onChange={(e) => setYamlDraft(e.target.value)}
              />
            </label>
          )}
        </form>
      </LegacyAppModal>

      {expandTarget && (
        <LegacyAppModal
          visible
          size="sm"
          title={`在线扩容 PVC · ${expandTarget.name}`}
          subtitle={`${activeCluster.name} / ${expandTarget.ns} · 存储类 ${expandTarget.storageClass}`}
          onCancel={() => setExpandTarget(null)}
          footer={
            <>
              <button type="button" className="btn" onClick={() => setExpandTarget(null)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={targetCapacityGi <= expandTarget.capacityGi}
                onClick={handleConfirmExpand}
              >
                确认在线扩容
              </button>
            </>
          }
        >
          <div className="confirm-summary mt-0 mb-3">
            <div className="confirm-summary-row">
              <span>当前容量</span>
              <strong className="tabular">
                {expandTarget.capacityGi} GiB (已用 {expandTarget.usedPct}%)
              </strong>
            </div>
            <div className="confirm-summary-row">
              <span>绑定持久卷</span>
              <strong className="mono">{expandTarget.pvName}</strong>
            </div>
            <div className="confirm-summary-row">
              <span>挂载负载</span>
              <strong className="mono">{expandTarget.mountedWorkload}</strong>
            </div>
          </div>

          <label className="form-field mb-3">
            <span>目标扩容容量 (GiB，只增不减)</span>
            <input
              type="number"
              min={expandTarget.capacityGi + 1}
              value={targetCapacityGi}
              onChange={(e) => setTargetCapacityGi(Number(e.target.value) || expandTarget.capacityGi)}
            />
          </label>

          <div className="flex items-center gap-2 mb-3">
            {[20, 50, 100, 200].map((delta) => (
              <button
                type="button"
                key={delta}
                className="btn btn-sm flex-1"
                onClick={() => setTargetCapacityGi(expandTarget.capacityGi + delta)}
              >
                +{delta}Gi
              </button>
            ))}
          </div>

          <div className="insight-box info m-0">
            <p>
              当前 StorageClass 支持 CSI NodeExpandVolume 在线扩容，底层块设备与文件系统将在不中断容器进程的前提下自动完成扩展。
            </p>
          </div>
        </LegacyAppModal>
      )}

      {yamlPreview && (
        <LegacyAppModal
          visible
          size="lg"
          title={`Manifest YAML · ${yamlPreview.kind}/${yamlPreview.row.name}`}
          subtitle={`集群上下文：${activeCluster.name} (${activeCluster.version})`}
          onCancel={() => {
            setYamlPreview(null);
            setCopiedYaml(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const text = buildStorageYaml(
                    activeCluster.name,
                    activeCluster.endpoint,
                    yamlPreview,
                  );
                  void navigator.clipboard?.writeText(text);
                  setCopiedYaml(true);
                  window.setTimeout(() => setCopiedYaml(false), 1800);
                  onToast('YAML 已复制', `${yamlPreview.kind}/${yamlPreview.row.name} 清单已复制`);
                }}
              >
                {copiedYaml ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedYaml ? '已复制' : '复制 YAML'}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setYamlPreview(null);
                  setCopiedYaml(false);
                }}
              >
                关闭
              </button>
            </>
          }
        >
          <pre className="p-4 rounded-lg bg-[#0f172a] text-[#e2e8f0] mono text-[12px] leading-relaxed overflow-x-auto m-0">
            {buildStorageYaml(activeCluster.name, activeCluster.endpoint, yamlPreview)}
          </pre>
        </LegacyAppModal>
      )}

      {drawerTarget && (
        <DetailAuditDrawer
          visible
          mode={drawerTarget.mode}
          title={`PVC/${drawerTarget.pvc.name}`}
          subtitle={`${activeCluster.name} · ${drawerTarget.pvc.ns} · ${drawerTarget.pvc.capacityGi}Gi`}
          kvList={[
            { label: '所属集群', value: activeCluster.name },
            { label: '命名空间', value: drawerTarget.pvc.ns },
            { label: '存储类', value: drawerTarget.pvc.storageClass },
            { label: '访问模式', value: accessModeFullName[drawerTarget.pvc.accessModes] },
            { label: '卷设备模式', value: drawerTarget.pvc.volumeMode },
            {
              label: '容量与使用率',
              value: `${drawerTarget.pvc.capacityGi}Gi (已用 ${drawerTarget.pvc.usedPct}%)`,
            },
            { label: '绑定持久卷', value: drawerTarget.pvc.pvName },
            { label: '挂载工作负载', value: drawerTarget.pvc.mountedWorkload },
            { label: 'ResourceVersion', value: drawerTarget.pvc.resourceVersion },
          ]}
          relations={[
            {
              name: drawerTarget.pvc.mountedWorkload,
              kind: '消费者工作负载',
              status: drawerTarget.pvc.status,
            },
            {
              name: `PV/${drawerTarget.pvc.pvName}`,
              kind: '底层持久卷',
              status: drawerTarget.pvc.status,
            },
            {
              name: `StorageClass/${drawerTarget.pvc.storageClass}`,
              kind: '动态供给策略',
              status: canExpandPvc(drawerTarget.pvc) ? '支持热扩容' : '固定容量',
            },
          ]}
          audits={pvcAudits(drawerTarget.pvc)}
          onClose={() => setDrawerTarget(null)}
        />
      )}

      {removeTarget && (
        <ConfirmActionModal
          visible
          tone="danger"
          title={`移除 ${removeTarget.kind}/${removeTarget.name}`}
          subtitle={`集群 ${activeCluster.name}${
            removeTarget.kind === 'PVC' && removeTarget.ns ? ` · 命名空间 ${removeTarget.ns}` : ''
          }`}
          requireAck={removeTarget.requireAck}
          ackLabel="我已确认挂载工作负载已卸载且重要持久化数据已完成快照备份"
          warningText={`删除 ${removeTarget.kind}/${removeTarget.name} 后，若底层存储回收策略为 Delete，关联磁盘数据块将被不可逆销毁。`}
          summaryRows={[
            { label: '所属集群', value: activeCluster.name },
            { label: '目标资源', value: `${removeTarget.kind}/${removeTarget.name}` },
            { label: '关联规格', value: removeTarget.detail },
          ]}
          confirmLabel="确认移除"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            if (removeTarget.kind === 'PVC') {
              setPvcs((prev) =>
                prev.filter(
                  (p) =>
                    !(
                      p.cluster === activeCluster.id &&
                      p.name === removeTarget.name &&
                      p.ns === removeTarget.ns
                    ),
                ),
              );
            } else if (removeTarget.kind === 'PV') {
              setPvs((prev) =>
                prev.filter(
                  (p) => !(p.cluster === activeCluster.id && p.name === removeTarget.name),
                ),
              );
            } else {
              setStorageClasses((prev) =>
                prev.filter(
                  (s) => !(s.cluster === activeCluster.id && s.name === removeTarget.name),
                ),
              );
            }
            onToast(
              `已从 ${activeCluster.name} 移除 ${removeTarget.kind}/${removeTarget.name}`,
              '集群存储资源清单已同步更新',
            );
            setRemoveTarget(null);
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`Kubernetes PVC 存储声明 · ${activeCluster.name}`}
        columns={pvcExportCols}
        sampleRows={[
          [
            'redis-session-pvc',
            activeCluster.namespaces[0]?.name ?? 'default',
            defaultSc?.name ?? 'ceph-rbd-ssd',
            'RWO',
            '30',
            '22%',
            'pvc-redis-01',
            'Bound',
          ],
          [
            'invoice-pdf-archive',
            activeCluster.namespaces[0]?.name ?? 'default',
            defaultSc?.name ?? 'ceph-rbd-ssd',
            'RWX',
            '120',
            '45%',
            'pvc-invoice-02',
            'Bound',
          ],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const fallbackNs = activeCluster.namespaces[0]?.name ?? 'default';
          const fallbackSc = defaultSc?.name ?? 'ceph-rbd-ssd';
          const added: K8sPvcRow[] = importedRows.map((cells, idx) => {
            const name = cells[0] || `pvc-${Date.now().toString().slice(-4)}-${idx}`;
            const rawMode = cells[3] as StorageAccessMode;
            const accessModes: StorageAccessMode =
              rawMode === 'RWX' || rawMode === 'ROX' ? rawMode : 'RWO';
            const cap = Math.max(1, parseInt(cells[4] || '50', 10) || 50);
            const pct = Math.min(100, Math.max(0, parseInt(cells[5] || '20', 10) || 20));
            const status = cells[7] === 'Pending' ? 'Pending' : 'Bound';
            return {
              cluster: activeCluster.id,
              name,
              ns: cells[1] || fallbackNs,
              storageClass: cells[2] || fallbackSc,
              accessModes,
              volumeMode: 'Filesystem',
              capacityGi: cap,
              usedPct: status === 'Pending' ? 0 : pct,
              pvName: cells[6] || `pvc-imp-${idx}`,
              mountedWorkload: `Deployment/${name.replace(/-pvc$/, '')}`,
              resourceVersion: String(2866000 + idx),
              status,
              tone: status === 'Pending' || pct >= 80 ? 'warn' : 'ok',
              diagnosis: `通过批量清单导入至集群 ${activeCluster.name}。`,
            };
          });

          setPvcs((prev) => {
            if (mode === 'upsert') {
              const keys = new Set(added.map((a) => `${a.cluster}:${a.ns}:${a.name}`));
              return [
                ...added,
                ...prev.filter((r) => !keys.has(`${r.cluster}:${r.ns}:${r.name}`)),
              ];
            }
            return [...added, ...prev];
          });
          setImportOpen(false);
          onToast(
            `已导入 ${added.length} 条 PVC 声明至 ${activeCluster.name}`,
            mode === 'upsert' ? '同名 PVC 已覆盖更新' : '已追加至存储声明列表',
          );
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={
          tab === 'pvc'
            ? `${activeCluster.name} PVC 持久卷声明清单`
            : tab === 'pv'
              ? `${activeCluster.name} PV 持久卷清单`
              : `${activeCluster.name} StorageClass 存储类清单`
        }
        columns={
          tab === 'pvc'
            ? pvcExportCols
            : tab === 'pv'
              ? ['PV 名称', '容量', '访问模式', '回收策略', 'StorageClass', 'ClaimRef', '状态']
              : ['StorageClass', 'Provisioner', '绑定模式', '回收策略', '在线扩容', '默认']
        }
        filteredRows={
          tab === 'pvc'
            ? visiblePvcs.map((p) => [
                p.name,
                p.ns,
                p.storageClass,
                p.accessModes,
                `${p.capacityGi}Gi`,
                `${p.usedPct}%`,
                p.pvName,
                p.status,
              ])
            : tab === 'pv'
              ? visiblePvs.map((p) => [
                  p.name,
                  `${p.capacityGi}Gi`,
                  p.accessModes,
                  p.reclaimPolicy,
                  p.storageClass,
                  p.claimRef,
                  p.status,
                ])
              : visibleScs.map((s) => [
                  s.name,
                  s.provisioner,
                  s.volumeBindingMode,
                  s.reclaimPolicy,
                  s.allowVolumeExpansion ? '支持' : '不支持',
                  s.isDefault ? '是' : '否',
                ])
        }
        allRows={
          tab === 'pvc'
            ? clusterPvcs.map((p) => [
                p.name,
                p.ns,
                p.storageClass,
                p.accessModes,
                `${p.capacityGi}Gi`,
                `${p.usedPct}%`,
                p.pvName,
                p.status,
              ])
            : tab === 'pv'
              ? clusterPvs.map((p) => [
                  p.name,
                  `${p.capacityGi}Gi`,
                  p.accessModes,
                  p.reclaimPolicy,
                  p.storageClass,
                  p.claimRef,
                  p.status,
                ])
              : clusterScs.map((s) => [
                  s.name,
                  s.provisioner,
                  s.volumeBindingMode,
                  s.reclaimPolicy,
                  s.allowVolumeExpansion ? '支持' : '不支持',
                  s.isDefault ? '是' : '否',
                ])
        }
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />
    </LegacyPageContainer>
  );
};

export default StorageList;
