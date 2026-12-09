import React from 'react';
import type { View } from '../../../../core/router/types';
import DeployExecutionWorkbench from './DeployExecutionWorkbench';

export interface DeployTaskDetailProps {
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}

const DeployTaskDetail: React.FC<DeployTaskDetailProps> = ({
  onView,
  onToast,
}) => (
  <DeployExecutionWorkbench
    fixedMode="detail"
    onView={onView}
    onToast={onToast}
  />
);

export default DeployTaskDetail;
