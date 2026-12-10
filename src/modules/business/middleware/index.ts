import React from 'react';
import type { View } from '../../../core/router/types';
import MiddlewareInstanceWorkbench from './MiddlewareInstanceWorkbench';

export const RedisInstancePage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = (props) =>
  React.createElement(MiddlewareInstanceWorkbench, { kind: 'Redis', ...props });

export const MqInstancePage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = (props) =>
  React.createElement(MiddlewareInstanceWorkbench, { kind: 'MQ', ...props });

export const GatewayInstancePage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = (props) =>
  React.createElement(MiddlewareInstanceWorkbench, { kind: 'Nginx', ...props });
