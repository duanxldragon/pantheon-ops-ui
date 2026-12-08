import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type { Tone } from '../../../core/router/types';

export interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: Tone | string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ children, tone = 'ok' }) => {
  const icon =
    tone === 'danger' ? (
      <XCircle size={13} />
    ) : tone === 'warn' ? (
      <AlertTriangle size={13} />
    ) : tone === 'run' ? (
      <RefreshCw size={13} />
    ) : tone === 'idle' ? (
      <Clock size={13} />
    ) : (
      <CheckCircle2 size={13} />
    );

  return (
    <span className={`status-chip ${tone}`}>
      {icon}
      <span>{children}</span>
    </span>
  );
};

export default StatusBadge;
