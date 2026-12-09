import React from 'react';
import type { View } from '../../../../core/router/types';
import DeployExecutionWorkbench from './DeployExecutionWorkbench';

export interface DeployTaskListProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const DeployTaskList: React.FC<DeployTaskListProps> = ({ onView, onToast }) => (
  <DeployExecutionWorkbench
    fixedMode="list"
    onView={onView}
    onToast={onToast}
  />
);

export default DeployTaskList;
