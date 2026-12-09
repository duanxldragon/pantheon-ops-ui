import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Layers,
  Play,
  Plus,
  Rocket,
  Server,
  Unlink,
} from 'lucide-react';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

const InstanceListPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    serviceInstances,
    hosts,
    registerServiceInstance,
    removeServiceInstance,
    setWorkflowTargetIps,
  } = useOpsWorkflow();

  const [query, setQuery] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('全部载体');
  const [selectedId, setSelectedId] = useState<string>(serviceInstances[0]?.id ?? '');

  // Bind new service instance modal
  const [bindOpen, setBindOpen] = useState(false);
  const [svcName, setSvcName] = useState('order-api');
  const [carrier, setCarrier] = useState<'主机进程 (VM)' | 'Kubernetes Pod'>('主机进程 (VM)');
  const [selectedHostIp, setSelectedHostIp] = useState('');
  const [port, setPort] = useState('8080');
  const [podName, setPodName] = useState('prod-k3s/order-api-8c2d-f91a');
  const [version, setVersion] = useState('v4.12.0');

  const allocatedHosts = useMemo(
    () => hosts.filter((h) => h.domain !== '待分配空闲机'),
    [hosts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return serviceInstances.filter((inst) => {
      const matchQ =
        !q ||
        inst.serviceName.toLowerCase().includes(q) ||
        inst.hostOrPod.toLowerCase().includes(q) ||
        inst.endpoint.toLowerCase().includes(q) ||
        inst.domain.toLowerCase().includes(q);
      const matchC = carrierFilter === '全部载体' || inst.carrier === carrierFilter;
      return matchQ && matchC;
    });
  }, [serviceInstances, query, carrierFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    serviceInstances.find((i) => i.id === selectedId) ??
    filtered[0] ??
    serviceInstances[0];

  const driftCount = serviceInstances.filter((i) => i.status === '版本漂移').length;
  const abnormalCount = serviceInstances.filter((i) => i.status === '异常').length;
  const vmCount = serviceInstances.filter((i) => i.carrier === '主机进程 (VM)').length;

  const openBindModal = () => {
    setSelectedHostIp(allocatedHosts[0]?.ip ?? '');
    setBindOpen(true);
  };

  const handleRegisterInstance = (e: React.FormEvent) => {
    e.preventDefault();
    const targetHost = allocatedHosts.find((h) => h.ip === selectedHostIp);
    if (carrier === '主机进程 (VM)' && !targetHost) {
      onToast('请先在「业务域 → 资源归属」将主机上架到业务域', '空闲机池主机不可直接挂载生产服务');
      return;
    }

    const baselineMap: Record<string, { app: string; domain: string; baseVer: string }> = {
      'order-api': { app: '订单应用', domain: '订单中心', baseVer: 'v4.12.0' },
      'payment-service': { app: '支付应用', domain: '订单中心', baseVer: 'v2.7.1' },
      'inventory-service': { app: '库存应用', domain: '商品中心', baseVer: 'v3.2.5' },
    };
    const meta = baselineMap[svcName] ?? {
      app: '核心业务应用',
      domain: targetHost?.domain ?? '订单中心',
      baseVer: version,
    };

    const isDrift = version.trim() !== meta.baseVer;
    registerServiceInstance(
      {
        serviceName: svcName,
        appName: meta.app,
        domain: targetHost?.domain ?? meta.domain,
        carrier,
        hostOrPod:
          carrier === '主机进程 (VM)' ? targetHost!.name : podName.trim(),
        endpoint:
          carrier === '主机进程 (VM)'
            ? `${targetHost!.ip}:${port.trim() || '8080'}`
            : `10.244.2.41:${port.trim() || '8080'}`,
        env: targetHost?.env ?? '生产环境',
        version: version.trim(),
        baselineVersion: meta.baseVer,
        status: isDrift ? '版本漂移' : '健康',
        tone: isDrift ? 'warn' : 'ok',
      },
      carrier === '主机进程 (VM)' ? targetHost!.ip : undefined,
    );

    setBindOpen(false);
    onToast(
      `已挂载服务实例：${svcName}`,
      carrier === '主机进程 (VM)'
        ? `绑定至 CMDB 主机 ${targetHost!.name} (${targetHost!.ip}:${port})，主机下架回收保护已自动开启`
        : `绑定至容器组 ${podName}`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="服务管理 / 服务实例（VM + K8s 混合载体）"
        title="服务运行实例与版本漂移治理"
        description="将已划归业务域的 CMDB 主机进程与 Kubernetes Pod 统一映射为服务实例；支持版本漂移检测、一键触发版本对齐部署，以及主机下架前的实例安全解绑"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('services')}
            >
              <Layers size={14} />
              <span>服务目录</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openBindModal}
            >
              <Plus size={14} />
              <span>挂载新服务实例</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        items={[
          {
            label: '纳管运行实例',
            value: `${serviceInstances.length} 个`,
            note: `主机进程 ${vmCount} · K8s Pod ${serviceInstances.length - vmCount}`,
            tone: 'ok',
          },
          {
            label: '版本漂移实例',
            value: `${driftCount} 个`,
            note: driftCount > 0 ? '运行版本落后于服务基线，建议对齐' : '全部与基线一致',
            tone: driftCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '探针健康异常',
            value: `${abnormalCount} 个`,
            note: '支持联动可观测中心与快速脚本排查',
            tone: abnormalCount > 0 ? 'danger' : 'ok',
          },
          {
            label: '可挂载业务主机',
            value: `${allocatedHosts.length} 台`,
            note: '来自业务域已确权主机资源池',
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          active ? (
            <SideRailPanel
              title="实例载体与上下游联动"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <h3 className="text-[15px] font-bold mb-1 mono">{active.serviceName}</h3>
              <p className="text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                {active.id} · {active.carrier}
              </p>

              <dl className="kv-dl">
                <dt>所属应用/域</dt>
                <dd>
                  {active.appName} · {active.domain}
                </dd>
                <dt>承载节点/Pod</dt>
                <dd className="mono">{active.hostOrPod}</dd>
                <dt>监听端点</dt>
                <dd className="mono">{active.endpoint}</dd>
                <dt>当前运行版本</dt>
                <dd className="mono">{active.version}</dd>
                <dt>服务基线版本</dt>
                <dd className="mono">{active.baselineVersion}</dd>
              </dl>

              {active.version !== active.baselineVersion && (
                <div className="insight-box mb-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <AlertTriangle size={14} />
                    <strong>检测到混合部署版本漂移</strong>
                  </div>
                  <p>
                    当前节点运行 `{active.version}`，与服务基线 `{active.baselineVersion}` 不一致，可一键创建部署任务对齐。
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => onView('execution')}
                >
                  <Rocket size={14} />
                  <span>发起部署 / 对齐基线版本</span>
                </button>
                {active.carrier === '主机进程 (VM)' ? (
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => {
                      const ip = active.endpoint.split(':')[0];
                      setWorkflowTargetIps([ip]);
                      onView('adhoc');
                    }}
                  >
                    <Play size={14} />
                    <span>对该宿主机跑端口/进程巡检</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => onView('k8sPods')}
                  >
                    <Boxes size={14} />
                    <span>跳转 K8s 容器组查看日志</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => {
                    removeServiceInstance(active.id);
                    onToast(
                      `已下线并解绑实例 ${active.id}`,
                      active.carrier === '主机进程 (VM)'
                        ? `宿主机 ${active.hostOrPod} 已解除该服务引用，无其他实例时可安全回收到空闲池`
                        : '已从服务注册表移除 Pod 映射',
                    );
                  }}
                >
                  <Unlink size={14} />
                  <span>下线并解除主机/载体绑定</span>
                </button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索服务名、宿主机名、Pod 或 IP:端口"
            filterOptions={['全部载体', '主机进程 (VM)', 'Kubernetes Pod']}
            filterValue={carrierFilter}
            onFilterChange={setCarrierFilter}
            onReset={() => {
              setQuery('');
              setCarrierFilter('全部载体');
            }}
          />

          {filtered.length === 0 ? (
            <PageEmpty
              title="暂无匹配的服务实例"
              description="可将已上架的 CMDB 业务主机或 K8s Pod 挂载为服务运行实例"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openBindModal}
                >
                  挂载新服务实例
                </button>
              }
            />
          ) : (
            <AppTable>
              <thead>
                <tr>
                  <th>服务 / 实例 ID</th>
                  <th>运行载体</th>
                  <th>宿主机 / Pod 定位</th>
                  <th>监听端点</th>
                  <th>版本对比 (当前 / 基线)</th>
                  <th>状态</th>
                  <th className="text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inst) => (
                  <tr
                    key={inst.id}
                    className={active?.id === inst.id ? 'selected' : ''}
                    onClick={() => setSelectedId(inst.id)}
                  >
                    <td>
                      <strong className="block text-[13px] mono">{inst.serviceName}</strong>
                      <small className="text-[11.5px] text-[var(--text-muted)]">
                        {inst.id} · {inst.domain}
                      </small>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                        {inst.carrier === '主机进程 (VM)' ? (
                          <Server size={13} className="text-[var(--primary)]" />
                        ) : (
                          <Boxes size={13} className="text-[var(--primary)]" />
                        )}
                        {inst.carrier}
                      </span>
                    </td>
                    <td className="mono text-[12.5px]">{inst.hostOrPod}</td>
                    <td className="mono text-[12.5px]">{inst.endpoint}</td>
                    <td className="mono text-[12.5px]">
                      <span
                        className={
                          inst.version !== inst.baselineVersion
                            ? 'text-[#b54708] font-bold'
                            : ''
                        }
                      >
                        {inst.version}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        / {inst.baselineVersion}
                      </span>
                    </td>
                    <td>
                      <StatusBadge tone={inst.tone}>{inst.status}</StatusBadge>
                    </td>
                    <td className="text-right">
                      <div className="table-actions">
                        {inst.version !== inst.baselineVersion && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onView('execution');
                            }}
                          >
                            对齐版本
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeServiceInstance(inst.id);
                            onToast(
                              `已解绑下线 ${inst.serviceName} (${inst.hostOrPod})`,
                              'CMDB 主机服务引用计数已同步扣减',
                            );
                          }}
                        >
                          下线解绑
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          )}
        </section>
      </PageSplitLayout>

      <AppModal
        visible={bindOpen}
        size="md"
        title="挂载服务运行实例（绑定 CMDB 业务主机或 K8s Pod）"
        subtitle="绑定后将自动建立 CMDB 主机 → 服务拓扑与下架防误删引用关系"
        onCancel={() => setBindOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setBindOpen(false)}>
              取消
            </button>
            <button type="submit" form="bind-instance-form" className="btn btn-primary">
              确认挂载实例
            </button>
          </>
        }
      >
        <form
          id="bind-instance-form"
          onSubmit={handleRegisterInstance}
          className="flex flex-col gap-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>归属业务服务 *</span>
              <select
                value={svcName}
                onChange={(e) => {
                  const val = e.target.value;
                  setSvcName(val);
                  if (val === 'order-api') setVersion('v4.12.0');
                  if (val === 'payment-service') setVersion('v2.7.1');
                  if (val === 'inventory-service') setVersion('v3.2.5');
                }}
              >
                <option value="order-api">order-api（基线 v4.12.0）</option>
                <option value="payment-service">payment-service（基线 v2.7.1）</option>
                <option value="inventory-service">inventory-service（基线 v3.2.5）</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>运行载体类型 *</span>
              <select
                value={carrier}
                onChange={(e) =>
                  setCarrier(e.target.value as '主机进程 (VM)' | 'Kubernetes Pod')
                }
              >
                <option value="主机进程 (VM)">主机进程 (CMDB 已归属主机)</option>
                <option value="Kubernetes Pod">Kubernetes Pod</option>
              </select>
            </label>
          </div>

          {carrier === '主机进程 (VM)' ? (
            <label className="form-field m-0">
              <span>选择已上架的 CMDB 业务主机 *</span>
              <select
                value={selectedHostIp}
                onChange={(e) => setSelectedHostIp(e.target.value)}
              >
                {allocatedHosts.map((h) => (
                  <option key={h.ip} value={h.ip}>
                    {h.name} ({h.ip}) · {h.domain} / {h.env} [{h.cpuCores}C/{h.memGb}G]
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="form-field m-0">
              <span>集群 / Pod 标识 *</span>
              <input
                className="mono"
                value={podName}
                onChange={(e) => setPodName(e.target.value)}
              />
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>服务监听端口</span>
              <input
                className="mono"
                value={port}
                onChange={(e) => setPort(e.target.value)}
              />
            </label>
            <label className="form-field m-0">
              <span>当前部署版本号</span>
              <input
                className="mono"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              />
            </label>
          </div>
        </form>
      </AppModal>
    </PageContainer>
  );
};

export default InstanceListPage;
