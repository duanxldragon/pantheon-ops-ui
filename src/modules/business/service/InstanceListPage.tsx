import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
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
  const [statusFilter, setStatusFilter] = useState('全部状态');
  const [selectedId, setSelectedId] = useState<string>(serviceInstances[0]?.id ?? '');

  // Bind new VM service/component instance modal
  const [bindOpen, setBindOpen] = useState(false);
  const [svcName, setSvcName] = useState('order-api');
  const [selectedHostIp, setSelectedHostIp] = useState('');
  const [port, setPort] = useState('8080');
  const [version, setVersion] = useState('v4.12.0');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return serviceInstances.filter((inst) => {
      const matchQ =
        !q ||
        inst.serviceName.toLowerCase().includes(q) ||
        inst.hostOrPod.toLowerCase().includes(q) ||
        inst.endpoint.toLowerCase().includes(q) ||
        inst.domain.toLowerCase().includes(q);
      const matchS = statusFilter === '全部状态' || inst.status === statusFilter;
      return matchQ && matchS;
    });
  }, [serviceInstances, query, statusFilter]);

  const active =
    filtered.find((i) => i.id === selectedId) ??
    serviceInstances.find((i) => i.id === selectedId) ??
    filtered[0] ??
    serviceInstances[0];

  const driftCount = serviceInstances.filter((i) => i.status === '版本漂移').length;
  const abnormalCount = serviceInstances.filter((i) => i.status === '异常').length;

  const openBindModal = () => {
    setSelectedHostIp(hosts[0]?.ip ?? '');
    setBindOpen(true);
  };

  const handleRegisterInstance = (e: React.FormEvent) => {
    e.preventDefault();
    const targetHost = hosts.find((h) => h.ip === selectedHostIp) ?? hosts[0];
    if (!targetHost) {
      onToast('请先在 CMDB 录入至少一台主机', '当前暂无可关联的虚拟机节点');
      return;
    }

    const baselineMap: Record<string, { app: string; domain: string; baseVer: string; defaultPort: string }> = {
      'order-api': { app: '订单应用', domain: '订单中心', baseVer: 'v4.12.0', defaultPort: '8080' },
      'payment-service': { app: '支付应用', domain: '订单中心', baseVer: 'v2.7.1', defaultPort: '8090' },
      'nginx-gateway': { app: '订单应用', domain: '公共接入层', baseVer: '1.26.2', defaultPort: '443' },
      'redis-cache': { app: '订单应用', domain: '订单中心', baseVer: '7.4.1', defaultPort: '6379' },
      'mysql-order': { app: '订单应用', domain: '订单中心', baseVer: '8.4.3', defaultPort: '3306' },
    };
    const meta = baselineMap[svcName] ?? {
      app: '主机业务应用',
      domain: targetHost.domain !== '未关联' ? targetHost.domain : '通用组件',
      baseVer: version,
      defaultPort: '8080',
    };

    const isDrift = version.trim() !== meta.baseVer;
    registerServiceInstance(
      {
        serviceName: svcName,
        appName: meta.app,
        domain: targetHost.domain !== '未关联' ? targetHost.domain : meta.domain,
        carrier: '主机进程 (VM)',
        hostOrPod: targetHost.name,
        endpoint: `${targetHost.ip}:${port.trim() || meta.defaultPort}`,
        env: targetHost.env || '生产环境',
        version: version.trim(),
        baselineVersion: meta.baseVer,
        status: isDrift ? '版本漂移' : '健康',
        tone: isDrift ? 'warn' : 'ok',
      },
      targetHost.ip,
    );

    setBindOpen(false);
    onToast(
      `已登记主机组件实例：${svcName}`,
      `关联虚拟机 ${targetHost.name} (${targetHost.ip}:${port})`,
    );
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="服务管理 / 组件与实例（虚拟机主机侧）"
        title="虚拟机组件与服务实例台账"
        description="管理运行在虚拟机上的 systemd 进程、应用制品与中间件实例（Nginx / Redis / MySQL / 业务服务），检测版本漂移并按需联动主机安装部署"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('services')}
            >
              <Layers size={14} />
              <span>主机服务目录</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={openBindModal}
            >
              <Plus size={14} />
              <span>登记主机组件实例</span>
            </button>
          </div>
        }
      />

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '主机组件/服务实例',
            value: `${serviceInstances.length} 个`,
            tone: 'ok',
          },
          {
            label: '版本漂移实例',
            value: `${driftCount} 个`,
            tone: driftCount > 0 ? 'warn' : 'ok',
          },
          {
            label: '健康异常实例',
            value: `${abnormalCount} 个`,
            tone: abnormalCount > 0 ? 'danger' : 'ok',
          },
          {
            label: '可关联 CMDB 主机',
            value: `${hosts.length} 台`,
            note: '无需预绑业务域即可直接登记组件实例',
          },
        ]}
      />

      <PageSplitLayout
        rightRail={
          active ? (
            <SideRailPanel
              title="主机实例详情与联动"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <h3 className="text-[15px] font-bold mb-1 mono">{active.serviceName}</h3>
              <p className="text-[12px] text-[var(--text-muted)] mt-0 mb-3">
                {active.id} · systemd / 主机组件实例
              </p>

              <dl className="kv-dl">
                <dt>归属应用 / 分类</dt>
                <dd>
                  {active.appName} · {active.domain}
                </dd>
                <dt>承载虚拟机</dt>
                <dd className="mono">{active.hostOrPod}</dd>
                <dt>监听地址与端口</dt>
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
                    <strong>检测到主机组件版本漂移</strong>
                  </div>
                  <p>
                    当前宿主机运行 `{active.version}`，落后于服务基线 `{active.baselineVersion}`。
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
                  <span>前往主机部署升级版本</span>
                </button>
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
                  <span>对该主机执行 systemctl / 端口检查</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => {
                    removeServiceInstance(active.id);
                    onToast(
                      `已移除实例引用 ${active.id}`,
                      `宿主机 ${active.hostOrPod} 已解除该组件实例引用`,
                    );
                  }}
                >
                  <Unlink size={14} />
                  <span>解除主机实例登记</span>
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
            placeholder="搜索服务/组件名、宿主机名或 IP:端口"
            filterOptions={['全部状态', '健康', '版本漂移', '异常']}
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部状态');
            }}
          />

          {filtered.length === 0 ? (
            <PageEmpty
              title="暂无匹配的主机组件实例"
              description="可将任意 CMDB 虚拟机上的业务进程或中间件登记为服务实例"
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={openBindModal}
                >
                  登记主机组件实例
                </button>
              }
            />
          ) : (
            <AppTable>
              <thead>
                <tr>
                  <th>服务 / 组件名</th>
                  <th>运行形态</th>
                  <th>承载虚拟机</th>
                  <th>监听端点</th>
                  <th>版本 (当前 / 基线)</th>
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
                        {inst.id} · {inst.appName}
                      </small>
                    </td>
                    <td>
                      <span className="inline-flex items-center gap-1.5 text-[12.5px]">
                        <Server size={13} className="text-[var(--primary)]" />
                        主机组件 / systemd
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
                            升级对齐
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeServiceInstance(inst.id);
                            onToast(
                              `已解除实例登记 ${inst.serviceName} (${inst.hostOrPod})`,
                              '主机引用计数已同步更新',
                            );
                          }}
                        >
                          解绑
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
        title="登记虚拟机组件 / 服务实例"
        subtitle="通过轻量主机引用 (TargetRef: Host IP + Port) 关联独立组件，无需强制前置绑定业务域"
        onCancel={() => setBindOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setBindOpen(false)}>
              取消
            </button>
            <button type="submit" form="bind-instance-form" className="btn btn-primary">
              确认登记实例
            </button>
          </>
        }
      >
        <form
          id="bind-instance-form"
          onSubmit={handleRegisterInstance}
          className="flex flex-col gap-3"
        >
          <label className="form-field m-0">
            <span>归属主机服务 / 中间件组件 *</span>
            <select
              value={svcName}
              onChange={(e) => {
                const val = e.target.value;
                setSvcName(val);
                if (val === 'order-api') { setVersion('v4.12.0'); setPort('8080'); }
                if (val === 'payment-service') { setVersion('v2.7.1'); setPort('8090'); }
                if (val === 'nginx-gateway') { setVersion('1.26.2'); setPort('443'); }
                if (val === 'redis-cache') { setVersion('7.4.1'); setPort('6379'); }
                if (val === 'mysql-order') { setVersion('8.4.3'); setPort('3306'); }
              }}
            >
              <option value="order-api">order-api（业务进程 · 基线 v4.12.0）</option>
              <option value="payment-service">payment-service（业务进程 · 基线 v2.7.1）</option>
              <option value="nginx-gateway">nginx-gateway（接入网关 · 基线 1.26.2）</option>
              <option value="redis-cache">redis-cache（缓存中间件 · 基线 7.4.1）</option>
              <option value="mysql-order">mysql-order（数据库组件 · 基线 8.4.3）</option>
            </select>
          </label>

          <label className="form-field m-0">
            <span>选择承载 CMDB 主机（支持独立未绑域主机） *</span>
            <select
              value={selectedHostIp}
              onChange={(e) => setSelectedHostIp(e.target.value)}
            >
              {hosts.map((h) => (
                <option key={h.ip} value={h.ip}>
                  {h.name} ({h.ip}) · {h.domain} [{h.cpuCores}C/{h.memGb}G · {h.os}]
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>监听端口</span>
              <input
                className="mono"
                value={port}
                onChange={(e) => setPort(e.target.value)}
              />
            </label>
            <label className="form-field m-0">
              <span>当前组件版本</span>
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
