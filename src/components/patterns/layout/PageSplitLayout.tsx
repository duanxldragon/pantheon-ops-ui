import React from 'react';

interface PageSplitLayoutProps {
  leftRail?: React.ReactNode;
  rightRail?: React.ReactNode;
  variant?: '2-insight' | '3-cmdb' | '3-wide';
  children: React.ReactNode;
  className?: string;
}

const PageSplitLayout: React.FC<PageSplitLayoutProps> = ({
  leftRail,
  rightRail,
  variant = '2-insight',
  children,
  className,
}) => {
  const layoutClass =
    variant === '3-cmdb'
      ? 'split-3-cmdb'
      : variant === '3-wide'
        ? 'split-3-wide'
        : 'split-2-insight';

  return (
    <div className={className ? `${layoutClass} ${className}` : layoutClass}>
      {leftRail}
      {children}
      {rightRail}
    </div>
  );
};

export default PageSplitLayout;
