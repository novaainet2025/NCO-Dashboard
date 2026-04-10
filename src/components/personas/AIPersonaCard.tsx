import React from 'react';
import type { AIName } from '@/types/app';

interface AIPersonaMetadata {
  name: string;
  ai: AIName;
  role: string;
  icon: string;
  color: string;
  accentColor: string;
  characteristics: {
    primary: string;
    secondary: string;
    speed: string;
    strength: string;
    personality: string;
  };
  priorities: {
    '1': string;
    '2': string;
    '3': string;
  };
  description: string;
  tags: string[];
}

interface AIPersonaCardProps {
  persona: AIPersonaMetadata;
  onClick?: () => void;
}

export const AIPersonaCard: React.FC<AIPersonaCardProps> = ({ persona, onClick }) => {
  const cardStyle = {
    borderColor: persona.color,
    borderWidth: '2px',
  };

  const headerStyle = {
    backgroundColor: persona.color,
  };

  const iconStyle = {
    backgroundColor: persona.accentColor,
  };

  return (
    <div
      className="bg-card dark:bg-card rounded-lg shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1"
      style={cardStyle}
      onClick={onClick}
    >
      {/* Header */}
      <div className="p-4 rounded-t-lg text-white" style={headerStyle}>
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center text-2xl shadow-lg"
            style={iconStyle}
          >
            {persona.icon}
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold">{persona.name}</h3>
            <p className="text-sm opacity-90">{persona.role}</p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Characteristics */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-2">Characteristics</h4>
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary-foreground text-xs rounded-full">
              {persona.characteristics.primary}
            </span>
            <span className="px-2 py-1 bg-secondary/10 dark:bg-secondary/20 text-secondary dark:text-secondary-foreground text-xs rounded-full">
              {persona.characteristics.secondary}
            </span>
            <span className="px-2 py-1 bg-accent/10 dark:bg-accent/20 text-accent-foreground text-xs rounded-full">
              {persona.characteristics.speed}
            </span>
          </div>
        </div>

        {/* Strength */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-1">Strength</h4>
          <p className="text-sm dark:text-foreground">{persona.characteristics.strength}</p>
        </div>

        {/* Personality */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-1">Personality</h4>
          <p className="text-sm italic dark:text-foreground">{persona.characteristics.personality}</p>
        </div>

        {/* Priorities */}
        <div>
          <h4 className="text-sm font-semibold text-muted-foreground mb-2">Priorities</h4>
          <ol className="list-decimal list-inside space-y-1 text-sm dark:text-foreground">
            <li>{persona.priorities['1']}</li>
            <li>{persona.priorities['2']}</li>
            <li>{persona.priorities['3']}</li>
          </ol>
        </div>

        {/* Description */}
        <div>
          <p className="text-sm text-muted-foreground italic">{persona.description}</p>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 pt-2 border-t dark:border-border">
          {persona.tags.map((tag) => (
            <span
              key={tag}
              className="px-2 py-1 bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground text-xs rounded"
            >
              #{tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
