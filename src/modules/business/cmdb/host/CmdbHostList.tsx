import React, { useMemo, useState } from 'react';
import { AlertTriangle, MoreHorizontal, Plus, Server } from 'lucide-react';
import {
  AppPagination,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../../shared';

const CmdbHostList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const hosts = [
    { name: 'ops-prod-01', ip: '10.24.6.21', env: '生产环境', domain: '订单中心', status: '在线', tone: 'ok', rel: '12 个关联', os: 'Ubuntu 24.04 LTS', seen: '1 分钟前', owner: '基础架构组', alert: '' },
    { name: 'ops-prod-02', ip: '10.24.6.22', env: '生产环境', domain: '订单中心', status: '异常', tone: 'danger', rel: '8 个关联', os: 'Ubuntu 24.04 LTS', seen: '8 分钟前', owner: '基础架构组', alert: 'SSH 连接超时：连续 3 次采集失败，可能影响部署和文件分发。' },
    { name: 'mysql-order-01', ip: '10.24.8.10', env: '生产环境', domain: '订单中心', status: '在线', tone: 'ok', rel: '5 个关联', os: 'Debian 12', seen: '30 秒前', owner: 'DBA 团队', alert: '' },
    { name: 'k3s-worker-03', ip: '10.24.3.33', env: '生产环境', domain: '基础设施', status: '在线', tone: 'ok', rel: '24 个关联', os: 'Ubuntu 24.04 LTS', seen: '12 秒前', owner: '容器平台组', alert: '' },
    { name: 'qa-runner-02', ip: '10.25.2.18', env: '测试环境', domain: '研发效能', status: '维护中', tone: 'warn', rel: '3 个关联', os: 'Rocky Linux 9', seen: '5 分钟前', owner: '效能工程组', alert: '' },
  ];

  const [assetType, setAssetType] = useState('主机');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedName, setSelectedName] = useState('ops-prod-02');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hosts.filter((h) => {
      const matchQ =
        !q ||
        h.name.toLowerCase().includes(q) ||
        h.ip.includes(q) ||
        h.domain.includes(q);
      const matchS = statusFilter === '全部' || h.status === statusFilter;
      return matchQ && matchS;
    });
  }, [query, statusFilter]);

  const active = filtered.find((h) => h.name === selectedName) ?? filtered[0] ?? hosts[1];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产"
        title="基础资源与关系"
        description="统一查看资产状态、业务归属、运行组件和变更影响"
        action="接入资产"
        onAction={() => onToast('已打开资产接入向导', '支持 SSH 探针、Agent 注册或云平台同步')}
        onSecondaryAction={(msg) => onToast(msg, '主机资产')}
      />

      <MetricCardGrid
        items={[
          { label: '主机总数', value: '248', note: '在线 236' },
          { label: '待认领资产', value: '7', note: '最近发现 3 台', tone: 'warn' },
          { label: '采集异常', value: '4', note: '连接或凭据异常', tone: 'danger' },
          { label: '本周变更', value: '86', note: '涉及 31 台主机' },
        ]}
      />

      <PageSplitLayout
        variant="3-cmdb"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">
              <span>资产视图</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onToast('新建自定义资产视图', '可按标签规则保存动态列表')}
                aria-label="新增视图"
              >
                <Plus size={14} />
              </button>
            </div>
            {[
              { name: '主机', count: 248 },
              { name: '数据库', count: 36 },
              { name: '中间件', count: 42 },
              { name: '网络设备', count: 18 },
              { name: '云资源', count: 126 },
            ].map((t) => (
              <button
                type="button"
                key={t.name}
                className={`sidebar-list-btn ${assetType === t.name ? 'active' : ''}`}
                onClick={() => setAssetType(t.name)}
              >
                <Server size={14} />
                <span>{t.name}</span>
                <b>{t.count}</b>
              </button>
            ))}

            <span className="section-micro-label px-2">保存的视图</span>
            <button
              type="button"
              className="sidebar-list-btn"
              onClick={() => setStatusFilter('异常')}
            >
              <span>生产异常资产</span>
              <b>4</b>
            </button>
            <button
              type="button"
              className="sidebar-list-btn"
              onClick={() => setStatusFilter('全部')}
            >
              <span>全部主机资产</span>
              <b>248</b>
            </button>
          </aside>
        }
        rightRail={
          <SideRailPanel
            title={active.name}
            extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
          >
            <dl className="kv-dl">
              <dt>IP 地址</dt>
              <dd className="mono">{active.ip}</dd>
              <dt>操作系统</dt>
              <dd>{active.os}</dd>
              <dt>业务域</dt>
              <dd>{active.domain}</dd>
              <dt>最近采集</dt>
              <dd>{active.seen}</dd>
              <dt>负责人</dt>
              <dd>{active.owner}</dd>
            </dl>

            <span className="section-micro-label">关系摘要</span>
            <div className="mini-rel-grid">
              <div className="mini-rel-card">
                <span>服务实例</span>
                <b>2</b>
              </div>
              <div className="mini-rel-card">
                <span>部署任务</span>
                <b>18</b>
              </div>
              <div className="mini-rel-card">
                <span>监控目标</span>
                <b>4</b>
              </div>
              <div className="mini-rel-card">
                <span>文件任务</span>
                <b>6</b>
              </div>
            </div>

            {active.alert && (
              <div className="insight-box danger">
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle size={15} />
                  <strong>采集告警</strong>
                </div>
                <p>{active.alert}</p>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary btn-wide mt-2"
              onClick={() => onView('topology')}
            >
              查看资产关系图
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索主机名、IP、标签或负责人"
            filterOptions={['全部', '在线', '异常', '维护中']}
            filterValue={statusFilter}
            onFilterChange={setStatusFilter}
            onReset={() => {
              setQuery('');
              setStatusFilter('全部');
            }}
          />

          {filtered.length === 0 ? (
            <PageEmpty
              title="未找到匹配的主机资产"
              description="尝试调整搜索关键词或重置筛选"
              action={
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('全部');
                  }}
                >
                  重置筛选
                </button>
              }
            />
          ) : (
            <AppTable>
              <thead>
                <tr>
                  <th>资产名称</th>
                  <th>地址</th>
                  <th>环境</th>
                  <th>业务归属</th>
                  <th>状态</th>
                  <th>关系</th>
                  <th aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.name}
                    className={active.name === r.name ? 'selected' : ''}
                    onClick={() => setSelectedName(r.name)}
                  >
                    <td>
                      <div className="cell-primary">
                        <span className="record-badge-icon">
                          <Server size={14} />
                        </span>
                        <span>{r.name}</span>
                      </div>
                    </td>
                    <td className="mono">{r.ip}</td>
                    <td>{r.env}</td>
                    <td>{r.domain}</td>
                    <td>
                      <StatusBadge tone={r.tone}>{r.status}</StatusBadge>
                    </td>
                    <td className="text-[#155eef] font-medium">{r.rel}</td>
                    <td className="text-right">
                      <MoreHorizontal size={15} className="inline text-[#667085]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          )}

          <AppPagination total={filtered.length} page={page} pageSize={20} onPageChange={setPage} />
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default CmdbHostList;
