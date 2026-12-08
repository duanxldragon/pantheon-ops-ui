import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronRight,
  FolderUp,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import AppDrawer from '../../components/patterns/modals/AppDrawer';
import { viewTitles } from '../router/modules';
import type { NotificationItem, Overlay, View } from '../router/types';

interface CommandEntry {
  id: string;
  group: '最近访问' | '快捷命令' | '页面跳转';
  title: string;
  subtitle: string;
  action: () => void;
}

export function CommandAndOverlayHost({
  overlay,
  onClose,
  onOpen,
  onConfirm,
  onNavigate,
  onNotifyToast,
  onLockScreen,
  onLogout,
  notifications,
  onMarkAllRead,
  onMarkRead,
}: {
  overlay: Overlay;
  onClose: () => void;
  onOpen: (v: Overlay) => void;
  onConfirm: () => void;
  onNavigate: (v: View) => void;
  onNotifyToast: (title: string, desc: string) => void;
  onLockScreen: () => void;
  onLogout: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
}) {
  const [notifTab, setNotifTab] = useState<'全部' | '待处理' | '变更' | '系统'>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const [acknowledged, setAcknowledged] = useState(false);

  const commandEntries: CommandEntry[] = useMemo(() => {
    const base: CommandEntry[] = [
      {
        id: 'recent-payment',
        group: '最近访问',
        title: 'payment-service',
        subtitle: '服务 · 订单中心 / prod',
        action: () => {
          onNavigate('services');
          onClose();
        },
      },
      {
        id: 'recent-host',
        group: '最近访问',
        title: 'ops-prod-02',
        subtitle: '主机 · 10.24.6.22 · 采集异常',
        action: () => {
          onNavigate('cmdb');
          onClose();
        },
      },
      {
        id: 'recent-exec',
        group: '最近访问',
        title: 'order-service-prod #1842',
        subtitle: '部署任务 · 部分失败',
        action: () => {
          onNavigate('execution');
          onClose();
        },
      },
      {
        id: 'cmd-deploy',
        group: '快捷命令',
        title: '创建部署任务',
        subtitle: '打开范围确认与风险检查向导',
        action: () => onOpen('deployConfirm'),
      },
      {
        id: 'cmd-topo',
        group: '快捷命令',
        title: '打开联合诊断与运行拓扑',
        subtitle: '关联指标、日志、链路与变更事件',
        action: () => {
          onNavigate('topology');
          onClose();
        },
      },
      {
        id: 'cmd-profile',
        group: '快捷命令',
        title: '打开个人中心',
        subtitle: '查看操作员资料、MFA 与安全会话设置',
        action: () => {
          onNavigate('profile');
          onClose();
        },
      },
      {
        id: 'cmd-lock',
        group: '快捷命令',
        title: '锁定当前控制台屏幕',
        subtitle: '离开工位时临时保护当前变更会话',
        action: () => {
          onClose();
          onLockScreen();
        },
      },
      {
        id: 'cmd-logout',
        group: '快捷命令',
        title: '退出登录（查看登录页）',
        subtitle: '返回 Pantheon Ops 统一认证登录页',
        action: () => {
          onClose();
          onLogout();
        },
      },
    ];

    const pageEntries: CommandEntry[] = (Object.keys(viewTitles) as View[]).map((v) => ({
      id: `page-${v}`,
      group: '页面跳转',
      title: viewTitles[v],
      subtitle: `跳转至 ${viewTitles[v]} 工作台`,
      action: () => {
        onNavigate(v);
        onClose();
      },
    }));

    return [...base, ...pageEntries];
  }, [onClose, onLockScreen, onLogout, onNavigate, onOpen]);

  const filteredCommands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return commandEntries.slice(0, 8);
    return commandEntries
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [commandEntries, searchQuery]);

  if (!overlay) return null;

  if (overlay === 'notifications') {
    const unreadCount = notifications.filter((n) => n.unread).length;
    const list = notifications.filter((n) =>
      notifTab === '全部' ? true : n.category === notifTab,
    );

    return (
      <AppDrawer
        visible
        title="通知中心"
        subtitle={`${unreadCount} 条未读 · 最近 24 小时`}
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onMarkAllRead}
              disabled={unreadCount === 0}
            >
              全部标为已读
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                onNotifyToast('通知偏好已保存', '严重告警将同步推送至值班频道');
                onClose();
              }}
            >
              通知设置
            </button>
          </>
        }
      >
        <div className="tab-bar px-4 mb-0 mt-0">
          {(['全部', '待处理', '变更', '系统'] as const).map((tab) => (
            <button
              type="button"
              key={tab}
              className={notifTab === tab ? 'active' : ''}
              onClick={() => setNotifTab(tab)}
            >
              {tab}
              {tab === '待处理' && unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          {list.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              当前分类暂无通知记录
            </div>
          ) : (
            list.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-lg border flex items-start gap-3 ${
                  item.unread
                    ? 'bg-[#f7faff] border-[#d6e4ff]'
                    : 'bg-white border-[#edf1f6]'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                    item.tone === 'danger'
                      ? 'bg-[#d92d20]'
                      : item.tone === 'warn'
                        ? 'bg-[#d97706]'
                        : item.tone === 'run'
                          ? 'bg-[#155eef]'
                          : 'bg-[#16a34a]'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <strong className="block text-[13px] text-[#151e2e]">
                    {item.title}
                  </strong>
                  <p className="text-[12px] text-[#475467] my-1">{item.desc}</p>
                  <small className="text-[11.5px] text-[#667085]">{item.time}</small>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onMarkRead(item.id);
                    if (item.targetView) {
                      onNavigate(item.targetView);
                      onClose();
                    }
                  }}
                >
                  处理
                </button>
              </div>
            ))
          )}
        </div>
      </AppDrawer>
    );
  }

  if (overlay === 'search') {
    const groups = Array.from(new Set(filteredCommands.map((c) => c.group)));

    return (
      <div className="overlay-scrim" onMouseDown={onClose}>
        <section
          className="command-palette"
          role="dialog"
          aria-label="全局命令搜索"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div className="command-input">
            <Search size={17} />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHighlighted(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setHighlighted((h) =>
                    Math.min(filteredCommands.length - 1, h + 1),
                  );
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setHighlighted((h) => Math.max(0, h - 1));
                } else if (e.key === 'Enter' && filteredCommands[highlighted]) {
                  e.preventDefault();
                  filteredCommands[highlighted].action();
                }
              }}
              placeholder="搜索菜单、主机、服务、任务或执行操作…"
            />
            <kbd className="kbd-chip">ESC</kbd>
          </div>

          <div className="command-body">
            {filteredCommands.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#667085]">
                未找到匹配 “{searchQuery}” 的菜单或操作
              </div>
            ) : (
              groups.map((grp) => (
                <div key={grp}>
                  <span className="command-group-label">{grp}</span>
                  {filteredCommands
                    .filter((c) => c.group === grp)
                    .map((item) => {
                      const flatIndex = filteredCommands.indexOf(item);
                      return (
                        <button
                          type="button"
                          key={item.id}
                          className={`command-item ${
                            flatIndex === highlighted ? 'highlighted' : ''
                          }`}
                          onMouseEnter={() => setHighlighted(flatIndex)}
                          onClick={item.action}
                        >
                          <span className="command-item-icon">
                            <ChevronRight size={15} />
                          </span>
                          <span className="flex-1 min-w-0">
                            <strong>{item.title}</strong>
                            <small>{item.subtitle}</small>
                          </span>
                          <kbd className="kbd-chip">↵</kbd>
                        </button>
                      );
                    })}
                </div>
              ))
            )}
          </div>

          <footer>
            <span>↑↓ 选择</span>
            <span>↵ 打开</span>
            <span>⌘K 随时唤起</span>
          </footer>
        </section>
      </div>
    );
  }

  if (overlay === 'quick') {
    const quickItems: Array<{
      title: string;
      desc: string;
      icon: React.ReactNode;
      onClick: () => void;
    }> = [
      {
        title: '创建部署任务',
        desc: '选择组件、模板和目标，预览后执行',
        icon: <Rocket size={17} />,
        onClick: () => onOpen('deployConfirm'),
      },
      {
        title: '批量分发文件',
        desc: '选择受控文件和目标主机',
        icon: <FolderUp size={17} />,
        onClick: () => {
          onNavigate('filedist');
          onClose();
          onNotifyToast('已进入文件分发工作台', '可选择目标主机矩阵发起批量分发');
        },
      },
      {
        title: '执行资源同步',
        desc: '从集群或云资源同步到 CMDB',
        icon: <RefreshCw size={17} />,
        onClick: () => {
          onNavigate('k8sSync');
          onClose();
          onNotifyToast('已打开统一资源同步中心', '当前 prod-k3s 正在增量同步');
        },
      },
      {
        title: '发起恢复演练',
        desc: '验证 Kubernetes 恢复点可恢复性',
        icon: <RotateCcw size={17} />,
        onClick: () => {
          onNavigate('k8sBackup');
          onClose();
          onNotifyToast('已进入备份与恢复工作台', '可对 payment-prod 发起隔离演练');
        },
      },
      {
        title: '授予临时访问',
        desc: '按集群和命名空间限制权限范围',
        icon: <ShieldCheck size={17} />,
        onClick: () => {
          onNavigate('k8sAccess');
          onClose();
          onNotifyToast('已打开集群访问控制', '可核验角色与命名空间边界');
        },
      },
      {
        title: '新建联合查询',
        desc: '关联指标、日志、链路和变更事件',
        icon: <Activity size={17} />,
        onClick: () => {
          onNavigate('observability');
          onClose();
          onNotifyToast('已进入服务观测工作台', '已自动关联 payment-service 异常窗口');
        },
      },
    ];

    return (
      <div className="overlay-scrim" onMouseDown={onClose}>
        <section
          className="quick-modal"
          role="dialog"
          aria-label="发起运维操作"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <header>
            <div>
              <h2>发起运维操作</h2>
              <p>从对象和意图开始，系统将引导你完成范围确认与风险检查</p>
            </div>
            <button type="button" className="btn btn-sm" onClick={onClose} aria-label="关闭">
              <X size={15} />
            </button>
          </header>

          <div className="quick-grid">
            {quickItems.map((item) => (
              <button
                type="button"
                key={item.title}
                className="quick-grid-btn"
                onClick={item.onClick}
              >
                <span className="command-item-icon">{item.icon}</span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.desc}</small>
                </span>
                <ChevronRight size={16} className="text-[#667085]" />
              </button>
            ))}
          </div>

          <footer className="h-11 px-4 bg-[#f8fafc] border-t border-[#e6ebf2] flex items-center text-[12px] text-[#667085]">
            高风险操作会在执行前展示影响范围并要求二次确认
          </footer>
        </section>
      </div>
    );
  }

  return (
    <div className="overlay-scrim" onMouseDown={onClose}>
      <section
        className="confirm-dialog"
        role="alertdialog"
        aria-label="确认创建生产部署任务"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-[#fffaeb] border border-[#fedf89] text-[#b54708] grid place-items-center shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div className="flex-1">
            <h2>确认创建生产部署任务</h2>
            <p>请在执行前核对目标范围与风险检查结果</p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </header>

        <div className="confirm-summary">
          <div className="confirm-summary-row">
            <span>部署对象</span>
            <strong>payment-service v2.7.1</strong>
          </div>
          <div className="confirm-summary-row">
            <span>目标范围</span>
            <strong>订单中心 / prod · 3 台主机</strong>
          </div>
          <div className="confirm-summary-row">
            <span>执行模板</span>
            <strong>标准滚动发布 v4</strong>
          </div>
        </div>

        <div className="risk-checks">
          <div className="risk-check-row">
            <span className="w-6 h-6 rounded-full bg-[#ecfdf3] text-[#067647] grid place-items-center shrink-0">
              <Check size={14} />
            </span>
            <div>
              <strong>目标与业务域一致</strong>
              <small>3 个目标均属于订单中心生产环境</small>
            </div>
          </div>
          <div className="risk-check-row">
            <span className="w-6 h-6 rounded-full bg-[#ecfdf3] text-[#067647] grid place-items-center shrink-0">
              <Check size={14} />
            </span>
            <div>
              <strong>回滚包可用</strong>
              <small>payment-service v2.7.0 已验证</small>
            </div>
          </div>
          <div className="risk-check-row">
            <span className="w-6 h-6 rounded-full bg-[#fffaeb] text-[#b54708] grid place-items-center shrink-0">
              <AlertTriangle size={14} />
            </span>
            <div>
              <strong>当前存在活跃告警</strong>
              <small>支付成功率低于 95%，部署可能扩大影响</small>
            </div>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-[13px] text-[#344054] my-4 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#155eef]"
          />
          <span>我已了解当前告警和潜在影响，仍要创建部署任务草稿</span>
        </label>

        <footer className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!acknowledged}
            onClick={() => {
              setAcknowledged(false);
              onConfirm();
            }}
          >
            创建任务并进入预览
          </button>
        </footer>
      </section>
    </div>
  );
}
