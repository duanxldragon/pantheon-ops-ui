import React from 'react';

export interface PageEmptyProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}

const PageEmpty: React.FC<PageEmptyProps> = ({ title, description, action }) => (
  <div className="py-16 px-6 text-center">
    <p className="text-[14px] font-medium text-[#151e2e] mb-2">{title}</p>
    {description ? <p className="text-[12.5px] text-[#667085] mb-4">{description}</p> : null}
    {action}
  </div>
);

export default PageEmpty;
