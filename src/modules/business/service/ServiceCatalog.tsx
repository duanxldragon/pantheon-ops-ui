import React, { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Trash2, Upload } from 'lucide-react';
import { LegacyAppModal, LegacyAppTable, LegacyPageContainer, LegacyPageSplitLayout, LegacySideRailPanel } from '../../../components';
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

  return (
    <LegacyPageContainer>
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

      <LegacyPageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">
              <span>应用与服务</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setGroupModalOpen(true)}
                aria-label="新增"
              >
                <Plus size={14} />
              </button>
            </div>
            <label className="inline-search-box mb-3">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索应用或服务"
              />
            </label>

            {visibleServices.map((s) => (
              <button
                type="button"
                key={s.name}
                className={`sidebar-list-btn ${current.name === s.name ? 'active' : ''}`}
                onClick={() => setSelectedSvc(s.name)}
              >
                <span className="truncate flex-1">{s.name}</span>
                <StatusBadge tone={s.tone}>{s.state}</StatusBadge>
              </button>
            ))}
          </aside>
        }
        rightRail={
          <LegacySideRailPanel
            title="服务动态"
            extra={
              <button type="button" className="btn btn-sm" onClick={() => onView('observability')}>
                联合观测
              </button>
            }
          >
            <div className="flex flex-col gap-3 mt-2">
              {[
                { time: '14:26', kind: '告警', desc: '支付接口成功率低于 95%', tone: 'danger' },
                { time: '14:23', kind: 'systemd', desc: 'ops-prod-02 进程健康探针超时重启', tone: 'warn' },
                { time: '14:20', kind: '主机部署', desc: '下发软件包 v2.7.1', tone: 'run' },
                { time: '昨天', kind: '配置', desc: '更新 systemd 连接池环境变量 50 → 80', tone: 'ok' },
              ].map((e) => (
                <div key={e.time + e.kind} className="p-2.5 rounded-lg border border-[var(--border-subtle)] text-[13px]">
                  <div className="flex items-center justify-between mb-1">
                    <strong>{e.kind}</strong>
                    <time className="text-[12px] text-[var(--text-secondary)] mono">{e.time}</time>
                  </div>
                  <span className="text-[var(--text-secondary)]">{e.desc}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-wide mt-4"
              onClick={() => onView('topology')}
            >
              查看完整故障时间线
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main p-4 gap-4">
          <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-lg bg-[#155eef] text-white font-bold text-[18px] grid place-items-center">
                  {current.name[0].toUpperCase()}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold m-0">{current.name}</h2>
                    <StatusBadge tone={current.tone}>{current.state}</StatusBadge>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] m-0 mt-0.5">
                    {current.domain} · 负责人：{current.owner}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setEditServiceTarget({ ...current })}
                >
                  <Edit3 size={13} />
                  <span>编辑服务</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm text-[var(--danger)]"
                  onClick={() => setDeleteServiceTarget(current)}
                >
                  <Trash2 size={13} />
                  <span>删除服务</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => onView('topology')}>
                  打开运行拓扑
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOverlay('deployConfirm')}
                >
                  发起部署
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular">
              <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <span className="text-[12px] text-[var(--text-secondary)]">生产版本</span>
                <strong className="block text-[17px] mt-1">{current.ver}</strong>
              </div>
              <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <span className="text-[12px] text-[var(--text-secondary)]">实例健康</span>
                <strong className="block text-[17px] mt-1">{current.inst}</strong>
              </div>
              <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <span className="text-[12px] text-[var(--text-secondary)]">可用性</span>
                <strong className="block text-[17px] mt-1">{current.avail}</strong>
              </div>
              <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                <span className="text-[12px] text-[var(--text-secondary)]">P95 延迟</span>
                <strong className="block text-[17px] mt-1">{current.p95}</strong>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="card-head">
              <div className="card-head-title">
                <strong>生产实例</strong>
                <small>prod · {instances.length} 个实例</small>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
                  <Download size={13} />
                  <span>导出</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
                  onClick={() => setOnlyAbnormal((v) => !v)}
                >
                  {onlyAbnormal ? '显示全部' : '仅看异常'}
                </button>
              </div>
            </div>
            <LegacyAppTable>
              <thead>
                <tr>
                  <th>实例 ID</th>
                  <th>载体类型</th>
                  <th>运行位置</th>
                  <th>版本</th>
                  <th>状态</th>
                  <th className="whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody>
                {instances.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.id}</strong>
                    </td>
                    <td>{r.kind}</td>
                    <td className="mono">{r.loc}</td>
                    <td className="mono">{r.ver}</td>
                    <td>
                      <StatusBadge tone={r.tone}>{r.state}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setInspectInstance(r)}
                        >
                          详情
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onView('topology')}
                        >
                          运行拓扑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={() => {
                            setLocalImportedInstances((prev) => prev.filter((item) => item.id !== r.id));
                            onToast('已解除实例挂载', r.id);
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

      <LegacyAppModal
        visible={deleteServiceTarget !== null}
        size="sm"
        title="确认删除主机服务"
        subtitle={deleteServiceTarget ? `即将从服务目录移除「${deleteServiceTarget.name}」` : ''}
        onCancel={() => setDeleteServiceTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteServiceTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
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
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除服务目录项不会终止宿主机上正在运行的进程。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ServiceCatalog;
