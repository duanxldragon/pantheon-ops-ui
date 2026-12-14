import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Menu,
  Radio,
  Select,
  Space,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconDelete,
  IconDownload,
  IconEdit,
  IconMore,
  IconUpload,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageEmpty,
  SearchToolbar,
} from '@pantheon/base-ui';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

interface BizDomainRecord {
  name: string;
  desc: string;
  owner: string;
  res: number;
  svc: number;
  risk: number;
  health: string;
  note: string;
}

interface CapacityCompareRow {
  metric: string;
  testVal: string;
  prodVal: string;
  prodWarn?: boolean;
  conclusion: string;
  tone: 'ok' | 'warn';
}

const domainCols = ['业务域', '职责', '负责人', '资源数', '服务数', '健康度'];

const CAPACITY_ROWS: CapacityCompareRow[] = [
  {
    metric: '运行实例数',
    testVal: '5 实例',
    prodVal: '3 实例',
    prodWarn: true,
    conclusion: '建议 ≥ 4',
    tone: 'warn',
  },
  {
    metric: '单实例 CPU 配额',
    testVal: '2000m',
    prodVal: '2000m',
    conclusion: '一致',
    tone: 'ok',
  },
  {
    metric: '峰值内存利用率',
    testVal: '54%',
    prodVal: '79%',
    conclusion: '余量偏紧',
    tone: 'warn',
  },
];

const BizScopeList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    setActiveBizDomain,
  } = useOpsWorkflow();

  const [domainList, setDomainList] = useState<BizDomainRecord[]>([
    { name: '订单中心', desc: '核心交易域', owner: '王晨', res: 4, svc: 4, risk: 0, health: '启用', note: '责任边界与数据范围正常生效' },
    { name: '会员中心', desc: '用户与权益', owner: '李明', res: 1, svc: 2, risk: 0, health: '启用', note: '责任边界与数据范围正常生效' },
    { name: '商品中心', desc: '商品与库存', owner: '王晨', res: 3, svc: 3, risk: 0, health: '启用', note: '责任边界与数据范围正常生效' },
    { name: '履约中心', desc: '物流与履约', owner: '李明', res: 2, svc: 2, risk: 0, health: '启用', note: '责任边界与数据范围正常生效' },
  ]);

  const liveDomainMetrics = useMemo(() => {
    const map: Record<string, { hostIps: string[]; batch1: number; batch2: number; monitored: number; svcs: number }> = {};
    hosts.forEach((h) => {
      if (!map[h.domain]) {
        map[h.domain] = { hostIps: [], batch1: 0, batch2: 0, monitored: 0, svcs: 0 };
      }
      map[h.domain].hostIps.push(h.ip);
      if ((h.batchGroup ?? '').includes('2')) map[h.domain].batch2 += 1;
      else map[h.domain].batch1 += 1;
      if (h.monitoringStatus === '采集中') map[h.domain].monitored += 1;
    });
    serviceInstances.forEach((s) => {
      if (!map[s.domain]) {
        map[s.domain] = { hostIps: [], batch1: 0, batch2: 0, monitored: 0, svcs: 0 };
      }
      map[s.domain].svcs += 1;
    });
    return map;
  }, [hosts, serviceInstances]);

  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [ownerFilter, setOwnerFilter] = useState('全部');

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const [editDomain, setEditDomain] = useState<BizDomainRecord | null>(null);
  const [deleteDomain, setDeleteDomain] = useState<BizDomainRecord | null>(null);

  const domains = domainList.filter((d) => {
    const matchQ = !query.trim() || d.name.includes(query.trim()) || d.desc.includes(query.trim());
    const matchO = ownerFilter === '全部' || d.owner === ownerFilter;
    return matchQ && matchO;
  });

  const toExportRows = (list: BizDomainRecord[]) =>
    list.map((d) => [d.name, d.desc, d.owner, String(d.res), String(d.svc), d.health]);

  const handleImport = (rows: string[][], mode: 'append' | 'upsert') => {
    const imported: BizDomainRecord[] = rows.map((r) => ({
      name: r[0],
      desc: r[1] || '业务子域',
      owner: r[2] || '王晨',
      res: Number(r[3]) || 8,
      svc: Number(r[4]) || 2,
      risk: 0,
      health: r[5] || '100%',
      note: '批量导入业务域，环境基线已就绪',
    }));
    setDomainList((prev) => {
      if (mode === 'upsert') {
        const next = [...prev];
        imported.forEach((d) => {
          const idx = next.findIndex((x) => x.name === d.name);
          if (idx >= 0) next[idx] = d;
          else next.push(d);
        });
        return next;
      }
      return [...prev, ...imported];
    });
    setImportOpen(false);
    onToast(`已导入 ${imported.length} 个业务域`, '业务域全景已更新');
  };

  const renderDomainMoreMenu = (d: BizDomainRecord) => (
    <Menu
      onClickMenuItem={(key, e) => {
        e.stopPropagation();
        if (key === 'ownership') {
          onView('ownership');
        } else if (key === 'environments') {
          onView('environments');
        } else if (key === 'delete') {
          setDeleteDomain(d);
        }
      }}
    >
      <Menu.Item key="ownership">资源绑定</Menu.Item>
      <Menu.Item key="environments">环境管理</Menu.Item>
      <Menu.Item key="delete">
        <span className="text-[var(--color-error)]">删除业务域</span>
      </Menu.Item>
    </Menu>
  );

  const listColumns: ColumnProps<BizDomainRecord>[] = [
    {
      title: '业务域',
      dataIndex: 'name',
      width: 160,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate font-medium text-[var(--text-primary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '职责',
      dataIndex: 'desc',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate text-[var(--text-secondary)]">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '负责人',
      dataIndex: 'owner',
      width: 120,
      ellipsis: true,
    },
    {
      title: '资源数',
      dataIndex: 'res',
      width: 100,
      render: (_: unknown, d) => (
        <span className="tabular">{liveDomainMetrics[d.name]?.hostIps.length ?? d.res}</span>
      ),
    },
    {
      title: '服务数',
      dataIndex: 'svc',
      width: 100,
      render: (_: unknown, d) => (
        <span className="tabular">{liveDomainMetrics[d.name]?.svcs || d.svc}</span>
      ),
    },
    {
      title: '健康度',
      dataIndex: 'health',
      width: 108,
      render: (val: string) => <span className="tabular whitespace-nowrap">{val}</span>,
    },
    {
      title: '状态',
      dataIndex: 'risk',
      width: 108,
      render: (_: unknown, d) => (
        <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
          {d.risk > 0 ? `${d.risk} 风险` : '健康'}
        </StatusBadge>
      ),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      width: 196,
      fixed: 'right',
      render: (_: unknown, d) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setActiveBizDomain(d.name);
              onView('bizscopeDetail');
            }}
          >
            详情
          </Button>
          <Button
            type="text"
            size="mini"
            icon={<IconEdit />}
            onClick={(e) => {
              e.stopPropagation();
              setEditDomain({ ...d });
            }}
          >
            编辑
          </Button>
          <Dropdown trigger="click" position="br" droplist={renderDomainMoreMenu(d)}>
            <Button
              type="text"
              size="mini"
              icon={<IconMore />}
              onClick={(e) => e.stopPropagation()}
            >
              更多
            </Button>
          </Dropdown>
        </Space>
      ),
    },
  ];

  const capacityColumns: ColumnProps<CapacityCompareRow>[] = [
    { title: '指标', dataIndex: 'metric', width: 160 },
    {
      title: 'test 环境',
      dataIndex: 'testVal',
      width: 120,
      render: (val: string) => <span className="tabular">{val}</span>,
    },
    {
      title: 'prod 环境',
      dataIndex: 'prodVal',
      width: 120,
      render: (val: string, row) => (
        <span
          className={`tabular ${
            row.prodWarn ? 'font-medium text-[var(--color-warning)]' : ''
          }`}
        >
          {val}
        </span>
      ),
    },
    {
      title: '评估结论',
      dataIndex: 'conclusion',
      width: 132,
      render: (val: string, row) => <StatusBadge tone={row.tone}>{val}</StatusBadge>,
    },
  ];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 业务域台账"
        title="业务域与责任边界"
        description="维护组织业务域编码、负责人与环境定义；通过松耦合资源引用按需关联 CMDB 主机，作为权限范围与审计信任边界"
        action="创建业务域"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '业务域')}
      />

      <SearchToolbar
        keyword={query}
        keywordPlaceholder="搜索业务域名称或职责"
        onKeywordChange={setQuery}
        inlineFilters={
          <>
            <Radio.Group
              type="button"
              value={viewMode}
              onChange={(val) => setViewMode(val as 'grid' | 'list')}
              options={[
                { label: '全景视图', value: 'grid' },
                { label: '列表视图', value: 'list' },
              ]}
            />
            <Select
              style={{ width: 160 }}
              aria-label="筛选负责人"
              value={ownerFilter}
              onChange={setOwnerFilter}
              options={[
                { label: '负责人：全部', value: '全部' },
                { label: '负责人：王晨', value: '王晨' },
                { label: '负责人：李明', value: '李明' },
              ]}
            />
          </>
        }
        hasActiveFilters={Boolean(query.trim() || ownerFilter !== '全部')}
        onClearAll={() => {
          setQuery('');
          setOwnerFilter('全部');
        }}
        extra={
          <Space size={8}>
            <Button size="small" icon={<IconUpload />} onClick={() => setImportOpen(true)}>
              导入
            </Button>
            <Button size="small" icon={<IconDownload />} onClick={() => setExportOpen(true)}>
              导出
            </Button>
          </Space>
        }
      />

      {viewMode === 'grid' ? (
        domains.length === 0 ? (
          <Card className="page-panel my-4">
            <PageEmpty description="暂无匹配的业务域" />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
            {domains.map((d) => (
              <Card key={d.name} className="page-panel">
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-9 h-9 rounded-[var(--radius-lg)] bg-[var(--brand-primary-muted)] text-[var(--brand-primary)] font-semibold grid place-items-center shrink-0">
                    {d.name[0]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div
                      role="button"
                      tabIndex={0}
                      className="text-body-lg font-semibold text-[var(--text-primary)] hover:text-[var(--brand-primary)] hover:underline cursor-pointer truncate"
                      onClick={() => {
                        setActiveBizDomain(d.name);
                        onView('bizscopeDetail');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveBizDomain(d.name);
                          onView('bizscopeDetail');
                        }
                      }}
                    >
                      {d.name}
                    </div>
                    <p className="text-caption text-[var(--text-secondary)] m-0 truncate">
                      {d.desc} · 负责人 {d.owner}
                    </p>
                  </div>
                  <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
                    {d.risk > 0 ? `${d.risk} 风险` : '健康'}
                  </StatusBadge>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-[var(--radius-lg)] bg-[var(--panel-muted)] border border-[var(--panel-border)] mb-3 tabular">
                  <div>
                    <strong className="block text-body-lg font-semibold text-[var(--text-primary)]">
                      {liveDomainMetrics[d.name]?.hostIps.length ?? d.res}
                    </strong>
                    <span className="text-caption text-[var(--text-secondary)]">
                      已关联主机 (引用)
                    </span>
                  </div>
                  <div>
                    <strong className="block text-body-lg font-semibold text-[var(--text-primary)]">
                      {liveDomainMetrics[d.name]?.svcs || d.svc}
                    </strong>
                    <span className="text-caption text-[var(--text-secondary)]">
                      关联主机实例
                    </span>
                  </div>
                  <div>
                    <strong className="block text-body font-semibold mono text-[var(--text-primary)]">
                      dev / test / prod
                    </strong>
                    <span className="text-caption text-[var(--text-secondary)]">启用环境</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-[var(--panel-border)]">
                  <span className="text-caption text-[var(--text-secondary)]">{d.note}</span>
                  <Space size={4}>
                    <Button
                      type="text"
                      size="mini"
                      onClick={() => {
                        setActiveBizDomain(d.name);
                        onView('bizscopeDetail');
                      }}
                    >
                      详情
                    </Button>
                    <Button
                      type="text"
                      size="mini"
                      icon={<IconEdit />}
                      onClick={() => setEditDomain({ ...d })}
                    >
                      编辑
                    </Button>
                    <Dropdown trigger="click" position="br" droplist={renderDomainMoreMenu(d)}>
                      <Button type="text" size="mini" icon={<IconMore />}>
                        更多
                      </Button>
                    </Dropdown>
                  </Space>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card className="page-panel my-4">
          <AppTable<BizDomainRecord>
            rowKey="name"
            columns={listColumns}
            data={domains}
            emptyText="暂无匹配的业务域"
            scroll={{ x: 'max-content' }}
            pagination={false}
            onRow={(d) => ({
              onClick: () => {
                setActiveBizDomain(d.name);
                onView('bizscopeDetail');
              },
              style: { cursor: 'pointer' },
            })}
          />
        </Card>
      )}

      <Card
        className="page-panel"
        title={
          <div>
            <div className="text-body font-medium text-[var(--text-primary)]">环境漂移检测</div>
            <div className="text-caption font-normal text-[var(--text-tertiary)]">
              发现环境之间的版本、配置和资源差异
            </div>
          </div>
        }
        extra={
          <Button size="small" onClick={() => setDiffModalOpen(true)}>
            查看全量差异
          </Button>
        }
      >
        <div className="divide-y divide-[var(--panel-border)]">
          <div className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 flex-wrap text-body-sm">
            <div>
              <strong className="font-medium mr-3">订单中心</strong>
              <span className="mono text-[var(--text-secondary)]">
                staging (v2.8.0) → prod (v2.7.1)
              </span>
              <span className="ml-3 text-[var(--text-secondary)]">
                版本落后 · 配置项差异 3
              </span>
            </div>
            <Button size="small" onClick={() => setDiffModalOpen(true)}>
              对比差异
            </Button>
          </div>
          <div className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4 flex-wrap text-body-sm">
            <div>
              <strong className="font-medium mr-3">履约中心</strong>
              <span className="tabular text-[var(--text-secondary)]">
                test (5 实例) → prod (3 实例)
              </span>
              <span className="ml-3 text-[var(--text-secondary)]">
                容量差异 · 生产副本低于测试
              </span>
            </div>
            <Button size="small" onClick={() => setCapacityModalOpen(true)}>
              查看容量
            </Button>
          </div>
        </div>
      </Card>

      <DataImportModal
        visible={importOpen}
        title="业务域清单"
        columns={domainCols}
        sampleRows={[
          ['风控中心', '反欺诈与风控决策', '王晨', '14', '3', '100%'],
          ['营销中心', '优惠券与活动域', '李明', '18', '5', '98%'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={handleImport}
      />

      <DataExportModal
        visible={exportOpen}
        title="业务域清单"
        columns={domainCols}
        filteredRows={toExportRows(domains)}
        allRows={toExportRows(domainList)}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, '业务域全景')}
      />

      <ResourceFormModal
        visible={createOpen}
        title="创建业务域"
        subtitle="定义新的业务边界、责任人与初始环境链路"
        submitLabel="创建业务域"
        fields={[
          { name: 'name', label: '业务域名称', required: true, placeholder: '例如：结算中心' },
          { name: 'desc', label: '职责定位', required: true, placeholder: '例如：清结算与对账平台' },
          { name: 'owner', label: '负责人', type: 'select', options: ['王晨', '李明', 'Administrator'], required: true },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          setDomainList((prev) => [
            ...prev,
            {
              name: vals.name.trim(),
              desc: vals.desc.trim(),
              owner: vals.owner,
              res: 4,
              svc: 1,
              risk: 0,
              health: '100%',
              note: '新建业务域，环境链路已初始化',
            },
          ]);
          setCreateOpen(false);
          onToast(`已创建业务域「${vals.name}」`, `负责人：${vals.owner}`);
        }}
      />

      <AppModal
        visible={diffModalOpen}
        size="lg"
        title="环境漂移对比 · 订单中心"
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDiffModalOpen(false)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setDiffModalOpen(false);
                onView('execution');
              }}
            >
              前往部署中心晋级
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          <div className="text-caption text-[var(--text-secondary)]">
            staging (<span className="mono">v2.8.0</span>) vs prod (
            <span className="mono">v2.7.1</span>) 配置与镜像差异
          </div>
          <div className="diff-viewer">
            <div className="diff-line ctx"><span></span><span># 订单中心 order-api 环境配置基线比对</span></div>
            <div className="diff-line del"><span>-</span><span>image: registry.pantheon.io/order/order-api:v2.7.1 (prod)</span></div>
            <div className="diff-line add"><span>+</span><span>image: registry.pantheon.io/order/order-api:v2.8.0 (staging)</span></div>
            <div className="diff-line del"><span>-</span><span>DATASOURCE_MAX_POOL_SIZE: "50"</span></div>
            <div className="diff-line add"><span>+</span><span>DATASOURCE_MAX_POOL_SIZE: "80"</span></div>
            <div className="diff-line del"><span>-</span><span>PAYMENT_TIMEOUT_MS: "3000"</span></div>
            <div className="diff-line add"><span>+</span><span>PAYMENT_TIMEOUT_MS: "5000"</span></div>
            <div className="diff-line ctx"><span></span><span>TRACE_SAMPLING_RATE: "0.25"</span></div>
          </div>
        </div>
      </AppModal>

      <AppModal
        visible={capacityModalOpen}
        size="md"
        title="容量比对 · 履约中心"
        onCancel={() => setCapacityModalOpen(false)}
        footer={
          <Space size={8}>
            <Button onClick={() => setCapacityModalOpen(false)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setDomainList((prev) =>
                  prev.map((d) =>
                    d.name === '履约中心'
                      ? { ...d, risk: 0, health: '99%', note: '生产最小副本已校准至 4 实例' }
                      : d,
                  ),
                );
                setCapacityModalOpen(false);
                onToast('已生成履约中心扩容基线', 'prod 最小副本数已调整为 4');
              }}
            >
              将 prod 最小副本校准至 4
            </Button>
          </Space>
        }
      >
        <AppTable<CapacityCompareRow>
          rowKey="metric"
          columns={capacityColumns}
          data={CAPACITY_ROWS}
          pagination={false}
        />
      </AppModal>

      <ResourceFormModal
        visible={editDomain !== null}
        title={`编辑业务域 · ${editDomain?.name ?? ''}`}
        subtitle="修改业务域职责说明、责任人或启停状态"
        submitLabel="保存修改"
        fields={[
          { name: 'desc', label: '职责定位', required: true, defaultValue: editDomain?.desc ?? '' },
          {
            name: 'owner',
            label: '负责人',
            type: 'select',
            options: ['王晨', '李明', 'Administrator'],
            defaultValue: editDomain?.owner ?? '王晨',
            required: true,
          },
          {
            name: 'health',
            label: '业务域状态',
            type: 'select',
            options: ['启用', '只读冻结'],
            defaultValue: editDomain?.health ?? '启用',
            required: true,
          },
        ]}
        onCancel={() => setEditDomain(null)}
        onSubmit={(vals) => {
          if (!editDomain) return;
          setDomainList((prev) =>
            prev.map((item) =>
              item.name === editDomain.name
                ? {
                    ...item,
                    desc: vals.desc.trim() || item.desc,
                    owner: vals.owner,
                    health: vals.health,
                  }
                : item,
            ),
          );
          onToast(`已更新业务域「${editDomain.name}」`, `负责人：${vals.owner} · 状态：${vals.health}`);
          setEditDomain(null);
        }}
      />

      <AppModal
        visible={deleteDomain !== null}
        size="sm"
        title="确认删除业务域"
        onCancel={() => setDeleteDomain(null)}
        footer={
          <Space size={8}>
            <Button onClick={() => setDeleteDomain(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              icon={<IconDelete />}
              onClick={() => {
                if (!deleteDomain) return;
                setDomainList((prev) => prev.filter((item) => item.name !== deleteDomain.name));
                onToast('已删除业务域', `业务域「${deleteDomain.name}」已移除，关联主机自动回退至未关联状态`);
                setDeleteDomain(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteDomain ? (
            <p className="text-body font-medium text-[var(--text-primary)] m-0">
              即将移除业务域「{deleteDomain.name}」
            </p>
          ) : null}
          <p className="text-body-sm text-[var(--text-secondary)] m-0">
            业务域与 CMDB 资产为松耦合关系，删除该业务域不会删除底层主机，仅解除主机归属标签。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default BizScopeList;
