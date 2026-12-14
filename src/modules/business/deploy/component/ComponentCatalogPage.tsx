import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconApps,
  IconCheckCircle,
  IconDelete,
  IconDesktop,
  IconEdit,
  IconLaunch,
  IconMindMapping,
  IconPlus,
  IconThunderbolt,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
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

  const columns: ColumnProps<OpsSoftwareComponent>[] = [
    {
      title: '组件名称 / 制品源',
      dataIndex: 'displayName',
      width: 280,
      ellipsis: true,
      render: (_: unknown, comp: OpsSoftwareComponent) => {
        const subText = `${comp.name} · ${comp.sourceRepo}`;
        return (
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="record-badge-icon shrink-0">
              <IconApps />
            </span>
            <div className="min-w-0 flex-1">
              <Tooltip content={comp.displayName}>
                <span className="block font-medium text-[var(--text-primary)] truncate">
                  {comp.displayName}
                </span>
              </Tooltip>
              <Tooltip content={subText}>
                <span className="block mono text-caption text-[var(--text-tertiary)] truncate">
                  {subText}
                </span>
              </Tooltip>
            </div>
          </div>
        );
      },
    },
    {
      title: '类别',
      dataIndex: 'category',
      width: 175,
      render: (_: unknown, comp: OpsSoftwareComponent) => (
        <StatusBadge tone={comp.isObservabilityAgent ? 'run' : 'ok'}>
          {comp.category}
        </StatusBadge>
      ),
    },
    {
      title: '当前基线版本',
      dataIndex: 'version',
      width: 130,
      render: (val: string) => (
        <span className="mono font-medium whitespace-nowrap">{val}</span>
      ),
    },
    {
      title: '端口 / 探针',
      dataIndex: 'defaultPort',
      width: 150,
      ellipsis: true,
      render: (_: unknown, comp: OpsSoftwareComponent) => (
        <Tooltip content={`${comp.defaultPort} · ${comp.healthCheck}`}>
          <span className="block mono text-caption truncate">{comp.defaultPort}</span>
        </Tooltip>
      ),
    },
    {
      title: 'CMDB 已装覆盖',
      key: 'installed',
      width: 145,
      render: (_: unknown, comp: OpsSoftwareComponent) => {
        const installedCount = (installedHostsByComp[comp.name] ?? []).length;
        return (
          <span className="tabular whitespace-nowrap">
            <span className="font-medium text-[var(--brand-primary)]">{installedCount} 台</span>
            <span className="text-[var(--text-tertiary)]"> / {hosts.length} 台</span>
          </span>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 130,
      render: (_: unknown, comp: OpsSoftwareComponent) => (
        <StatusBadge tone={comp.tone}>{comp.status}</StatusBadge>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, comp: OpsSoftwareComponent) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(comp.id);
              openInstallWizard(comp);
            }}
          >
            安装部署
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={(e) => {
              e.stopPropagation();
              setEditCompTarget({ ...comp });
            }}
          >
            编辑
          </Button>
          <Button
            type="text"
            size="mini"
            status="danger"
            icon={<IconDelete />}
            onClick={(e) => {
              e.stopPropagation();
              setDeleteCompTarget(comp);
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
        eyebrow="部署与分发 / 软件组件"
        title="虚拟机软件组件与安装目录"
        description="维护面向虚拟机与物理机的离线安装包、中间件组件（Nginx/Redis/MySQL/JDK）与业务进程制品；可按任意主机或 CMDB 标签分组灵活下发，不强依赖前置业务域流转"
        extra={
          <Space wrap>
            <Button icon={<IconMindMapping />} onClick={() => onView('template')}>
              编排任务模板
            </Button>
            <Button type="primary" icon={<IconPlus />} onClick={() => setCreateOpen(true)}>
              登记新软件包
            </Button>
          </Space>
        }
      />

      {workflowTargetIps.length > 0 ? (
        <Alert
          className="mb-4"
          type="info"
          content={
            <span>
              <span className="font-medium">
                已从上游（CMDB / 业务域分批）带入 {workflowTargetIps.length} 台待安装主机：
              </span>
              <span className="mono ml-2 text-caption">{workflowTargetIps.join(', ')}</span>
            </span>
          }
          action={
            <Space size={8}>
              <Button
                type="primary"
                size="small"
                icon={<IconThunderbolt />}
                onClick={() => openInstallWizard(softwareComponents[0], workflowTargetIps)}
              >
                一键给这批机器安装监控采集套件
              </Button>
              <Button size="small" onClick={() => setWorkflowTargetIps([])}>
                清除带入
              </Button>
            </Space>
          }
        />
      ) : null}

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

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title="组件规格与覆盖主机"
              extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
            >
              <div className="flex items-center gap-2 mb-1">
                <IconApps className="text-[var(--brand-primary)]" />
                <span className="font-medium mono">{active.name}</span>
              </div>
              <p className="text-body-sm text-[var(--text-secondary)] mt-0 mb-3 leading-relaxed">
                {active.description}
              </p>

              <dl className="kv-dl">
                <dt>组件分类</dt>
                <dd>{active.category}</dd>
                <dt>推荐版本</dt>
                <dd className="mono">{active.version}</dd>
                <dt>制品仓库</dt>
                <dd className="mono text-caption">{active.sourceRepo}</dd>
                <dt>兼容架构</dt>
                <dd>{active.arch}</dd>
                <dt>监听端口</dt>
                <dd className="mono">{active.defaultPort}</dd>
                <dt>健康探针</dt>
                <dd className="mono text-caption break-all">{active.healthCheck}</dd>
                <dt>CMDB 已安装</dt>
                <dd className="font-medium tabular text-[var(--brand-primary)]">
                  {(installedHostsByComp[active.name] ?? []).length} / {hosts.length} 台主机
                </dd>
              </dl>

              <div className="flex flex-col gap-2 mt-3">
                <Button
                  type="primary"
                  long
                  icon={<IconLaunch />}
                  onClick={() => openInstallWizard(active)}
                >
                  创建主机安装任务
                </Button>
                {active.isObservabilityAgent ? (
                  <Button
                    long
                    icon={<IconThunderbolt />}
                    onClick={() => onView('dataSources')}
                  >
                    查看采集数据源与覆盖矩阵
                  </Button>
                ) : null}
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <SearchToolbar
            keyword={query}
            keywordPlaceholder="搜索组件标识、组件名称或 Harbor/S3 制品源"
            onKeywordChange={setQuery}
            inlineFilters={
              <Select
                style={{ width: 200 }}
                value={catFilter}
                onChange={(val) => setCatFilter(val)}
                options={[
                  '全部类别',
                  '监控与可观测采集',
                  '基础运行时与中间件',
                  '业务应用制品',
                ].map((opt) => ({
                  label: opt,
                  value: opt,
                }))}
              />
            }
            hasActiveFilters={Boolean(query || catFilter !== '全部类别')}
            onClearAll={() => {
              setQuery('');
              setCatFilter('全部类别');
            }}
          />

          <Card className="page-panel">
            <AppTable<OpsSoftwareComponent>
              rowKey="id"
              data={filtered}
              columns={columns}
              scroll={{ x: 'max-content' }}
              pagination={false}
              emptyText="未找到匹配的软件组件"
              onRow={(record) => ({
                onClick: () => setSelectedId(record.id),
                className:
                  active?.id === record.id
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
            />
          </Card>
        </div>
      </PageSplitLayout>

      {/* Staged Component Rollout Wizard Modal */}
      <AppModal
        visible={Boolean(deployTargetComp)}
        size="lg"
        title={`创建主机组件安装任务 · ${deployTargetComp?.displayName ?? ''}`}
        onCancel={() => setDeployTargetComp(null)}
        footer={
          <Space>
            <Button onClick={() => setDeployTargetComp(null)}>取消</Button>
            <Button
              type="primary"
              icon={<IconCheckCircle />}
              disabled={chosenIps.length === 0}
              onClick={handleLaunchComponentDeploy}
            >
              启动安装部署并进入执行台 ({chosenIps.length} 台主机)
            </Button>
          </Space>
        }
      >
        {deployTargetComp ? (
          <div className="flex flex-col gap-3">
            <div className="text-caption text-[var(--text-secondary)]">
              通过 CMDB 只读契约选择目标虚拟机（支持按标签或业务域过滤），指定 SSH 托管凭据下发执行
            </div>
            <Form layout="vertical">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-x-3">
                <Form.Item label="目标安装版本">
                  <Select
                    value={deployVersion}
                    onChange={setDeployVersion}
                    options={deployTargetComp.availableVersions.map((v) => ({
                      label: v,
                      value: v,
                    }))}
                  />
                </Form.Item>
                <Form.Item label="目标业务域">
                  <Select
                    value={deployDomain}
                    onChange={setDeployDomain}
                    options={['订单中心', '会员中心', '商品中心'].map((d) => ({
                      label: d,
                      value: d,
                    }))}
                  />
                </Form.Item>
                <Form.Item label="目标环境">
                  <Select
                    value={deployEnv}
                    onChange={setDeployEnv}
                    options={[
                      '生产环境 (prod)',
                      '预发环境 (staging)',
                      '测试环境 (test)',
                    ].map((e) => ({ label: e, value: e }))}
                  />
                </Form.Item>
                <Form.Item label="执行托管凭据">
                  <Select
                    value={deployCred}
                    onChange={setDeployCred}
                    options={credentials.map((c) => ({
                      label: `${c.name} (${c.username})`,
                      value: c.name,
                    }))}
                  />
                </Form.Item>
              </div>

              <Form.Item label="主机执行与滚动策略">
                <Select
                  value={deployStrategy}
                  onChange={setDeployStrategy}
                  options={[
                    {
                      label: '单节点滚动下发（1 台/批 · 健康探针通过后继续，失败自动阻断）',
                      value: '单节点滚动下发 (1 台/批 · 探针通过后继续)',
                    },
                    {
                      label: '单机先行验证（仅先下发首台主机验证）',
                      value: '单机先行验证 (仅先下发首台主机观察)',
                    },
                    {
                      label: '全量并发快速安装（适合基础组件批量初始化）',
                      value: '全量并发快速安装 (适合基础组件批量初始化)',
                    },
                  ]}
                />
              </Form.Item>
            </Form>

            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                <span className="font-medium text-body-sm">
                  选择目标 CMDB 虚拟机（已选 {chosenIps.length} 台）
                </span>
                <Space size={6} wrap>
                  <Button
                    size="small"
                    onClick={() => setChosenIps(hosts.map((h) => h.ip))}
                  >
                    全选主机 ({hosts.length})
                  </Button>
                  <Button
                    size="small"
                    onClick={() =>
                      setChosenIps(
                        hosts
                          .filter((h) => h.labels?.os_family === 'rocky-9')
                          .map((h) => h.ip),
                      )
                    }
                  >
                    标签筛选: rocky-9
                  </Button>
                  <Button
                    size="small"
                    onClick={() => selectByBatchScope('domainAll')}
                  >
                    业务域: {deployDomain}
                  </Button>
                </Space>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[240px] overflow-y-auto p-1">
                {hosts.map((h) => {
                  const checked = chosenIps.includes(h.ip);
                  const alreadyInstalled = (h.installedComponents ?? []).includes(
                    deployTargetComp.name,
                  );
                  return (
                    <div
                      key={h.ip}
                      onClick={() =>
                        setChosenIps((prev) =>
                          prev.includes(h.ip)
                            ? prev.filter((x) => x !== h.ip)
                            : [...prev, h.ip],
                        )
                      }
                      className={`p-2.5 rounded-[var(--radius-lg)] border flex items-center gap-2.5 cursor-pointer select-none ${
                        checked
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-muted)]'
                          : 'border-[var(--panel-border)] bg-[var(--panel-bg)]'
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() =>
                          setChosenIps((prev) =>
                            prev.includes(h.ip)
                              ? prev.filter((x) => x !== h.ip)
                              : [...prev, h.ip],
                          )
                        }
                      />
                      <IconDesktop className="text-[var(--brand-primary)] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium text-body-sm mono truncate">
                            {h.name}
                          </span>
                          <Tag size="small" color={alreadyInstalled ? 'arcoblue' : 'gray'}>
                            {alreadyInstalled ? '已装可升级' : '待新装'}
                          </Tag>
                        </div>
                        <span className="block text-caption mono text-[var(--text-tertiary)] truncate">
                          {h.ip} · {h.os} · {h.domain}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </AppModal>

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

      <AppModal
        visible={deleteCompTarget !== null}
        size="sm"
        title="确认删除软件组件"
        onCancel={() => setDeleteCompTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setDeleteCompTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteCompTarget) return;
                removeSoftwareComponent(deleteCompTarget.id);
                onToast('已删除软件组件', `${deleteCompTarget.displayName} 已从组件库移除`);
                setDeleteCompTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteCompTarget ? (
            <p className="m-0 font-medium text-[var(--text-primary)]">
              即将从组件目录移除「{deleteCompTarget.displayName}」
            </p>
          ) : null}
          <p className="m-0 text-[var(--text-secondary)]">
            删除软件组件目录项仅下架新部署任务入口，不影响已在宿主机上安装运行的既有进程。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default ComponentCatalogPage;
