/**
 * ViewModeSelector - 뷰 모드 선택 탭
 */

import { memo } from 'react';
import { LucideIcon, Network, GitBranch, FileCode, Activity } from 'lucide-react';

type ViewMode = 'topology' | 'dependency' | 'uml' | 'flow';

interface ViewModeConfig {
  label: string;
  labelKo: string;
  icon: LucideIcon;
}

interface ViewModeSelectorProps {
  activeView: ViewMode;
  onViewChange: (view: ViewMode) => void;
  viewModes: Record<ViewMode, ViewModeConfig>;
}

export const ViewModeSelector = memo(function ViewModeSelector({
  activeView,
  onViewChange,
  viewModes
}: ViewModeSelectorProps) {
  const modes: ViewMode[] = ['topology', 'dependency', 'uml', 'flow'];

  return (
    <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
      {modes.map((mode) => {
        const config = viewModes[mode];
        const Icon = config.icon;
        const isActive = activeView === mode;

        return (
          <button
            key={mode}
            onClick={() => onViewChange(mode)}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium
              transition-all duration-200
              ${isActive
                ? 'bg-blue-600 text-white shadow-lg'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }
            `}
            title={config.labelKo}
          >
            <Icon className="w-4 h-4" />
            <span className="hidden lg:inline">{config.labelKo}</span>
          </button>
        );
      })}
    </div>
  );
});
