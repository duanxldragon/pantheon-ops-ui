import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { usePantheonTheme, type PantheonThemeKey } from './theme';

interface ThemeSwitcherProps {
  className?: string;
  showLabel?: boolean;
}

const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  className = '',
  showLabel = true,
}) => {
  const { theme, setTheme, options, activeTheme } = usePantheonTheme();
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

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-sm ${className}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="切换控制台主题色"
      >
        <Palette size={14} />
        {showLabel && <span>{activeTheme.label}</span>}
      </button>

      {open && (
        <div className="shell-popover-menu right-0 mt-1.5 w-64 p-1.5" role="menu">
          <div className="px-2.5 py-1.5 text-[11.5px] font-semibold text-[#667085]">
            外观主题色
          </div>
          {options.map((item) => {
            const active = item.key === theme;
            return (
              <button
                type="button"
                key={item.key}
                role="menuitem"
                className={`shell-menu-item ${active ? 'active' : ''}`}
                onClick={() => {
                  setTheme(item.key as PantheonThemeKey);
                  setOpen(false);
                }}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: item.accent }}
                />
                <span className="flex-1 min-w-0 text-left">
                  <strong className="block text-[12.5px] font-medium text-[#151e2e]">
                    {item.label}
                  </strong>
                  <small className="block text-[11px] text-[#667085] truncate">
                    {item.description}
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

export default ThemeSwitcher;
