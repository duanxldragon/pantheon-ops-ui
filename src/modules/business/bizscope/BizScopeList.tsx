import React, { useMemo, useState } from 'react';
import { Activity, Download, Layers, Package, Search, Upload } from 'lucide-react';
import { AppModal, AppTable, PageContainer } from '../../../components';
import type { View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  DataExportModal,
  DataImportModal,
  ResourceFormModal,
  StatusBadge,
  useOpsWorkflow,
} from '../shared';

const domainCols = ['业务域', '职责', '负责人', '资源数', '服务数', '健康度'];

const BizScopeList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const {
    hosts,
    serviceInstances,
    setActiveBizDomain,
    setWorkflowTargetIps,
    setObservabilityFocus,
  } = useOpsWorkflow();

  const [domainList, setDomainList] = useState([
    { name: '订单中心', desc: '核心交易域', owner: '王晨', res: 28, svc: 6, risk: 1, health: '95%', note: '生产分 2 批滚动 · 支持按批次部署组件' },
    { name: '会员中心', desc: '用户与权益', owner: '李明', res: 16, svc: 4, risk: 0, health: '100%', note: '环境版本一致' },
    { name: '商品中心', desc: '商品与库存', owner: '王晨', res: 21, svc: 5, risk: 0, health: '99%', note: '环境版本一致' },
    { name: '履约中心', desc: '物流与履约', owner: '李明', res: 19, svc: 4, risk: 1, health: '93%', note: '生产副本容量低于测试环境' },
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

  const domains = domainList.filter((d) => {
    const matchQ = !query.trim() || d.name.includes(query.trim()) || d.desc.includes(query.trim());
    const matchO = ownerFilter === '全部' || d.owner === ownerFilter;
    return matchQ && matchO;
  });

  const toExportRows = (list: typeof domainList) =>
    list.map((d) => [d.name, d.desc, d.owner, String(d.res), String(d.svc), d.health]);

  const handleImport = (rows: string[][], mode: 'append' | 'upsert') => {
    const imported = rows.map((r) => ({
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

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="业务域 / 总览"
        title="业务域与环境全景"
        description="从业务边界查看服务、资源、环境差异和交付状态"
        action="创建业务域"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '业务域')}
      />

      <div className="panel mb-4">
        <div className="search-toolbar border-b-0">
          <label className="search-input-wrap">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索业务域名称或职责"
            />
          </label>
          <div className="segmented">
            <button
              type="button"
              className={viewMode === 'grid' ? 'on-blue' : ''}
              onClick={() => setViewMode('grid')}
            >
              全景视图
            </button>
            <button
              type="button"
              className={viewMode === 'list' ? 'on-blue' : ''}
              onClick={() => setViewMode('list')}
            >
              列表视图
            </button>
          </div>
          <select
            className="filter-select"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="筛选负责人"
          >
            <option value="全部">负责人：全部</option>
            <option value="王晨">负责人：王晨</option>
            <option value="李明">负责人：李明</option>
          </select>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>
              <Upload size={13} />
              <span>导入</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setExportOpen(true)}>
              <Download size={13} />
              <span>导出</span>
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {domains.map((d, i) => (
            <section
              key={d.name}
              className={`panel p-4 ${d.risk > 0 && i === 0 ? 'border-[#fecdca]' : ''}`}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="record-badge-icon font-bold">{d.name[0]}</span>
                <div className="flex-1">
                  <button
                    type="button"
                    className="text-[15px] font-bold m-0 text-left text-[var(--text-primary)] hover:text-[var(--primary)] hover:underline"
                    onClick={() => {
                      setActiveBizDomain(d.name);
                      onView('bizscopeDetail');
                    }}
                  >
                    {d.name}
                  </button>
                  <p className="text-[12px] text-[#667085] m-0">
                    {d.desc} · 负责人 {d.owner}
                  </p>
                </div>
                <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
                  {d.risk > 0 ? `${d.risk} 风险` : '健康'}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-4 gap-2 p-3 rounded-lg bg-[#f8fafc] border border-[#edf1f6] mb-3 tabular">
                <div>
                  <strong className="block text-[16px]">
                    {liveDomainMetrics[d.name]?.hostIps.length ?? d.res}
                  </strong>
                  <small className="text-[12px] text-[#667085]">
                    受管主机 ({liveDomainMetrics[d.name]?.batch1 ?? 0}灰/{liveDomainMetrics[d.name]?.batch2 ?? 0}主)
                  </small>
                </div>
                <div>
                  <strong className="block text-[16px]">
                    {liveDomainMetrics[d.name]?.svcs || d.svc}
                  </strong>
                  <small className="text-[12px] text-[#667085]">运行实例</small>
                </div>
                <div>
                  <strong className="block text-[16px]">
                    {liveDomainMetrics[d.name]?.monitored ?? 0} / {liveDomainMetrics[d.name]?.hostIps.length ?? 0}
                  </strong>
                  <small className="text-[12px] text-[#667085]">监控采集覆盖</small>
                </div>
                <div>
                  <strong className="block text-[16px]">{d.health}</strong>
                  <small className="text-[12px] text-[#667085]">SLO 健康</small>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#edf1f6]">
                <span className="text-[12px] text-[#475467]">{d.note}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setActiveBizDomain(d.name);
                      onView('bizscopeDetail');
                    }}
                  >
                    <span>域详情</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onView('ownership')}
                  >
                    <Layers size={12} />
                    <span>分批划入主机</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const ips = liveDomainMetrics[d.name]?.hostIps ?? [];
                      if (ips.length > 0) setWorkflowTargetIps(ips);
                      onView('components');
                    }}
                  >
                    <Package size={12} />
                    <span>部署组件</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const ips = liveDomainMetrics[d.name]?.hostIps ?? [];
                      setObservabilityFocus((prev) => ({
                        ...prev,
                        domain: d.name,
                        hostIp: ips[0] || prev.hostIp,
                      }));
                      onView('observability');
                    }}
                  >
                    <Activity size={12} />
                    <span>域监控 ›</span>
                  </button>
                </div>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="panel mb-4">
          <AppTable>
            <thead>
              <tr>
                <th>业务域</th>
                <th>职责</th>
                <th>负责人</th>
                <th>资源数</th>
                <th>服务数</th>
                <th>健康度</th>
                <th>状态</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr
                  key={d.name}
                  onClick={() => {
                    setActiveBizDomain(d.name);
                    onView('bizscopeDetail');
                  }}
                >
                  <td className="font-semibold text-[#151e2e]">{d.name}</td>
                  <td>{d.desc}</td>
                  <td>{d.owner}</td>
                  <td className="tabular">{d.res}</td>
                  <td className="tabular">{d.svc}</td>
                  <td className="tabular">{d.health}</td>
                  <td>
                    <StatusBadge tone={d.risk > 0 ? 'warn' : 'ok'}>
                      {d.risk > 0 ? `${d.risk} 风险` : '健康'}
                    </StatusBadge>
                  </td>
                  <td className="text-right">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onView('environments');
                        }}
                      >
                        环境管理
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDiffModalOpen(true);
                        }}
                      >
                        差异
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </div>
      )}

      <section className="panel">
        <div className="card-head">
          <div className="card-head-title">
            <strong>环境漂移检测</strong>
            <small>发现环境之间的版本、配置和资源差异</small>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setDiffModalOpen(true)}>
            查看全量差异
          </button>
        </div>
        <div className="divide-y divide-[#edf1f6]">
          <div className="p-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
            <div>
              <strong className="mr-3">订单中心</strong>
              <span className="mono text-[#475467]">staging (v2.8.0) → prod (v2.7.1)</span>
              <span className="ml-3 text-[#667085]">版本落后 · 配置项差异 3</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setDiffModalOpen(true)}
            >
              对比差异
            </button>
          </div>
          <div className="p-4 flex items-center justify-between gap-4 flex-wrap text-[13px]">
            <div>
              <strong className="mr-3">履约中心</strong>
              <span className="mono text-[#475467]">test (5 实例) → prod (3 实例)</span>
              <span className="ml-3 text-[#667085]">容量差异 · 生产副本低于测试</span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setCapacityModalOpen(true)}
            >
              查看容量
            </button>
          </div>
        </div>
      </section>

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
        subtitle="staging (v2.8.0) vs prod (v2.7.1) 配置与镜像差异"
        onCancel={() => setDiffModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDiffModalOpen(false)}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setDiffModalOpen(false);
                onView('execution');
              }}
            >
              前往部署中心晋级
            </button>
          </>
        }
      >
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
      </AppModal>

      <AppModal
        visible={capacityModalOpen}
        size="md"
        title="容量比对 · 履约中心"
        subtitle="对比 test 与 prod 副本容量与资源水位"
        onCancel={() => setCapacityModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setCapacityModalOpen(false)}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary"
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
            </button>
          </>
        }
      >
        <AppTable>
          <thead>
            <tr>
              <th>指标</th>
              <th>test 环境</th>
              <th>prod 环境</th>
              <th>评估结论</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>运行实例数</td>
              <td className="tabular">5 实例</td>
              <td className="tabular font-semibold text-[#b54708]">3 实例</td>
              <td><StatusBadge tone="warn">建议 ≥ 4</StatusBadge></td>
            </tr>
            <tr>
              <td>单实例 CPU 配额</td>
              <td className="tabular">2000m</td>
              <td className="tabular">2000m</td>
              <td><StatusBadge tone="ok">一致</StatusBadge></td>
            </tr>
            <tr>
              <td>峰值内存利用率</td>
              <td className="tabular">54%</td>
              <td className="tabular">79%</td>
              <td><StatusBadge tone="warn">余量偏紧</StatusBadge></td>
            </tr>
          </tbody>
        </AppTable>
      </AppModal>
    </PageContainer>
  );
};

export default BizScopeList;
