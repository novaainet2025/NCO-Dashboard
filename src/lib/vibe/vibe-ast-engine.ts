/**
 * Vibe AST Engine
 *
 * Babel-based JSX/TSX AST manipulation for visual editing.
 * Enables JSX element reordering (drag & drop), prop changes, and element removal.
 *
 * ALL Babel imports are dynamic to avoid blocking page load.
 * Babel is only loaded when AST operations are actually invoked.
 *
 * Part of Phase 2: Advanced Visual Editing (Sub-Phase 2.1)
 */

import { vibePerfMonitor, PerfOps } from './vibe-perf-monitor';

// ─── Lazy Babel Loader ───────────────────────────────────────

let _parse: any = null;
let _generate: any = null;
let _traverse: any = null;
let _t: any = null;

async function loadBabel() {
  if (_parse && _generate && _traverse && _t) return;
  const [parserMod, generatorMod, traverseMod, typesMod] = await Promise.all([
    import('@babel/parser'),
    import('@babel/generator'),
    import('@babel/traverse'),
    import('@babel/types'),
  ]);
  _parse = parserMod.parse;
  _generate = (generatorMod as any).default || generatorMod;
  _traverse = (traverseMod as any).default || traverseMod;
  _t = typesMod;
}

// ─── Types ────────────────────────────────────────────────────

export interface ASTReorderRequest {
  filePath: string;
  sourceSelector: string;    // "file:line:column" of element to move
  targetSelector: string;    // "file:line:column" of target position
  position: 'before' | 'after';
}

export interface ASTReorderResult {
  success: boolean;
  newCode: string;
  error?: string;
}

export interface ASTPropChangeRequest {
  filePath: string;
  sourceLocation: { line: number; column: number };
  propName: string;
  propValue: string;
  propType: 'string' | 'number' | 'boolean' | 'expression';
}

export interface ASTPropChangeResult {
  success: boolean;
  newCode: string;
  error?: string;
}

// ─── Helpers ──────────────────────────────────────────────────

function parseSelector(selector: string): { file: string; line: number; column: number } | null {
  const parts = selector.split(':');
  if (parts.length < 3) return null;
  const column = parseInt(parts.pop()!, 10);
  const line = parseInt(parts.pop()!, 10);
  const file = parts.join(':');
  if (isNaN(line) || isNaN(column)) return null;
  return { file, line, column };
}

function matchesLocation(node: any, line: number, column: number): boolean {
  if (!node.loc) return false;
  return node.loc.start.line === line && node.loc.start.column === column;
}

// ─── Core Functions ───────────────────────────────────────────

export function parseJSX(code: string) {
  if (!_parse) throw new Error('Babel not loaded. Call loadBabel() first.');
  return vibePerfMonitor.measureSync(PerfOps.AST_PARSE, () =>
    _parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript', 'decorators-legacy', 'classProperties'],
      errorRecovery: true,
    })
  );
}

export function generateCode(ast: any): string {
  if (!_generate) throw new Error('Babel not loaded. Call loadBabel() first.');
  return vibePerfMonitor.measureSync(PerfOps.AST_GENERATE, () => {
    const result = _generate(ast, {
      retainLines: true,
      comments: true,
      jsescOption: { minimal: true },
    });
    return result.code;
  });
}

export async function reorderJSXChildren(
  request: ASTReorderRequest,
  code: string
): Promise<ASTReorderResult> {
  await loadBabel();
  const stopReorder = vibePerfMonitor.start(PerfOps.AST_REORDER);
  const source = parseSelector(request.sourceSelector);
  const target = parseSelector(request.targetSelector);

  if (!source || !target) {
    stopReorder();
    return { success: false, newCode: code, error: 'Invalid source or target selector' };
  }

  try {
    const ast = parseJSX(code);
    let sourceNode: any = null;
    let sourceParentChildren: any[] | null = null;
    let sourceIndex = -1;
    let targetIndex = -1;

    _traverse(ast, {
      JSXElement(path: any) {
        const openingEl = path.node.openingElement;
        if (matchesLocation(openingEl, source.line, source.column)) {
          sourceNode = path.node;
          const parent = path.parentPath;
          if (parent?.isJSXElement() || parent?.isJSXFragment()) {
            sourceParentChildren = (parent.node as any).children;
            sourceIndex = sourceParentChildren!.indexOf(path.node);
          }
        }
        if (matchesLocation(openingEl, target.line, target.column)) {
          const parent = path.parentPath;
          if (parent?.isJSXElement() || parent?.isJSXFragment()) {
            const children = (parent.node as any).children as any[];
            targetIndex = children.indexOf(path.node);
          }
        }
      },
    });

    if (!sourceNode || sourceIndex === -1 || targetIndex === -1 || !sourceParentChildren) {
      return { success: false, newCode: code, error: 'Could not find source or target JSX element' };
    }

    const children = sourceParentChildren as any[];
    children.splice(sourceIndex, 1);

    let insertIndex = targetIndex;
    if (sourceIndex < targetIndex) {
      insertIndex--;
    }
    if (request.position === 'after') {
      insertIndex++;
    }

    children.splice(Math.max(0, insertIndex), 0, sourceNode);

    stopReorder();
    return { success: true, newCode: generateCode(ast) };
  } catch (err) {
    stopReorder();
    return { success: false, newCode: code, error: String(err) };
  }
}

export async function changeJSXProp(
  request: ASTPropChangeRequest,
  code: string
): Promise<ASTPropChangeResult> {
  await loadBabel();
  const t = _t;
  const stopPropChange = vibePerfMonitor.start(PerfOps.AST_PROP_CHANGE, { propName: request.propName });
  const { sourceLocation, propName, propValue, propType } = request;

  try {
    const ast = parseJSX(code);
    let found = false;

    _traverse(ast, {
      JSXOpeningElement(path: any) {
        if (!matchesLocation(path.node, sourceLocation.line, sourceLocation.column)) return;
        found = true;

        let valueNode: any;
        switch (propType) {
          case 'string':
            valueNode = t.stringLiteral(propValue);
            break;
          case 'number':
            valueNode = t.jsxExpressionContainer(t.numericLiteral(Number(propValue)));
            break;
          case 'boolean':
            if (propValue === 'true') {
              valueNode = null;
            } else {
              valueNode = t.jsxExpressionContainer(t.booleanLiteral(false));
            }
            break;
          case 'expression':
            valueNode = t.jsxExpressionContainer(t.identifier(propValue));
            break;
          default:
            valueNode = t.stringLiteral(propValue);
        }

        const existingIdx = path.node.attributes.findIndex(
          (attr: any) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === propName
        );

        const newAttr = t.jsxAttribute(t.jsxIdentifier(propName), valueNode);

        if (existingIdx >= 0) {
          path.node.attributes[existingIdx] = newAttr;
        } else {
          path.node.attributes.push(newAttr);
        }
      },
    });

    if (!found) {
      stopPropChange();
      return { success: false, newCode: code, error: `JSX element not found at ${sourceLocation.line}:${sourceLocation.column}` };
    }

    stopPropChange();
    return { success: true, newCode: generateCode(ast) };
  } catch (err) {
    stopPropChange();
    return { success: false, newCode: code, error: String(err) };
  }
}

export async function removeJSXElement(
  code: string,
  sourceLocation: { line: number; column: number }
): Promise<ASTReorderResult> {
  await loadBabel();
  try {
    const ast = parseJSX(code);
    let removed = false;

    _traverse(ast, {
      JSXElement(path: any) {
        if (matchesLocation(path.node.openingElement, sourceLocation.line, sourceLocation.column)) {
          path.remove();
          removed = true;
          path.stop();
        }
      },
    });

    if (!removed) {
      return { success: false, newCode: code, error: 'JSX element not found' };
    }

    return { success: true, newCode: generateCode(ast) };
  } catch (err) {
    return { success: false, newCode: code, error: String(err) };
  }
}

/**
 * Change className attribute of a JSX element.
 * Onlook pattern: direct AST manipulation for Tailwind class changes.
 */
export async function changeClassName(
  code: string,
  sourceLocation: { line: number; column: number },
  newClassName: string
): Promise<ASTPropChangeResult> {
  await loadBabel();
  const t = _t;

  try {
    const ast = parseJSX(code);
    let found = false;

    _traverse(ast, {
      JSXOpeningElement(path: any) {
        if (!matchesLocation(path.node, sourceLocation.line, sourceLocation.column)) return;
        found = true;

        // Find existing className attribute
        const classIdx = path.node.attributes.findIndex(
          (attr: any) => t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === 'className'
        );

        const newAttr = t.jsxAttribute(
          t.jsxIdentifier('className'),
          t.stringLiteral(newClassName)
        );

        if (classIdx >= 0) {
          // Check if it's a template literal or cn() call - preserve structure
          const existing = path.node.attributes[classIdx];
          if (t.isJSXExpressionContainer(existing.value) &&
              (t.isTemplateLiteral(existing.value.expression) || t.isCallExpression(existing.value.expression))) {
            // For complex expressions like cn(...) or template literals,
            // just replace with simple string for now
            path.node.attributes[classIdx] = newAttr;
          } else {
            path.node.attributes[classIdx] = newAttr;
          }
        } else {
          path.node.attributes.push(newAttr);
        }
      },
    });

    if (!found) {
      return { success: false, newCode: code, error: 'JSX element not found' };
    }

    return { success: true, newCode: generateCode(ast) };
  } catch (err) {
    return { success: false, newCode: code, error: String(err) };
  }
}

/**
 * Insert a new JSX element at a specified location.
 * Used by the drawing tool (Phase 8) to add elements from visual canvas.
 */
export async function insertJSXElement(
  code: string,
  parentLocation: { line: number; column: number },
  jsxString: string,
  position: 'first-child' | 'last-child' | 'after' = 'last-child'
): Promise<ASTReorderResult> {
  await loadBabel();
  try {
    const ast = parseJSX(code);

    const snippetAst = parseJSX(`function _() { return (${jsxString}); }`);
    let newElement: any = null;
    _traverse(snippetAst, {
      JSXElement(path: any) {
        if (!newElement) newElement = path.node;
        path.stop();
      },
    });

    if (!newElement) {
      return { success: false, newCode: code, error: 'Invalid JSX snippet' };
    }

    let inserted = false;

    _traverse(ast, {
      JSXElement(path: any) {
        if (inserted) return;
        if (!matchesLocation(path.node.openingElement, parentLocation.line, parentLocation.column)) return;

        if (position === 'after') {
          if (path.parentPath && Array.isArray((path.parentPath.node as any).children)) {
            const siblings = (path.parentPath.node as any).children as any[];
            const idx = siblings.indexOf(path.node);
            if (idx >= 0) {
              siblings.splice(idx + 1, 0, newElement);
              inserted = true;
            }
          }
        } else {
          const children = path.node.children as any[];
          if (position === 'first-child') {
            children.unshift(newElement);
          } else {
            children.push(newElement);
          }
          inserted = true;
        }
        path.stop();
      },
    });

    if (!inserted) {
      return { success: false, newCode: code, error: 'Parent JSX element not found' };
    }

    return { success: true, newCode: generateCode(ast) };
  } catch (err) {
    return { success: false, newCode: code, error: String(err) };
  }
}
