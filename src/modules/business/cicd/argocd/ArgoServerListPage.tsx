import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyDateTimeMeta,
  LegacyGovernanceRailPanel,
  LegacyGovernanceRailToggleButton,
  LegacyGovernanceSummaryBar,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacyPasswordInput,
  LegacySearchToolbar,
  LegacySensitiveText,
} from '../../../../components';
import type { View } from '../../../../core/router/types';
import { useGovernanceRail } from '../../../../hooks/usePermission';

export interface ArgoCDServerRow {
  id: number;
  name: string;
  clusterId: string;
  endpoint: string;
  version: string;
  installed: boolean;
  hasCaCert: boolean;
  status: 'healthy' | 'tls_error' | 'unreachable';
  managedApps: number;
  lastChecked: string;
  createdAt: string;
  createdBy: string;
}

const INITIAL_SERVERS: ArgoCDServerRow[] = [
  {
    id: 1,
    name: 'argo-prod',
    clusterId: 'prod-k3s',
    endpoint: 'https://argocd.prod.internal:8443',
    version: 'v3.1.7',
    installed: true,
    hasCaCert: true,
    status: 'healthy',
    managedApps: 14,
    lastChecked: '2026-12-09 10:15:02',
    createdAt: '2026-06-12 11:00:00',
    createdBy: 'admin',
  },
  {
    id: 2,
    name: 'argo-staging',
    clusterId: 'staging-k8s',
    endpoint: 'https://argocd.stg.internal:8443',
    version: 'v3.1.7',
    installed: true,
    hasCaCert: false,
    status: 'healthy',
    managedApps: 7,
    lastChecked: '2026-12-09 10:14:40',
    createdAt: '2026-07-04 15:20:00',
    createdBy: 'k8s_oncall',
  },
  {
    id: 3,
    name: 'argo-legacy',
    clusterId: 'legacy-prod',
    endpoint: 'https://argocd.old.internal:443',
    version: 'v2.12.6',
    installed: false,
    hasCaCert: true,
    status: 'tls_error',
    managedApps: 3,
    lastChecked: '2026-12-09 10:08:11',
    createdAt: '2025-11-19 09:30:00',
    createdBy: 'admin',
  },
];

type CaCertTriState = 'keep' | 'clear' | 'replace';

export interface ArgoServerListPageProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

export const ArgoServerListPage: React.FC<ArgoServerListPageProps> = ({
  onView,
  onToast,
}) => {
  const rail = useGovernanceRail(true);
  const [servers, setServers] = useState<ArgoCDServerRow[]>(INITIAL_SERVERS);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>(INITIAL_SERVERS[2].id);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ArgoCDServerRow | null>(null);
  const [deleteServerTarget, setDeleteServerTarget] = useState<ArgoCDServerRow | null>(null);
  const [formName, setFormName] = useState('');
  const [formCluster, setFormCluster] = useState('prod-k3s');
  const [formEndpoint, setFormEndpoint] = useState('');
  const [formToken, setFormToken] = useState('');
  const [caMode, setCaMode] = useState<CaCertTriState>('keep');
  const [caPem, setCaPem] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return servers;
    return servers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.clusterId.toLowerCase().includes(q) ||
        s.endpoint.toLowerCase().includes(q),
    );
  }, [query, servers]);

  const activeServer =
    servers.find((s) => s.id === selectedId) || filtered[0] || servers[0];

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormCluster('prod-edge');
    setFormEndpoint('https://argocd.edge.internal:8443');
    setFormToken('');
    setCaMode('replace');
    setCaPem('');
    setModalOpen(true);
  };

  const openEdit = (srv: ArgoCDServerRow) => {
    setEditing(srv);
    setFormName(srv.name);
    setFormCluster(srv.clusterId);
    setFormEndpoint(srv.endpoint);
    setFormToken('');
    setCaMode(srv.hasCaCert ? 'keep' : 'clear');
    setCaPem('');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!formName.trim() || !formEndpoint.trim()) {
      onToast('请填写服务端名称与 API Endpoint', '名称与 HTTPS 地址不能为空');
      return;
    }
    if (!editing && !formToken.trim()) {
      onToast('请填写Bearer Auth Token', '新建服务端必须提供 Write-Only 访问令牌');
      return;
    }
    if (caMode === 'replace' && !caPem.trim()) {
      onToast('请粘贴 PEM 格式 CA 证书束', '选择「替换新 PEM 证书」时内容不能为空');
      return;
    }

    const nextHasCa =
      caMode === 'keep' ? Boolean(editing?.hasCaCert) : caMode === 'replace';

    if (editing) {
      setServers((prev) =>
        prev.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                name: formName.trim(),
                clusterId: formCluster,
                endpoint: formEndpoint.trim(),
                hasCaCert: nextHasCa,
                status: 'healthy',
                lastChecked: '刚刚 (TLS 已复验)',
              }
            : s,
        ),
      );
      onToast(
        'ArgoCD 服务端配置已更新',
        `${formName.trim()} 证书信任链 (${caMode}) 与连接已生效`,
      );
    } else {
      const created: ArgoCDServerRow = {
        id: Date.now(),
        name: formName.trim(),
        clusterId: formCluster,
        endpoint: formEndpoint.trim(),
        version: 'v3.1.7',
        installed: true,
        hasCaCert: nextHasCa,
        status: 'healthy',
        managedApps: 0,
        lastChecked: '刚刚',
        createdAt: '2026-12-09 10:20:00',
        createdBy: 'admin',
      };
      setServers((prev) => [created, ...prev]);
      setSelectedId(created.id);
      onToast('ArgoCD 服务端已纳管', `${created.name} 已通过 /test 连通性校验`);
    }
    setModalOpen(false);
  };

  const handleTestServer = (srv: ArgoCDServerRow) => {
    setServers((prev) =>
      prev.map((item) =>
        item.id === srv.id
          ? { ...item, lastChecked: '刚刚 (RTT 19ms)' }
          : item,
      ),
    );
    onToast(
      srv.status === 'healthy' ? '连通性探测通过' : 'TLS 证书信任校验告警',
      srv.status === 'healthy'
        ? `POST /argocd/servers/${srv.id}/test → ${srv.version} 握手正常`
        : `${srv.name} 私有 CA 证书即将过期或 SAN 不匹配，请点击「编辑」替换 PEM`,
    );
  };

  return (
    <LegacyPageContainer
      eyebrow="ArgoCD / 服务端控制面"
      title="ArgoCD 服务端与 CA 证书信任"
      description="纳管多套 ArgoCD 控制面连接端点、只写访问令牌与私有 CA 证书束。"
      actions={
        <>
          <button
            type="button"
            className="btn"
            onClick={() => onView('argoRepos')}
          >
            仓库连接管理
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onView('argocd')}
          >
            返回应用交付
          </button>
          <LegacyGovernanceRailToggleButton
            expanded={rail.expanded}
            onToggle={rail.toggle}
            label="TLS 诊断栏"
          />
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={14} />
            <span>登记服务端</span>
          </button>
        </>
      }
    >
      <LegacyGovernanceSummaryBar
        metrics={[
          { label: '受管控制面', value: servers.length, hint: '绑定 K8s 宿主集群' },
          {
            label: '受管 GitOps 应用',
            value: servers.reduce((acc, s) => acc + s.managedApps, 0),
            hint: '跨生产与预发集群',
          },
          {
            label: '私有 CA 证书托管',
            value: servers.filter((s) => s.hasCaCert).length,
            hint: '三态 PEM 证书束控制',
          },
          {
            label: 'TLS / 连接异常',
            value: servers.filter((s) => s.status !== 'healthy').length,
            hint: servers.some((s) => s.status !== 'healthy')
              ? 'argo-legacy 待更新 CA'
              : '全部握手正常',
            tone: servers.some((s) => s.status !== 'healthy') ? 'danger' : 'ok',
          },
        ]}
      />

      <LegacyPageSplitLayout
        railWidth={340}
        railCollapsed={!rail.expanded}
        rail={
          activeServer && (
            <LegacyGovernanceRailPanel
              title={`控制面检视 · ${activeServer.name}`}
              onClose={rail.close}
              noteTitle="三态 CA 证书契约 (keep / clear / replace)"
              noteDescription="真实后端不回显已存 CA 原文与 authToken；编辑时默认「保持已存 CA」，也可显式清空回退系统根证书或上传新 PEM。"
            >
              <div className="flex flex-col gap-2.5 text-[13px]">
                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <span className="text-[11px] text-[var(--text-muted)] block">
                    API Endpoint
                  </span>
                  <strong className="mono text-[12px] break-all">
                    {activeServer.endpoint}
                  </strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex justify-between">
                  <span className="text-[var(--text-muted)]">宿主 K8s 集群</span>
                  <strong className="mono">{activeServer.clusterId}</strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] flex justify-between">
                  <span className="text-[var(--text-muted)]">控制面凭据</span>
                  <LegacySensitiveText value="" writeOnly label="Bearer Token 已加密" />
                </div>
                {activeServer.status !== 'healthy' && (
                  <div className="insight-box m-0 flex items-start gap-2">
                    <ShieldAlert size={15} className="text-red-600 shrink-0 mt-0.5" />
                    <div className="text-[12px]">
                      <strong>证书告警：</strong>服务端自签证书将在 6 天内到期，点击下方按钮替换新 PEM 即可恢复健康。
                    </div>
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-sm flex-1"
                    onClick={() => handleTestServer(activeServer)}
                  >
                    <RefreshCw size={12} />
                    <span>POST /test 探测</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary flex-1"
                    onClick={() => openEdit(activeServer)}
                  >
                    <Edit3 size={12} />
                    <span>编辑 / 轮换 CA</span>
                  </button>
                </div>
              </div>
            </LegacyGovernanceRailPanel>
          )
        }
      >
        <section className="panel">
          <LegacySearchToolbar
            value={query}
            onChange={setQuery}
            placeholder="搜索服务端名称、绑定集群 ID 或 Endpoint 地址…"
          />
          <LegacyAppTable>
            <thead>
              <tr>
                <th>服务端名称</th>
                <th>宿主集群 (clusterId)</th>
                <th>Endpoint & 版本</th>
                <th>TLS 信任模式</th>
                <th>受管应用</th>
                <th>最近探测</th>
                <th>状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((srv) => (
                <tr
                  key={srv.id}
                  onClick={() => setSelectedId(srv.id)}
                  className={`cursor-pointer ${
                    srv.id === activeServer?.id ? 'bg-[var(--surface-selected)]' : ''
                  }`}
                >
                  <td>
                    <strong className="text-[13px] block text-[var(--text-primary)]">
                      {srv.name}
                    </strong>
                    <small className="text-[11px] text-[var(--text-muted)]">
                      {srv.installed ? '平台托管组件' : '外部存量接入'}
                    </small>
                  </td>
                  <td className="mono text-[13px]">{srv.clusterId}</td>
                  <td>
                    <span className="mono text-[12px] block">{srv.endpoint}</span>
                    <small className="mono text-[11px] text-[var(--text-muted)]">
                      ArgoCD {srv.version}
                    </small>
                  </td>
                  <td>
                    {srv.hasCaCert ? (
                      <span className="inline-flex items-center gap-1 text-[12px] text-emerald-700 font-medium">
                        <ShieldCheck size={13} />
                        私有 CA PEM
                      </span>
                    ) : (
                      <span className="text-[12px] text-[var(--text-muted)]">
                        系统根证书库
                      </span>
                    )}
                  </td>
                  <td className="tabular font-semibold">{srv.managedApps} 个</td>
                  <td>
                    <LegacyDateTimeMeta value={srv.lastChecked} secondary={`by ${srv.createdBy}`} />
                  </td>
                  <td>
                    {srv.status === 'healthy' ? (
                      <span className="status-chip ok inline-flex items-center gap-1">
                        <CheckCircle2 size={11} />
                        健康
                      </span>
                    ) : (
                      <span className="status-chip danger">证书异常</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleTestServer(srv)}
                      >
                        探测
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(srv)}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={() => setDeleteServerTarget(srv)}
                      >
                        <Trash2 size={12} />
                        <span>删除</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
        visible={modalOpen}
        title={editing ? `编辑 ArgoCD 服务端 · ${editing.name}` : '登记 ArgoCD 服务端控制面'}
        subtitle="访问令牌与私有 CA 证书均加密保存，不回显明文"
        onCancel={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              保存并探测连接
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="form-field m-0">
              <span>服务端标识名称 (name) *</span>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="例如：argo-prod-edge"
                className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
              />
            </label>
            <label className="form-field m-0">
              <span>绑定 K8s 集群 (clusterId) *</span>
              <select
                value={formCluster}
                onChange={(e) => setFormCluster(e.target.value)}
              >
                <option value="prod-k3s">prod-k3s (生产核心)</option>
                <option value="prod-edge">prod-edge (边缘网关)</option>
                <option value="staging-k8s">staging-k8s (预发集群)</option>
                <option value="legacy-prod">legacy-prod (存量集群)</option>
              </select>
            </label>
          </div>

          <label className="form-field m-0">
            <span>API Endpoint (HTTPS) *</span>
            <input
              type="text"
              value={formEndpoint}
              onChange={(e) => setFormEndpoint(e.target.value)}
              placeholder="https://argocd.prod.internal:8443"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] mono"
            />
          </label>

          <label className="form-field m-0">
            <span>
              控制面访问令牌 (authToken · Write-Only) {editing ? '(留空保持原密文)' : '*'}
            </span>
            <LegacyPasswordInput
              value={formToken}
              onChange={setFormToken}
              autoComplete="new-password"
              placeholder={
                editing
                  ? '已托管密文，仅在需要轮换 Token 时输入新值'
                  : '粘贴 ArgoCD Project / Account Bearer Token'
              }
            />
          </label>

          <div className="form-field m-0">
            <span>私有 TLS CA 证书束策略 (三态 caCert 控制)</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
              {editing?.hasCaCert && (
                <button
                  type="button"
                  className={`preference-pill text-left ${
                    caMode === 'keep' ? 'active' : ''
                  }`}
                  onClick={() => setCaMode('keep')}
                >
                  <strong>保持已存 CA</strong>
                  <small>不改动现有私有根证书</small>
                </button>
              )}
              <button
                type="button"
                className={`preference-pill text-left ${
                  caMode === 'clear' ? 'active' : ''
                }`}
                onClick={() => setCaMode('clear')}
              >
                <strong>使用系统信任库</strong>
                <small>公网/标准签发证书</small>
              </button>
              <button
                type="button"
                className={`preference-pill text-left ${
                  caMode === 'replace' ? 'active' : ''
                }`}
                onClick={() => setCaMode('replace')}
              >
                <strong>上传新 PEM 证书</strong>
                <small>自签或企业内网私有 CA</small>
              </button>
            </div>
          </div>

          {caMode === 'replace' && (
            <label className="form-field m-0">
              <span>PEM 格式根证书束 (-----BEGIN CERTIFICATE-----) *</span>
              <textarea
                className="code"
                value={caPem}
                onChange={(e) => setCaPem(e.target.value)}
                placeholder="-----BEGIN CERTIFICATE-----&#10;MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw...&#10;-----END CERTIFICATE-----"
              />
            </label>
          )}
        </div>
      </LegacyAppModal>
      <LegacyAppModal
        visible={deleteServerTarget !== null}
        size="sm"
        title="确认解绑并删除 ArgoCD 服务端"
        subtitle={deleteServerTarget ? `即将解绑控制面「${deleteServerTarget.name} (${deleteServerTarget.endpoint})」` : ''}
        onCancel={() => setDeleteServerTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteServerTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteServerTarget) return;
                setServers((prev) => prev.filter((item) => item.id !== deleteServerTarget.id));
                onToast('已删除 ArgoCD 服务端', `${deleteServerTarget.name} 托管凭据与 CA 证书已擦除`);
                setDeleteServerTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          解绑仅从平台注销该 ArgoCD 控制面连接及托管令牌，不会卸载宿主集群中的 ArgoCD 组件。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default ArgoServerListPage;
