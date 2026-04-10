import React, { useState, useEffect } from 'react';
import { Download, RefreshCw, Layers, Palette, Type, Code, Eye, FileJson, X } from 'lucide-react';

interface AIReadyWebSnapshot {
  metadata: {
    url: string;
    timestamp: number;
    title: string;
    engine: string;
  };
  designTokens: {
    colors: Record<string, { value: string; usageCount: number }>;
    typography: Record<string, { fontFamily: string; fontSize: string }>;
    spacing: number[];
  };
  components: any[];
}

interface AIAnalysisViewerProps {
  taskId?: string;
  onClose: () => void;
}

export default function AIAnalysisViewer({ taskId, onClose }: AIAnalysisViewerProps) {
  const [snapshot, setSnapshot] = useState<AIReadyWebSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');

  const fetchSnapshot = async () => {
    setLoading(true);
    setError(null);
    try {
      // taskId가 있으면 해당 태스크의 결과를, 없으면 최신 결과를 로드
      const url = taskId 
        ? `/api/downloader/tasks/${taskId}/analysis` 
        : '/api/web-downloader/latest';
        
      const res = await fetch(url);
      if (!res.ok) throw new Error('No analysis data found');
      const data = await res.json();
      setSnapshot(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshot();
  }, [taskId]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm overflow-y-auto">
      <div className="min-h-screen p-8">
        <div className="max-w-7xl mx-auto relative bg-[#0f1117] rounded-xl border border-gray-800 shadow-2xl overflow-hidden">
          
          {/* Close Button */}
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-gray-800 hover:bg-gray-700 rounded-full transition z-10"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
                  AI Web Analysis Result
                </h1>
                <p className="text-gray-400 mt-2">
                  Ready for AI Reproduction & Code Generation
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={fetchSnapshot}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {error ? (
              <div className="p-8 text-center bg-gray-800/50 rounded-xl border border-red-500/30">
                <p className="text-red-400 mb-4">Failed to load analysis data</p>
                <p className="text-sm text-gray-500">{error}</p>
                {/* Fallback for demo */}
                <button 
                  onClick={() => fetchSnapshot()} 
                  className="mt-4 text-blue-400 hover:underline text-sm"
                >
                  Try loading latest test result
                </button>
              </div>
            ) : !snapshot ? (
              <div className="p-12 text-center">
                <div className="animate-pulse flex flex-col items-center">
                  <div className="h-4 w-32 bg-gray-800 rounded mb-4"></div>
                  <div className="h-64 w-full bg-gray-800/50 rounded-xl"></div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                {/* Left Column: Visual Preview */}
                <div className="lg:col-span-2 space-y-8">
                  {/* Metadata Card */}
                  <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <div className="flex items-center gap-4 mb-6">
                      <div className="p-3 bg-blue-500/10 rounded-lg">
                        <Eye className="w-6 h-6 text-blue-400" />
                      </div>
                      <div>
                        <h2 className="text-xl font-semibold">{snapshot.metadata.title}</h2>
                        <a href={snapshot.metadata.url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline text-sm">
                          {snapshot.metadata.url}
                        </a>
                      </div>
                    </div>
                    
                    {/* Screenshot */}
                    <div className="relative aspect-video bg-black rounded-lg overflow-hidden border border-gray-800 group">
                      <img 
                        src={taskId ? `/api/downloader/tasks/${taskId}/analysis/image` : "/api/web-downloader/latest/image"}
                        alt="Full Page Screenshot" 
                        className="w-full h-full object-cover object-top transition-all duration-700 group-hover:object-bottom"
                        onError={(e) => {
                          // Fallback to latest if specific task fails (for demo)
                          if (!(e.target as HTMLImageElement).src.includes('latest')) {
                            (e.target as HTMLImageElement).src = "/api/web-downloader/latest/image";
                          }
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center p-4">
                        <span className="text-sm text-white/80">Scroll to view full page</span>
                      </div>
                    </div>
                  </div>

                  {/* Design Tokens */}
                  <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Palette className="w-5 h-5 text-purple-400" />
                      Design System Tokens
                    </h3>
                    
                    <div className="space-y-6">
                      {/* Colors */}
                      <div>
                        <h4 className="text-sm font-medium text-gray-400 mb-3">Colors</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                          {snapshot.designTokens?.colors && Object.entries(snapshot.designTokens.colors).map(([name, color]) => (
                            <div key={name} className="group cursor-pointer">
                              <div 
                                className="h-12 w-full rounded-lg border border-gray-700 mb-2 shadow-sm transition-transform group-hover:scale-105"
                                style={{ backgroundColor: color.value }}
                              />
                              <p className="text-xs font-medium text-gray-300 truncate">{name}</p>
                              <p className="text-[10px] text-gray-500 font-mono">{color.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Typography */}
                      <div>
                        <h4 className="text-sm font-medium text-gray-400 mb-3">Typography</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {snapshot.designTokens?.typography && Object.entries(snapshot.designTokens.typography).map(([name, font]) => (
                            <div key={name} className="p-3 bg-gray-800/50 rounded-lg border border-gray-800">
                              <p className="text-xs text-purple-400 mb-1">{name}</p>
                              <p style={{ fontFamily: font.fontFamily }} className="text-lg truncate">
                                Aa Bb Cc
                              </p>
                              <p className="text-xs text-gray-500 mt-1 truncate">
                                {font.fontFamily} • {font.fontSize}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Structure & JSON */}
                <div className="space-y-8">
                  {/* Stats */}
                  <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-green-400" />
                      Extraction Stats
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-gray-800/50 rounded-lg text-center">
                        <p className="text-2xl font-bold text-white">{snapshot.components?.length || 0}</p>
                        <p className="text-xs text-gray-400">Components</p>
                      </div>
                      <div className="p-4 bg-gray-800/50 rounded-lg text-center">
                        <p className="text-2xl font-bold text-white">
                          {snapshot.designTokens?.colors ? Object.keys(snapshot.designTokens.colors).length : 0}
                        </p>
                        <p className="text-xs text-gray-400">Colors</p>
                      </div>
                      <div className="p-4 bg-gray-800/50 rounded-lg text-center">
                        <p className="text-xl font-bold text-white">
                          {new Date(snapshot.metadata.timestamp).toLocaleTimeString()}
                        </p>
                        <p className="text-xs text-gray-400">Extracted At</p>
                      </div>
                      <div className="p-4 bg-gray-800/50 rounded-lg text-center">
                        <p className="text-xl font-bold text-white">Playwright</p>
                        <p className="text-xs text-gray-400">Engine</p>
                      </div>
                    </div>
                  </div>

                  {/* JSON Data Viewer */}
                  <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 flex-1 h-[600px] flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <FileJson className="w-5 h-5 text-yellow-400" />
                        Snapshot Data
                      </h3>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setActiveTab('visual')}
                          className={`px-3 py-1 rounded text-xs ${activeTab === 'visual' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
                        >
                          Tree
                        </button>
                        <button 
                          onClick={() => setActiveTab('json')}
                          className={`px-3 py-1 rounded text-xs ${activeTab === 'json' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
                        >
                          JSON
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex-1 overflow-auto bg-black rounded-lg p-4 font-mono text-xs text-green-400 border border-gray-800">
                      {activeTab === 'json' ? (
                        <pre>{JSON.stringify(snapshot, null, 2)}</pre>
                      ) : (
                        <div className="space-y-1">
                          {/* Simple Tree View */}
                          {snapshot.components?.slice(0, 20).map((comp, i) => (
                            <div key={comp.id || i} className="pl-2 border-l border-gray-800 hover:bg-gray-900">
                              <span className="text-blue-400">&lt;{comp.type}&gt;</span>
                              <span className="text-gray-500 ml-2">#{comp.id}</span>
                              {comp.props?.text && (
                                <span className="text-gray-600 ml-2 truncate max-w-[200px] inline-block align-bottom">
                                  "{comp.props.text.slice(0, 30)}..."
                                </span>
                              )}
                            </div>
                          ))}
                          {(snapshot.components?.length || 0) > 20 && (
                            <div className="text-gray-500 pt-2 italic">
                              ... and {(snapshot.components?.length || 0) - 20} more components
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
