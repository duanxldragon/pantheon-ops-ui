import React, { useState } from 'react';
import { KeyRound, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { PageContainer } from '../../../components';
import type { View } from '../../../core/router/types';

export interface ProfileCenterProps {
  operatorName: string;
  onUpdateOperatorName: (name: string) => void;
  onView: (v: View) => void;
  onLockScreen: () => void;
  onToast: (title: string, desc: string) => void;
}

const ProfileCenter: React.FC<ProfileCenterProps> = ({
  operatorName,
  onUpdateOperatorName,
  onView,
  onLockScreen,
  onToast,
}) => {
  const [nickname, setNickname] = useState(operatorName);
  const [email, setEmail] = useState('ops-admin@pantheon.internal');
  const [phone, setPhone] = useState('138-0013-8000');
  const [mfaEnabled, setMfaEnabled] = useState(true);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      onToast('校验失败', '显示名称不能为空');
      return;
    }
    onUpdateOperatorName(nickname.trim());
    onToast('个人资料已保存', '右上角账号信息与操作审计署名已同步更新');
  };

  return (
    <PageContainer>
      <div className="page-head">
        <div>
          <div className="eyebrow">系统与个人 / 个人中心</div>
          <h1>
            <span>个人中心与安全会话</span>
            <span className="status-chip ok">MFA 已开启</span>
          </h1>
          <p>来自 Pantheon Base 的统一账号资料、安全验证状态与偏好配置管理</p>
        </div>
        <div className="head-buttons">
          <button type="button" className="btn" onClick={onLockScreen}>
            <Lock size={14} />
            <span>立即锁定屏幕</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onView('credentials')}
          >
            <KeyRound size={14} />
            <span>管理部署凭据</span>
          </button>
        </div>
      </div>

      <div className="panel p-5 mb-4 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-[var(--primary)] text-white text-[20px] font-bold grid place-items-center shrink-0">
            {(nickname || 'A').slice(0, 1).toUpperCase()}
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <strong className="text-[17px] text-[#151e2e]">{nickname || 'Administrator'}</strong>
              <span className="status-chip run">平台超级管理员</span>
              <span className="status-chip ok">跨业务域只读+发布</span>
            </div>
            <div className="text-[13px] text-[#667085] mt-1">
              账号：admin · 最近登录：今天 14:12 · 来源 IP 10.24.0.15
            </div>
          </div>
        </div>

        <dl className="kv-dl m-0 min-w-[260px]">
          <dt>联系邮箱</dt>
          <dd>{email}</dd>
          <dt>值班手机</dt>
          <dd className="tabular">{phone}</dd>
        </dl>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form className="panel p-5 lg:col-span-2" onSubmit={handleSave}>
          <div className="panel-heading">
            <span>基本信息</span>
            <span className="text-[12px] font-normal text-[#667085]">
              变更将同步到审批流与审计日志展示名称
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="form-field m-0">
              <span>登录用户名</span>
              <div className="search-input-wrap max-w-none w-full bg-[#f8fafc]">
                <User size={14} />
                <input type="text" value="admin" disabled />
              </div>
            </label>

            <label className="form-field m-0">
              <span>显示名称</span>
              <div className="search-input-wrap max-w-none w-full">
                <User size={14} />
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                />
              </div>
            </label>

            <label className="form-field m-0">
              <span>电子邮箱</span>
              <div className="search-input-wrap max-w-none w-full">
                <Mail size={14} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </label>

            <label className="form-field m-0">
              <span>联系电话</span>
              <div className="search-input-wrap max-w-none w-full">
                <Phone size={14} />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setNickname('Administrator');
                setEmail('ops-admin@pantheon.internal');
                setPhone('138-0013-8000');
              }}
            >
              恢复默认
            </button>
            <button type="submit" className="btn btn-primary">
              保存个人资料
            </button>
          </div>
        </form>

        <aside className="panel p-5 flex flex-col gap-4">
          <div className="panel-heading m-0">
            <span>会话与安全策略</span>
          </div>

          <div className="insight-box info m-0">
            <strong>二次验证 (TOTP MFA)</strong>
            <p>高危操作（生产发布、凭据导出、K8s 访问授权）均受二次会话校验保护。</p>
          </div>

          <button
            type="button"
            className="toggle-check m-0"
            onClick={() => {
              const next = !mfaEnabled;
              setMfaEnabled(next);
              onToast(
                next ? '已开启登录 MFA 保护' : '已关闭演示 MFA 提示',
                '生产变更门禁仍保持强制二次确认',
              );
            }}
          >
            <span className={`toggle-check-box ${mfaEnabled ? 'checked' : ''}`}>
              {mfaEnabled ? '✓' : ''}
            </span>
            <div>
              <strong>登录动态口令校验</strong>
              <small>与 Pantheon Base 安全中心保持一致</small>
            </div>
          </button>

          <button
            type="button"
            className="btn btn-wide justify-between"
            onClick={onLockScreen}
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={15} className="text-[var(--primary)]" />
              <span>离开工位时锁定会话</span>
            </span>
            <span className="kbd-chip">锁屏</span>
          </button>
        </aside>
      </div>
    </PageContainer>
  );
};

export default ProfileCenter;
