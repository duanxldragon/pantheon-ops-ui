import React, { useMemo, useState } from 'react';
import {
  Activity,
  Boxes,
  GitBranch,
  Layers,
  Package,
  Plus,
} from 'lucide-react';
import {
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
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
  const { hosts, serviceInstances, setObservabilityFocus, setWorkflowTargetIps } =
    useOpsWorkflow();

  const [apps, setApps] = useState<BusinessAppRecord[]>(INITIAL_APPS);
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('全部业务域');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_APPS[0].id);
  const [createOpen, setCreateOpen] = useState(false);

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
    <PageContainer>
      <BusinessPageHeader
        eyebrow="服务管理 / 应用管理（业务域 → 应用 → 微服务 → 实例）"
        title="业务应用全景台账"
        description="按业务域聚合应用等级、代码仓、下属微服务与 CMDB/K8s 混合实例落点，一键串接制品分批部署与 APM 可观测大盘"
        action="登记新应用"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '应用管理')}
      />

      <MetricCardGrid
        items={[
          {
            label: '纳管业务应用',
            value: `${apps.length} 个`,
            note: `T0 核心交易应用 ${apps.filter((a) => a.tier === 'T0 核心交易').length} 个`,
          },
          {
            label: '下属微服务总数',
            value: `${apps.reduce((acc, a) => acc + a.services.length, 0)} 个`,
            note: '100% 明确责任研发团队',
            tone: 'ok',
          },
          {
            label: '实时承载实例',
            value: `${serviceInstances.length} 个`,
            note: '跨 CMDB 主机与 Kubernetes 集群',
          },
          {
            label: '存在告警/漂移应用',
            value: `${apps.filter((a) => a.tone !== 'ok').length} 个`,
            note: '支持直跳服务实例对齐版本或进入联合观测',
            tone: apps.some((a) => a.tone !== 'ok') ? 'danger' : 'ok',
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          active ? (
            <SideRailPanel
              title="应用架构与交付联动"
              extra={<StatusBadge tone={active.tone}>{active.tier}</StatusBadge>}
            >
              <h3 className="text-[15.5px] font-bold mb-0.5">{active.name}</h3>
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
                <dd className="mono text-[11.5px] break-all">
                  <GitBranch size={11} className="inline mr-1" />
                  {active.repo}
                </dd>
              </dl>

              <span className="section-micro-label">
                包含微服务 ({active.services.length}) & 实时实例 ({activeInstances.length})
              </span>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {active.services.map((svc) => (
                  <button
                    key={svc}
                    type="button"
                    className="btn btn-sm mono"
                    onClick={() => onView('services')}
                  >
                    {svc}
                  </button>
                ))}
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
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <SearchToolbar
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

          <AppTable>
            <thead>
              <tr>
                <th>应用名称 / 编码</th>
                <th>所属业务域</th>
                <th>重要性等级 / SLO</th>
                <th>微服务 / 运行实例</th>
                <th>生产版本</th>
                <th>健康状态</th>
                <th className="text-right">操作</th>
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
                      <small className="mono text-[11.5px] text-[var(--text-muted)]">
                        {app.code} · {app.owner}
                      </small>
                    </td>
                    <td>{app.domain}</td>
                    <td>
                      <span className="block text-[12.5px] font-medium">{app.tier}</span>
                      <small className="mono text-[11.5px] text-[var(--text-muted)]">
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
                    <td className="text-right">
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
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>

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
    </PageContainer>
  );
};

export default ApplicationListPage;
