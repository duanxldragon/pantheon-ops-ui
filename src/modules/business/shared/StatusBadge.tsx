import React from 'react';
import { Tag } from '@arco-design/web-react';
import {
  IconCheckCircle,
  IconClockCircle,
  IconCloseCircle,
  IconExclamationCircle,
  IconSync,
} from '@arco-design/web-react/icon';
import type { Tone } from '../../../core/router/types';

export interface StatusBadgeProps {
  children: React.ReactNode;
  tone?: Tone | string;
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

function resolveTagMeta(tone: Tone | string): {
  color: 'red' | 'orange' | 'arcoblue' | 'gray' | 'green';
  icon: React.ReactNode;
} {
  switch (tone) {
    case 'danger':
    case 'error':
    case 'fail':
      return { color: 'red', icon: <IconCloseCircle /> };
    case 'warn':
    case 'warning':
      return { color: 'orange', icon: <IconExclamationCircle /> };
    case 'run':
    case 'info':
      return { color: 'arcoblue', icon: <IconSync /> };
    case 'idle':
    case 'muted':
    case 'default':
      return { color: 'gray', icon: <IconClockCircle /> };
    case 'ok':
    case 'success':
    default:
      return { color: 'green', icon: <IconCheckCircle /> };
  }
}

const StatusBadge: React.FC<StatusBadgeProps> = ({
  children,
  tone = 'ok',
  size = 'small',
  className,
}) => {
  const { color, icon } = resolveTagMeta(tone);

  return (
    <Tag
      size={size}
      color={color}
      icon={icon}
      className={className ? `whitespace-nowrap ${className}` : 'whitespace-nowrap'}
    >
      {children}
    </Tag>
  );
};

export default StatusBadge;
