import {
  baseFoundationComponentKeys,
  type BaseFoundationComponentKey,
} from '@pantheon/base-ui';
import {
  businessOverlayComponentKeys,
  type BusinessOverlayComponentKey,
} from './businessOverlayComponentRegistry';

export { baseFoundationComponentKeys, type BaseFoundationComponentKey };

/**
 * Mirrors `pantheon-ops/frontend/src/core/router/componentRegistry.ts`.
 * Directly inherits all 23 Pantheon Base static foundation component keys from `@pantheon/base-ui`
 * and merges them with the 38 Ops `business/*` overlay component keys (61 total).
 */
export type RegisteredComponentKey =
  | BaseFoundationComponentKey
  | BusinessOverlayComponentKey;

export const allRegisteredComponentKeys: readonly RegisteredComponentKey[] = [
  ...baseFoundationComponentKeys,
  ...businessOverlayComponentKeys,
];

export function listRegisteredComponentKeys(): readonly RegisteredComponentKey[] {
  return allRegisteredComponentKeys;
}

export function hasRegisteredComponent(key: string): boolean {
  return (allRegisteredComponentKeys as readonly string[]).includes(key);
}
