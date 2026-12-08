import React from 'react';

type SideRailTone = 'neutral' | 'warning' | 'danger';

export const SideRailPanel: React.FC<{
  title?: React.ReactNode;
  extra?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, extra, className, children }) => (
  <aside className={className ? `col-right ${className}` : 'col-right'}>
    {(title || extra) && (
      <div className="panel-heading">
        {title ? <span>{title}</span> : <span />}
        {extra ? <div>{extra}</div> : null}
      </div>
    )}
    {children}
  </aside>
);

export const SideRailStack: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className, children }) => (
  <div className={className ? `flex flex-col gap-2 ${className}` : 'flex flex-col gap-2'}>
    {children}
  </div>
);

export const SideRailItem: React.FC<{
  label?: React.ReactNode;
  value?: React.ReactNode;
  description?: React.ReactNode;
  tone?: SideRailTone;
  className?: string;
}> = ({ label, value, description, tone = 'neutral', className }) => {
  const toneClass =
    tone === 'danger'
      ? 'border-[#fecdca] bg-[#fef3f2]'
      : tone === 'warning'
        ? 'border-[#fedf89] bg-[#fffaeb]'
        : 'border-[#edf1f6] bg-[#f8fafc]';

  return (
    <div className={`p-3 rounded-lg border ${toneClass} ${className ?? ''}`}>
      {label ? <span className="block text-[12px] text-[#667085]">{label}</span> : null}
      {value ? <strong className="block text-[14px] text-[#151e2e] mt-0.5 tabular">{value}</strong> : null}
      {description ? <small className="block text-[12px] text-[#475467] mt-0.5">{description}</small> : null}
    </div>
  );
};

export const SideRailNote: React.FC<{
  title?: React.ReactNode;
  description?: React.ReactNode;
  tone?: SideRailTone;
  className?: string;
}> = ({ title, description, tone = 'neutral', className }) => {
  const boxTone = tone === 'danger' ? 'danger' : tone === 'warning' ? '' : 'info';
  return (
    <div className={`insight-box ${boxTone} ${className ?? ''}`}>
      {title ? <strong>{title}</strong> : null}
      {description ? <p>{description}</p> : null}
    </div>
  );
};
