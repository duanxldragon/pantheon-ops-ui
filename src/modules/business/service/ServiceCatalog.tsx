import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Input,
  Space,
  Tooltip,
  Typography,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconDownload,
  IconEdit,
  IconPlus,
  IconSearch,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
} from '../../../components';
import type { Overlay, Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  DetailAuditDrawer,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface ServiceItem {
  name: string;
  domain: string;
  owner: string;
  tone: Tone;
  state: string;
  ver: string;
  inst: string;
  avail: string;
  p95: string;
}

interface InstanceItem {
  id: string;
  kind: string;
  loc: string;
  ver: string;
  state: string;
  tone: Tone;
}

const SERVICE_EVENTS: Array<{
  time: string;
  kind: string;
  desc: string;
  tone: Tone;
}> = [
  { time: '14:26', kind: '告警', desc: '支付接口成功率低于 95%', tone: 'danger' },
  { time: '14:23', kind: 'systemd', desc: 'ops-prod-02 进程健康探针超时重启', tone: 'warn' },
  { time: '14:20', kind: '主机部署', desc: '下发软件包 v2.7.1', tone: 'run' },
  { time: '昨天', kind: '配置', desc: '更新 systemd 连接池环境变量 50 → 80', tone: 'ok' },
];

const ServiceCatalog: React.FC<{
  onView: (v: View) => void;
  onOverlay: (v: Overlay) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onOverlay, onToast }) => {
  const { serviceInstances } = useOpsWorkflow();
  const [services, setServices] = useState<ServiceItem[]>([
    { name: 'order-api', domain: '订单中心', owner: '订单研发组', tone: 'ok', state: '健康', ver: 'v4.12.0', inst: '2 / 2', avail: '99.96%', p95: '42ms' },
    { name: 'payment-service', domain: '订单中心', owner: '支付平台组', tone: 'danger', state: '版本漂移', ver: 'v2.7.1', inst: '1 / 1', avail: '98.24%', p95: '2.8s' },
    { name: 'nginx-gateway', domain: '公共接入层', owner: '基础架构组', tone: 'ok', state: '健康', ver: '1.26.2', inst: '1 / 1', avail: '99.99%', p95: '11ms' },
    { name: 'redis-cache', domain: '订单中心', owner: '订单研发组', tone: 'ok', state: '健康', ver: '7.4.1', inst: '1 / 1', avail: '99.99%', p95: '3ms' },
    { name: 'mysql-order', domain: '订单中心', owner: 'DBA 团队', tone: 'ok', state: '健康', ver: '8.4.3', inst: '1 / 1', avail: '99.99%', p95: '14ms' },
  ]);

  const [query, setQuery] = useState('');
  const [selectedSvc, setSelectedSvc] = useState('order-api');
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  const [localImportedInstances, setLocalImportedInstances] = useState<InstanceItem[]>([]);

  const allInstances = useMemo<InstanceItem[]>(() => {
    const liveForSvc = serviceInstances
      .filter((inst) => inst.serviceName === selectedSvc)
      .map((inst) => ({
        id: inst.id,
        kind: inst.carrier,
        loc: `${inst.hostOrPod} (${inst.endpoint})`,
        ver: inst.version,
        state: inst.status,
        tone: inst.tone,
      }));
    return [...localImportedInstances, ...liveForSvc];
  }, [serviceInstances, selectedSvc, localImportedInstances]);

  const [registerOpen, setRegisterOpen] = useState(false);
  const [editServiceTarget, setEditServiceTarget] = useState<ServiceItem | null>(null);
  const [deleteServiceTarget, setDeleteServiceTarget] = useState<ServiceItem | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [inspectInstance, setInspectInstance] = useState<InstanceItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const visibleServices = services.filter(
    (s) => !query.trim() || s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const current = services.find((s) => s.name === selectedSvc) ?? services[1] ?? services[0];

  const instances = allInstances.filter((inst) => (onlyAbnormal ? inst.tone !== 'ok' : true));
  const instanceColumns = ['实例 ID', '载体类型', '运行位置', '版本', '状态'];

  const tableColumns: ColumnProps<InstanceItem>[] = [
    {
      title: '实例 ID',
      dataIndex: 'id',
      width: 150,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="font-medium mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '载体类型',
      dataIndex: 'kind',
      width: 140,
      render: (val: string) => <span className="whitespace-nowrap">{val}</span>,
    },
    {
      title: '运行位置',
      dataIndex: 'loc',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <div className="mono truncate whitespace-nowrap">{val}</div>
        </Tooltip>
      ),
    },
    {
      title: '版本',
      dataIndex: 'ver',
      width: 110,
      render: (val: string) => <span className="mono whitespace-nowrap">{val}</span>,
    },
    {
      title: '状态',
      dataIndex: 'state',
      width: 120,
      render: (_: unknown, r) => (
        <div className="whitespace-nowrap">
          <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
        </div>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      fixed: 'right',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      render: (_: unknown, r) => (
        <div className="inline-flex items-center whitespace-nowrap">
          <Space size={0}>
            <Button
              type="text"
              size="mini"
              onClick={() => setInspectInstance(r)}
            >
              详情
            </Button>
            <Button
              type="text"
              size="mini"
              onClick={() => onView('topology')}
            >
              运行拓扑
            </Button>
            <Button
              type="text"
              size="mini"
              status="danger"
              onClick={() => {
                setLocalImportedInstances((prev) =>
                  prev.filter((item) => item.id !== r.id),
                );
                onToast('已解除实例挂载', r.id);
              }}
            >
              删除
            </Button>
          </Space>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="服务管理 / 主机服务"
        title="虚拟机服务与中间件目录"
        description="在虚拟机与物理机环境下，把分散的 Nginx、业务进程、Redis、MySQL 等独立软件组件整合为有负责人、有基线版本的服务单元"
        action="登记主机服务"
        onAction={() => setRegisterOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '主机服务')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          { label: '已整合主机服务/组件', value: `${services.length} 项`, note: '涵盖网关、业务进程与存储中间件' },
          { label: '挂载主机实例', value: `${serviceInstances.length} 个`, tone: 'ok' },
          { label: '当前选中服务实例', value: `${allInstances.length} 个` },
        ]}
      />

      <PageSplitLayout
        rail={
          <SideRailPanel
            title="服务动态"
            extra={
              <Button size="mini" onClick={() => onView('observability')}>
                联合观测
              </Button>
            }
          >
            <div className="divide-y divide-[var(--panel-border)]">
              {SERVICE_EVENTS.map((e) => (
                <div key={e.time + e.kind} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-medium text-body-sm">{e.kind}</span>
                    <time className="text-caption text-[var(--text-tertiary)] tabular">
                      {e.time}
                    </time>
                  </div>
                  <div className="text-body-sm text-[var(--text-secondary)]">{e.desc}</div>
                </div>
              ))}
            </div>
            <Button
              long
              className="mt-3"
              onClick={() => onView('topology')}
            >
              查看完整故障时间线
            </Button>
          </SideRailPanel>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[220px_minmax(0,1fr)] gap-4 items-start">
          <Card
            className="page-panel"
            title="应用与服务"
            extra={
              <Tooltip content="新增分组">
                <Button
                  size="mini"
                  icon={<IconPlus />}
                  aria-label="新增"
                  onClick={() => setGroupModalOpen(true)}
                />
              </Tooltip>
            }
          >
            <Input
              allowClear
              className="mb-3"
              prefix={<IconSearch />}
              value={query}
              onChange={setQuery}
              placeholder="搜索应用或服务"
            />

            <div className="flex flex-col gap-1">
              {visibleServices.map((s) => {
                const isSelected = current.name === s.name;
                return (
                  <Button
                    key={s.name}
                    long
                    type="text"
                    onClick={() => setSelectedSvc(s.name)}
                    className={`flex! items-center justify-between gap-2 px-2.5! text-left ${
                      isSelected
                        ? 'bg-[var(--surface-selected)]! text-[var(--brand-primary)]!'
                        : 'text-[var(--text-primary)]!'
                    }`}
                  >
                    <span className="mono truncate min-w-0">{s.name}</span>
                    <StatusBadge tone={s.tone}>{s.state}</StatusBadge>
                  </Button>
                );
              })}
            </div>
          </Card>

          <div className="flex flex-col gap-4 min-w-0">
            <Card className="page-panel">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] font-semibold text-body-lg grid place-items-center shrink-0">
                    {current.name[0].toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Typography.Text className="text-heading-sm font-semibold mono">
                        {current.name}
                      </Typography.Text>
                      <StatusBadge tone={current.tone}>{current.state}</StatusBadge>
                    </div>
                    <div className="text-body-sm text-[var(--text-secondary)] mt-0.5">
                      {current.domain} · 负责人：{current.owner}
                    </div>
                  </div>
                </div>
                <Space size={8} wrap>
                  <Button
                    size="small"
                    icon={<IconEdit />}
                    onClick={() => setEditServiceTarget({ ...current })}
                  >
                    编辑服务
                  </Button>
                  <Button
                    size="small"
                    status="danger"
                    icon={<IconDelete />}
                    onClick={() => setDeleteServiceTarget(current)}
                  >
                    删除服务
                  </Button>
                  <Button size="small" onClick={() => onView('topology')}>
                    打开运行拓扑
                  </Button>
                  <Button
                    size="small"
                    type="outline"
                    onClick={() => onOverlay('deployConfirm')}
                  >
                    发起部署
                  </Button>
                </Space>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 mt-4 border-t border-[var(--panel-border)] tabular">
                <div>
                  <div className="text-caption text-[var(--text-secondary)]">生产版本</div>
                  <div className="text-heading-sm font-semibold mono mt-1">{current.ver}</div>
                </div>
                <div>
                  <div className="text-caption text-[var(--text-secondary)]">实例健康</div>
                  <div className="text-heading-sm font-semibold mt-1">{current.inst}</div>
                </div>
                <div>
                  <div className="text-caption text-[var(--text-secondary)]">可用性</div>
                  <div className="text-heading-sm font-semibold mt-1">{current.avail}</div>
                </div>
                <div>
                  <div className="text-caption text-[var(--text-secondary)]">P95 延迟</div>
                  <div className="text-heading-sm font-semibold mt-1">{current.p95}</div>
                </div>
              </div>
            </Card>

            <Card
              className="page-panel"
              title={
                <span className="inline-flex items-baseline gap-2">
                  <span>生产实例</span>
                  <span className="text-caption font-normal text-[var(--text-tertiary)] tabular">
                    prod · {instances.length} 个实例
                  </span>
                </span>
              }
              extra={
                <Space size={8} wrap>
                  <Button
                    size="small"
                    icon={<IconUpload />}
                    onClick={() => setImportOpen(true)}
                  >
                    导入
                  </Button>
                  <Button
                    size="small"
                    icon={<IconDownload />}
                    onClick={() => setExportOpen(true)}
                  >
                    导出
                  </Button>
                  <Button
                    size="small"
                    type={onlyAbnormal ? 'outline' : 'secondary'}
                    onClick={() => setOnlyAbnormal((v) => !v)}
                  >
                    {onlyAbnormal ? '显示全部' : '仅看异常'}
                  </Button>
                </Space>
              }
            >
              <AppTable<InstanceItem>
                rowKey="id"
                columns={tableColumns}
                data={instances}
                pagination={false}
                scroll={{ x: 'max-content' }}
                emptyText="暂无符合筛选条件的生产实例"
              />
            </Card>
          </div>
        </div>
      </PageSplitLayout>

      <ResourceFormModal
        visible={registerOpen}
        title="登记新服务"
        subtitle="关联业务域、负责团队与默认部署模板"
        submitLabel="登记服务"
        fields={[
          { name: 'name', label: '服务名称', required: true, placeholder: '例如：billing-worker' },
          { name: 'domain', label: '所属业务域', type: 'select', options: ['订单中心', '商品中心', '会员中心', '履约中心'], required: true },
          { name: 'owner', label: '负责团队', required: true, defaultValue: '核心交易组' },
          { name: 'ver', label: '当前基线版本', defaultValue: 'v1.0.0', required: true },
        ]}
        onCancel={() => setRegisterOpen(false)}
        onSubmit={(vals) => {
          const item: ServiceItem = {
            name: vals.name.trim(),
            domain: vals.domain,
            owner: vals.owner.trim(),
            tone: 'ok',
            state: '健康',
            ver: vals.ver.trim(),
            inst: '2 / 2',
            avail: '100.0%',
            p95: '18ms',
          };
          setServices((prev) => [item, ...prev]);
          setSelectedSvc(item.name);
          setRegisterOpen(false);
          onToast(`已登记服务 ${item.name}`, `${item.domain} · ${item.owner}`);
        }}
      />

      <ResourceFormModal
        visible={groupModalOpen}
        title="新增应用与服务分组"
        subtitle="用于聚合微服务目录与配置统一 SLO 目标"
        submitLabel="创建分组"
        fields={[
          { name: 'groupName', label: '分组名称', required: true, placeholder: '例如：清结算域服务组' },
          { name: 'domain', label: '归属业务域', type: 'select', options: ['订单中心', '商品中心', '会员中心', '履约中心'], required: true },
          { name: 'slo', label: '可用性 SLO 目标', type: 'select', options: ['99.99%', '99.95%', '99.9%'] },
        ]}
        onCancel={() => setGroupModalOpen(false)}
        onSubmit={(vals) => {
          setGroupModalOpen(false);
          onToast(`已创建服务分组「${vals.groupName}」`, `${vals.domain} · SLO ${vals.slo}`);
        }}
      />

      {inspectInstance && (
        <DetailAuditDrawer
          visible={true}
          mode="detail"
          title={inspectInstance.id}
          subtitle={`${inspectInstance.kind} · ${inspectInstance.loc}`}
          kvList={[
            { label: '所属服务', value: current.name },
            { label: '运行载体', value: inspectInstance.kind },
            { label: '定位地址', value: inspectInstance.loc },
            { label: '镜像/版本', value: inspectInstance.ver },
            { label: '运行状态', value: inspectInstance.state },
            { label: '重启次数', value: inspectInstance.tone === 'danger' ? '4 次（Readiness 失败）' : '0 次' },
          ]}
          relations={[
            { name: current.name, kind: '归属服务', status: current.state },
            { name: 'payment-db (MySQL)', kind: '上游连接池依赖', status: inspectInstance.tone === 'danger' ? '连接池告警' : '正常' },
          ]}
          onClose={() => setInspectInstance(null)}
          onEdit={() => {
            setInspectInstance(null);
            onView('instances');
          }}
        />
      )}

      <DataImportModal
        visible={importOpen}
        title={`${current.name} 生产实例`}
        columns={instanceColumns}
        sampleRows={[
          ['payment-e42b', 'Kubernetes', 'pod/payment-e42b', 'v2.7.1', '健康'],
          ['payment-vm-02', '虚拟机', '10.24.6.22:8080', 'v2.7.1', '健康'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={(importedRows, mode) => {
          const nextItems: InstanceItem[] = importedRows.map((cells) => {
            const state = cells[4] || '健康';
            const tone: Tone = state.includes('异常') || state.includes('严重') ? 'danger' : state.includes('告警') ? 'warn' : 'ok';
            return {
              id: cells[0] || `inst-${Date.now().toString().slice(-4)}`,
              kind: cells[1] || 'Kubernetes',
              loc: cells[2] || 'pod/imported',
              ver: cells[3] || current.ver,
              state,
              tone,
            };
          });
          setLocalImportedInstances((prev) => {
            if (mode === 'upsert') {
              const incomingIds = new Set(nextItems.map((i) => i.id));
              return [...nextItems, ...prev.filter((i) => !incomingIds.has(i.id))];
            }
            return [...nextItems, ...prev];
          });
          setImportOpen(false);
          onToast(`已导入 ${nextItems.length} 个生产实例`, `${current.name} · ${mode === 'upsert' ? '同 ID 覆盖更新' : '追加纳管'}`);
        }}
      />

      <DataExportModal
        visible={exportOpen}
        title={`${current.name} 生产实例清单`}
        columns={instanceColumns}
        filteredRows={instances.map((i) => [i.id, i.kind, i.loc, i.ver, i.state])}
        allRows={allInstances.map((i) => [i.id, i.kind, i.loc, i.ver, i.state])}
        onCancel={() => setExportOpen(false)}
        onExportDone={(summary) => onToast('导出成功', summary)}
      />

      <ResourceFormModal
        visible={editServiceTarget !== null}
        title={`编辑主机服务 · ${editServiceTarget?.name ?? ''}`}
        subtitle="调整业务域、负责团队与当前生产基线版本"
        submitLabel="保存修改"
        fields={[
          { name: 'domain', label: '所属业务域', type: 'select', options: ['订单中心', '商品中心', '会员中心', '履约中心', '公共接入层'], defaultValue: editServiceTarget?.domain ?? '订单中心', required: true },
          { name: 'owner', label: '负责团队', required: true, defaultValue: editServiceTarget?.owner ?? '' },
          { name: 'ver', label: '基线版本', required: true, defaultValue: editServiceTarget?.ver ?? '' },
        ]}
        onCancel={() => setEditServiceTarget(null)}
        onSubmit={(vals) => {
          if (!editServiceTarget) return;
          setServices((prev) =>
            prev.map((item) =>
              item.name === editServiceTarget.name
                ? { ...item, domain: vals.domain, owner: vals.owner.trim() || item.owner, ver: vals.ver.trim() || item.ver }
                : item,
            ),
          );
          onToast('服务目录已更新', `${editServiceTarget.name} (${vals.ver})`);
          setEditServiceTarget(null);
        }}
      />

      <AppModal
        visible={deleteServiceTarget !== null}
        size="sm"
        title="确认删除主机服务"
        onCancel={() => setDeleteServiceTarget(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteServiceTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteServiceTarget || services.length <= 1) {
                  setDeleteServiceTarget(null);
                  return;
                }
                const remaining = services.filter((item) => item.name !== deleteServiceTarget.name);
                setServices(remaining);
                setSelectedSvc(remaining[0].name);
                onToast('主机服务已删除', deleteServiceTarget.name);
                setDeleteServiceTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        {deleteServiceTarget ? (
          <p className="text-[var(--text-primary)] mt-0 mb-2">
            即将从服务目录移除「{deleteServiceTarget.name}」
          </p>
        ) : null}
        <p className="text-[var(--text-secondary)] m-0">
          删除服务目录项不会终止宿主机上正在运行的进程。
        </p>
      </AppModal>
    </PageContainer>
  );
};

export default ServiceCatalog;
