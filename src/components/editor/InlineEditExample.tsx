/**
 * Simple example demonstrating Inline Edit (Cmd+K) feature
 *
 * This component shows how to use the inline edit functionality
 * in a real-world scenario.
 */

import { useState } from 'react';
import MonacoEditorWithInlineEdit from './MonacoEditorWithInlineEdit';
import { Sparkles, Info } from 'lucide-react';

const EXAMPLE_CODE = `// Example TypeScript code
function calculateTotal(items: Item[]): number {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += items[i].price * items[i].quantity;
  }
  return total;
}

interface Item {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

// Usage example
const items = [
  { id: '1', name: 'Widget', price: 10.99, quantity: 2 },
  { id: '2', name: 'Gadget', price: 25.50, quantity: 1 },
];

const total = calculateTotal(items);
// [REMOVED] console.log(\`Total: $\${total}\`);
`;

export default function InlineEditExample() {
  const [code, setCode] = useState(EXAMPLE_CODE);
  const [showInstructions, setShowInstructions] = useState(true);

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-600 rounded-lg">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">
              Inline Edit Demo
            </h1>
            <p className="text-sm text-gray-400">
              Press <kbd className="px-2 py-1 text-xs bg-gray-700 rounded">Cmd+K</kbd> to edit code with AI
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowInstructions(!showInstructions)}
          className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors flex items-center gap-2"
        >
          <Info size={16} />
          {showInstructions ? 'Hide' : 'Show'} Instructions
        </button>
      </div>

      {/* Instructions Panel */}
      {showInstructions && (
        <div className="px-6 py-4 bg-blue-900/20 border-b border-blue-800/30">
          <h2 className="text-sm font-semibold text-blue-300 mb-2">
            How to use Inline Edit:
          </h2>
          <ol className="text-sm text-blue-200 space-y-1 list-decimal list-inside">
            <li>Select some code in the editor below</li>
            <li>Press <kbd className="px-1.5 py-0.5 bg-blue-800 rounded text-xs">Cmd+K</kbd> (Mac) or <kbd className="px-1.5 py-0.5 bg-blue-800 rounded text-xs">Ctrl+K</kbd> (Windows/Linux)</li>
            <li>Describe what you want to change (e.g., "Add error handling", "Convert to async/await")</li>
            <li>Press <kbd className="px-1.5 py-0.5 bg-blue-800 rounded text-xs">Cmd+Enter</kbd> or click "Generate"</li>
            <li>Review the diff and click "Accept" or "Reject"</li>
          </ol>

          <div className="mt-3 p-3 bg-blue-950/50 rounded-lg border border-blue-800/30">
            <p className="text-xs text-blue-300 font-medium mb-1">Try these prompts:</p>
            <ul className="text-xs text-blue-200 space-y-0.5">
              <li>• "Add JSDoc comments"</li>
              <li>• "Convert for loop to Array.reduce()"</li>
              <li>• "Add input validation"</li>
              <li>• "Refactor with better variable names"</li>
              <li>• "Add error handling with try-catch"</li>
            </ul>
          </div>
        </div>
      )}

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <MonacoEditorWithInlineEdit
          value={code}
          language="typescript"
          onChange={(newValue) => setCode(newValue || '')}
          height="100%"
          theme="dark"
          minimap={true}
          wordWrap="on"
        />
      </div>

      {/* Footer */}
      <div className="px-6 py-3 bg-card border-t border-border">
        <div className="flex items-center justify-between text-xs text-gray-400">
          <div className="flex items-center gap-4">
            <span>Lines: {code.split('\n').length}</span>
            <span>Characters: {code.length}</span>
            <span>TypeScript</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span>Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}
