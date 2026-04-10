import type { MCP } from '@/types/api';
import { MCPCard } from './MCPCard';

interface MCPListProps {
  mcps: MCP[];
}

export function MCPList({ mcps }: MCPListProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {mcps.map((mcp) => (
        <MCPCard key={mcp.name} mcp={mcp} />
      ))}
    </div>
  );
}
