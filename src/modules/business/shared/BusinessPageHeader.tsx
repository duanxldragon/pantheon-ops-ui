import React, { useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';
import { AppModal } from '../../../components';

export interface BusinessPageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
  onSecondaryAction?: (label: string) => void;
  badge?: React.ReactNode;
  extra?: React.ReactNode;
  exportPayload?: Record<string, unknown>;
}

const BusinessPageHeader: React.FC<BusinessPageHeaderProps> = ({
  eyebrow,
  title,
  description,
  action,
  onAction,
  onSecondaryAction,
  badge,
  extra,
  exportPayload,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const jsonPreview = JSON.stringify(
    exportPayload ?? {
      module: eyebrow,
      title,
      exportedAt: '2026-12-08T14:32:00+08:00',
      columnsVisible: true,
      filters: { status: '全部', sort: 'risk_desc' },
    },
    null,
    2,
  );

  const handleCopy = () => {
    void navigator.clipboard?.writeText(jsonPreview);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
    onSecondaryAction?.('视图配置 JSON 已复制到剪贴板');
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>
            <span>{title}</span>
            {badge}
          </h1>
          <p>{description}</p>
        </div>
        {extra ?? (
          <div className="head-buttons">
            <button
              type="button"
              className="btn"
              onClick={() => setExportOpen(true)}
            >
              导出视图
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onSecondaryAction?.('已同步最新实时状态')}
            >
              <RefreshCw size={14} />
              <span>刷新</span>
            </button>
            {action && (
              <button type="button" className="btn btn-primary" onClick={onAction}>
                {action}
              </button>
            )}
          </div>
        )}
      </div>

      <AppModal
        visible={exportOpen}
        size="md"
        title={`导出「${title}」视图配置`}
        subtitle="包含当前列定义、筛选条件与视角上下文，可用于分享或导入个人视图"
        onCancel={() => setExportOpen(false)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setExportOpen(false)}>
              关闭
            </button>
            <button type="button" className="btn" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? '已复制' : '复制 JSON'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setExportOpen(false);
                onSecondaryAction?.('已生成并导出视图配置文件 (.json)');
              }}
            >
              <Download size={14} />
              <span>下载视图 JSON</span>
            </button>
          </>
        }
      >
        <pre className="m-0 p-3.5 rounded-lg bg-[#0f172a] text-[#e2e8f0] font-mono text-[12px] leading-relaxed overflow-x-auto max-h-64">
          {jsonPreview}
        </pre>
      </AppModal>
    </>
  );
};

export default BusinessPageHeader;
