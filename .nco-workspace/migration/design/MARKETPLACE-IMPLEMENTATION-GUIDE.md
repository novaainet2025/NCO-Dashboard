# Unified Marketplace Implementation Guide

**For Developers**: Step-by-step implementation instructions
**Phase**: 3.3
**Estimated Time**: 11-13 hours

---

## Quick Start

```bash
# 1. Review design documents
cd /mnt/d/NCO-Dashboard/.nco-workspace/migration/design
cat UNIFIED-MARKETPLACE-DESIGN.md
cat MARKETPLACE-COMPARISON-TABLE.md
cat PHASE-3.3-SUMMARY.md

# 2. Create component directory
mkdir -p /mnt/d/NCO-Dashboard/src/components/marketplace

# 3. Start with shared components
# Follow Phase 1 below
```

---

## Phase 1: Shared Components (2-3 hours)

### 1.1 UnifiedSkillCard (~45 min)

**File**: `/mnt/d/NCO-Dashboard/src/components/marketplace/UnifiedSkillCard.tsx`

**Props Interface**:
```typescript
interface UnifiedSkillCardProps {
  skill: Skill | MarketplaceSkill;
  context: 'browse' | 'installed' | 'streaming';
  onInstall?: (skill: MarketplaceSkill) => void;
  onPreview?: (skill: MarketplaceSkill) => void;
  onEdit?: (skill: Skill) => void;
  onDelete?: (skill: Skill) => void;
  onToggle?: (skill: Skill) => void;
  isInstalling?: boolean;
}
```

**Key Features**:
- Reuse existing SkillCard styles
- Context-aware action buttons
- Badges for source/category/status
- External links (repository, URL)

**Action Buttons by Context**:
- **browse**: Install, Preview, External Link
- **installed**: Enable/Disable, Edit, Delete
- **streaming**: Install, External Link

**Reference Files**:
- `/mnt/d/NCO-Dashboard/src/components/skills/SkillCard.tsx` (existing component)
- `/mnt/d/NCO-Dashboard/src/pages/SkillsMarketplace.tsx` (lines 433-516, skill card JSX)

### 1.2 SearchToolbar (~45 min)

**File**: `/mnt/d/NCO-Dashboard/src/components/marketplace/SearchToolbar.tsx`

**Props Interface**:
```typescript
interface SearchToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchMode?: 'local' | 'realtime' | 'streaming';
  onSearchModeChange?: (mode: 'local' | 'realtime' | 'streaming') => void;
  selectedSources?: string[];
  onSourceToggle?: (source: string) => void;
  selectedCategory?: string;
  onCategoryChange?: (category: string) => void;
  sortBy?: 'source' | 'stars' | 'downloads' | 'name';
  onSortChange?: (sortBy: string) => void;
  activeTab: 'browse' | 'installed' | 'streaming';
  onRefresh?: () => void;
  onSyncGitHub?: () => void;
  onAddSkill?: () => void;
}
```

**Layout**:
```
┌────────────────────────────────────────────────────────────┐
│ [Search Input...........................]  [Mode: ▼]       │
│ Sources: [☑ Local] [☑ Claude Markets] [☑ Claude Code]     │
│ Category: [All Categories ▼]  Sort: [Stars (Most) ▼]      │
│ [Refresh] [Sync GitHub] [Add Skill]                        │
└────────────────────────────────────────────────────────────┘
```

**Show/Hide Logic**:
- Search mode selector: Show on Browse/Installed, hide on Streaming
- Source filters: Show on Browse/Streaming, hide on Installed
- Category filter: Show on Browse only
- Sort selector: Show on Browse only
- Add Skill button: Show on Installed only
- Sync GitHub button: Show on Browse only

**Reference Files**:
- `/mnt/d/NCO-Dashboard/src/pages/SkillsManagement.tsx` (lines 269-332)
- `/mnt/d/NCO-Dashboard/src/pages/SkillsMarketplace.tsx` (lines 336-420)

### 1.3 ProgressBanner (~30 min)

**File**: `/mnt/d/NCO-Dashboard/src/components/marketplace/ProgressBanner.tsx`

**Props Interface**:
```typescript
interface ProgressBannerProps {
  type: 'loading' | 'streaming' | 'staged';
  status: string;
  progress?: { current: number; total: number; percentage: number };
  fetchedCounts?: { claudemarketplaces: number; claudecode: number };
  totalUnique?: number;
  filtered?: number;
  onLoadExternal?: () => void;
  onStopStreaming?: () => void;
  error?: string;
}
```

**Banner Types**:

1. **Loading** (simple spinner + text)
```tsx
<div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
  <Loader2 className="animate-spin" />
  {status}
</div>
```

2. **Streaming** (progress bar + stats)
```tsx
<div className="bg-card border rounded-lg p-4">
  <div>{status}</div>
  <ProgressBar percentage={progress.percentage} />
  <div>
    Claude Markets: {fetchedCounts.claudemarketplaces}
    Claude Code: {fetchedCounts.claudecode}
    Unique: {totalUnique}
    Accessible: {totalUnique - filtered}
  </div>
  <button onClick={onStopStreaming}>Stop</button>
</div>
```

3. **Staged** (local + external loading)
```tsx
<div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
  Showing local skills ({localCount})
  <button onClick={onLoadExternal}>Load External Sources</button>
</div>
```

**Reference Files**:
- `/mnt/d/NCO-Dashboard/src/pages/StreamingMarketplacePage.tsx` (lines 252-303)
- `/mnt/d/NCO-Dashboard/src/pages/SkillsMarketplace.tsx` (lines 295-312)

### 1.4 StatsDashboard (~30 min)

**File**: `/mnt/d/NCO-Dashboard/src/components/marketplace/StatsDashboard.tsx`

**Props Interface**:
```typescript
interface StatsDashboardProps {
  activeTab: 'browse' | 'installed' | 'streaming';
  localStats?: { total: number; enabled: number; disabled: number };
  downloadStats?: MarketplaceDownloadStats;
  streamingStats?: {
    claudemarketplaces: number;
    claudecode: number;
    unique: number;
    accessible: number;
  };
  searchResultsCount?: number;
}
```

**Stats by Tab**:

**Browse Tab**:
```tsx
<div className="grid grid-cols-3 gap-4">
  <StatCard label="Total Downloads" value={downloadStats.total_downloads} />
  <StatCard label="Unique Skills" value={downloadStats.unique_skills} />
  <StatCard label="Top Skills" value={downloadStats.top_10.length} />
</div>
```

**Installed Tab**:
```tsx
<div className="grid grid-cols-3 gap-4">
  <StatCard label="Total Skills" value={localStats.total} />
  <StatCard label="Enabled" value={localStats.enabled} color="green" />
  <StatCard label="Disabled" value={localStats.disabled} color="gray" />
</div>
```

**Streaming Tab**:
```tsx
<div className="grid grid-cols-4 gap-4">
  <StatCard label="Claude Markets" value={streamingStats.claudemarketplaces} />
  <StatCard label="Claude Code" value={streamingStats.claudecode} />
  <StatCard label="Unique" value={streamingStats.unique} />
  <StatCard label="Accessible" value={streamingStats.accessible} />
</div>
```

**Reference Files**:
- `/mnt/d/NCO-Dashboard/src/pages/SkillsManagement.tsx` (lines 359-385)
- `/mnt/d/NCO-Dashboard/src/pages/SkillsMarketplace.tsx` (lines 314-334)
- `/mnt/d/NCO-Dashboard/src/pages/StreamingMarketplacePage.tsx` (lines 272-291)

---

## Phase 2: Unified Page (3-4 hours)

### 2.1 State Management Setup (~60 min)

**File**: `/mnt/d/NCO-Dashboard/src/pages/UnifiedMarketplace.tsx`

**Core State**:
```typescript
// Tab management
const [activeTab, setActiveTab] = useState<'browse' | 'installed' | 'streaming'>('browse');

// Search state
const [searchQuery, setSearchQuery] = useState('');
const [searchMode, setSearchMode] = useState<'local' | 'realtime' | 'streaming'>('local');

// Filters
const [selectedSources, setSelectedSources] = useState<string[]>(['claudemarketplaces', 'claudecode', 'github']);
const [selectedCategory, setSelectedCategory] = useState('all');
const [sortBy, setSortBy] = useState<'source' | 'stars' | 'downloads' | 'name'>('stars');

// Data
const [localSkills, setLocalSkills] = useState<Skill[]>([]);
const [marketplaceSkills, setMarketplaceSkills] = useState<MarketplaceSkill[]>([]);
const [streamingSkills, setStreamingSkills] = useState<Skill[]>([]);

// Loading states
const [isLoadingLocal, setIsLoadingLocal] = useState(false);
const [isLoadingExternal, setIsLoadingExternal] = useState(false);
const [isStreaming, setIsStreaming] = useState(false);

// Progress tracking
const [progress, setProgress] = useState<ProgressData>({ current: 0, total: 0, percentage: 0 });
const [fetchedCounts, setFetchedCounts] = useState({ claudemarketplaces: 0, claudecode: 0 });

// Installation tracking
const [installingSkills, setInstallingSkills] = useState<Set<string>>(new Set());

// Pagination
const [currentPage, setCurrentPage] = useState(1);
const SKILLS_PER_PAGE = 12;

// Modals
const [showAddForm, setShowAddForm] = useState(false);
const [showPreviewModal, setShowPreviewModal] = useState(false);
const [previewSkill, setPreviewSkill] = useState<MarketplaceSkill | null>(null);
const [previewContent, setPreviewContent] = useState('');

// Stats
const [downloadStats, setDownloadStats] = useState<MarketplaceDownloadStats | null>(null);

// SSE
const eventSourceRef = useRef<EventSource | null>(null);
const [streamingStatus, setStreamingStatus] = useState('');
const [streamingError, setStreamingError] = useState('');
```

**URL Query Param Sync**:
```typescript
// Initialize tab from URL
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get('tab');
  if (tab === 'browse' || tab === 'installed' || tab === 'streaming') {
    setActiveTab(tab);
  }
}, []);

// Update URL when tab changes
const handleTabChange = (tab: 'browse' | 'installed' | 'streaming') => {
  setActiveTab(tab);
  window.history.pushState({}, '', `/marketplace?tab=${tab}`);
};
```

### 2.2 Tab Navigation UI (~30 min)

**Layout**:
```tsx
<div className="min-h-screen bg-background p-6">
  <div className="max-w-7xl mx-auto">
    {/* Header */}
    <div className="mb-8">
      <h1 className="text-3xl font-bold mb-2">Marketplace</h1>
      <p className="text-muted-foreground">
        Discover, install, and manage skills for AI orchestration
      </p>
    </div>

    {/* Tab Navigation */}
    <div className="mb-6 flex gap-2 border-b">
      <button
        onClick={() => handleTabChange('browse')}
        className={`px-4 py-2 border-b-2 transition-colors ${
          activeTab === 'browse'
            ? 'border-primary text-primary'
            : 'border-transparent hover:text-primary'
        }`}
      >
        Browse
      </button>
      <button
        onClick={() => handleTabChange('installed')}
        className={`px-4 py-2 border-b-2 transition-colors ${
          activeTab === 'installed'
            ? 'border-primary text-primary'
            : 'border-transparent hover:text-primary'
        }`}
      >
        Installed ({localSkills.length})
      </button>
      <button
        onClick={() => handleTabChange('streaming')}
        className={`px-4 py-2 border-b-2 transition-colors ${
          activeTab === 'streaming'
            ? 'border-primary text-primary'
            : 'border-transparent hover:text-primary'
        }`}
      >
        Streaming
      </button>
    </div>

    {/* Rest of component */}
  </div>
</div>
```

### 2.3 Browse Tab Implementation (~60 min)

**Key Features**:
- Staged loading (local first, external on-demand)
- Pagination
- Category/Source filtering
- Sort options
- Preview modal

**Code Structure**:
```tsx
{activeTab === 'browse' && (
  <>
    {/* SearchToolbar */}
    <SearchToolbar
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchMode={searchMode}
      onSearchModeChange={setSearchMode}
      selectedSources={selectedSources}
      onSourceToggle={toggleSource}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      sortBy={sortBy}
      onSortChange={setSortBy}
      activeTab="browse"
      onRefresh={fetchMarketplaceSkills}
      onSyncGitHub={syncFromGitHub}
    />

    {/* ProgressBanner */}
    {!externalSourcesLoaded && marketplaceSkills.length > 0 && (
      <ProgressBanner
        type="staged"
        status={`Showing local skills (${marketplaceSkills.length})`}
        onLoadExternal={fetchExternalSkills}
      />
    )}

    {/* StatsDashboard */}
    <StatsDashboard
      activeTab="browse"
      downloadStats={downloadStats}
      searchResultsCount={filteredSkills.length}
    />

    {/* Skill Grid */}
    {isLoadingLocal ? (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: SKILLS_PER_PAGE }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    ) : (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedSkills.map((skill) => (
            <UnifiedSkillCard
              key={skill.name}
              skill={skill}
              context="browse"
              onInstall={installSkill}
              onPreview={previewSkillContent}
              isInstalling={installingSkills.has(skill.name)}
            />
          ))}
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </>
    )}

    {/* Top 10 Downloaded Skills */}
    {downloadStats?.top_10 && downloadStats.top_10.length > 0 && (
      <TopSkillsSection skills={downloadStats.top_10} />
    )}
  </>
)}
```

**API Calls**:
```typescript
const fetchMarketplaceSkills = async () => {
  setIsLoadingLocal(true);
  try {
    const response = await fetch(
      `/api/skills/search/realtime?q=${encodeURIComponent(searchQuery)}&sources=local&limit=50`
    );
    const data = await response.json();
    setMarketplaceSkills(sortSkills(data.skills || []));
  } catch (error) {
    console.error('Failed to fetch marketplace skills:', error);
  } finally {
    setIsLoadingLocal(false);
  }
};

const fetchExternalSkills = async () => {
  setIsLoadingExternal(true);
  try {
    const response = await fetch(
      `/api/skills/search/realtime?q=${encodeURIComponent(searchQuery)}&sources=claudemarketplaces,claudecode&limit=50`
    );
    const data = await response.json();
    setMarketplaceSkills((prev) => {
      const existingNames = new Set(prev.map((s) => s.name));
      const newSkills = data.skills.filter((s: MarketplaceSkill) => !existingNames.has(s.name));
      return sortSkills([...prev, ...newSkills]);
    });
    setExternalSourcesLoaded(true);
  } catch (error) {
    console.error('Failed to fetch external skills:', error);
  } finally {
    setIsLoadingExternal(false);
  }
};
```

### 2.4 Installed Tab Implementation (~45 min)

**Key Features**:
- Local skill CRUD
- Enable/Disable toggle
- Local search filtering
- Add/Edit forms

**Code Structure**:
```tsx
{activeTab === 'installed' && (
  <>
    {/* SearchToolbar */}
    <SearchToolbar
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchMode="local"
      activeTab="installed"
      onRefresh={fetchLocalSkills}
      onAddSkill={() => setShowAddForm(true)}
    />

    {/* StatsDashboard */}
    <StatsDashboard
      activeTab="installed"
      localStats={{
        total: localSkills.length,
        enabled: localSkills.filter((s) => s.enabled).length,
        disabled: localSkills.filter((s) => !s.enabled).length,
      }}
    />

    {/* Skill List */}
    {isLoadingLocal ? (
      <LoadingSpinner />
    ) : filteredLocalSkills.length > 0 ? (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredLocalSkills.map((skill) => (
          <UnifiedSkillCard
            key={skill.name}
            skill={skill}
            context="installed"
            onEdit={(skill) => {
              setEditingSkill(skill);
              setShowAddForm(true);
            }}
            onDelete={deleteSkill}
            onToggle={toggleSkill}
          />
        ))}
      </div>
    ) : (
      <EmptyState onAddSkill={() => setShowAddForm(true)} />
    )}

    {/* Add/Edit Form Modal */}
    {showAddForm && (
      <SkillForm
        skill={editingSkill}
        onClose={() => {
          setShowAddForm(false);
          setEditingSkill(null);
        }}
      />
    )}
  </>
)}
```

**API Calls**:
```typescript
const fetchLocalSkills = async () => {
  setIsLoadingLocal(true);
  try {
    const response = await fetch('/api/skills');
    const data = await response.json();
    setLocalSkills(data.skills || []);
  } catch (error) {
    console.error('Failed to fetch local skills:', error);
  } finally {
    setIsLoadingLocal(false);
  }
};

const deleteSkill = async (skillName: string) => {
  if (!confirm(`Delete skill "${skillName}"?`)) return;
  try {
    await fetch(`/api/skills/${skillName}`, { method: 'DELETE' });
    await fetchLocalSkills();
  } catch (error) {
    console.error('Failed to delete skill:', error);
  }
};

const toggleSkill = async (skill: Skill) => {
  try {
    await fetch(`/api/skills/${skill.name}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...skill, enabled: !skill.enabled }),
    });
    await fetchLocalSkills();
  } catch (error) {
    console.error('Failed to toggle skill:', error);
  }
};
```

### 2.5 Streaming Tab Implementation (~45 min)

**Key Features**:
- SSE connection
- Progressive loading
- Real-time progress
- Start/stop controls

**Code Structure**:
```tsx
{activeTab === 'streaming' && (
  <>
    {/* SearchToolbar */}
    <SearchToolbar
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchMode="streaming"
      selectedSources={selectedSources}
      onSourceToggle={toggleSource}
      activeTab="streaming"
    />

    {/* Start/Stop Controls */}
    <div className="mb-6 flex gap-2">
      {isStreaming ? (
        <button onClick={stopStreaming} className="px-4 py-2 bg-red-600 text-white rounded">
          Stop Search
        </button>
      ) : (
        <button onClick={startStreaming} className="px-4 py-2 bg-primary text-primary-foreground rounded">
          Start Search
        </button>
      )}
    </div>

    {/* ProgressBanner */}
    {(isStreaming || streamingStatus) && (
      <ProgressBanner
        type="streaming"
        status={streamingStatus}
        progress={progress}
        fetchedCounts={fetchedCounts}
        totalUnique={totalUnique}
        filtered={filtered}
        onStopStreaming={stopStreaming}
        error={streamingError}
      />
    )}

    {/* StatsDashboard */}
    <StatsDashboard
      activeTab="streaming"
      streamingStats={{
        claudemarketplaces: fetchedCounts.claudemarketplaces,
        claudecode: fetchedCounts.claudecode,
        unique: totalUnique,
        accessible: totalUnique - filtered,
      }}
    />

    {/* Skill List */}
    {streamingSkills.length > 0 ? (
      <div className="space-y-4">
        {streamingSkills.map((skill, index) => (
          <UnifiedSkillCard
            key={`${skill.repository}-${index}`}
            skill={skill}
            context="streaming"
            onInstall={installSkillFromStreaming}
            isInstalling={installingSkills.has(skill.name)}
          />
        ))}
      </div>
    ) : (
      <EmptyState
        message="Enter a search query and click 'Start Search' to find skills"
      />
    )}
  </>
)}
```

**SSE Implementation**:
```typescript
const startStreaming = () => {
  if (!searchQuery.trim() && searchQuery !== '') return;

  // Reset state
  setStreamingSkills([]);
  setProgress({ current: 0, total: 0, percentage: 0 });
  setStreamingStatus('Connecting...');
  setStreamingError('');
  setFetchedCounts({ claudemarketplaces: 0, claudecode: 0 });
  setTotalUnique(0);
  setFiltered(0);
  setIsStreaming(true);

  // Close existing connection
  if (eventSourceRef.current) {
    eventSourceRef.current.close();
  }

  // Create new SSE connection
  const url = `/api/skills/marketplace/stream?q=${encodeURIComponent(searchQuery)}`;
  const eventSource = new EventSource(url);
  eventSourceRef.current = eventSource;

  // Event listeners
  eventSource.addEventListener('start', (event) => {
    const data = JSON.parse(event.data);
    setStreamingStatus(`Searching for: "${data.query}"`);
  });

  eventSource.addEventListener('fetched', (event) => {
    const data = JSON.parse(event.data);
    setFetchedCounts((prev) => ({ ...prev, [data.source]: data.count }));
    setStreamingStatus(`Fetched ${data.count} from ${data.source}`);
  });

  eventSource.addEventListener('total', (event) => {
    const data = JSON.parse(event.data);
    setTotalUnique(data.count);
  });

  eventSource.addEventListener('progress', (event) => {
    const data = JSON.parse(event.data);
    setProgress({
      current: data.current,
      total: data.total,
      percentage: data.percentage,
    });
  });

  eventSource.addEventListener('skill', (event) => {
    const data = JSON.parse(event.data);
    setStreamingSkills((prev) => [...prev, data.skill]);
  });

  eventSource.addEventListener('done', (event) => {
    setIsStreaming(false);
    eventSource.close();
  });

  eventSource.onerror = () => {
    setStreamingError('Connection lost');
    setIsStreaming(false);
    eventSource.close();
  };
};

const stopStreaming = () => {
  if (eventSourceRef.current) {
    eventSourceRef.current.close();
    eventSourceRef.current = null;
  }
  setIsStreaming(false);
  setStreamingStatus('Search cancelled');
};

// Cleanup on unmount
useEffect(() => {
  return () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }
  };
}, []);
```

---

## Phase 3: API Integration (2 hours)

### 3.1 Unified Install Function (~30 min)

**Purpose**: Single function to handle installation from all tabs

```typescript
const installSkill = async (
  skill: MarketplaceSkill,
  source: 'marketplace' | 'streaming'
) => {
  setInstallingSkills((prev) => new Set(prev).add(skill.name));

  try {
    const endpoint =
      source === 'marketplace'
        ? '/api/skills/marketplace/install'
        : '/api/skills/marketplace/download';

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: skill.name,
        source: skill.source,
        repository: skill.repository || skill.url,
      }),
    });

    const data = await response.json();

    if (data.success || data.installed) {
      toast.success(`Installed: ${skill.name}`);
      // Refresh local skills
      await fetchLocalSkills();
      // Update marketplace skills if in Browse tab
      if (activeTab === 'browse') {
        await fetchMarketplaceSkills();
      }
      // Update streaming skills if in Streaming tab
      if (activeTab === 'streaming') {
        setStreamingSkills((prev) =>
          prev.map((s) =>
            s.name === skill.name ? { ...s, installed: true } : s
          )
        );
      }
    } else {
      toast.error(`Installation failed: ${data.error || 'Unknown error'}`);
    }
  } catch (error) {
    console.error('Failed to install skill:', error);
    toast.error(`Installation failed: ${error instanceof Error ? error.message : 'Unknown'}`);
  } finally {
    setInstallingSkills((prev) => {
      const next = new Set(prev);
      next.delete(skill.name);
      return next;
    });
  }
};
```

### 3.2 Preview Modal Integration (~30 min)

**Code**:
```typescript
const previewSkillContent = async (skill: MarketplaceSkill) => {
  setPreviewSkill(skill);
  setPreviewContent('Loading...');
  setShowPreviewModal(true);

  try {
    const response = await fetch(`/api/skills/${skill.name}/content`);
    const data = await response.json();

    if (data.success) {
      setPreviewContent(data.content);
    } else {
      setPreviewContent('Preview not available');
    }
  } catch (error) {
    console.error('Failed to fetch skill content:', error);
    setPreviewContent('Failed to load preview');
  }
};

// Modal JSX
{showPreviewModal && previewSkill && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
    <div className="bg-card border rounded-lg max-w-4xl w-full max-h-[80vh] flex flex-col">
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <h2 className="text-xl font-bold">{previewSkill.name}</h2>
          <p className="text-sm text-muted-foreground">{previewSkill.description}</p>
        </div>
        <button onClick={() => setShowPreviewModal(false)}>Close</button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <pre className="whitespace-pre-wrap text-sm font-mono bg-background p-4 rounded-lg border">
          {previewContent}
        </pre>
      </div>
      <div className="flex items-center justify-between p-4 border-t">
        <div className="flex items-center gap-2">
          <span className="text-sm">{previewSkill.source}</span>
        </div>
        <button onClick={() => installSkill(previewSkill, 'marketplace')}>
          Install Skill
        </button>
      </div>
    </div>
  </div>
)}
```

### 3.3 Stats API Integration (~30 min)

**Code**:
```typescript
const fetchDownloadStats = async () => {
  try {
    const response = await fetch('/api/skills/download-stats');
    if (!response.ok) {
      throw new Error(`Failed to fetch stats: ${response.statusText}`);
    }
    const data = await response.json();
    setDownloadStats(data);
  } catch (error) {
    console.error('Failed to fetch download stats:', error);
  }
};

const syncFromGitHub = async () => {
  try {
    const response = await fetch('/api/skills/marketplace/sync-github', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    const data = await response.json();
    if (data.success) {
      toast.success(`Synced ${data.total} skills from GitHub`);
      await fetchMarketplaceSkills();
    }
  } catch (error) {
    console.error('Failed to sync from GitHub:', error);
    toast.error('Failed to sync from GitHub');
  }
};
```

### 3.4 Debounced Search (~30 min)

**Code**:
```typescript
// Debounce search query changes
useEffect(() => {
  if (activeTab === 'browse' || activeTab === 'installed') {
    const debounce = setTimeout(() => {
      if (activeTab === 'browse') {
        fetchMarketplaceSkills();
      }
      // Installed tab uses client-side filtering
    }, 500);
    return () => clearTimeout(debounce);
  }
}, [searchQuery, activeTab]);

// Client-side filtering for Installed tab
const filteredLocalSkills = useMemo(() => {
  if (activeTab !== 'installed') return localSkills;
  const query = searchQuery.toLowerCase();
  return localSkills.filter((skill) =>
    skill.name.toLowerCase().includes(query) ||
    skill.command?.toLowerCase().includes(query) ||
    skill.description?.toLowerCase().includes(query)
  );
}, [localSkills, searchQuery, activeTab]);
```

---

## Phase 4: Migration & Testing (2 hours)

### 4.1 App.tsx Route Integration (~15 min)

**File**: `/mnt/d/NCO-Dashboard/src/App.tsx`

**Changes**:
```typescript
// Add import
const UnifiedMarketplace = lazy(() => import('./pages/UnifiedMarketplace').then(m => ({ default: m.UnifiedMarketplace as any })));

// Update validPages
const validPages: PageType[] = [
  'dashboard', 'terminal', 'task-master', 'daemon-tasks', 'matrix-view',
  'mcp', 'marketplace', // Changed: removed 'skills', 'streaming-marketplace'
  'workspace-test', 'collaboration',
  'smart-router', 'tool-usage', 'recovery', 'history', 'healthMonitoring',
  'event-monitoring', 'persona-management', 'ai-personas', 'monitor',
  'self-evolving', 'issue-log', 'file-tree'
];

// Update renderPage
const renderPage = () => {
  switch (currentPage) {
    // ... other cases ...
    case 'marketplace':
      return <UnifiedMarketplace />;
    // Remove old cases:
    // case 'skills': return <SkillsManagement />;
    // case 'streaming-marketplace': return <StreamingMarketplacePage />;
    // ... rest of cases ...
  }
};
```

### 4.2 Navigation Updates (~15 min)

**File**: `/mnt/d/NCO-Dashboard/src/components/layout/MainLayout.tsx` (or wherever nav is defined)

**Changes**:
```typescript
// Update navigation links
const navItems = [
  // ... other items ...
  { label: 'Marketplace', page: 'marketplace', icon: <ShoppingCart /> },
  // Remove: { label: 'Skills', page: 'skills', icon: <Zap /> }
  // Remove: { label: 'Streaming Marketplace', page: 'streaming-marketplace', icon: <Activity /> }
  // ... other items ...
];
```

### 4.3 URL Redirects (~15 min)

**File**: `/mnt/d/NCO-Dashboard/src/App.tsx`

**Add redirect logic**:
```typescript
// In getInitialPage() function
const getInitialPage = (): PageType => {
  const path = window.location.pathname.substring(1);

  // Handle old URLs
  if (path === 'skills') {
    window.history.replaceState({}, '', '/marketplace?tab=installed');
    return 'marketplace';
  }
  if (path === 'streaming-marketplace') {
    window.history.replaceState({}, '', '/marketplace?tab=streaming');
    return 'marketplace';
  }

  // ... rest of function ...
};
```

### 4.4 Testing Checklist (~60 min)

**Browse Tab (11 tests)**:
```bash
# Manual testing checklist
[ ] Local search returns results
[ ] Real-time search fetches external sources
[ ] Source filters (local, claudemarketplaces, claudecode, github) work
[ ] Category filter dropdown works
[ ] Sort options (source, stars, downloads, name) work
[ ] Pagination shows 12 skills per page
[ ] Skill preview modal opens and displays content
[ ] Install button installs skill successfully
[ ] Download stats display correctly
[ ] Top 10 downloaded skills section shows
[ ] External links (repository, URL) open correctly
```

**Installed Tab (8 tests)**:
```bash
[ ] Local skills load on tab switch
[ ] Search filters local skills (name, command, description)
[ ] Add skill form opens and creates new skill
[ ] Edit skill form opens and updates skill
[ ] Delete skill removes skill after confirmation
[ ] Enable/disable toggle updates skill status
[ ] Priority slider updates priority value
[ ] Stats (total/enabled/disabled) are accurate
```

**Streaming Tab (8 tests)**:
```bash
[ ] SSE connection establishes when "Start Search" clicked
[ ] Skills appear progressively as they are found
[ ] Progress bar updates in real-time
[ ] Fetch counts update for each source
[ ] Stop button terminates SSE connection
[ ] Error handling shows error message
[ ] Install button installs skill from streaming
[ ] External links work correctly
```

**Cross-Tab (5 tests)**:
```bash
[ ] Tab switching preserves search query
[ ] Installation status updates across all tabs
[ ] URL query params (?tab=browse) work
[ ] Deep linking (/marketplace?tab=installed) works
[ ] State is maintained when switching between tabs
```

### 4.5 Deprecation Warnings (~15 min)

**Add to old pages**:

**SkillsManagement.tsx**:
```typescript
useEffect(() => {
  console.warn(
    'SkillsManagement is deprecated. Redirecting to UnifiedMarketplace (Installed tab)...'
  );
  // Optionally redirect automatically after 3 seconds
  const timer = setTimeout(() => {
    window.location.href = '/marketplace?tab=installed';
  }, 3000);
  return () => clearTimeout(timer);
}, []);
```

**SkillsMarketplace.tsx**:
```typescript
useEffect(() => {
  console.warn(
    'SkillsMarketplace is deprecated. Redirecting to UnifiedMarketplace (Browse tab)...'
  );
  const timer = setTimeout(() => {
    window.location.href = '/marketplace?tab=browse';
  }, 3000);
  return () => clearTimeout(timer);
}, []);
```

**StreamingMarketplacePage.tsx**:
```typescript
useEffect(() => {
  console.warn(
    'StreamingMarketplacePage is deprecated. Redirecting to UnifiedMarketplace (Streaming tab)...'
  );
  const timer = setTimeout(() => {
    window.location.href = '/marketplace?tab=streaming';
  }, 3000);
  return () => clearTimeout(timer);
}, []);
```

---

## Final Checklist

### Before Deployment

- [ ] All shared components implemented
- [ ] UnifiedMarketplace page complete
- [ ] All 3 tabs functional
- [ ] 32 critical tests passed
- [ ] URL routing updated
- [ ] Navigation links updated
- [ ] Deprecation warnings added
- [ ] Performance validated (bundle size < 85 KB)
- [ ] No console errors
- [ ] Accessibility checked (keyboard navigation, ARIA labels)

### After Deployment

- [ ] Monitor for user feedback
- [ ] Check error tracking (Sentry, etc.)
- [ ] Verify analytics (page views, user flows)
- [ ] Update documentation
- [ ] Schedule removal of old pages (Phase 4, 2 weeks later)

---

## Common Issues & Solutions

### Issue: State not persisting across tabs

**Solution**: Move state up to parent component or use URL query params

```typescript
// Store search query in URL
const updateSearchQuery = (query: string) => {
  setSearchQuery(query);
  const params = new URLSearchParams(window.location.search);
  params.set('q', query);
  window.history.replaceState({}, '', `?${params.toString()}`);
};
```

### Issue: SSE connection not closing

**Solution**: Add cleanup in useEffect

```typescript
useEffect(() => {
  return () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  };
}, [activeTab]); // Close when switching tabs
```

### Issue: Pagination breaks after filtering

**Solution**: Reset page to 1 when filters change

```typescript
useEffect(() => {
  setCurrentPage(1);
}, [selectedCategory, selectedSource, searchQuery]);
```

---

## Performance Optimization

### Lazy Loading Tabs

```typescript
// Lazy load tab content
const BrowseTab = lazy(() => import('./tabs/BrowseTab'));
const InstalledTab = lazy(() => import('./tabs/InstalledTab'));
const StreamingTab = lazy(() => import('./tabs/StreamingTab'));

// Render with Suspense
<Suspense fallback={<LoadingSpinner />}>
  {activeTab === 'browse' && <BrowseTab {...props} />}
  {activeTab === 'installed' && <InstalledTab {...props} />}
  {activeTab === 'streaming' && <StreamingTab {...props} />}
</Suspense>
```

### Memoization

```typescript
// Memoize expensive computations
const filteredSkills = useMemo(() => {
  return skills.filter((skill) => {
    if (selectedCategory !== 'all' && skill.category !== selectedCategory) return false;
    if (selectedSource !== 'all' && skill.source !== selectedSource) return false;
    return true;
  });
}, [skills, selectedCategory, selectedSource]);

const paginatedSkills = useMemo(() => {
  const startIndex = (currentPage - 1) * SKILLS_PER_PAGE;
  return filteredSkills.slice(startIndex, startIndex + SKILLS_PER_PAGE);
}, [filteredSkills, currentPage, SKILLS_PER_PAGE]);
```

---

## Conclusion

This implementation guide provides step-by-step instructions for building the Unified Marketplace. Follow the phases in order, and use the testing checklist to ensure quality.

**Estimated Total Time**: 11-13 hours

**Questions?** Refer to:
- UNIFIED-MARKETPLACE-DESIGN.md (comprehensive design)
- MARKETPLACE-COMPARISON-TABLE.md (feature comparison)
- PHASE-3.3-SUMMARY.md (executive summary)

---

**Document Version**: 1.0
**Last Updated**: 2025-11-27
**Status**: Implementation Ready
