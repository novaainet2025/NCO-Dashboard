// src/components/common/Mermaid.tsx
import React, { useEffect, useRef, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { nanoid } from 'nanoid';

// Mermaid type for TypeScript
type MermaidAPI = typeof import('mermaid').default;

// Lazy load and initialize Mermaid (~500KB bundle reduction)
let mermaidInstance: MermaidAPI | null = null;
let mermaidInitPromise: Promise<MermaidAPI> | null = null;

const getMermaid = async (): Promise<MermaidAPI> => {
  if (mermaidInstance) return mermaidInstance;

  if (!mermaidInitPromise) {
    mermaidInitPromise = (async () => {
      const mermaid = (await import('mermaid')).default;

      // Expose Mermaid to global window object for access in page context
      (window as any).mermaid = mermaid;

      // Initialize Mermaid
      mermaid.initialize({
        startOnLoad: false,
        theme: 'dark',
        securityLevel: 'loose',
        fontFamily: 'monospace',
        // Increase limits for large diagrams
        maxEdges: 2000,        // Default is 500
        maxTextSize: 100000,   // Default is 50000
        // See https://mermaid.js.org/config/theming.html#theme-variables-dark-theme
        themeVariables: {
          background: '#1a1a1a', // A slightly lighter gray than the container
          primaryColor: '#2b303b',
          primaryTextColor: '#e0e0e0',
          primaryBorderColor: '#5c6370',
          lineColor: '#5c6370',
          secondaryColor: '#3e4451',
          tertiaryColor: '#282c34',

          // Node colors
          nodeBkg: '#282c34',
          nodeBorder: '#5c6370',

          // Text colors
          textColor: '#abb2bf',
          clusterBkg: '#21252b',
          clusterBorder: '#5c6370',

          // Class diagram specifics
          classText: '#e0e0e0',
        },
      });

      mermaidInstance = mermaid;
      return mermaid;
    })();
  }

  return mermaidInitPromise;
};

interface MermaidProps {
  chart: string;
}

const Mermaid: React.FC<MermaidProps> = ({ chart }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // Use useMemo to generate diagramId only once per component mount, not per render
  const diagramId = useMemo(() => `mermaid-diagram-${nanoid()}`, []);

  useEffect(() => {
    if (!containerRef.current || !chart) return;

    const renderDiagram = async () => {
      try {
        // Dynamically load mermaid
        const mermaid = await getMermaid();

        // Validate the syntax first using mermaid.parse()
        try {
          await mermaid.parse(chart);
        } catch (parseError: any) {
          // Show the parse error but continue to try rendering
        }

        // Clear previous render and set new content with proper HTML structure
        containerRef.current!.innerHTML = DOMPurify.sanitize(`<div id="${diagramId}" class="mermaid">${chart}</div>`);

        // Use setTimeout to ensure DOM is updated
        setTimeout(async () => {
          try {
            const element = document.getElementById(diagramId);
            if (element && typeof mermaid.run === 'function') {
              // Render specific element instead of all .mermaid elements
              await mermaid.run({
                nodes: [element],
                suppressErrors: false,
              });
            }
          } catch (renderError: any) {
            // Render error - silently handled
          }
        }, 10);
      } catch (error: any) {
        if (containerRef.current) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          containerRef.current.textContent = `Error: ${errorMsg}`;
        }
      }
    };

    renderDiagram();
  }, [chart, diagramId]);

  if (!chart) {
    return (
        <div className="flex items-center justify-center h-full text-gray-500">
            <p>// Click "Generate" to create a UML diagram.</p>
        </div>
    );
  }

  return <div ref={containerRef} className="mermaid-container w-full h-full" />;
};

export default Mermaid;
