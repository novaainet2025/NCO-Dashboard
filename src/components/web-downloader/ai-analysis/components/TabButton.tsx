/**
 * TabButton Component
 * Navigation tab button for the AI Analysis Dashboard
 */

import React from 'react';
import { cn } from '@/lib/utils';

export interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

export function TabButton({ active, onClick, icon, label }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200',
        active
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20'
          : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
