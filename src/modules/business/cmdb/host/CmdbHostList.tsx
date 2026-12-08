import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Download, Edit3, Plus, Server, ShieldAlert, Upload } from 'lucide-react';
import {
  AppModal,
  AppPagination,
  AppTable,
  PageContainer,
  PageEmpty,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../../components';
import type { Tone, View } from '../../../../core/router/types';
import {
  BusinessPageHeader,
  ConfirmActionModal,
  DataExportModal,
  DataImportModal,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../../shared';

interface HostItem {
  name: string;
  ip: string;
  env: string;
  domain: string;
  status: string;
  tone: Tone;
  rel: string;
  os: string;
  seen: string;
  owner: string;
  alert: string;
}

const hostExportCols = ['资产名称', '地址', '环境', '业务归属', '状态', '负责人'];

const CmdbHostList: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [hosts, setHosts] = useState<HostItem[]>([
    { name: 'ops-prod-01', ip: '10.24.6.21', env: '生产环境', domain: '订单中心', status: '在线', tone: 'ok', rel: '12 个关联', os: 'Ubuntu 24.04 LTS', seen: '1 分钟前', owner: '基础架构组', alert: '' },
    { name: 'ops-prod-02', ip: '10.24.6.22', env: '生产环境', domain: '订单中心', status: '异常', tone: 'danger', rel: '8 个关联', os: 'Ubuntu 24.04 LTS', seen: '8 分钟前', owner: '基础架构组', alert: 'SSH 连接超时：连续 3 次采集失败，可能影响部署和文件分发。' },
    { name: 'mysql-order-01', ip: '10.24.8.10', env: '生产环境', domain: '订单中心', status: '在线', tone: 'ok', rel: '5 个关联', os: 'Debian 12', seen: '30 秒前', owner: 'DBA 团队', alert: '' },
    { name: 'k3s-worker-03', ip: '10.24.3.33', env: '生产环境', domain: '基础设施', status: '在线', tone: 'ok', rel: '24 个关联', os: 'Ubuntu 24.04 LTS', seen: '12 秒前', owner: '容器平台组', alert: '' },
    { name: 'qa-runner-02', ip: '10.25.2.18', env: '测试环境', domain: '研发效能', status: '维护中', tone: 'warn', rel: '3 个关联', os: 'Rocky Linux 9', seen: '5 分钟前', owner: '效能工程组', alert: '' },
  ]);

  const [savedViews, setSavedViews] = useState([
    { name: '生产异常资产', status: '异常', count: 4 },
    { name: '全部主机资产', status: '全部', count: 248 },
  ]);

  const [assetType, setAssetType] = useState('主机');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');
  const [selectedName, setSelectedName] = useState('ops-prod-02');
  const [page, setPage] = useState(1);

  const [onboardOpen, setOnboardOpen] = useState(false);
  const [onboardMode, setOnboardMode] = useState<'ssh' | 'agent' | 'cloud'>('ssh');
  const [newHostName, setNewHostName] = useState('');
  const [newHostIp, setNewHostIp] = useState('');
  const [newHostEnv, setNewHostEnv] = useState('生产环境');
  const [newHostDomain, setNewHostDomain] = useState('订单中心');
  const [newHostOwner, setNewHostOwner] = useState('基础架构组');
  const [newHostError, setNewHostError] = useState<string | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editHostTarget, setEditHostTarget] = useState<HostItem | null>(null);
  const [maintConfirmTarget, setMaintConfirmTarget] = useState<HostItem | null>(null);
  const [probeResult, setProbeResult] = useState<{ name: string; ok: boolean; detail: string } | null>(null);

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
  }, [hosts, query, statusFilter]);

  const active = filtered.find((h) => h.name === selectedName) ?? filtered[0] ?? hosts[0];

  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHostName.trim() || !newHostIp.trim()) {
      setNewHostError('请填写主机名称和 IP 地址');
      return;
    }
    const created: HostItem = {
      name: newHostName.trim(),
      ip: newHostIp.trim(),
      env: newHostEnv,
      domain: newHostDomain,
      status: '在线',
      tone: 'ok',
      rel: '1 个关联',
      os: onboardMode === 'cloud' ? 'Alibaba Cloud Linux 3' : 'Ubuntu 24.04 LTS',
      seen: '刚刚',
      owner: newHostOwner,
      alert: '',
    };
    setHosts((prev) => [created, ...prev]);
    setSelectedName(created.name);
    setOnboardOpen(false);
    setNewHostName('');
    setNewHostIp('');
    setNewHostError(null);
    onToast(`已完成资产接入：${created.name}`, `模式：${onboardMode.toUpperCase()} · ${created.ip}`);
  };

  const runSshProbe = (host: HostItem) => {
    setProbeResult({
      name: host.name,
      ok: true,
      detail: `TCP 22 握手耗时 14ms · 凭据 prod-deploy-key 校验通过 · Agent v2.4.1 在线`,
    });
    if (host.status === '异常') {
      setHosts((prev) =>
        prev.map((item) =>
          item.name === host.name
            ? { ...item, status: '在线', tone: 'ok', seen: '刚刚', alert: '' }
            : item,
        ),
      );
      onToast(`${host.name} SSH 探针恢复在线`, '已自动清除采集超时告警');
    }
  };

  const handleImportHosts = (rows: string[][], mode: 'append' | 'upsert') => {
    const imported: HostItem[] = rows.map((r) => ({
      name: r[0],
      ip: r[1] || '10.24.6.99',
      env: r[2] || '生产环境',
      domain: r[3] || '订单中心',
      status: r[4] === '维护中' || r[4] === '异常' ? r[4] : '在线',
      tone: r[4] === '异常' ? 'danger' : r[4] === '维护中' ? 'warn' : 'ok',
      rel: '2 个关联',
      os: 'Ubuntu 24.04 LTS',
      seen: '刚刚',
      owner: r[5] || '基础架构组',
      alert: '',
    }));
    setHosts((prev) => {
      if (mode === 'upsert') {
        const next = [...prev];
        imported.forEach((h) => {
          const idx = next.findIndex((x) => x.name === h.name);
          if (idx >= 0) next[idx] = h;
          else next.unshift(h);
        });
        return next;
      }
      return [...imported, ...prev];
    });
    if (imported[0]) setSelectedName(imported[0].name);
    setImportOpen(false);
    onToast(`已导入 ${imported.length} 台主机资产`, `模式：${mode === 'upsert' ? '同主键覆盖' : '新增追加'}`);
  };

  const toExportRows = (list: HostItem[]) =>
    list.map((h) => [h.name, h.ip, h.env, h.domain, h.status, h.owner]);

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="CMDB / 主机资产"
        title="基础资源与关系"
        description="统一查看资产状态、业务归属、运行组件和变更影响"
        action="接入资产"
        onAction={() => {
          setNewHostError(null);
          setOnboardOpen(true);
        }}
        onSecondaryAction={(msg) => onToast(msg, '主机资产')}
      />

      <MetricCardGrid
        items={[
          { label: '主机总数', value: String(243 + hosts.length), note: `在线 ${hosts.filter((h) => h.status === '在线').length + 233}` },
          { label: '待认领资产', value: '7', note: '最近发现 3 台', tone: 'warn' },
          { label: '采集异常', value: String(hosts.filter((h) => h.status === '异常').length), note: '连接或凭据异常', tone: 'danger' },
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
                onClick={() => setViewModalOpen(true)}
                aria-label="新增视图"
              >
                <Plus size={14} />
              </button>
            </div>
            {[
              { name: '主机', count: 243 + hosts.length },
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
            {savedViews.map((v) => (
              <button
                type="button"
                key={v.name}
                className={`sidebar-list-btn ${statusFilter === v.status ? 'active' : ''}`}
                onClick={() => setStatusFilter(v.status)}
              >
                <span>{v.name}</span>
                <b>{v.count}</b>
              </button>
            ))}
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

            <div className="flex flex-col gap-2 mt-2">
              <button
                type="button"
                className="btn btn-primary btn-wide"
                onClick={() => onView('topology')}
              >
                查看资产关系图
              </button>
              <button
                type="button"
                className="btn btn-wide"
                onClick={() => runSshProbe(active)}
              >
                <Activity size={14} />
                <span>执行 SSH 连通性探测</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setEditHostTarget(active)}
                >
                  <Edit3 size={13} />
                  <span>编辑归属</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setMaintConfirmTarget(active)}
                >
                  <ShieldAlert size={13} />
                  <span>{active.status === '维护中' ? '恢复上线' : '切换维护'}</span>
                </button>
              </div>
            </div>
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
            extra={
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={13} />
                  <span>导入</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setExportOpen(true)}
                >
                  <Download size={13} />
                  <span>导出</span>
                </button>
              </>
            }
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
                  <th className="text-right">操作</th>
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
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedName(r.name);
                            runSshProbe(r);
                          }}
                        >
                          探测
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedName(r.name);
                            setEditHostTarget(r);
                          }}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedName(r.name);
                            setMaintConfirmTarget(r);
                          }}
                        >
                          {r.status === '维护中' ? '上线' : '维护'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </AppTable>
          )}

          <AppPagination total={filtered.length} page={page} pageSize={20} onPageChange={setPage} />
        </section>
      </PageSplitLayout>

      <AppModal
        visible={onboardOpen}
        size="md"
        title="接入新主机资产"
        subtitle="支持 SSH 探针接入、Agent 注册或云平台 API 自动发现"
        onCancel={() => setOnboardOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setOnboardOpen(false)}>
              取消
            </button>
            <button type="submit" form="host-onboard-form" className="btn btn-primary">
              验证并接入
            </button>
          </>
        }
      >
        <div className="segmented w-full mb-4">
          {[
            { id: 'ssh' as const, label: 'SSH 探针探测' },
            { id: 'agent' as const, label: 'Agent 主动注册' },
            { id: 'cloud' as const, label: '云平台同步' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`flex-1 ${onboardMode === tab.id ? 'on-blue' : ''}`}
              onClick={() => setOnboardMode(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form id="host-onboard-form" onSubmit={handleOnboardSubmit} className="flex flex-col gap-3">
          {newHostError && (
            <div className="insight-box danger m-0">
              <p className="text-[#b42318]">{newHostError}</p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>主机名称 *</span>
              <input
                value={newHostName}
                onChange={(e) => setNewHostName(e.target.value)}
                placeholder="例如：order-api-03"
              />
            </label>
            <label className="form-field m-0">
              <span>内网 IP 地址 *</span>
              <input
                value={newHostIp}
                onChange={(e) => setNewHostIp(e.target.value)}
                placeholder="例如：10.24.6.28"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="form-field m-0">
              <span>环境</span>
              <select value={newHostEnv} onChange={(e) => setNewHostEnv(e.target.value)}>
                <option value="生产环境">生产环境</option>
                <option value="预发环境">预发环境</option>
                <option value="测试环境">测试环境</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>业务归属</span>
              <select value={newHostDomain} onChange={(e) => setNewHostDomain(e.target.value)}>
                <option value="订单中心">订单中心</option>
                <option value="会员中心">会员中心</option>
                <option value="基础设施">基础设施</option>
                <option value="研发效能">研发效能</option>
              </select>
            </label>
            <label className="form-field m-0">
              <span>责任团队</span>
              <input value={newHostOwner} onChange={(e) => setNewHostOwner(e.target.value)} />
            </label>
          </div>
          {onboardMode === 'agent' && (
            <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e6ebf2] text-[12px] mono text-[#344054]">
              curl -fsSL https://ops.pantheon.internal/agent.sh | sh -s -- --token pth_live_98f2
            </div>
          )}
        </form>
      </AppModal>

      <DataImportModal
        visible={importOpen}
        title="CMDB 主机资产"
        columns={hostExportCols}
        sampleRows={[
          ['order-api-04', '10.24.6.24', '生产环境', '订单中心', '在线', '基础架构组'],
          ['pay-worker-02', '10.24.7.15', '生产环境', '订单中心', '在线', '支付平台组'],
        ]}
        onCancel={() => setImportOpen(false)}
        onImport={handleImportHosts}
      />

      <DataExportModal
        visible={exportOpen}
        title="CMDB 主机资产"
        columns={hostExportCols}
        filteredRows={toExportRows(filtered)}
        allRows={toExportRows(hosts)}
        onCancel={() => setExportOpen(false)}
        onExportDone={(msg) => onToast(msg, '主机资产台账')}
      />

      <ResourceFormModal
        visible={viewModalOpen}
        title="新建自定义资产视图"
        subtitle="将常用状态与标签过滤条件保存至左侧快捷视图"
        submitLabel="保存视图"
        fields={[
          { name: 'name', label: '视图名称', required: true, placeholder: '例如：待维护节点' },
          { name: 'status', label: '匹配状态', type: 'select', options: ['维护中', '异常', '在线', '全部'], required: true },
        ]}
        onCancel={() => setViewModalOpen(false)}
        onSubmit={(vals) => {
          setSavedViews((prev) => [
            ...prev,
            { name: vals.name.trim(), status: vals.status, count: hosts.filter((h) => vals.status === '全部' || h.status === vals.status).length },
          ]);
          setStatusFilter(vals.status);
          setViewModalOpen(false);
          onToast(`已保存资产视图「${vals.name}」`, `筛选条件：状态 = ${vals.status}`);
        }}
      />

      <ResourceFormModal
        visible={!!editHostTarget}
        title={`编辑 ${editHostTarget?.name ?? ''} 归属`}
        submitLabel="保存变更"
        fields={[
          { name: 'domain', label: '业务域', type: 'select', options: ['订单中心', '会员中心', '基础设施', '研发效能'], required: true },
          { name: 'env', label: '所属环境', type: 'select', options: ['生产环境', '预发环境', '测试环境'], required: true },
          { name: 'owner', label: '责任团队', required: true },
        ]}
        initialValues={
          editHostTarget
            ? { domain: editHostTarget.domain, env: editHostTarget.env, owner: editHostTarget.owner }
            : undefined
        }
        onCancel={() => setEditHostTarget(null)}
        onSubmit={(vals) => {
          if (!editHostTarget) return;
          setHosts((prev) =>
            prev.map((h) =>
              h.name === editHostTarget.name
                ? { ...h, domain: vals.domain, env: vals.env, owner: vals.owner }
                : h,
            ),
          );
          onToast(`已更新 ${editHostTarget.name} 归属`, `${vals.domain} · ${vals.owner}`);
          setEditHostTarget(null);
        }}
      />

      <ConfirmActionModal
        visible={!!maintConfirmTarget}
        tone="warn"
        title={`${maintConfirmTarget?.status === '维护中' ? '恢复上线' : '切换维护模式'}：${maintConfirmTarget?.name ?? ''}`}
        summaryRows={
          maintConfirmTarget
            ? [
                { label: '目标 IP', value: maintConfirmTarget.ip },
                { label: '当前状态', value: maintConfirmTarget.status },
                { label: '业务域', value: maintConfirmTarget.domain },
              ]
            : []
        }
        warningText={
          maintConfirmTarget?.status === '维护中'
            ? '退出维护模式后，该节点将重新接收部署调度与监控告警采集。'
            : '切换为维护模式后，将自动摘除自动发布目标池并静默非致命告警。'
        }
        confirmLabel={maintConfirmTarget?.status === '维护中' ? '确认恢复' : '确认切换维护'}
        onCancel={() => setMaintConfirmTarget(null)}
        onConfirm={() => {
          if (!maintConfirmTarget) return;
          const nextMaint = maintConfirmTarget.status !== '维护中';
          setHosts((prev) =>
            prev.map((h) =>
              h.name === maintConfirmTarget.name
                ? { ...h, status: nextMaint ? '维护中' : '在线', tone: nextMaint ? 'warn' : 'ok', alert: '' }
                : h,
            ),
          );
          onToast(
            `${maintConfirmTarget.name} 已${nextMaint ? '进入维护模式' : '恢复在线'}`,
            '状态已同步至发布编排引擎',
          );
          setMaintConfirmTarget(null);
        }}
      />

      <AppModal
        visible={!!probeResult}
        size="sm"
        title={`连通性探测结果 · ${probeResult?.name ?? ''}`}
        onCancel={() => setProbeResult(null)}
        footer={
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setProbeResult(null)}>
            完成
          </button>
        }
      >
        <div className="insight-box info m-0">
          <strong>探针握手成功</strong>
          <p className="mt-1 mono text-[12px]">{probeResult?.detail}</p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default CmdbHostList;
