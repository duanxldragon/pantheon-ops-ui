import React, { useMemo, useState } from 'react';
import {
  Activity,
  Boxes,
  Edit3,
  GitBranch,
  Layers,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface BusinessAppRecord {
  id: string;
  name: string;
  code: string;
  domain: string;
  owner: string;
  repo: string;
  tier: 'T0 核心交易' | 'T1 重要业务' | 'T2 支撑服务';
  sloTarget: string;
  primaryService: string;
  services: string[];
  prodVersion: string;
  status: string;
  tone: Tone;
}

const INITIAL_APPS: BusinessAppRecord[] = [
  {
    id: 'app-order',
    name: '订单应用',
    code: 'order-center-app',
    domain: '订单中心',
    owner: '订单研发组',
    repo: 'git@git.pantheon.internal:order/order-platform.git',
    tier: 'T0 核心交易',
    sloTarget: '99.95%',
    primaryService: 'order-api',
    services: ['order-api', 'pricing-service', 'order-worker'],
    prodVersion: 'v4.12.0',
    status: '运行正常',
    tone: 'ok',
  },
  {
    id: 'app-pay',
    name: '支付应用',
    code: 'payment-gateway-app',
    domain: '订单中心',
    owner: '支付平台组',
    repo: 'git@git.pantheon.internal:order/payment-gateway.git',
    tier: 'T0 核心交易',
    sloTarget: '99.99%',
    primaryService: 'payment-service',
    services: ['payment-service', 'channel-router'],
    prodVersion: 'v2.7.1',
    status: '存在版本漂移/告警',
    tone: 'danger',
  },
  {
    id: 'app-inv',
    name: '库存应用',
    code: 'inventory-core-app',
    domain: '商品中心',
    owner: '供应链组',
    repo: 'git@git.pantheon.internal:catalog/inventory-core.git',
    tier: 'T1 重要业务',
    sloTarget: '99.95%',
    primaryService: 'inventory-service',
    services: ['inventory-service', 'stock-sync'],
    prodVersion: 'v3.2.5',
    status: '运行正常',
    tone: 'ok',
  },
  {
    id: 'app-member',
    name: '会员应用',
    code: 'member-loyalty-app',
    domain: '会员中心',
    owner: '会员研发组',
    repo: 'git@git.pantheon.internal:member/member-loyalty.git',
    tier: 'T1 重要业务',
    sloTarget: '99.90%',
    primaryService: 'member-api',
    services: ['member-api', 'points-worker'],
    prodVersion: 'v3.8.2',
    status: '运行正常',
    tone: 'ok',
  },
];

const ApplicationListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    appInfraRefs,
    setObservabilityFocus,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [apps, setApps] = useState<BusinessAppRecord[]>(INITIAL_APPS);
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('全部业务域');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_APPS[0].id);
  const [createOpen, setCreateOpen] = useState(false);
  const [editAppTarget, setEditAppTarget] = useState<BusinessAppRecord | null>(null);
  const [deleteAppTarget, setDeleteAppTarget] = useState<BusinessAppRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((a) => {
      const matchQ =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.owner.toLowerCase().includes(q);
      const matchD = domainFilter === '全部业务域' || a.domain === domainFilter;
      return matchQ && matchD;
    });
  }, [apps, query, domainFilter]);

  const active =
    filtered.find((a) => a.id === selectedId) ??
    apps.find((a) => a.id === selectedId) ??
    filtered[0] ??
    apps[0];

  const instancesByApp = useMemo(() => {
    const map: Record<string, typeof serviceInstances> = {};
    apps.forEach((a) => {
      map[a.name] = serviceInstances.filter(
        (inst) => inst.appName === a.name || a.services.includes(inst.serviceName),
      );
    });
    return map;
  }, [apps, serviceInstances]);

  const activeInstances = active ? instancesByApp[active.name] ?? [] : [];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="应用管理 / 应用列表（应用层抽象）"
        title="业务应用台账"
        description="作为上层应用抽象，定义应用的业务进程单元，并通过轻量引用按需关联已独立纳管的数据库、Redis、MQ 与网关实例"
        action="登记新应用"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '应用列表')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '业务应用总数',
            value: `${apps.length} 个`,
          },
          {
            label: '应用业务进程实例',
            value: `${serviceInstances.length} 个`,
            tone: 'ok',
          },
          {
            label: '引用独立数据/中间件',
            value: `${appInfraRefs.length} 处`,
            note: '仅保留外键依赖引用，不侵入底层组件独立性',
          },
          {
            label: '告警 / 漂移应用',
            value: `${apps.filter((a) => a.tone !== 'ok').length} 个`,
            tone: apps.some((a) => a.tone !== 'ok') ? 'danger' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
              title="应用架构与交付联动"
              extra={<StatusBadge tone={active.tone}>{active.tier}</StatusBadge>}
            >
              <h3 className="text-[16px] font-bold mb-0.5">{active.name}</h3>
              <p className="mono text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                {active.code}
              </p>

              <dl className="kv-dl">
                <dt>归属业务域</dt>
                <dd>{active.domain}</dd>
                <dt>责任团队</dt>
                <dd>{active.owner}</dd>
                <dt>SLO 目标</dt>
                <dd className="mono">{active.sloTarget}</dd>
                <dt>生产基线版本</dt>
                <dd className="mono">{active.prodVersion}</dd>
                <dt>代码仓库</dt>
                <dd className="mono text-[12px] break-all">
                  <GitBranch size={11} className="inline mr-1" />
                  {active.repo}
                </dd>
              </dl>

              <span className="section-micro-label">
                应用业务进程单元 ({active.services.length}) · 实例 ({activeInstances.length})
              </span>
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {active.services.map((svc) => (
                  <button
                    key={svc}
                    type="button"
                    className="btn btn-sm mono"
                    onClick={() => onView('instances')}
                  >
                    {svc}
                  </button>
                ))}
              </div>

              <span className="section-micro-label">
                引用的独立数据库与中间件 ({appInfraRefs.filter((r) => r.appName === active.name).length})
              </span>
              <div className="flex flex-col gap-1.5 mb-3">
                {appInfraRefs.filter((r) => r.appName === active.name).length === 0 ? (
                  <div className="p-2 rounded border border-dashed border-[var(--border)] text-[12px] text-[var(--text-muted)]">
                    暂未关联独立基础组件，可在「组件与实例」按需挂载引用。
                  </div>
                ) : (
                  appInfraRefs
                    .filter((r) => r.appName === active.name)
                    .map((ref) => (
                      <button
                        key={ref.id}
                        type="button"
                        onClick={() => onView(ref.targetView)}
                        className="px-2.5 py-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] hover:border-[var(--primary)] flex items-center justify-between text-left text-[12px] transition-colors"
                      >
                        <div className="min-w-0">
                          <span className="badge badge-neutral mr-1.5">{ref.category}</span>
                          <strong className="mono text-[var(--text-primary)]">
                            {ref.targetName}
                          </strong>
                        </div>
                        <span className="mono text-[11px] text-[var(--primary)] shrink-0">
                          独立控制台 ›
                        </span>
                      </button>
                    ))
                )}
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => {
                    const domainIps = hosts
                      .filter((h) => h.domain === active.domain)
                      .map((h) => h.ip);
                    if (domainIps.length > 0) setWorkflowTargetIps(domainIps);
                    onView('components');
                  }}
                >
                  <Package size={14} />
                  <span>向该应用所属主机部署制品/组件</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => {
                    const firstHost = hosts.find((h) => h.domain === active.domain);
                    setObservabilityFocus({
                      mode: 'service',
                      domain: active.domain,
                      hostIp: firstHost?.ip ?? hosts[0]?.ip ?? '10.24.6.21',
                      serviceName: active.primaryService,
                    });
                    onView('observability');
                  }}
                >
                  <Activity size={14} />
                  <span>打开应用可观测黄金指标 (RED)</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onView('instances')}
                  >
                    <Boxes size={13} />
                    <span>实例列表</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onView('topology')}
                  >
                    <Layers size={13} />
                    <span>调用拓扑</span>
                  </button>
                </div>
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索应用名称、应用编码或负责研发团队"
            filterOptions={['全部业务域', '订单中心', '商品中心', '会员中心']}
            filterValue={domainFilter}
            onFilterChange={setDomainFilter}
            onReset={() => {
              setQuery('');
              setDomainFilter('全部业务域');
            }}
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>应用名称 / 编码</th>
                <th>所属业务域</th>
                <th>重要性等级 / SLO</th>
                <th>微服务 / 运行实例</th>
                <th>生产版本</th>
                <th>健康状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((app) => {
                const instCount = (instancesByApp[app.name] ?? []).length;
                return (
                  <tr
                    key={app.id}
                    className={active?.id === app.id ? 'selected' : ''}
                    onClick={() => setSelectedId(app.id)}
                  >
                    <td>
                      <strong className="block text-[13px]">{app.name}</strong>
                      <small className="mono text-[12px] text-[var(--text-muted)]">
                        {app.code} · {app.owner}
                      </small>
                    </td>
                    <td>{app.domain}</td>
                    <td>
                      <span className="block text-[13px] font-medium">{app.tier}</span>
                      <small className="mono text-[12px] text-[var(--text-muted)]">
                        SLO {app.sloTarget}
                      </small>
                    </td>
                    <td className="tabular">
                      {app.services.length} 服务 ·{' '}
                      <span className="text-[var(--primary)] font-semibold">
                        {instCount} 实例
                      </span>
                    </td>
                    <td className="mono">{app.prodVersion}</td>
                    <td>
                      <StatusBadge tone={app.tone}>{app.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onView('instances');
                          }}
                        >
                          实例
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditAppTarget({ ...app });
                          }}
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setObservabilityFocus((prev) => ({
                              ...prev,
                              mode: 'service',
                              domain: app.domain,
                              serviceName: app.primaryService,
                            }));
                            onView('observability');
                          }}
                        >
                          观测
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteAppTarget(app);
                          }}
                        >
                          <Trash2 size={12} />
                          <span>删除</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

      <ResourceFormModal
        visible={createOpen}
        title="登记新业务应用"
        subtitle="绑定业务域、核心保障等级与默认主服务标识"
        submitLabel="完成登记"
        fields={[
          { name: 'name', label: '应用名称', required: true, placeholder: '例如：清结算应用' },
          { name: 'code', label: '应用英文编码', required: true, placeholder: '例如：settlement-core-app' },
          {
            name: 'domain',
            label: '归属业务域',
            type: 'select',
            options: ['订单中心', '商品中心', '会员中心'],
            required: true,
          },
          {
            name: 'tier',
            label: '保障等级',
            type: 'select',
            options: ['T0 核心交易', 'T1 重要业务', 'T2 支撑服务'],
            required: true,
          },
          { name: 'owner', label: '责任团队', required: true, defaultValue: '清结算研发组' },
          { name: 'primaryService', label: '核心入口服务名', required: true, defaultValue: 'settlement-api' },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const item: BusinessAppRecord = {
            id: `app-${Date.now().toString().slice(-4)}`,
            name: vals.name.trim(),
            code: vals.code.trim(),
            domain: vals.domain,
            owner: vals.owner.trim(),
            repo: `git@git.pantheon.internal:${vals.code.trim()}.git`,
            tier: vals.tier as BusinessAppRecord['tier'],
            sloTarget: vals.tier === 'T0 核心交易' ? '99.99%' : '99.95%',
            primaryService: vals.primaryService.trim(),
            services: [vals.primaryService.trim()],
            prodVersion: 'v1.0.0',
            status: '运行正常',
            tone: 'ok',
          };
          setApps((prev) => [item, ...prev]);
          setSelectedId(item.id);
          setCreateOpen(false);
          onToast(`已登记业务应用「${item.name}」`, `${item.domain} · ${item.tier}`);
        }}
      />
      <ResourceFormModal
        visible={editAppTarget !== null}
        title={`编辑业务应用 · ${editAppTarget?.name ?? ''}`}
        subtitle={`应用编码：${editAppTarget?.code ?? ''}`}
        submitLabel="保存修改"
        fields={[
          { name: 'name', label: '应用名称', required: true, defaultValue: editAppTarget?.name ?? '' },
          {
            name: 'domain',
            label: '归属业务域',
            type: 'select',
            options: ['订单中心', '商品中心', '会员中心'],
            defaultValue: editAppTarget?.domain ?? '订单中心',
            required: true,
          },
          {
            name: 'tier',
            label: '保障等级',
            type: 'select',
            options: ['T0 核心交易', 'T1 重要业务', 'T2 支撑服务'],
            defaultValue: editAppTarget?.tier ?? 'T0 核心交易',
            required: true,
          },
          { name: 'owner', label: '责任团队', required: true, defaultValue: editAppTarget?.owner ?? '' },
          { name: 'prodVersion', label: '生产基线版本', required: true, defaultValue: editAppTarget?.prodVersion ?? 'v1.0.0' },
        ]}
        onCancel={() => setEditAppTarget(null)}
        onSubmit={(vals) => {
          if (!editAppTarget) return;
          setApps((prev) =>
            prev.map((item) =>
              item.id === editAppTarget.id
                ? {
                    ...item,
                    name: vals.name.trim() || item.name,
                    domain: vals.domain,
                    tier: vals.tier as BusinessAppRecord['tier'],
                    owner: vals.owner.trim() || item.owner,
                    prodVersion: vals.prodVersion.trim() || item.prodVersion,
                  }
                : item,
            ),
          );
          onToast('业务应用已更新', `${vals.name} · ${vals.tier}`);
          setEditAppTarget(null);
        }}
      />

      <LegacyAppModal
        visible={deleteAppTarget !== null}
        size="sm"
        title="确认删除业务应用"
        subtitle={deleteAppTarget ? `即将删除应用「${deleteAppTarget.name} (${deleteAppTarget.code})」` : ''}
        onCancel={() => setDeleteAppTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteAppTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteAppTarget) return;
                setApps((prev) => prev.filter((item) => item.id !== deleteAppTarget.id));
                onToast('业务应用已删除', `已移除应用「${deleteAppTarget.name}」，底层数据库/中间件实例保持独立不受影响`);
                setDeleteAppTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除上层应用仅解除应用台账与依赖引用关系，不会影响已独立纳管的数据库、Redis 或 MQ 实例。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ApplicationListPage;
