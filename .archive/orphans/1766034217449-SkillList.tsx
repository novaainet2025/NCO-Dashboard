import type { Skill } from '@/types/api';
import { SkillCard } from './SkillCard';

interface SkillListProps {
  skills: Skill[];
}

export function SkillList({ skills }: SkillListProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {skills.map((skill) => (
        <SkillCard key={skill.name} skill={skill} />
      ))}
    </div>
  );
}
