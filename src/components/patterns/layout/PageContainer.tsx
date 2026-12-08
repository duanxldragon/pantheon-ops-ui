import React from 'react';

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

const PageContainer: React.FC<PageContainerProps> = ({ children, className, ...rest }) => (
  <main className={className ? `screen ${className}` : 'screen'} {...rest}>
    {children}
  </main>
);

export default PageContainer;
