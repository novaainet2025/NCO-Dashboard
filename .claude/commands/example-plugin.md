---
description: 예제 플러그인 (v1.0.0)
---

# Example Plugin


## 사용 예시

```bash
# 그냥 실행 - 예제 플러그인 템플릿을 표시합니다
/example-plugin
```

> **옵션 없음** - 새로운 플러그인 개발 시 참고할 수 있는 구조, 라이프사이클, 훅 예제를 표시합니다.

**Version:** 1.0.0
**Author:** Claude
**Status:** Demo/Tutorial

---

## Description

This is a demonstration plugin showing how to create NCO Dashboard plugins. It serves as a template for AI agents and developers to understand the plugin system architecture.

---

## Features

- ✅ Plugin initialization lifecycle
- ✅ Custom hooks export
- ✅ Utility functions export
- ✅ Component export (placeholder)
- ✅ Proper metadata (`plugin.json`)

---

## Installation

**This plugin is already included as an example.**

To enable it:

1. Edit `.nco-workspace/plugins/registry.json`
2. Set `enabled: true` for `example-plugin`
3. Reload dashboard

---

## Usage

### Initialization

```typescript
// Plugin automatically loads on dashboard start
// Check browser console for initialization messages
```

### Using Plugin Hooks

```typescript
import { pluginLoader } from '@/core/fixed/plugin-loader';

const examplePlugin = pluginLoader.getPlugin('example-plugin');
const data = examplePlugin?.hooks?.useExampleData();

console.log(data); // { data: 'Example data from plugin hook' }
```

### Using Plugin Utils

```typescript
import { pluginLoader } from '@/core/fixed/plugin-loader';

const examplePlugin = pluginLoader.getPlugin('example-plugin');
const formatted = examplePlugin?.utils?.formatExampleData('test');

console.log(formatted); // '[Example] test'
```

---

## API Reference

### Hooks

#### `useExampleData()`

Returns example data from the plugin.

**Returns:**
```typescript
{
  data: string;
}
```

### Utils

#### `formatExampleData(input: string): string`

Formats input string with example prefix.

**Parameters:**
- `input` (string): Input text to format

**Returns:** Formatted string with `[Example]` prefix

---

## Development

### File Structure

```
.nco-workspace/plugins/example-plugin/
├── plugin.json          # Plugin metadata
├── index.ts             # Plugin entry point
└── README.md            # This file
```

### Creating Your Own Plugin

**Use this plugin as a template:**

1. Copy `.nco-workspace/plugins/example-plugin/` to `.nco-workspace/plugins/your-plugin-name/`
2. Update `plugin.json` with your plugin details
3. Implement your plugin logic in `index.ts`
4. Register in `.nco-workspace/plugins/registry.json`
5. Document in README.md

---

## License

Example code - free to use and modify.

---

**Last Updated:** 2025-11-26
**Enabled by Default:** No (demo only)
