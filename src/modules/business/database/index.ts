import React from 'react';
import type { View } from '../../../core/router/types';
import DatabaseInstanceWorkbench from './DatabaseInstanceWorkbench';

export const MysqlInstancePage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = (props) =>
  React.createElement(DatabaseInstanceWorkbench, { engine: 'MySQL', ...props });

export const PostgresInstancePage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = (props) =>
  React.createElement(DatabaseInstanceWorkbench, {
    engine: 'PostgreSQL',
    ...props,
  });
