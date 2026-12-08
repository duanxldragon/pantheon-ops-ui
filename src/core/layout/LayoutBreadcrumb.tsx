import React from 'react';
import { sectionMap, sectionTitles, viewTitles } from '../router/modules';
import type { View } from '../router/types';

export interface LayoutBreadcrumbProps {
  view: View;
  onView: (v: View) => void;
}

const LayoutBreadcrumb: React.FC<LayoutBreadcrumbProps> = ({ view, onView }) => {
  const currentSection = sectionMap[view];
  return (
    <nav className="breadcrumbs" aria-label="面包屑导航">
      <button type="button" onClick={() => onView('dashboard')}>
        首页
      </button>
      {view !== 'dashboard' && (
        <>
          <span aria-hidden="true">/</span>
          <b>{sectionTitles[currentSection]}</b>
          {viewTitles[view] !== sectionTitles[currentSection] && (
            <>
              <span aria-hidden="true">/</span>
              <em>{viewTitles[view]}</em>
            </>
          )}
        </>
      )}
    </nav>
  );
};

export default LayoutBreadcrumb;
