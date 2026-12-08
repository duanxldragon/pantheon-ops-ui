import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import ThemeSwitcher from '../../../core/theme/ThemeSwitcher';

export interface LoginProps {
  notice?: string | null;
  onLoginSuccess: (username: string) => void;
}

const Login: React.FC<LoginProps> = ({ notice, onLoginSuccess }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [locale, setLocale] = useState<'zh-CN' | 'en-US'>('zh-CN');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isZh = locale === 'zh-CN';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!username.trim() || !password.trim()) {
      setErrorMsg(isZh ? '请输入用户名与登录密码' : 'Please enter username and password');
      return;
    }

    if (mfaRequired && mfaCode.trim().length < 6) {
      setErrorMsg(isZh ? '请输入 6 位动态验证码（演示可输入任意 6 位数字）' : 'Enter 6-digit MFA code');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      onLoginSuccess(username.trim() || 'Administrator');
    }, 240);
  };

  return (
    <div className="auth-login-page">
      <section className="auth-login-page__brand-pane">
        <div className="auth-login-page__brand-inner">
          <div className="auth-login-page__brand">
            <span className="auth-login-page__brand-mark" aria-hidden="true">
              P
            </span>
            <div>
              <strong className="block text-[18px] font-bold text-[#151e2e]">
                Pantheon Ops
              </strong>
              <span className="text-[13px] text-[#667085]">
                {isZh ? '统一运维与交付控制面' : 'Unified Operations & Delivery Console'}
              </span>
            </div>
          </div>

          <span className="status-chip run">
            <Sparkles size={13} />
            <span>{isZh ? '基于 Pantheon Base 企业底座' : 'Powered by Pantheon Base'}</span>
          </span>

          <h1 className="auth-login-page__headline">
            {isZh
              ? '让基础设施变更、服务交付与排障始终受控'
              : 'Keep infrastructure delivery and troubleshooting in control'}
          </h1>

          <p className="auth-login-page__description">
            {isZh
              ? '统一纳管 CMDB 主机资产、业务域拓扑、模板编排部署、文件分发与 Kubernetes 多集群可观测，保障每次生产变更安全可回溯。'
              : 'Manage CMDB assets, service topology, templated deployments, file distribution, and Kubernetes observability from a single unified plane.'}
          </p>

          <div className="auth-login-page__features">
            <span className="auth-login-feature-pill">
              <CheckCircle2 size={14} className="text-[#16a34a]" />
              <span>{isZh ? '多租户与业务域视角隔离' : 'Multi-tenant Viewpoint Isolation'}</span>
            </span>
            <span className="auth-login-feature-pill">
              <ShieldCheck size={14} className="text-[var(--primary)]" />
              <span>{isZh ? '最小权限与 MFA 二次验证' : 'Least-privilege & MFA Verification'}</span>
            </span>
            <span className="auth-login-feature-pill">
              <CheckCircle2 size={14} className="text-[#16a34a]" />
              <span>{isZh ? '可观测联合排障闭环' : 'Unified Observability Loop'}</span>
            </span>
          </div>

          <div className="auth-login-page__footer">
            Pantheon Platform · Base &amp; Ops Unified Console
          </div>
        </div>
      </section>

      <section className="auth-login-page__form-pane" aria-label="登录表单区域">
        <div className="auth-login-page__tools">
          <ThemeSwitcher />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLocale((prev) => (prev === 'zh-CN' ? 'en-US' : 'zh-CN'))}
            aria-label="切换语言"
          >
            <Globe size={14} />
            <span>{isZh ? '简体中文' : 'English'}</span>
          </button>
        </div>

        <div className="auth-login-card">
          <div className="mb-6">
            <span className="status-chip idle mb-3">
              {isZh ? '企业管理控制面' : 'Enterprise Control Plane'}
            </span>
            <h2 className="text-[22px] font-bold text-[#151e2e] m-0">
              {isZh ? '账号登录' : 'Sign in'}
            </h2>
            <p className="text-[13px] text-[#667085] mt-1.5 mb-0">
              {isZh
                ? '使用平台账号登录 Pantheon Ops 工作台'
                : 'Sign in with your platform operator account'}
            </p>
          </div>

          {notice && (
            <div className="insight-box mb-4 flex items-start gap-2.5">
              <AlertCircle size={16} className="text-[#b54708] shrink-0 mt-0.5" />
              <p>{notice}</p>
            </div>
          )}

          {errorMsg && (
            <div className="insight-box danger mb-4 flex items-start gap-2.5">
              <AlertCircle size={16} className="text-[#d92d20] shrink-0 mt-0.5" />
              <p className="text-[#b42318]">{errorMsg}</p>
            </div>
          )}

          <div className="insight-box info mb-5">
            <strong className="text-[#175cd3]">
              {isZh ? '安全接入提示' : 'Security Notice'}
            </strong>
            <p>
              {isZh
                ? '默认演示账号 admin / Admin@123，支持切换业务租户视角与锁屏保护。'
                : 'Demo operator account: admin / Admin@123 with tenant viewpoint switching.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="form-field m-0">
              <span>{isZh ? '用户名' : 'Username'}</span>
              <div className="search-input-wrap max-w-none w-full h-10">
                <User size={15} />
                <input
                  type="text"
                  value={username}
                  disabled={mfaRequired}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isZh ? '请输入用户名或邮箱' : 'Enter username'}
                  autoComplete="username"
                />
              </div>
            </label>

            <label className="form-field m-0">
              <span>{isZh ? '密码' : 'Password'}</span>
              <div className="search-input-wrap max-w-none w-full h-10">
                <Lock size={15} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  disabled={mfaRequired}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isZh ? '请输入登录密码' : 'Enter password'}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="border-0 bg-transparent text-[#667085] hover:text-[#151e2e] p-1"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {mfaRequired && (
              <label className="form-field m-0">
                <span>{isZh ? 'MFA 动态验证码' : 'MFA Code'}</span>
                <div className="search-input-wrap max-w-none w-full h-10">
                  <ShieldCheck size={15} />
                  <input
                    type="text"
                    maxLength={6}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={isZh ? '输入 6 位 TOTP 验证码' : '6-digit code'}
                  />
                </div>
              </label>
            )}

            <div className="flex items-center justify-between text-[12.5px] text-[#475467]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={mfaRequired}
                  onChange={(e) => setMfaRequired(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                <span>{isZh ? '启用 MFA 二次验证演示' : 'Simulate MFA Step'}</span>
              </label>
              <button
                type="button"
                className="border-0 bg-transparent text-[var(--primary)] font-medium p-0"
                onClick={() => {
                  setUsername('admin');
                  setPassword('Admin@123');
                  setMfaRequired(false);
                  setErrorMsg(null);
                }}
              >
                {isZh ? '填充默认凭据' : 'Fill Demo'}
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary h-11 w-full font-semibold mt-1"
              disabled={submitting}
            >
              {submitting
                ? isZh
                  ? '正在验证身份…'
                  : 'Signing in…'
                : mfaRequired
                  ? isZh
                    ? '验证 MFA 并登录'
                    : 'Verify & Sign In'
                  : isZh
                    ? '登录控制台'
                    : 'Sign In'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

export default Login;
