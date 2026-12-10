import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Layers,
  Package,
  Plus,
  Rocket,
  Server,
  Trash2,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
  type OpsSoftwareComponent,
  type SoftwareComponentCategory,
} from '../../shared';

const ComponentCatalogPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    softwareComponents,
    hosts,
    credentials,
    workflowTargetIps,
    setWorkflowTargetIps,
    addSoftwareComponent,
    updateSoftwareComponent,
    removeSoftwareComponent,
    deployComponentToHosts,
  } = useOpsWorkflow();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('全部类别');
  const [selectedId, setSelectedId] = useState<string>(
    softwareComponents[0]?.id ?? 'comp-obs-agent',
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [editCompTarget, setEditCompTarget] = useState<OpsSoftwareComponent | null>(null);
  const [deleteCompTarget, setDeleteCompTarget] = useState<OpsSoftwareComponent | null>(null);

  // Staged Component Install Wizard Modal
  const [deployTargetComp, setDeployTargetComp] =
    useState<OpsSoftwareComponent | null>(null);
  const [deployVersion, setDeployVersion] = useState('');
  const [deployDomain, setDeployDomain] = useState('订单中心');
  const [deployEnv, setDeployEnv] = useState('生产环境 (prod)');
  const [deployStrategy, setDeployStrategy] = useState(
    '单节点滚动下发 (1 台/批 · 探针通过后继续)',
  );
  const [deployCred, setDeployCred] = useState(
    credentials[0]?.name ?? 'prod-deploy-key',
  );
  const [chosenIps, setChosenIps] = useState<string[]>([]);

  const unmonitoredHosts = useMemo(
    () => hosts.filter((h) => h.monitoringStatus !== '采集中'),
    [hosts],
  );

  const installedHostsByComp = useMemo(() => {
    const map: Record<string, string[]> = {};
    softwareComponents.forEach((c) => {
      map[c.name] = hosts
        .filter((h) => (h.installedComponents ?? []).includes(c.name))
        .map((h) => h.ip);
    });
    return map;
  }, [softwareComponents, hosts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return softwareComponents.filter((c) => {
      const matchQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.displayName.toLowerCase().includes(q) ||
        c.sourceRepo.toLowerCase().includes(q);
      const matchC = catFilter === '全部类别' || c.category === catFilter;
      return matchQ && matchC;
    });
  }, [softwareComponents, query, catFilter]);

  const active =
    filtered.find((c) => c.id === selectedId) ??
    softwareComponents.find((c) => c.id === selectedId) ??
    filtered[0] ??
    softwareComponents[0];

  const openInstallWizard = (comp: OpsSoftwareComponent, presetIps?: string[]) => {
    setDeployTargetComp(comp);
    setDeployVersion(comp.version);
    const defaultIps =
      presetIps && presetIps.length > 0
        ? presetIps
        : workflowTargetIps.length > 0
          ? workflowTargetIps
          : comp.isObservabilityAgent && unmonitoredHosts.length > 0
            ? unmonitoredHosts.map((h) => h.ip)
            : hosts
                .filter((h) => h.domain === '订单中心')
                .slice(0, 3)
                .map((h) => h.ip);

    setChosenIps(defaultIps);
    const firstMatchedHost = hosts.find((h) => h.ip === defaultIps[0]);
    if (firstMatchedHost) {
      if (firstMatchedHost.domain !== '待分配空闲机') {
        setDeployDomain(firstMatchedHost.domain);
      }
      if (firstMatchedHost.credentialName) {
        setDeployCred(firstMatchedHost.credentialName);
      }
    }
  };

  const selectByBatchScope = (batchType: 'batch1' | 'batch2' | 'domainAll' | 'unmonitored') => {
    if (batchType === 'unmonitored') {
      setChosenIps(unmonitoredHosts.map((h) => h.ip));
      return;
    }
    if (batchType === 'domainAll') {
      setChosenIps(hosts.filter((h) => h.domain === deployDomain).map((h) => h.ip));
      return;
    }
    const label =
      batchType === 'batch1' ? '第 1 批 · 灰度先行' : '第 2 批 · 生产主力';
    setChosenIps(
      hosts
        .filter((h) => h.domain === deployDomain && (h.batchGroup ?? '') === label)
        .map((h) => h.ip),
    );
  };

  const handleLaunchComponentDeploy = () => {
    if (!deployTargetComp || chosenIps.length === 0) {
      onToast('请至少勾选 1 台 CMDB 目标主机', '可按业务域第 1 批灰度或第 2 批主力快捷选择');
      return;
    }
    const job = deployComponentToHosts({
      componentId: deployTargetComp.id,
      version: deployVersion,
      targetIps: chosenIps,
      domain: deployDomain,
      env: deployEnv,
      strategy: deployStrategy,
      credentialName: deployCred,
    });
    setDeployTargetComp(null);
    setWorkflowTargetIps([]);
    onToast(
      `已启动组件安装部署任务 #${job.id}`,
      `${deployTargetComp.displayName} (${deployVersion}) → ${chosenIps.length} 台主机已安装就绪`,
    );
    onView('execution');
  };

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 软件组件"
        title="虚拟机软件组件与安装目录"
        description="维护面向虚拟机与物理机的离线安装包、中间件组件（Nginx/Redis/MySQL/JDK）与业务进程制品；可按任意主机或 CMDB 标签分组灵活下发，不强依赖前置业务域流转"
        extra={
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => onView('template')}
            >
              <Layers size={14} />
              <span>编排任务模板</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={14} />
              <span>登记新软件包</span>
            </button>
          </div>
        }
      />

      {workflowTargetIps.length > 0 && (
        <div className="panel p-3.5 mb-4 border-[var(--primary)] bg-[var(--primary-soft)] flex items-center justify-between gap-3 flex-wrap">
          <div className="text-[13px]">
            <strong>
              已从上游（CMDB / 业务域分批）带入 {workflowTargetIps.length} 台待安装主机：
            </strong>
            <span className="mono ml-2 text-[12px]">{workflowTargetIps.join(', ')}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => openInstallWizard(softwareComponents[0], workflowTargetIps)}
            >
              <Activity size={13} />
              <span>一键给这批机器安装监控采集套件</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setWorkflowTargetIps([])}
            >
              清除带入
            </button>
          </div>
        </div>
      )}

      <MetricCardGrid
        variant="strip"
        items={[
          {
            label: '主机软件组件库',
            value: `${softwareComponents.length} 项`,
            note: '二进制包 / Tarball / systemd 组件',
            tone: 'ok',
          },
          {
            label: '离线制品存储',
            value: 'S3 / Nexus 在线',
            note: 'SHA-256 校验就绪',
            tone: 'ok',
          },
          {
            label: '可选目标主机',
            value: `${hosts.length} 台`,
            note: '通过 CMDB 只读查询契约拉取',
          },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
              title="组件规格与覆盖主机"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center gap-2 mb-1">
                <Package size={16} className="text-[var(--primary)]" />
                <strong className="mono text-[15px]">{active.name}</strong>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0 mb-3 leading-relaxed">
                {active.description}
              </p>

              <dl className="kv-dl">
                <dt>组件分类</dt>
                <dd>{active.category}</dd>
                <dt>推荐版本</dt>
                <dd className="mono">{active.version}</dd>
                <dt>制品仓库</dt>
                <dd className="mono text-[12px]">{active.sourceRepo}</dd>
                <dt>兼容架构</dt>
                <dd>{active.arch}</dd>
                <dt>监听端口</dt>
                <dd className="mono">{active.defaultPort}</dd>
                <dt>健康探针</dt>
                <dd className="mono text-[12px]">{active.healthCheck}</dd>
                <dt>CMDB 已安装</dt>
                <dd className="font-semibold text-[var(--primary)]">
                  {(installedHostsByComp[active.name] ?? []).length} / {hosts.length} 台主机
                </dd>
              </dl>

              <div className="flex flex-col gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => openInstallWizard(active)}
                >
                  <Rocket size={14} />
                  <span>创建主机安装任务</span>
                </button>
                {active.isObservabilityAgent && (
                  <button
                    type="button"
                    className="btn btn-wide"
                    onClick={() => onView('dataSources')}
                  >
                    <Activity size={14} />
                    <span>查看采集数据源与覆盖矩阵</span>
                  </button>
                )}
              </div>
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索组件标识、组件名称或 Harbor/S3 制品源"
            filterOptions={[
              '全部类别',
              '监控与可观测采集',
              '基础运行时与中间件',
              '业务应用制品',
            ]}
            filterValue={catFilter}
            onFilterChange={setCatFilter}
            onReset={() => {
              setQuery('');
              setCatFilter('全部类别');
            }}
          />

          <LegacyAppTable>
            <thead>
              <tr>
                <th>组件名称 / 制品源</th>
                <th>类别</th>
                <th>当前基线版本</th>
                <th>端口 / 探针</th>
                <th>CMDB 已装覆盖</th>
                <th>状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((comp) => {
                const installedCount = (installedHostsByComp[comp.name] ?? []).length;
                return (
                  <tr
                    key={comp.id}
                    className={active?.id === comp.id ? 'selected' : ''}
                    onClick={() => setSelectedId(comp.id)}
                  >
                    <td>
                      <div className="cell-primary">
                        <span className="record-badge-icon">
                          <Package size={14} />
                        </span>
                        <div>
                          <strong className="block text-[13px]">
                            {comp.displayName}
                          </strong>
                          <small className="mono text-[12px] text-[var(--text-muted)]">
                            {comp.name} · {comp.sourceRepo}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        tone={comp.isObservabilityAgent ? 'run' : 'ok'}
                      >
                        {comp.category}
                      </StatusBadge>
                    </td>
                    <td className="mono font-semibold">{comp.version}</td>
                    <td className="mono text-[12px]">{comp.defaultPort}</td>
                    <td className="tabular">
                      <span className="font-semibold text-[var(--primary)]">
                        {installedCount} 台
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        / {hosts.length} 台
                      </span>
                    </td>
                    <td>
                      <StatusBadge tone={comp.tone}>{comp.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(comp.id);
                            openInstallWizard(comp);
                          }}
                        >
                          安装部署
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditCompTarget({ ...comp });
                          }}
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm text-[var(--danger)]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteCompTarget(comp);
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

      {/* Staged Component Rollout Wizard Modal */}
      <LegacyAppModal
        visible={!!deployTargetComp}
        size="lg"
        title={`创建主机组件安装任务 · ${deployTargetComp?.displayName ?? ''}`}
        subtitle="通过 CMDB 只读契约选择目标虚拟机（支持按标签或业务域过滤），指定 SSH 托管凭据下发执行"
        onCancel={() => setDeployTargetComp(null)}
        footer={
          <>
            <button
              type="button"
              className="btn"
              onClick={() => setDeployTargetComp(null)}
            >
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={chosenIps.length === 0}
              onClick={handleLaunchComponentDeploy}
            >
              <CheckCircle2 size={14} />
              <span>启动安装部署并进入执行台 ({chosenIps.length} 台主机)</span>
            </button>
          </>
        }
      >
        {deployTargetComp && (
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="form-field m-0">
                <span>目标安装版本</span>
                <select
                  value={deployVersion}
                  onChange={(e) => setDeployVersion(e.target.value)}
                >
                  {deployTargetComp.availableVersions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field m-0">
                <span>目标业务域</span>
                <select
                  value={deployDomain}
                  onChange={(e) => setDeployDomain(e.target.value)}
                >
                  <option value="订单中心">订单中心</option>
                  <option value="会员中心">会员中心</option>
                  <option value="商品中心">商品中心</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>目标环境</span>
                <select value={deployEnv} onChange={(e) => setDeployEnv(e.target.value)}>
                  <option value="生产环境 (prod)">生产环境 (prod)</option>
                  <option value="预发环境 (staging)">预发环境 (staging)</option>
                  <option value="测试环境 (test)">测试环境 (test)</option>
                </select>
              </label>
              <label className="form-field m-0">
                <span>执行托管凭据</span>
                <select
                  value={deployCred}
                  onChange={(e) => setDeployCred(e.target.value)}
                >
                  {credentials.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.username})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-field m-0">
              <span>主机执行与滚动策略</span>
              <select
                value={deployStrategy}
                onChange={(e) => setDeployStrategy(e.target.value)}
              >
                <option value="单节点滚动下发 (1 台/批 · 探针通过后继续)">
                  单节点滚动下发（1 台/批 · 健康探针通过后继续，失败自动阻断）
                </option>
                <option value="单机先行验证 (仅先下发首台主机观察)">
                  单机先行验证（仅先下发首台主机验证）
                </option>
                <option value="全量并发快速安装 (适合基础组件批量初始化)">
                  全量并发快速安装（适合基础组件批量初始化）
                </option>
              </select>
            </label>

            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <strong className="text-[13px]">
                  选择目标 CMDB 虚拟机（已选 {chosenIps.length} 台）
                </strong>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setChosenIps(hosts.map((h) => h.ip))}
                  >
                    全选主机 ({hosts.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setChosenIps(
                        hosts
                          .filter((h) => h.labels?.os_family === 'rocky-9')
                          .map((h) => h.ip),
                      )
                    }
                  >
                    标签筛选: rocky-9
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => selectByBatchScope('domainAll')}
                  >
                    业务域: {deployDomain}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[240px] overflow-y-auto p-1">
                {hosts.map((h) => {
                  const checked = chosenIps.includes(h.ip);
                  const alreadyInstalled = (h.installedComponents ?? []).includes(
                    deployTargetComp.name,
                  );
                  return (
                    <label
                      key={h.ip}
                      className={`p-2.5 rounded-lg border flex items-center gap-2.5 cursor-pointer select-none ${
                        checked
                          ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                          : 'border-[var(--border)] bg-[var(--surface)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setChosenIps((prev) =>
                            prev.includes(h.ip)
                              ? prev.filter((x) => x !== h.ip)
                              : [...prev, h.ip],
                          )
                        }
                        className="w-4 h-4 accent-[var(--primary)]"
                      />
                      <Server size={14} className="text-[var(--primary)] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <strong className="text-[13px] mono truncate">
                            {h.name}
                          </strong>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {alreadyInstalled ? '已装可升级' : '待新装'}
                          </span>
                        </div>
                        <small className="block text-[12px] mono text-[var(--text-muted)] truncate">
                          {h.ip} · {h.os} · {h.domain}
                        </small>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </LegacyAppModal>

      <ResourceFormModal
        visible={createOpen}
        title="登记新可部署软件组件 / 制品"
        subtitle="接入 Harbor 镜像或 S3 离线包后即可被分批部署与 DAG 模板引用"
        submitLabel="登记组件"
        fields={[
          { name: 'name', label: '组件短标识', required: true, placeholder: '例如：kafka-broker' },
          {
            name: 'displayName',
            label: '组件展示名称',
            required: true,
            placeholder: '例如：Kafka 3.8 消息总线节点',
          },
          {
            name: 'category',
            label: '组件类别',
            type: 'select',
            options: ['基础运行时与中间件', '监控与可观测采集', '业务应用制品'],
            required: true,
          },
          { name: 'version', label: '最新验证版本', required: true, defaultValue: '3.8.0' },
          {
            name: 'sourceRepo',
            label: '制品仓库地址',
            required: true,
            defaultValue: 'Harbor / middleware/kafka',
          },
          { name: 'defaultPort', label: '默认端口', required: true, defaultValue: '9092' },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const created = addSoftwareComponent({
            name: vals.name.trim(),
            displayName: vals.displayName.trim(),
            category: vals.category as SoftwareComponentCategory,
            version: vals.version.trim(),
            availableVersions: [vals.version.trim()],
            sourceRepo: vals.sourceRepo.trim(),
            arch: 'Linux x86_64',
            defaultPort: vals.defaultPort.trim(),
            healthCheck: `tcp://127.0.0.1:${vals.defaultPort.trim()}`,
            description: '企业标准验证通过的可编排安装组件。',
            status: '已验证可用',
            tone: 'ok',
          });
          setSelectedId(created.id);
          setCreateOpen(false);
          onToast(`已登记软件组件「${created.displayName}」`, `${created.name}:${created.version}`);
        }}
      />
      <ResourceFormModal
        visible={editCompTarget !== null}
        title={`编辑软件组件 · ${editCompTarget?.displayName ?? ''}`}
        subtitle={`组件短标识：${editCompTarget?.name ?? ''}`}
        submitLabel="保存修改"
        fields={[
          {
            name: 'displayName',
            label: '组件展示名称',
            required: true,
            defaultValue: editCompTarget?.displayName ?? '',
          },
          {
            name: 'category',
            label: '组件类别',
            type: 'select',
            options: ['基础运行时与中间件', '监控与可观测采集', '业务应用制品'],
            defaultValue: editCompTarget?.category ?? '基础运行时与中间件',
            required: true,
          },
          {
            name: 'version',
            label: '基线版本',
            required: true,
            defaultValue: editCompTarget?.version ?? '',
          },
          {
            name: 'sourceRepo',
            label: '制品仓库地址',
            required: true,
            defaultValue: editCompTarget?.sourceRepo ?? '',
          },
          {
            name: 'defaultPort',
            label: '默认端口',
            required: true,
            defaultValue: editCompTarget?.defaultPort ?? '',
          },
        ]}
        onCancel={() => setEditCompTarget(null)}
        onSubmit={(vals) => {
          if (!editCompTarget) return;
          const nextVer = vals.version.trim() || editCompTarget.version;
          updateSoftwareComponent(editCompTarget.id, {
            displayName: vals.displayName.trim() || editCompTarget.displayName,
            category: vals.category as SoftwareComponentCategory,
            version: nextVer,
            availableVersions: Array.from(new Set([nextVer, ...editCompTarget.availableVersions])),
            sourceRepo: vals.sourceRepo.trim() || editCompTarget.sourceRepo,
            defaultPort: vals.defaultPort.trim() || editCompTarget.defaultPort,
          });
          onToast('软件组件已更新', `${vals.displayName} (${nextVer})`);
          setEditCompTarget(null);
        }}
      />

      <LegacyAppModal
        visible={deleteCompTarget !== null}
        size="sm"
        title="确认删除软件组件"
        subtitle={deleteCompTarget ? `即将从组件目录移除「${deleteCompTarget.displayName}」` : ''}
        onCancel={() => setDeleteCompTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteCompTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteCompTarget) return;
                removeSoftwareComponent(deleteCompTarget.id);
                onToast('已删除软件组件', `${deleteCompTarget.displayName} 已从组件库移除`);
                setDeleteCompTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除软件组件目录项仅下架新部署任务入口，不影响已在宿主机上安装运行的既有进程。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ComponentCatalogPage;
