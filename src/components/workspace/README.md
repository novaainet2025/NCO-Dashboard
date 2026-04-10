# Workspace Components

Components for managing and selecting workspaces in the NCO Dashboard.

## WorkspaceManager

A comprehensive UI component for adding, viewing, and deleting workspaces.

### Features
- List all registered workspaces
- Add new workspaces with name, path, and description
- Delete non-default workspaces
- Refresh workspace list
- Error handling and loading states
- Responsive and compact mode support

### Usage

```tsx
import { WorkspaceManager } from '@/components/workspace';

function MyPage() {
  const handleWorkspaceChange = (workspaces) => {
    console.log('Workspaces updated:', workspaces);
  };

  return (
    <div className="p-4">
      <WorkspaceManager
        onWorkspaceChange={handleWorkspaceChange}
        compact={false}
      />
    </div>
  );
}
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `onWorkspaceChange` | `(workspaces: Workspace[]) => void` | `undefined` | Callback fired when workspace list changes |
| `compact` | `boolean` | `false` | Use compact text size |

### API Endpoints

The component integrates with the following API endpoints:

- `GET /api/file-tree/workspaces` - Load workspaces
- `POST /api/file-tree/workspaces` - Add workspace
- `DELETE /api/file-tree/workspaces?name=<name>` - Delete workspace

### Workspace Interface

```typescript
interface Workspace {
  name: string;
  path: string;
  description?: string;
  createdAt: string;
  isDefault?: boolean;
}
```

## WorkspaceSelector

A dropdown selector for switching between workspaces (uses WorkspaceContext).

### Usage

```tsx
import { WorkspaceSelector } from '@/components/workspace';

function Header() {
  return (
    <WorkspaceSelector
      showSettingsButton={true}
      compact={false}
    />
  );
}
```

## Integration Example

```tsx
import { WorkspaceManager, WorkspaceSelector } from '@/components/workspace';

function WorkspacePage() {
  const [showManager, setShowManager] = useState(false);

  return (
    <div>
      {/* Header with selector */}
      <div className="flex items-center justify-between p-4 border-b">
        <h1>File Explorer</h1>
        <WorkspaceSelector />
      </div>

      {/* Full manager view */}
      <div className="p-6">
        <WorkspaceManager onWorkspaceChange={(ws) => {
          console.log('Updated:', ws);
        }} />
      </div>
    </div>
  );
}
```

## Notes

- The default workspace cannot be deleted
- All paths must be absolute (e.g., `/mnt/d/my-project`)
- Workspace names must be unique
- Changes are persisted to the backend via the Vite plugin in development mode
