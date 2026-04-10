/**
 * ActionButton Component
 * Action button for element extraction
 */

import React from 'react';

export interface ActionButtonProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}

export function ActionButton({ label, icon, onClick }: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-bold text-gray-300 transition-all border border-white/5 active:scale-95"
    >
      {icon}
      {label}
    </button>
  );
}
