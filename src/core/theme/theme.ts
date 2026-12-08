import { useCallback, useEffect, useState } from 'react';

export type PantheonThemeKey = 'indigo' | 'emerald' | 'violet' | 'slate';
export type ShellDensityMode = 'comfortable' | 'compact';

export interface PantheonThemeOption {
  key: PantheonThemeKey;
  label: string;
  description: string;
  accent: string;
  hover: string;
  soft: string;
}

const PANTHEON_THEME_STORAGE_KEY = 'pantheon_ops_theme';
const PANTHEON_DENSITY_STORAGE_KEY = 'pantheon_ops_density';
const PANTHEON_THEME_EVENT = 'pantheon-ops-theme-change';

export const pantheonThemeOptions: PantheonThemeOption[] = [
  {
    key: 'indigo',
    label: '海蓝（默认）',
    description: '标准控制台强调色，清晰克制',
    accent: '#155eef',
    hover: '#0f4cd4',
    soft: '#eef4ff',
  },
  {
    key: 'emerald',
    label: '翡翠绿',
    description: '低疲劳运维监控与稳态视角',
    accent: '#059669',
    hover: '#047857',
    soft: '#ecfdf5',
  },
  {
    key: 'violet',
    label: '靛紫',
    description: '高区分度研发与发布编排主题',
    accent: '#6d28d9',
    hover: '#5b21b6',
    soft: '#f5f3ff',
  },
  {
    key: 'slate',
    label: '石墨灰',
    description: '极简中性工程控制台风格',
    accent: '#334155',
    hover: '#1e293b',
    soft: '#f1f5f9',
  },
];

const themeMap = new Map<PantheonThemeKey, PantheonThemeOption>(
  pantheonThemeOptions.map((item) => [item.key, item]),
);

export function normalizeTheme(value?: string | null): PantheonThemeKey {
  return value && themeMap.has(value as PantheonThemeKey)
    ? (value as PantheonThemeKey)
    : 'indigo';
}

export function getStoredPantheonTheme(): PantheonThemeKey {
  if (typeof window === 'undefined') return 'indigo';
  return normalizeTheme(window.localStorage.getItem(PANTHEON_THEME_STORAGE_KEY));
}

export function applyPantheonTheme(theme: PantheonThemeKey) {
  if (typeof document === 'undefined') return;
  const option = themeMap.get(normalizeTheme(theme)) ?? pantheonThemeOptions[0];
  const root = document.documentElement;
  root.dataset.pantheonTheme = option.key;
  root.style.setProperty('--primary', option.accent);
  root.style.setProperty('--primary-hover', option.hover);
  root.style.setProperty('--primary-soft', option.soft);
  window.localStorage.setItem(PANTHEON_THEME_STORAGE_KEY, option.key);
  window.dispatchEvent(new CustomEvent<PantheonThemeKey>(PANTHEON_THEME_EVENT, { detail: option.key }));
}

export function getStoredDensityMode(): ShellDensityMode {
  if (typeof window === 'undefined') return 'comfortable';
  return window.localStorage.getItem(PANTHEON_DENSITY_STORAGE_KEY) === 'compact'
    ? 'compact'
    : 'comfortable';
}

export function applyDensityMode(mode: ShellDensityMode) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.pantheonDensity = mode;
  window.localStorage.setItem(PANTHEON_DENSITY_STORAGE_KEY, mode);
}

export function usePantheonTheme() {
  const [theme, setTheme] = useState<PantheonThemeKey>(() => getStoredPantheonTheme());

  useEffect(() => {
    applyPantheonTheme(theme);
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<PantheonThemeKey>).detail;
      setTheme(normalizeTheme(next));
    };
    window.addEventListener(PANTHEON_THEME_EVENT, onChange);
    return () => window.removeEventListener(PANTHEON_THEME_EVENT, onChange);
  }, []);

  const updateTheme = useCallback((nextTheme: PantheonThemeKey) => {
    const normalized = normalizeTheme(nextTheme);
    setTheme(normalized);
    applyPantheonTheme(normalized);
  }, []);

  return {
    theme,
    setTheme: updateTheme,
    options: pantheonThemeOptions,
    activeTheme: themeMap.get(theme) ?? pantheonThemeOptions[0],
  };
}
