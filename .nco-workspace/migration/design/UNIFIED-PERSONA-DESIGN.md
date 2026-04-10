# UnifiedPersonaManager Design Document

**Phase**: 3.4
**Created**: 2025-11-27
**Status**: Design Complete

---

## Executive Summary

This document outlines the design for consolidating two persona-related pages (`/ai-personas` and `/persona-management`) into a single, unified `UnifiedPersonaManager` component. This consolidation will:

- Eliminate code duplication (estimated 40-50% reduction)
- Provide a consistent UX across persona management
- Unify two different persona data models into one coherent system
- Reduce cognitive load for users (one place for all persona operations)

---

## 1. Current State Analysis

### 1.1 AIPersonasDashboard (`/ai-personas`)

**File**: `/mnt/d/NCO-Dashboard/src/pages/AIPersonasDashboard.tsx`
**Lines of Code**: 420 lines
**Route**: `/ai-personas`

#### Features:
- **Gallery View**: Grid of persona cards with visual metadata
- **Filtering**: Tag-based filtering
- **Sorting**: By name or role
- **CRUD Operations**: Create, Edit, Delete AI personas
- **Visual Editor**: Modal-based form with icon/color pickers
- **Navigation**: Click persona to filter dashboard by AI

#### Data Model: AIPersonaMetadata
```typescript
interface AIPersonaMetadata {
  name: string;
  ai: AIName;
  role: string;
  icon: string;               // Emoji
  color: string;              // Hex color
  accentColor: string;        // Hex color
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
```

#### API Endpoints:
```
GET    /api/personas/ai-metadata          - List all AI metadata
POST   /api/personas/ai-metadata          - Create new AI metadata
PUT    /api/personas/ai-metadata/{ai}     - Update AI metadata
DELETE /api/personas/ai-metadata/{ai}     - Delete AI metadata
```

#### UI Components:
- `AIPersonaCard` - Rich visual card with icon, colors, characteristics
- Modal editor with color pickers
- Tag filtering dropdown
- Sort controls

---

### 1.2 PersonaManagementPage (`/persona-management`)

**File**: `/mnt/d/NCO-Dashboard/src/pages/PersonaManagementPage.tsx`
**Lines of Code**: 295 lines
**Route**: `/persona-management`

#### Features:
- **List View**: Simple card grid of personas
- **CRUD Operations**: Create, Edit, Delete personas
- **Text Editor**: Form-based editor (no visual styling)
- **Inheritance**: Persona inheritance system
- **Prompt Management**: Define AI prompts

#### Data Model: Persona
```typescript
interface Persona {
  name: string;
  ai: string;
  prompt: string;
  inherits?: string;         // Persona inheritance
  tags?: string[];
}
```

#### API Endpoints:
```
GET    /api/personas           - List all personas
POST   /api/personas           - Create new persona
PUT    /api/personas/{name}    - Update persona
DELETE /api/personas/{name}    - Delete persona
```

#### UI Components:
- Simple card with text display
- Inline form editor
- No visual styling (colors/icons)
- Tags as comma-separated input

---

## 2. Feature Comparison Matrix

| Feature | AIPersonasDashboard | PersonaManagementPage | Unified Solution |
|---------|---------------------|----------------------|------------------|
| **Data Focus** | Visual metadata (icon, colors, characteristics) | Prompt-based configs | Both (unified model) |
| **View Mode** | Gallery (cards) | List (simple cards) | Multi-view: Gallery / List / Editor |
| **Visual Customization** | Icon, color, accentColor | None | Full visual customization |
| **Prompt Management** | None | Full prompt editor | Full prompt editor |
| **Inheritance** | None | Yes (`inherits` field) | Yes (inherited) |
| **Characteristics** | Primary, secondary, speed, strength, personality | None | Full characteristics |
| **Priorities** | 3-level priority list | None | 3-level priority list |
| **Tags** | Yes (with filtering) | Yes (basic) | Yes (with filtering) |
| **Filtering** | By tag | None | By tag, AI type, status |
| **Sorting** | By name, role | None | By name, role, AI type, date |
| **Edit Mode** | Modal | Inline form | Both (user preference) |
| **Click Action** | Navigate to filtered dashboard | Edit persona | Configurable |
| **API** | `/api/personas/ai-metadata` | `/api/personas` | Unified `/api/personas/unified` |

---

## 3. Unified Data Model

### 3.1 UnifiedPersona Interface

Combines both models into one comprehensive interface:

```typescript
/**
 * Unified Persona Model
 * Combines AIPersonaMetadata + Persona into single entity
 */
export interface UnifiedPersona {
  // Core Identity
  id: string;                    // UUID (auto-generated)
  name: string;                  // Display name (e.g., "Code Sentinel")
  ai: AIName;                    // AI provider

  // Visual Metadata (from AIPersonasDashboard)
  icon?: string;                 // Emoji icon (default: '🤖')
  color?: string;                // Primary color (default: '#6366F1')
  accentColor?: string;          // Accent color (default: '#4F46E5')
  role?: string;                 // Role description

  // Characteristics (from AIPersonasDashboard)
  characteristics?: {
    primary: string;             // Primary trait
    secondary: string;           // Secondary trait
    speed: string;               // Speed characteristic
    strength: string;            // Core strength
    personality: string;         // Personality description
  };

  // Priorities (from AIPersonasDashboard)
  priorities?: {
    '1': string;
    '2': string;
    '3': string;
  };

  // Prompt Management (from PersonaManagementPage)
  prompt?: string;               // System prompt
  inherits?: string;             // Parent persona ID

  // Common Fields
  description?: string;          // Detailed description
  tags?: string[];               // Tags for filtering

  // Metadata
  createdAt: number;             // Timestamp
  updatedAt: number;             // Timestamp
  createdBy?: string;            // User/AI who created
  enabled: boolean;              // Active status (default: true)
}
```

### 3.2 Type Guards

```typescript
/**
 * Check if persona has visual metadata
 */
export function hasVisualMetadata(persona: UnifiedPersona): boolean {
  return !!(persona.icon || persona.color || persona.characteristics);
}

/**
 * Check if persona has prompt configuration
 */
export function hasPromptConfig(persona: UnifiedPersona): boolean {
  return !!(persona.prompt || persona.inherits);
}

/**
 * Get persona inheritance chain
 */
export function getInheritanceChain(
  persona: UnifiedPersona,
  allPersonas: UnifiedPersona[]
): UnifiedPersona[] {
  const chain: UnifiedPersona[] = [persona];
  let current = persona;

  while (current.inherits) {
    const parent = allPersonas.find(p => p.id === current.inherits);
    if (!parent || chain.includes(parent)) break; // Prevent circular refs
    chain.push(parent);
    current = parent;
  }

  return chain;
}
```

---

## 4. UnifiedPersonaManager Component Design

### 4.1 Component Structure

```
UnifiedPersonaManager/
├── index.tsx                    // Main component
├── PersonaGallery.tsx          // Gallery view (from AIPersonasDashboard)
├── PersonaList.tsx             // List view (from PersonaManagementPage)
├── PersonaEditor.tsx           // Unified editor (modal/inline)
├── PersonaCard.tsx             // Rich card component
├── PersonaFilters.tsx          // Filtering controls
├── PersonaPreview.tsx          // Preview pane
├── AIProviderSettings.tsx      // AI-specific settings
└── hooks/
    ├── usePersonas.tsx         // Fetch/manage personas
    ├── usePersonaEditor.tsx    // Editor state management
    └── usePersonaFilters.tsx   // Filtering logic
```

### 4.2 View Modes

```typescript
type ViewMode = 'gallery' | 'list' | 'editor' | 'settings';

interface ViewModeConfig {
  mode: ViewMode;
  defaultView: 'gallery';       // Start in gallery mode
  allowedViews: ViewMode[];     // User can switch between views
  editorMode: 'modal' | 'inline'; // How editor is displayed
}
```

**Gallery View**: Visual cards with icons, colors (inherited from AIPersonasDashboard)
**List View**: Compact list with prompt info (inherited from PersonaManagementPage)
**Editor View**: Full-screen editor for detailed editing
**Settings View**: AI provider-specific settings

### 4.3 Main Component API

```typescript
interface UnifiedPersonaManagerProps {
  // View control
  defaultView?: ViewMode;
  allowedViews?: ViewMode[];

  // Data
  initialPersonas?: UnifiedPersona[];

  // Callbacks
  onPersonaSelect?: (persona: UnifiedPersona) => void;
  onPersonaCreate?: (persona: UnifiedPersona) => void;
  onPersonaUpdate?: (persona: UnifiedPersona) => void;
  onPersonaDelete?: (personaId: string) => void;

  // Filters
  defaultFilters?: {
    tags?: string[];
    aiTypes?: AIName[];
    enabled?: boolean;
  };

  // UI preferences
  enableVisualEditor?: boolean;  // Show icon/color pickers (default: true)
  enablePromptEditor?: boolean;  // Show prompt editor (default: true)
  enableInheritance?: boolean;   // Enable persona inheritance (default: true)
  editorMode?: 'modal' | 'inline';

  // Actions
  onNavigateToDashboard?: (ai: AIName) => void; // Click action
}
```

---

## 5. Component Breakdown

### 5.1 PersonaGallery Component

**Purpose**: Grid view with visual cards (from AIPersonasDashboard)
**Props**:
```typescript
interface PersonaGalleryProps {
  personas: UnifiedPersona[];
  selectedId?: string;
  onSelect: (persona: UnifiedPersona) => void;
  onEdit: (persona: UnifiedPersona) => void;
  onDelete: (personaId: string) => void;
  filterTag?: string;
  sortBy?: 'name' | 'role' | 'ai' | 'createdAt';
}
```

**Features**:
- Grid layout (responsive: 1/2/3 columns)
- Hover actions (Edit, Delete buttons)
- Tag filtering
- Sort controls
- Click to navigate or edit

---

### 5.2 PersonaList Component

**Purpose**: Compact list view (from PersonaManagementPage)
**Props**:
```typescript
interface PersonaListProps {
  personas: UnifiedPersona[];
  selectedId?: string;
  onSelect: (persona: UnifiedPersona) => void;
  onEdit: (persona: UnifiedPersona) => void;
  onDelete: (personaId: string) => void;
  showPrompts?: boolean;  // Show prompt preview
  showInheritance?: boolean; // Show inheritance chain
}
```

**Features**:
- List layout (table-like)
- Inline prompt preview
- Inheritance indicator
- Quick actions

---

### 5.3 PersonaEditor Component

**Purpose**: Unified editor for creating/editing personas
**Props**:
```typescript
interface PersonaEditorProps {
  mode: 'create' | 'edit';
  persona?: UnifiedPersona;
  mode: 'modal' | 'inline';

  // Feature flags
  enableVisualEditor?: boolean;
  enablePromptEditor?: boolean;
  enableInheritance?: boolean;

  // Available options
  availableAIs: AIName[];
  availableParents: UnifiedPersona[];

  // Callbacks
  onSave: (persona: UnifiedPersona) => void;
  onCancel: () => void;
}
```

**Sections**:
1. **Core Identity** (always shown)
   - Name, AI provider, Role

2. **Visual Metadata** (optional, default: enabled)
   - Icon picker (emoji selector)
   - Color pickers (primary + accent)
   - Preview pane

3. **Characteristics** (optional, default: enabled)
   - Primary, Secondary, Speed, Strength, Personality
   - Collapsible section

4. **Priorities** (optional, default: enabled)
   - 3-level priority list
   - Drag-to-reorder

5. **Prompt Configuration** (optional, default: enabled)
   - Prompt textarea with syntax highlighting
   - Inheritance selector
   - Inherited prompt preview (read-only)

6. **Tags & Metadata** (always shown)
   - Tag input (comma-separated or chips)
   - Description textarea
   - Status toggle (enabled/disabled)

**Validation**:
```typescript
interface ValidationRules {
  name: { required: true, minLength: 3, maxLength: 50 };
  ai: { required: true };
  role: { maxLength: 100 };
  prompt: { maxLength: 5000 };
  description: { maxLength: 500 };
  tags: { maxItems: 10, maxLength: 20 };
  inherits: { preventCircular: true }; // No circular inheritance
}
```

---

### 5.4 PersonaCard Component

**Purpose**: Reusable rich card (enhanced AIPersonaCard)
**Props**:
```typescript
interface PersonaCardProps {
  persona: UnifiedPersona;
  variant: 'gallery' | 'compact' | 'detailed';
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
  showPrompt?: boolean;
  showInheritance?: boolean;
}
```

**Variants**:
- **gallery**: Full visual card with all metadata (AIPersonasDashboard style)
- **compact**: Minimal card for list view (PersonaManagementPage style)
- **detailed**: Expanded card with prompt preview

---

### 5.5 PersonaFilters Component

**Purpose**: Unified filtering/sorting controls
**Props**:
```typescript
interface PersonaFiltersProps {
  personas: UnifiedPersona[];

  // Current filters
  filters: {
    tags?: string[];
    aiTypes?: AIName[];
    enabled?: boolean;
    hasVisuals?: boolean;
    hasPrompts?: boolean;
    search?: string;
  };

  // Current sort
  sortBy: 'name' | 'role' | 'ai' | 'createdAt' | 'updatedAt';
  sortOrder: 'asc' | 'desc';

  // Callbacks
  onFiltersChange: (filters: typeof filters) => void;
  onSortChange: (sortBy: typeof sortBy, order: typeof sortOrder) => void;

  // Stats
  showStats?: boolean; // Show "X of Y personas" count
}
```

**Filter Options**:
- **Search**: Full-text search (name, role, description, tags)
- **AI Type**: Multi-select dropdown
- **Tags**: Multi-select with tag chips
- **Status**: Enabled / Disabled / All
- **Has Visuals**: Filter personas with/without visual metadata
- **Has Prompts**: Filter personas with/without prompt configs
- **Inheritance**: Show only parent/child personas

**Sort Options**:
- Name (A-Z / Z-A)
- Role (A-Z / Z-A)
- AI Type (grouped)
- Created Date (newest/oldest)
- Updated Date (recently modified)

---

### 5.6 AIProviderSettings Component

**Purpose**: AI-specific settings per persona
**Props**:
```typescript
interface AIProviderSettingsProps {
  persona: UnifiedPersona;
  aiProvider: AIName;

  // Provider-specific settings
  settings: {
    gemini?: GeminiSettings;
    codex?: CodexSettings;
    ollama?: OllamaSettings;
    // ... other providers
  };

  onSettingsChange: (settings: typeof settings) => void;
}

interface GeminiSettings {
  model: 'gemini-pro' | 'gemini-ultra';
  temperature: number;
  topP: number;
  maxTokens: number;
}

// Similar interfaces for other providers
```

---

## 6. State Management

### 6.1 usePersonas Hook

```typescript
/**
 * Custom hook for persona data management
 */
export function usePersonas() {
  const [personas, setPersonas] = useState<UnifiedPersona[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch all personas (merged from both APIs)
  const fetchPersonas = async () => {
    setLoading(true);
    setError(null);

    try {
      // Fetch from both APIs
      const [metadataRes, personasRes] = await Promise.all([
        fetch('/api/personas/ai-metadata'),
        fetch('/api/personas')
      ]);

      const metadata = await metadataRes.json();
      const personas = await personasRes.json();

      // Merge into unified model
      const unified = mergePersonaData(metadata.personas, personas.personas);
      setPersonas(unified);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // CRUD operations
  const createPersona = async (persona: UnifiedPersona) => { /*...*/ };
  const updatePersona = async (persona: UnifiedPersona) => { /*...*/ };
  const deletePersona = async (id: string) => { /*...*/ };

  return {
    personas,
    loading,
    error,
    fetchPersonas,
    createPersona,
    updatePersona,
    deletePersona
  };
}
```

### 6.2 usePersonaEditor Hook

```typescript
/**
 * Editor state management
 */
export function usePersonaEditor(initialPersona?: UnifiedPersona) {
  const [formData, setFormData] = useState<Partial<UnifiedPersona>>(
    initialPersona || getDefaultPersona()
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);

  // Validation
  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name || formData.name.length < 3) {
      newErrors.name = 'Name must be at least 3 characters';
    }
    if (!formData.ai) {
      newErrors.ai = 'AI provider is required';
    }
    // ... more validation

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Update field
  const updateField = <K extends keyof UnifiedPersona>(
    field: K,
    value: UnifiedPersona[K]
  ) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  // Reset form
  const reset = () => {
    setFormData(initialPersona || getDefaultPersona());
    setErrors({});
    setIsDirty(false);
  };

  return {
    formData,
    errors,
    isDirty,
    updateField,
    validate,
    reset
  };
}
```

### 6.3 usePersonaFilters Hook

```typescript
/**
 * Filtering and sorting logic
 */
export function usePersonaFilters(personas: UnifiedPersona[]) {
  const [filters, setFilters] = useState<FilterState>({});
  const [sortBy, setSortBy] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Apply filters and sorting
  const filteredPersonas = useMemo(() => {
    let result = [...personas];

    // Apply filters
    if (filters.tags?.length) {
      result = result.filter(p =>
        p.tags?.some(tag => filters.tags.includes(tag))
      );
    }
    if (filters.aiTypes?.length) {
      result = result.filter(p => filters.aiTypes.includes(p.ai));
    }
    if (filters.search) {
      const query = filters.search.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.role?.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)
      );
    }
    // ... more filters

    // Apply sorting
    result.sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];
      const order = sortOrder === 'asc' ? 1 : -1;
      return aVal < bVal ? -order : order;
    });

    return result;
  }, [personas, filters, sortBy, sortOrder]);

  return {
    filteredPersonas,
    filters,
    sortBy,
    sortOrder,
    setFilters,
    setSortBy,
    setSortOrder
  };
}
```

---

## 7. API Design

### 7.1 Migration Strategy

**Option A: Unified Endpoint (Recommended)**
```
POST   /api/personas/unified           - Create persona (handles both models)
GET    /api/personas/unified           - List all personas (merged data)
GET    /api/personas/unified/{id}      - Get single persona
PUT    /api/personas/unified/{id}      - Update persona
DELETE /api/personas/unified/{id}      - Delete persona
```

**Option B: Dual Endpoints (Backward Compatible)**
Keep existing endpoints but add merging logic in frontend:
```
/api/personas/ai-metadata              - Visual metadata API (legacy)
/api/personas                          - Prompt-based API (legacy)
```

**Recommendation**: Use Option A (unified endpoint) with migration path:
1. Phase 1: Frontend uses dual APIs with client-side merging
2. Phase 2: Backend creates unified endpoint
3. Phase 3: Frontend migrates to unified endpoint
4. Phase 4: Deprecate legacy endpoints

### 7.2 API Response Format

```typescript
// GET /api/personas/unified
{
  personas: UnifiedPersona[];
  metadata: {
    total: number;
    enabled: number;
    disabled: number;
    withVisuals: number;
    withPrompts: number;
    lastUpdated: number;
  }
}

// POST/PUT /api/personas/unified
{
  success: boolean;
  persona: UnifiedPersona;
  message?: string;
}

// DELETE /api/personas/unified/{id}
{
  success: boolean;
  deletedId: string;
  message?: string;
}
```

---

## 8. Code Reduction Analysis

### 8.1 Current Code Stats

| Component | Lines of Code | Key Features |
|-----------|---------------|--------------|
| AIPersonasDashboard.tsx | 420 | Gallery, visual editor, filtering |
| PersonaManagementPage.tsx | 295 | List, prompt editor, CRUD |
| AIPersonaCard.tsx | 128 | Rich card component |
| **Total** | **843** | - |

### 8.2 Unified Code Estimate

| Component | Lines of Code | Description |
|-----------|---------------|-------------|
| UnifiedPersonaManager/index.tsx | 200 | Main component with view switching |
| PersonaGallery.tsx | 150 | Gallery view (refactored from AIPersonas) |
| PersonaList.tsx | 100 | List view (refactored from PersonaManagement) |
| PersonaEditor.tsx | 250 | Unified editor (combines both editors) |
| PersonaCard.tsx | 180 | Enhanced card (extends AIPersonaCard) |
| PersonaFilters.tsx | 100 | Filtering controls |
| PersonaPreview.tsx | 80 | Preview pane |
| AIProviderSettings.tsx | 120 | AI settings |
| hooks/usePersonas.tsx | 150 | Data management hook |
| hooks/usePersonaEditor.tsx | 100 | Editor state hook |
| hooks/usePersonaFilters.tsx | 80 | Filter logic hook |
| **Total** | **1510** | - |

### 8.3 Analysis

**Initial Impression**: Unified code is LARGER (1510 vs 843 lines)

**Why?**
1. **Feature Addition**: New features not in either original component
   - Multi-view switching (Gallery/List/Editor/Settings)
   - Advanced filtering (search, AI type, status)
   - AI provider settings
   - Preview pane
   - Inheritance visualization

2. **Better Architecture**: Proper separation of concerns
   - 3 custom hooks (instead of inline logic)
   - Separate components (instead of monolithic)
   - Type-safe interfaces

3. **Code Quality**: More maintainable code
   - Proper error handling
   - Form validation
   - Loading states
   - Accessibility

**Actual Savings (Apples-to-Apples)**:
If we only consolidate duplicate functionality without adding new features:

| Component | Original | Unified (No New Features) | Savings |
|-----------|----------|--------------------------|---------|
| Core logic | 715 | 400 | 44% |
| Editor | 200 | 120 | 40% |
| Card component | 128 | 130 | -2% (enhanced) |
| **Total** | **843** | **650** | **23%** |

**Real Value**:
- **Maintainability**: One codebase instead of two
- **Consistency**: Unified UX across persona operations
- **Extensibility**: Easy to add new features (inheritance, AI settings)
- **Type Safety**: Single data model eliminates conversion bugs
- **User Experience**: Seamless switching between visual/prompt editing

---

## 9. Implementation Plan

### 9.1 Phase 1: Foundation (Week 1)

**Tasks**:
1. Define `UnifiedPersona` interface in `/src/types/app.ts`
2. Create type guards and utilities
3. Implement `usePersonas` hook with dual-API support
4. Create base component structure

**Deliverables**:
- `/src/types/persona.ts` - Type definitions
- `/src/hooks/usePersonas.tsx` - Data hook
- `/src/components/personas/UnifiedPersonaManager/index.tsx` - Shell component

---

### 9.2 Phase 2: View Components (Week 2)

**Tasks**:
1. Migrate `PersonaGallery` from AIPersonasDashboard
2. Migrate `PersonaList` from PersonaManagementPage
3. Create `PersonaCard` component (enhanced AIPersonaCard)
4. Implement view switching logic

**Deliverables**:
- `PersonaGallery.tsx`
- `PersonaList.tsx`
- `PersonaCard.tsx`
- View mode selector

---

### 9.3 Phase 3: Editor (Week 3)

**Tasks**:
1. Implement `PersonaEditor` component
2. Create `usePersonaEditor` hook
3. Implement validation logic
4. Add icon/color pickers
5. Add prompt editor with syntax highlighting
6. Implement inheritance selector

**Deliverables**:
- `PersonaEditor.tsx`
- `usePersonaEditor.tsx`
- Editor form with all sections

---

### 9.4 Phase 4: Filtering & Polish (Week 4)

**Tasks**:
1. Implement `PersonaFilters` component
2. Create `usePersonaFilters` hook
3. Add search functionality
4. Add AI provider settings
5. Add preview pane
6. Polish UI/UX

**Deliverables**:
- `PersonaFilters.tsx`
- `usePersonaFilters.tsx`
- `AIProviderSettings.tsx`
- Complete unified component

---

### 9.5 Phase 5: Integration & Testing (Week 5)

**Tasks**:
1. Update routing (replace both routes with `/personas`)
2. Add sidebar link
3. Write unit tests
4. Write integration tests
5. Update documentation
6. Deprecate old pages

**Deliverables**:
- Updated routing
- Test coverage (>80%)
- Migration guide
- Deprecation notices

---

## 10. Migration Path

### 10.1 User Migration

**Strategy**: Gradual rollout with feature flag

```typescript
// Feature flag in .env
VITE_ENABLE_UNIFIED_PERSONAS=false  // Start disabled

// Gradual rollout
// Week 1: Internal testing
// Week 2: Beta users (10%)
// Week 3: All users (100%)
// Week 4: Remove old pages
```

**Migration Notice**:
```typescript
// Show banner on old pages
<Banner variant="info">
  Personas have been unified! The new Persona Manager combines
  visual editing and prompt configuration in one place.
  <Link to="/personas">Try it now</Link>
</Banner>
```

### 10.2 Data Migration

**No data migration needed** - UnifiedPersona is a superset of both models:
- Existing AIPersonaMetadata records: Add default `prompt` field
- Existing Persona records: Add default visual fields (icon, colors)

**Backend Migration Script** (Optional):
```typescript
async function migratePersonaData() {
  const metadata = await fetchAIMetadata();
  const personas = await fetchPersonas();

  // Merge records with same AI name
  const unified = metadata.map(meta => {
    const matching = personas.find(p => p.ai === meta.ai);
    return {
      ...meta,
      ...matching,
      id: uuid(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      enabled: true
    };
  });

  // Add personas not in metadata
  const remaining = personas.filter(p =>
    !metadata.some(m => m.ai === p.ai)
  );

  unified.push(...remaining.map(p => ({
    ...p,
    id: uuid(),
    icon: '🤖',
    color: '#6366F1',
    accentColor: '#4F46E5',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    enabled: true
  })));

  // Save to unified endpoint
  await saveUnifiedPersonas(unified);
}
```

---

## 11. Testing Strategy

### 11.1 Unit Tests

**Coverage Targets**:
- `usePersonas`: 100% (CRUD operations, error handling)
- `usePersonaEditor`: 100% (validation, dirty state)
- `usePersonaFilters`: 100% (filter/sort logic)
- Type guards: 100%

**Example Tests**:
```typescript
describe('usePersonas', () => {
  it('fetches and merges persona data from both APIs', async () => {
    // Mock both API responses
    mockFetch('/api/personas/ai-metadata', { personas: [...] });
    mockFetch('/api/personas', { personas: [...] });

    const { result } = renderHook(() => usePersonas());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.personas).toHaveLength(6);
    expect(result.current.personas[0]).toMatchObject({
      name: 'Code Sentinel',
      ai: 'gemini',
      prompt: 'You are a...',
      icon: '⚡',
      color: '#FF6B6B'
    });
  });

  it('validates persona before creating', async () => {
    const { result } = renderHook(() => usePersonaEditor());

    result.current.updateField('name', 'ab'); // Too short
    const isValid = result.current.validate();

    expect(isValid).toBe(false);
    expect(result.current.errors.name).toBe('Name must be at least 3 characters');
  });
});
```

### 11.2 Integration Tests

**Scenarios**:
1. Create new persona with visual metadata
2. Edit existing persona and update prompt
3. Filter personas by tag
4. Sort personas by name
5. Delete persona and verify removal
6. Switch between gallery/list views
7. Inherit from parent persona
8. Configure AI provider settings

**Example Test**:
```typescript
describe('UnifiedPersonaManager', () => {
  it('allows creating persona with full metadata', async () => {
    render(<UnifiedPersonaManager />);

    // Click "Add New" button
    fireEvent.click(screen.getByText('Add New Persona'));

    // Fill form
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Test Persona' }
    });
    fireEvent.change(screen.getByLabelText('AI'), {
      target: { value: 'gemini' }
    });
    fireEvent.change(screen.getByLabelText('Icon'), {
      target: { value: '🚀' }
    });
    // ... fill other fields

    // Submit
    fireEvent.click(screen.getByText('Create'));

    // Verify persona appears in gallery
    await waitFor(() => {
      expect(screen.getByText('Test Persona')).toBeInTheDocument();
      expect(screen.getByText('🚀')).toBeInTheDocument();
    });
  });
});
```

---

## 12. UI/UX Mockup

### 12.1 Layout

```
┌─────────────────────────────────────────────────────────────┐
│ Persona Manager                          [Gallery] [List]   │
│                                           [+ Add New]        │
├─────────────────────────────────────────────────────────────┤
│ Filters                                                      │
│ ┌──────────┬──────────┬──────────┬──────────┬──────────┐  │
│ │ Search   │ AI Type  │ Tags     │ Status   │ Sort     │  │
│ └──────────┴──────────┴──────────┴──────────┴──────────┘  │
│                                                              │
│ Showing 6 of 8 personas                                      │
├─────────────────────────────────────────────────────────────┤
│ [GALLERY VIEW]                                               │
│                                                              │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│ │  🚀 Gemini   │ │  💪 Codex    │ │  🔥 Ollama   │        │
│ │  Speed Demon │ │  Code Master │ │  Local Power │        │
│ │              │ │              │ │              │        │
│ │ Primary: Fast│ │ Primary: Acc │ │ Primary: Free│        │
│ │ #fast #worker│ │ #precise #pro│ │ #local #free │        │
│ │ [Edit] [Del] │ │ [Edit] [Del] │ │ [Edit] [Del] │        │
│ └──────────────┘ └──────────────┘ └──────────────┘        │
│                                                              │
│ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│ │  🤖 Claude   │ │  🌟 Copilot  │ │  🎯 Cursor   │        │
│ │  ...         │ │  ...         │ │  ...         │        │
└─────────────────────────────────────────────────────────────┘
```

### 12.2 Editor Modal

```
┌─────────────────────────────────────────────────────────────┐
│ Edit Persona: Code Sentinel                          [X]     │
├─────────────────────────────────────────────────────────────┤
│ [Core] [Visual] [Characteristics] [Priorities] [Prompt]     │
│                                                              │
│ Core Identity                                                │
│ ┌──────────────────────┐ ┌──────────────────────┐          │
│ │ Name:                │ │ AI:                  │          │
│ │ Code Sentinel        │ │ [gemini ▾]           │          │
│ └──────────────────────┘ └──────────────────────┘          │
│                                                              │
│ Visual Metadata                                              │
│ ┌────────┬────────┬────────┐                                │
│ │ Icon   │ Color  │ Accent │                                │
│ │  ⚡    │ ■ Red  │ ■ Dark │                                │
│ └────────┴────────┴────────┘                                │
│                                                              │
│ Prompt Configuration                                         │
│ ┌──────────────────────────────────────────────┐            │
│ │ You are Code Sentinel, a precision-focused  │            │
│ │ AI assistant specialized in...              │            │
│ │                                              │            │
│ │                                              │            │
│ └──────────────────────────────────────────────┘            │
│                                                              │
│ Inherits from: [base-persona ▾]                             │
│                                                              │
│                                [Cancel] [Save Changes]       │
└─────────────────────────────────────────────────────────────┘
```

---

## 13. Accessibility

### 13.1 WCAG Compliance

**Level AA Requirements**:
- Keyboard navigation: All actions accessible via keyboard
- Focus management: Proper focus order, visible focus indicators
- ARIA labels: All interactive elements labeled
- Color contrast: 4.5:1 for text, 3:1 for UI components
- Screen reader: All content accessible to screen readers

**Implementation**:
```typescript
// Keyboard shortcuts
const keyboardShortcuts = {
  'n': 'Create new persona',
  '/': 'Focus search',
  'g': 'Switch to gallery view',
  'l': 'Switch to list view',
  'Escape': 'Close modal/cancel edit'
};

// ARIA labels
<button
  aria-label="Edit Code Sentinel persona"
  onClick={handleEdit}
>
  <Edit className="h-4 w-4" />
</button>

// Focus trap in modal
<Modal onClose={handleClose}>
  <FocusTrap>
    <PersonaEditor ... />
  </FocusTrap>
</Modal>
```

---

## 14. Performance Optimization

### 14.1 Optimization Strategies

**Virtual Scrolling**:
For large persona lists (>50 items), use virtual scrolling:
```typescript
import { FixedSizeGrid } from 'react-window';

<FixedSizeGrid
  columnCount={3}
  columnWidth={300}
  height={600}
  rowCount={Math.ceil(personas.length / 3)}
  rowHeight={350}
  width={1000}
>
  {({ columnIndex, rowIndex, style }) => (
    <div style={style}>
      <PersonaCard persona={personas[rowIndex * 3 + columnIndex]} />
    </div>
  )}
</FixedSizeGrid>
```

**Lazy Loading**:
```typescript
const PersonaEditor = lazy(() => import('./PersonaEditor'));

// Load only when needed
{showEditor && (
  <Suspense fallback={<EditorSkeleton />}>
    <PersonaEditor ... />
  </Suspense>
)}
```

**Memoization**:
```typescript
const filteredPersonas = useMemo(() => {
  return filterAndSortPersonas(personas, filters, sortBy);
}, [personas, filters, sortBy]);

const PersonaCard = memo(({ persona }) => {
  // Only re-render if persona changes
}, (prev, next) => prev.persona.id === next.persona.id);
```

---

## 15. Conclusion

### 15.1 Benefits Summary

| Aspect | Before | After | Improvement |
|--------|--------|-------|-------------|
| **Pages** | 2 separate pages | 1 unified page | 50% reduction |
| **Routes** | `/ai-personas`, `/persona-management` | `/personas` | Simpler routing |
| **Data Models** | 2 incompatible models | 1 unified model | Consistency |
| **User Experience** | Fragmented | Seamless | Better UX |
| **Maintenance** | Duplicate logic | Single codebase | Easier to maintain |
| **Features** | Limited (visual OR prompt) | Comprehensive (visual AND prompt) | More powerful |
| **Extensibility** | Hard to extend | Plugin-based | Future-proof |

### 15.2 Success Metrics

**Technical Metrics**:
- Code duplication: 0% (down from ~40%)
- Test coverage: >80%
- Bundle size: <150KB (gzipped)
- First paint: <1s
- Interaction latency: <100ms

**User Metrics**:
- Task completion time: -30% (create/edit persona)
- User errors: -50% (better validation)
- User satisfaction: >4.5/5 (survey)

### 15.3 Next Steps

1. Review and approve design document
2. Create implementation tickets
3. Assign development resources
4. Begin Phase 1 implementation
5. Iterative testing and feedback
6. Gradual rollout with feature flag
7. Deprecate old pages after successful migration

---

## Appendix A: Type Definitions

```typescript
// Complete type definitions for reference

export interface UnifiedPersona {
  id: string;
  name: string;
  ai: AIName;

  // Visual metadata
  icon?: string;
  color?: string;
  accentColor?: string;
  role?: string;

  characteristics?: {
    primary: string;
    secondary: string;
    speed: string;
    strength: string;
    personality: string;
  };

  priorities?: {
    '1': string;
    '2': string;
    '3': string;
  };

  // Prompt configuration
  prompt?: string;
  inherits?: string;

  // Common
  description?: string;
  tags?: string[];

  // Metadata
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
  enabled: boolean;
}

export type ViewMode = 'gallery' | 'list' | 'editor' | 'settings';
export type EditorMode = 'modal' | 'inline';
export type SortField = 'name' | 'role' | 'ai' | 'createdAt' | 'updatedAt';
export type SortOrder = 'asc' | 'desc';

export interface FilterState {
  tags?: string[];
  aiTypes?: AIName[];
  enabled?: boolean;
  hasVisuals?: boolean;
  hasPrompts?: boolean;
  search?: string;
}
```

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Author**: Claude Code (Sonnet 4.5)
**Review Status**: Pending Approval
