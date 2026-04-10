import React, { useEffect, useState } from 'react';
import useRwkvV6 from '@/hooks/useRwkvV6';

const RwkvV6Monitor: React.FC = () => {
  const { status, output, loadModel, generate } = useRwkvV6();
  const [prompt, setPrompt] = useState('Hello, world!');

  useEffect(() => {
    // Load the model when the component mounts
    loadModel('/models/rwkv-v6-world.pth');
  }, [loadModel]);

  const handleGenerate = () => {
    generate(prompt);
  };

  return (
    <div className="p-4 border rounded-lg bg-gray-50 dark:bg-gray-800 mt-4">
      <h3 className="text-lg font-semibold mb-2">RWKV v6 Monitor</h3>
      <div className="text-sm space-y-2">
        <p>Status: <span className="font-mono px-2 py-1 bg-gray-200 dark:bg-gray-700 rounded">{status}</span></p>
        <div className="p-2 bg-gray-100 dark:bg-gray-900 rounded min-h-[50px]">
          <p className="font-mono">{output}</p>
        </div>
      </div>
      <div className="mt-4 flex space-x-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="flex-grow p-2 border rounded bg-white dark:bg-gray-700 dark:border-gray-600"
        />
        <button
          onClick={handleGenerate}
          disabled={status !== 'active'}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400"
        >
          Generate
        </button>
      </div>
    </div>
  );
};

export default RwkvV6Monitor;
