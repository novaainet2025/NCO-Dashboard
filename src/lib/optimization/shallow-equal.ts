/**
import { Check } from 'lucide-react';

 * Shallow Equality Checker for React.memo
 *
 * Utilities for optimizing component re-renders with React.memo
 * and custom comparison functions.
 *
 * @module lib/optimization/shallow-equal
 */

/**
 * Shallow equality check for objects
 */
export function shallowEqual<T extends Record<string, any>>(
  objA: T | null | undefined,
  objB: T | null | undefined
): boolean {
  if (objA === objB) return true;
  if (!objA || !objB) return false;

  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB);

  if (keysA.length !== keysB.length) return false;

  return keysA.every((key) => objA[key] === objB[key]);
}

/**
 * Shallow equality check for arrays
 */
export function shallowEqualArray<T>(arrA: T[] | null | undefined, arrB: T[] | null | undefined): boolean {
  if (arrA === arrB) return true;
  if (!arrA || !arrB) return false;
  if (arrA.length !== arrB.length) return false;

  return arrA.every((item, index) => item === arrB[index]);
}

/**
 * Deep equality check (for complex nested objects)
 * Use sparingly - can be expensive
 */
export function deepEqual(a: any, b: any): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== 'object' || typeof b !== 'object') return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) return false;

  return keysA.every((key) => {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    return deepEqual(a[key], b[key]);
  });
}

/**
 * Create a custom comparison function for React.memo
 * that only compares specific props
 */
export function createPropsComparer<T extends Record<string, any>>(
  propsToCompare: (keyof T)[]
): (prevProps: T, nextProps: T) => boolean {
  return (prevProps: T, nextProps: T) => {
    return propsToCompare.every((key) => prevProps[key] === nextProps[key]);
  };
}

/**
 * Check if two arrays contain the same items (order-independent)
 */
export function sameMembers<T>(arrA: T[], arrB: T[]): boolean {
  if (arrA.length !== arrB.length) return false;
  const setB = new Set(arrB);
  return arrA.every((item) => setB.has(item));
}
