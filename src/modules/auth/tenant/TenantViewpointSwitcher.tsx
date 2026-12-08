import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, X } from 'lucide-react';

export interface TenantOption {
  id: string;
  name: string;
  code: string;
  desc: string;
}

export const PLATFORM_VIEWPOINT: TenantOption = {
  id: 'platform',
  name: '平台视角',
  code: 'ALL',
  desc: '全局基础设施与跨业务域视图',
};

export const TENANT_OPTIONS: TenantOption[] = [
  PLATFORM_VIEWPOINT,
  { id: 'order', name: '订单中心', code: 'ORD', desc: '核心交易与支付域资源隔离' },
  { id: 'member', name: '会员中心', code: 'MBR', desc: '账号体系与认证链路资源' },
  { id: 'goods', name: '商品中心', code: 'GDS', desc: '供应链与库存服务域' },
];

export const TenantViewpointSwitcher: React.FC<{
  value: string;
  onChange: (id: string) => void;
}> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const current = TENANT_OPTIONS.find((item) => item.id === value) ?? PLATFORM_VIEWPOINT;
  const isPinned = current.id !== 'platform';

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        className={`btn tenant-viewpoint-trigger ${isPinned ? 'pinned' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="切换业务租户视角"
      >
        <Eye size={14} />
        <span className="hidden xl:inline">{current.name}</span>
        <span className="tenant-code-tag">{current.code}</span>
        <ChevronDown size={13} className="text-[#667085]" />
      </button>

      {open && (
        <div className="shell-popover-menu right-0 mt-1.5 w-64 p-1.5" role="menu">
          <div className="px-2.5 py-1.5 text-[11.5px] font-semibold text-[#667085]">
            工作视角与租户边界
          </div>
          {TENANT_OPTIONS.map((item) => {
            const active = item.id === current.id;
            return (
              <button
                type="button"
                key={item.id}
                role="menuitem"
                className={`shell-menu-item ${active ? 'active' : ''}`}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                }}
              >
                <span className="tenant-code-tag shrink-0">{item.code}</span>
                <span className="flex-1 min-w-0 text-left">
                  <strong className="block text-[12.5px] font-medium text-[#151e2e]">
                    {item.name}
                  </strong>
                  <small className="block text-[11px] text-[#667085] truncate">
                    {item.desc}
                  </small>
                </span>
                {active && <Check size={14} className="text-[var(--primary)] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const TenantViewpointBanner: React.FC<{
  value: string;
  onExit: () => void;
}> = ({ value, onExit }) => {
  const current = TENANT_OPTIONS.find((item) => item.id === value);
  if (!current || current.id === 'platform') return null;

  return (
    <output className="tenant-viewpoint-banner">
      <span className="tenant-code-tag">视角已锁定 · {current.code}</span>
      <span className="text-[12.5px] text-[#344054]">
        当前以 <strong>{current.name}</strong> 租户视角运行，所有列表、发布与变更操作将限定在该业务域范围内。
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-sm ml-auto"
        onClick={onExit}
      >
        <X size={13} />
        <span>返回平台视角</span>
      </button>
    </output>
  );
};
