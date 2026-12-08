import React, { useState } from 'react';
import { Search, Shield } from 'lucide-react';
import { AppTable, PageContainer, PageSplitLayout, SideRailPanel } from '../../../../components';
import { BusinessPageHeader, StatusBadge } from '../../shared';

const K8sAccessPage: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const roles = [
    { name: '集群只读', users: 18, desc: '仅允许查看命名空间与工作负载状态', perms: [['Deployment', '✓', '—', '—', '—', '查看 YAML'], ['Pod', '✓', '—', '—', '—', '查看日志'], ['Secret', '—', '—', '—', '—', '禁止访问']] },
    { name: '命名空间运维', users: 12, desc: '可管理指定命名空间内的全量资源', perms: [['Deployment', '✓', '✓', '✓', '✓', '扩缩容、回滚'], ['Pod', '✓', '—', '—', '✓', '日志、Exec'], ['Secret', '✓', '✓', '✓', '—', '仅元数据']] },
    { name: '发布操作员', users: 8, desc: '可在授权命名空间管理工作负载，不可修改集群级资源', perms: [['Deployment', '✓', '✓', '✓', '—', '扩缩容、重启'], ['Pod', '✓', '—', '—', '✓', '日志、Exec'], ['Service', '✓', '✓', '✓', '—', '—'], ['Secret', '仅元数据', '—', '—', '—', '—'], ['ClusterRole', '—', '—', '—', '—', '—']] },
    { name: '安全审计员', users: 4, desc: '只读审计集群 RBAC 变更与事件流', perms: [['ClusterRole', '✓', '—', '—', '—', '审计导出'], ['AuditEvent', '✓', '—', '—', '—', '全量检索']] },
  ];

  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('发布操作员');
  const active = roles.find((r) => r.name === selectedRole) ?? roles[2];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="Kubernetes / 访问控制"
        title="集群访问与权限范围"
        description="以主体、角色和资源范围解释谁能对哪个集群执行什么操作"
        action="授予访问"
        onAction={() => onToast('已打开权限授予流程', '可选择成员、角色模板与有效期')}
        onSecondaryAction={(msg) => onToast(msg, '访问控制')}
      />

      <PageSplitLayout
        variant="3-wide"
        leftRail={
          <aside className="col-left p-3">
            <div className="panel-heading px-1">主体与角色</div>
            <label className="inline-search-box mb-3">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索用户或角色"
              />
            </label>
            {roles
              .filter((r) => !query.trim() || r.name.includes(query.trim()))
              .map((r) => (
                <button
                  type="button"
                  key={r.name}
                  className={`sidebar-list-btn ${active.name === r.name ? 'active' : ''}`}
                  onClick={() => setSelectedRole(r.name)}
                >
                  <Shield size={14} />
                  <span>{r.name}</span>
                  <b>{r.users}</b>
                </button>
              ))}
          </aside>
        }
        rightRail={
          <SideRailPanel title="权限来源链路">
            <div className="flex items-center gap-3 mb-4">
              <span className="avatar">张</span>
              <div>
                <strong className="block text-[14px]">张伟</strong>
                <small className="text-[12px] text-[#667085]">订单研发组</small>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 text-[12.5px]">
              <div className="p-2.5 rounded-lg bg-[#f8fafc] border border-[#e2e7ef]">用户：张伟</div>
              <div className="text-center text-[#98a2b3]">↓</div>
              <div className="p-2.5 rounded-lg bg-[#f8fafc] border border-[#e2e7ef]">用户组：订单研发组</div>
              <div className="text-center text-[#98a2b3]">↓</div>
              <div className="p-2.5 rounded-lg bg-[#f8fafc] border border-[#e2e7ef]">角色：{active.name}</div>
              <div className="text-center text-[#98a2b3]">↓</div>
              <div className="p-2.5 rounded-lg bg-[#eef4ff] border border-[#c7d9ff] text-[#155eef] font-medium">
                范围：order-prod
              </div>
            </div>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>{active.name}</strong>
              <small>{active.desc}</small>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast(`正在编辑角色「${active.name}」`, '权限变更将进入双人复核')}
            >
              编辑权限
            </button>
          </div>

          <div className="p-3 border-b border-[#edf1f6] flex items-center gap-2 flex-wrap text-[12.5px]">
            <span className="text-[#667085]">授权范围：</span>
            <StatusBadge tone="run">prod-k3s / order-prod</StatusBadge>
            <StatusBadge tone="run">staging-k8s / order-staging</StatusBadge>
          </div>

          <AppTable>
            <thead>
              <tr>
                <th>资源</th>
                <th>查看</th>
                <th>创建</th>
                <th>更新</th>
                <th>删除</th>
                <th>特殊操作</th>
              </tr>
            </thead>
            <tbody>
              {active.perms.map((row) => (
                <tr key={row[0]}>
                  <td className="font-semibold text-[#151e2e]">{row[0]}</td>
                  {row.slice(1).map((cell, i) => (
                    <td
                      key={i}
                      className={
                        cell === '✓'
                          ? 'text-[#067647] font-bold'
                          : cell === '—'
                            ? 'text-[#98a2b3]'
                            : ''
                      }
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default K8sAccessPage;
