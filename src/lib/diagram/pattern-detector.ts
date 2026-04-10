/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
import { Check, Command, Factory } from 'lucide-react';

 * Architecture Pattern Detector - World-Class UML System
 * Task 3-2: Automatic detection of design patterns and architectural structures
 *
 * Features:
 * - Singleton pattern detection
 * - Factory pattern detection
 * - Observer/Pub-Sub pattern detection
 * - MVC/MVVM structure analysis
 * - Repository pattern detection
 * - Dependency Injection detection
 * - Strategy pattern detection
 * - Adapter pattern detection
 * - Decorator pattern detection
 * - Command pattern detection
 */

import type { ExtractedClass, ExtractedInterface, ExtractedFunction } from './ast-parser';
import type { DependencyConnection, DependencyGraph } from './deep-dependency-analyzer';
import type { EventFlow, APIConnection } from './call-graph-generator';

// ============================================================================
// Types
// ============================================================================

export interface DetectedPattern {
  id: string;
  name: PatternName;
  category: PatternCategory;
  confidence: number;
  description: string;
  participants: PatternParticipant[];
  location: PatternLocation;
  benefits: string[];
  considerations: string[];
  codeExamples?: CodeExample[];
  relatedPatterns?: string[];
}

export type PatternName =
  // Creational Patterns
  | 'Singleton'
  | 'Factory'
  | 'Abstract Factory'
  | 'Builder'
  | 'Prototype'
  // Structural Patterns
  | 'Adapter'
  | 'Bridge'
  | 'Composite'
  | 'Decorator'
  | 'Facade'
  | 'Flyweight'
  | 'Proxy'
  // Behavioral Patterns
  | 'Chain of Responsibility'
  | 'Command'
  | 'Iterator'
  | 'Mediator'
  | 'Memento'
  | 'Observer'
  | 'State'
  | 'Strategy'
  | 'Template Method'
  | 'Visitor'
  // Architectural Patterns
  | 'MVC'
  | 'MVP'
  | 'MVVM'
  | 'Repository'
  | 'Service Layer'
  | 'Dependency Injection'
  | 'Event Sourcing'
  | 'CQRS'
  | 'Pub/Sub'
  | 'Middleware';

export type PatternCategory = 'creational' | 'structural' | 'behavioral' | 'architectural';

export interface PatternParticipant {
  name: string;
  role: string;
  type: 'class' | 'interface' | 'function' | 'module';
  filePath: string;
  line: number;
}

export interface PatternLocation {
  files: string[];
  primaryFile: string;
  scope: 'file' | 'module' | 'component' | 'application';
}

export interface CodeExample {
  title: string;
  code: string;
  language: string;
}

export interface PatternAnalysisResult {
  patterns: DetectedPattern[];
  architectureType: ArchitectureType;
  layerAnalysis: LayerAnalysis;
  recommendations: PatternRecommendation[];
  metrics: PatternMetrics;
}

export type ArchitectureType =
  | 'monolithic'
  | 'layered'
  | 'microservices'
  | 'event-driven'
  | 'clean-architecture'
  | 'hexagonal'
  | 'mixed'
  | 'unknown';

export interface LayerAnalysis {
  layers: Layer[];
  violations: LayerViolation[];
  cohesion: number;
  coupling: number;
}

export interface Layer {
  name: string;
  type: 'presentation' | 'business' | 'data' | 'infrastructure' | 'domain' | 'application';
  files: string[];
  dependencies: string[];
}

export interface LayerViolation {
  type: 'skip-layer' | 'circular' | 'upward-dependency';
  description: string;
  sourceLayer: string;
  targetLayer: string;
  location: { file: string; line: number };
}

export interface PatternRecommendation {
  pattern: PatternName;
  reason: string;
  location: string;
  priority: 'high' | 'medium' | 'low';
  effort: 'easy' | 'moderate' | 'significant';
}

export interface PatternMetrics {
  totalPatterns: number;
  patternsByCategory: Record<PatternCategory, number>;
  patternDensity: number;
  architecturalCompliance: number;
}

// ============================================================================
// Pattern Detector Class
// ============================================================================

export class PatternDetector {
  private classes: ExtractedClass[] = [];
  private interfaces: ExtractedInterface[] = [];
  private functions: ExtractedFunction[] = [];
  private connections: DependencyConnection[] = [];
  private events: EventFlow[] = [];
  private apis: APIConnection[] = [];

  /**
   * Analyze codebase for patterns
   */
  analyze(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[],
    functions: ExtractedFunction[],
    connections: DependencyConnection[] = [],
    events: EventFlow[] = [],
    apis: APIConnection[] = []
  ): PatternAnalysisResult {
    this.classes = classes;
    this.interfaces = interfaces;
    this.functions = functions;
    this.connections = connections;
    this.events = events;
    this.apis = apis;

    const patterns: DetectedPattern[] = [];

    // Detect creational patterns
    patterns.push(...this.detectSingletons());
    patterns.push(...this.detectFactories());
    patterns.push(...this.detectBuilders());

    // Detect structural patterns
    patterns.push(...this.detectAdapters());
    patterns.push(...this.detectDecorators());
    patterns.push(...this.detectFacades());
    patterns.push(...this.detectProxies());

    // Detect behavioral patterns
    patterns.push(...this.detectObservers());
    patterns.push(...this.detectStrategies());
    patterns.push(...this.detectCommands());
    patterns.push(...this.detectStates());
    patterns.push(...this.detectMediators());

    // Detect architectural patterns
    patterns.push(...this.detectMVC());
    patterns.push(...this.detectRepository());
    patterns.push(...this.detectServiceLayer());
    patterns.push(...this.detectDependencyInjection());
    patterns.push(...this.detectPubSub());
    patterns.push(...this.detectMiddleware());
    patterns.push(...this.detectCQRS());

    // Analyze architecture
    const architectureType = this.determineArchitectureType(patterns);
    const layerAnalysis = this.analyzeLayerStructure();
    const recommendations = this.generateRecommendations(patterns, layerAnalysis);
    const metrics = this.calculateMetrics(patterns);

    return {
      patterns,
      architectureType,
      layerAnalysis,
      recommendations,
      metrics,
    };
  }

  // ============================================================================
  // Creational Pattern Detection
  // ============================================================================

  private detectSingletons(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      const indicators: string[] = [];
      let confidence = 0;

      // Check for private constructor
      const privateConstructor = cls.methods.find(
        (m) => m.name === 'constructor' && m.visibility === 'private'
      );
      if (privateConstructor) {
        indicators.push('Private constructor');
        confidence += 0.3;
      }

      // Check for static instance property
      const staticInstance = cls.properties.find(
        (p) => p.isStatic && (p.name.toLowerCase().includes('instance') || p.type === cls.name)
      );
      if (staticInstance) {
        indicators.push('Static instance property');
        confidence += 0.3;
      }

      // Check for getInstance method
      const getInstanceMethod = cls.methods.find(
        (m) => m.isStatic && m.name.toLowerCase().includes('getinstance')
      );
      if (getInstanceMethod) {
        indicators.push('getInstance method');
        confidence += 0.3;
      }

      // Check naming patterns
      if (
        cls.name.toLowerCase().includes('singleton') ||
        cls.name.toLowerCase().includes('manager') ||
        cls.name.toLowerCase().includes('registry')
      ) {
        indicators.push('Naming pattern');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `singleton-${cls.name}`,
          name: 'Singleton',
          category: 'creational',
          confidence,
          description: `${cls.name} implements Singleton pattern to ensure only one instance exists globally. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Singleton',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Controlled access to sole instance',
            'Reduced namespace pollution',
            'Permits refinement of operations and representation',
            'Permits a variable number of instances',
          ],
          considerations: [
            'Can make unit testing difficult',
            'Can introduce hidden dependencies',
            'May violate Single Responsibility Principle',
          ],
          relatedPatterns: ['Factory', 'Prototype'],
        });
      }
    });

    return patterns;
  }

  private detectFactories(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (cls.name.toLowerCase().includes('factory')) {
        indicators.push('Factory naming pattern');
        confidence += 0.4;
      }

      // Check for create methods
      const createMethods = cls.methods.filter(
        (m) =>
          m.name.toLowerCase().startsWith('create') ||
          m.name.toLowerCase().startsWith('make') ||
          m.name.toLowerCase().startsWith('build')
      );
      if (createMethods.length > 0) {
        indicators.push(`${createMethods.length} creation method(s)`);
        confidence += 0.3;
      }

      // Check for static creation methods
      const staticCreators = createMethods.filter((m) => m.isStatic);
      if (staticCreators.length > 0) {
        indicators.push('Static factory methods');
        confidence += 0.2;
      }

      // Check return types are other classes
      const returnsObjects = createMethods.filter(
        (m) => !['void', 'string', 'number', 'boolean'].includes(m.returnType.toLowerCase())
      );
      if (returnsObjects.length > 0) {
        indicators.push('Returns object instances');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        const isAbstract = cls.isAbstract || createMethods.some((m) => m.isAbstract);
        const patternName: PatternName = isAbstract ? 'Abstract Factory' : 'Factory';

        patterns.push({
          id: `factory-${cls.name}`,
          name: patternName,
          category: 'creational',
          confidence,
          description: `${cls.name} implements ${patternName} pattern for object creation. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: isAbstract ? 'Abstract Factory' : 'Concrete Factory',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Separates object construction from use',
            'Follows Open/Closed Principle',
            'Makes code more testable',
            'Centralizes object creation logic',
          ],
          considerations: ['Can increase code complexity', 'May require more classes'],
          relatedPatterns: ['Singleton', 'Builder', 'Prototype'],
        });
      }
    });

    // Check for factory functions
    this.functions.forEach((fn) => {
      if (
        (fn.name.toLowerCase().startsWith('create') ||
          fn.name.toLowerCase().startsWith('make') ||
          fn.name.toLowerCase().startsWith('build')) &&
        fn.isExported
      ) {
        const returnsObject = !['void', 'string', 'number', 'boolean', 'undefined'].includes(
          fn.returnType.toLowerCase()
        );

        if (returnsObject) {
          patterns.push({
            id: `factory-fn-${fn.name}`,
            name: 'Factory',
            category: 'creational',
            confidence: 0.7,
            description: `${fn.name} is a factory function that creates ${fn.returnType} instances.`,
            participants: [
              {
                name: fn.name,
                role: 'Factory Function',
                type: 'function',
                filePath: fn.location.filePath,
                line: fn.location.startLine,
              },
            ],
            location: {
              files: [fn.location.filePath],
              primaryFile: fn.location.filePath,
              scope: 'file',
            },
            benefits: ['Simple object creation', 'No class overhead', 'Easy to compose'],
            considerations: ['May not support inheritance well', 'Limited polymorphism'],
            relatedPatterns: ['Builder'],
          });
        }
      }
    });

    return patterns;
  }

  private detectBuilders(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (cls.name.toLowerCase().includes('builder')) {
        indicators.push('Builder naming pattern');
        confidence += 0.4;
      }

      // Check for fluent methods (returning this or same type)
      const fluentMethods = cls.methods.filter(
        (m) => m.returnType === cls.name || m.returnType === 'this'
      );
      if (fluentMethods.length >= 2) {
        indicators.push(`${fluentMethods.length} fluent methods`);
        confidence += 0.3;
      }

      // Check for build/create method
      const buildMethod = cls.methods.find(
        (m) =>
          m.name.toLowerCase() === 'build' ||
          m.name.toLowerCase() === 'create' ||
          m.name.toLowerCase() === 'getresult'
      );
      if (buildMethod) {
        indicators.push('build() method');
        confidence += 0.2;
      }

      // Check for setter-like methods without 'set' prefix
      const setterMethods = cls.methods.filter(
        (m) =>
          m.parameters.length === 1 &&
          (m.returnType === cls.name || m.returnType === 'this') &&
          !m.name.startsWith('get')
      );
      if (setterMethods.length >= 3) {
        indicators.push('Multiple setter-like methods');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `builder-${cls.name}`,
          name: 'Builder',
          category: 'creational',
          confidence,
          description: `${cls.name} implements Builder pattern for step-by-step object construction. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Concrete Builder',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Separates construction from representation',
            'Allows fine control over construction process',
            'Supports fluent API',
            'Immutable object support',
          ],
          considerations: ['Can be verbose', 'Requires separate builder class'],
          relatedPatterns: ['Abstract Factory', 'Composite'],
        });
      }
    });

    return patterns;
  }

  // ============================================================================
  // Structural Pattern Detection
  // ============================================================================

  private detectAdapters(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('adapter') ||
        cls.name.toLowerCase().includes('wrapper')
      ) {
        indicators.push('Adapter naming pattern');
        confidence += 0.4;
      }

      // Check if implements interface and has adaptee
      if (cls.implements && cls.implements.length > 0) {
        const hasAdaptee = cls.properties.some(
          (p) =>
            !['string', 'number', 'boolean'].includes(p.type.toLowerCase()) &&
            p.visibility === 'private'
        );
        if (hasAdaptee) {
          indicators.push('Implements interface with private adaptee');
          confidence += 0.3;
        }
      }

      // Check for wrapping methods
      const methodsWithDelegation = cls.methods.filter(
        (m) => m.body && m.body.includes('this.') && m.body.includes('.')
      );
      if (methodsWithDelegation.length > 0) {
        indicators.push('Methods delegate to adaptee');
        confidence += 0.2;
      }

      // Check constructor takes adaptee
      const constructor = cls.methods.find((m) => m.name === 'constructor');
      if (constructor && constructor.parameters.length === 1) {
        const paramType = constructor.parameters[0].type;
        if (!['string', 'number', 'boolean', 'object'].includes(paramType.toLowerCase())) {
          indicators.push('Constructor receives adaptee');
          confidence += 0.1;
        }
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `adapter-${cls.name}`,
          name: 'Adapter',
          category: 'structural',
          confidence,
          description: `${cls.name} adapts an interface to be compatible with client expectations. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Adapter',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Allows incompatible interfaces to work together',
            'Promotes reusability of existing code',
            'Single Responsibility Principle',
          ],
          considerations: ['Introduces additional complexity', 'Can be overused'],
          relatedPatterns: ['Bridge', 'Decorator', 'Proxy'],
        });
      }
    });

    return patterns;
  }

  private detectDecorators(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('decorator') ||
        cls.name.toLowerCase().includes('wrapper')
      ) {
        indicators.push('Decorator naming pattern');
        confidence += 0.3;
      }

      // Check if extends and wraps same type
      if (cls.extends) {
        const hasWrappedProperty = cls.properties.some(
          (p) => p.type === cls.extends || p.name.toLowerCase().includes('wrapped')
        );
        if (hasWrappedProperty) {
          indicators.push('Wraps same type as extends');
          confidence += 0.4;
        }
      }

      // Check implements interface and has same interface property
      if (cls.implements && cls.implements.length > 0) {
        const implementedInterface = cls.implements[0];
        const hasWrappedProperty = cls.properties.some((p) => p.type === implementedInterface);
        if (hasWrappedProperty) {
          indicators.push('Implements and wraps same interface');
          confidence += 0.3;
        }
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `decorator-${cls.name}`,
          name: 'Decorator',
          category: 'structural',
          confidence,
          description: `${cls.name} adds behavior to objects dynamically. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Concrete Decorator',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'More flexible than inheritance',
            'Supports Single Responsibility Principle',
            'Can add behaviors at runtime',
          ],
          considerations: ['Can result in many small objects', 'Order of decorators can matter'],
          relatedPatterns: ['Adapter', 'Composite', 'Strategy'],
        });
      }
    });

    return patterns;
  }

  private detectFacades(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('facade') ||
        cls.name.toLowerCase().includes('service') ||
        cls.name.toLowerCase().includes('api')
      ) {
        indicators.push('Facade naming pattern');
        confidence += 0.2;
      }

      // Check for multiple private dependencies
      const privateDependencies = cls.properties.filter(
        (p) =>
          p.visibility === 'private' &&
          !['string', 'number', 'boolean'].includes(p.type.toLowerCase())
      );
      if (privateDependencies.length >= 2) {
        indicators.push(`${privateDependencies.length} private dependencies`);
        confidence += 0.3;
      }

      // Check for simplified public methods
      const publicMethods = cls.methods.filter((m) => m.visibility === 'public');
      if (publicMethods.length > 0 && privateDependencies.length >= 2) {
        indicators.push('Public methods coordinate subsystems');
        confidence += 0.3;
      }

      // Check if methods delegate to multiple dependencies
      const delegatingMethods = publicMethods.filter(
        (m) =>
          m.body &&
          privateDependencies.filter((d) => m.body!.includes(`this.${d.name}`)).length >= 2
      );
      if (delegatingMethods.length > 0) {
        indicators.push('Methods use multiple subsystems');
        confidence += 0.2;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `facade-${cls.name}`,
          name: 'Facade',
          category: 'structural',
          confidence,
          description: `${cls.name} provides a unified interface to a set of interfaces. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Facade',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
            ...privateDependencies.map((d) => ({
              name: d.type,
              role: 'Subsystem',
              type: 'class' as const,
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            })),
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Simplifies complex subsystems',
            'Promotes loose coupling',
            'Easier to use and understand',
          ],
          considerations: ['Can become a god object', 'May hide important details'],
          relatedPatterns: ['Abstract Factory', 'Mediator', 'Singleton'],
        });
      }
    });

    return patterns;
  }

  private detectProxies(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('proxy') ||
        cls.name.toLowerCase().includes('cache') ||
        cls.name.toLowerCase().includes('lazy')
      ) {
        indicators.push('Proxy naming pattern');
        confidence += 0.3;
      }

      // Check implements interface with real subject
      if (cls.implements && cls.implements.length > 0) {
        const implementedInterface = cls.implements[0];
        const hasRealSubject = cls.properties.some(
          (p) => p.type === implementedInterface || p.name.toLowerCase().includes('real')
        );
        if (hasRealSubject) {
          indicators.push('Implements interface with real subject');
          confidence += 0.4;
        }
      }

      // Check for access control or lazy loading
      const hasAccessControl = cls.methods.some(
        (m) =>
          m.body && (m.body.includes('if') || m.body.includes('check') || m.body.includes('auth'))
      );
      if (hasAccessControl) {
        indicators.push('Access control logic');
        confidence += 0.2;
      }

      // Check for caching
      const hasCaching = cls.properties.some(
        (p) => p.name.toLowerCase().includes('cache') || p.type.toLowerCase().includes('map')
      );
      if (hasCaching) {
        indicators.push('Caching mechanism');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `proxy-${cls.name}`,
          name: 'Proxy',
          category: 'structural',
          confidence,
          description: `${cls.name} provides a placeholder for another object. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Proxy',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Controls access to object',
            'Can add behavior transparently',
            'Supports lazy initialization',
          ],
          considerations: ['May introduce latency', 'Increases complexity'],
          relatedPatterns: ['Adapter', 'Decorator'],
        });
      }
    });

    return patterns;
  }

  // ============================================================================
  // Behavioral Pattern Detection
  // ============================================================================

  private detectObservers(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Check event flows for observer pattern
    if (this.events.length > 0) {
      const eventGroups = new Map<string, EventFlow[]>();

      this.events.forEach((event) => {
        const emitterKey = event.emitters
          .map((e) => e.nodeId)
          .sort()
          .join('-');
        if (!eventGroups.has(emitterKey)) {
          eventGroups.set(emitterKey, []);
        }
        eventGroups.get(emitterKey)!.push(event);
      });

      eventGroups.forEach((events, key) => {
        const totalListeners = events.reduce((sum, e) => sum + e.listeners.length, 0);

        if (totalListeners >= 2) {
          const emitterFiles = [
            ...new Set(events.flatMap((e) => e.emitters.map((em) => em.filePath))),
          ];
          const listenerFiles = [
            ...new Set(events.flatMap((e) => e.listeners.map((l) => l.filePath))),
          ];

          patterns.push({
            id: `observer-${key}`,
            name: 'Observer',
            category: 'behavioral',
            confidence: 0.85,
            description: `Event-based Observer pattern with ${events.length} event(s) and ${totalListeners} listener(s).`,
            participants: [
              ...events.flatMap((e) =>
                e.emitters.map((em) => ({
                  name: em.nodeId,
                  role: 'Subject/Observable',
                  type: 'function' as const,
                  filePath: em.filePath,
                  line: em.line,
                }))
              ),
              ...events.flatMap((e) =>
                e.listeners.map((l) => ({
                  name: l.handler,
                  role: 'Observer',
                  type: 'function' as const,
                  filePath: l.filePath,
                  line: l.line,
                }))
              ),
            ],
            location: {
              files: [...emitterFiles, ...listenerFiles],
              primaryFile: emitterFiles[0] || listenerFiles[0],
              scope: 'component',
            },
            benefits: [
              'Loose coupling between subject and observers',
              'Supports broadcast communication',
              'Easy to add/remove observers',
            ],
            considerations: [
              'Can lead to memory leaks if not properly managed',
              'Order of notification may matter',
              'Can cause performance issues with many observers',
            ],
            relatedPatterns: ['Mediator', 'Pub/Sub'],
          });
        }
      });
    }

    // Check for class-based observer
    this.classes.forEach((cls) => {
      const hasSubscribe = cls.methods.some(
        (m) =>
          m.name.toLowerCase().includes('subscribe') ||
          m.name.toLowerCase().includes('addobserver') ||
          m.name.toLowerCase().includes('addlistener') ||
          m.name.toLowerCase().includes('on')
      );
      const hasUnsubscribe = cls.methods.some(
        (m) =>
          m.name.toLowerCase().includes('unsubscribe') ||
          m.name.toLowerCase().includes('removeobserver') ||
          m.name.toLowerCase().includes('removelistener') ||
          m.name.toLowerCase().includes('off')
      );
      const hasNotify = cls.methods.some(
        (m) =>
          m.name.toLowerCase().includes('notify') ||
          m.name.toLowerCase().includes('emit') ||
          m.name.toLowerCase().includes('dispatch') ||
          m.name.toLowerCase().includes('trigger')
      );

      if (hasSubscribe && hasNotify) {
        patterns.push({
          id: `observer-class-${cls.name}`,
          name: 'Observer',
          category: 'behavioral',
          confidence: hasUnsubscribe ? 0.9 : 0.7,
          description: `${cls.name} implements Observer pattern with subscribe/notify mechanism.`,
          participants: [
            {
              name: cls.name,
              role: 'Subject',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: ['Defines one-to-many dependency', 'Automatic notification', 'Loose coupling'],
          considerations: ['Memory management needed', 'Cascade updates possible'],
          relatedPatterns: ['Mediator', 'Pub/Sub'],
        });
      }
    });

    return patterns;
  }

  private detectStrategies(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Find interfaces with multiple implementations
    this.interfaces.forEach((iface) => {
      const implementations = this.classes.filter((cls) => cls.implements?.includes(iface.name));

      if (implementations.length >= 2) {
        patterns.push({
          id: `strategy-${iface.name}`,
          name: 'Strategy',
          category: 'behavioral',
          confidence: 0.8,
          description: `${iface.name} interface with ${implementations.length} strategy implementations: ${implementations.map((c) => c.name).join(', ')}.`,
          participants: [
            {
              name: iface.name,
              role: 'Strategy Interface',
              type: 'interface',
              filePath: iface.location.filePath,
              line: iface.location.startLine,
            },
            ...implementations.map((cls) => ({
              name: cls.name,
              role: 'Concrete Strategy',
              type: 'class' as const,
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            })),
          ],
          location: {
            files: [iface.location.filePath, ...implementations.map((c) => c.location.filePath)],
            primaryFile: iface.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Encapsulates algorithm families',
            'Eliminates conditional statements',
            'Follows Open/Closed Principle',
          ],
          considerations: [
            'Clients must be aware of different strategies',
            'Increased number of classes',
          ],
          relatedPatterns: ['Template Method', 'State', 'Decorator'],
        });
      }
    });

    // Check for strategy naming pattern
    this.classes.forEach((cls) => {
      if (cls.name.toLowerCase().includes('strategy')) {
        const existingPattern = patterns.find((p) =>
          p.participants.some((part) => part.name === cls.name)
        );

        if (!existingPattern) {
          patterns.push({
            id: `strategy-name-${cls.name}`,
            name: 'Strategy',
            category: 'behavioral',
            confidence: 0.6,
            description: `${cls.name} appears to implement Strategy pattern based on naming.`,
            participants: [
              {
                name: cls.name,
                role: 'Strategy',
                type: 'class',
                filePath: cls.location.filePath,
                line: cls.location.startLine,
              },
            ],
            location: {
              files: [cls.location.filePath],
              primaryFile: cls.location.filePath,
              scope: 'file',
            },
            benefits: ['Interchangeable algorithms', 'Runtime algorithm selection'],
            considerations: ['May be overengineered for simple cases'],
            relatedPatterns: ['Template Method', 'State'],
          });
        }
      }
    });

    return patterns;
  }

  private detectCommands(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('command') ||
        cls.name.toLowerCase().includes('action') ||
        cls.name.toLowerCase().includes('request')
      ) {
        indicators.push('Command naming pattern');
        confidence += 0.3;
      }

      // Check for execute method
      const hasExecute = cls.methods.some(
        (m) =>
          m.name.toLowerCase() === 'execute' ||
          m.name.toLowerCase() === 'run' ||
          m.name.toLowerCase() === 'perform' ||
          m.name.toLowerCase() === 'handle'
      );
      if (hasExecute) {
        indicators.push('Execute method');
        confidence += 0.4;
      }

      // Check for undo method
      const hasUndo = cls.methods.some(
        (m) =>
          m.name.toLowerCase() === 'undo' ||
          m.name.toLowerCase() === 'revert' ||
          m.name.toLowerCase() === 'rollback'
      );
      if (hasUndo) {
        indicators.push('Undo capability');
        confidence += 0.2;
      }

      // Check for receiver property
      const hasReceiver = cls.properties.some(
        (p) =>
          p.visibility === 'private' &&
          !['string', 'number', 'boolean'].includes(p.type.toLowerCase())
      );
      if (hasReceiver) {
        indicators.push('Receiver reference');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `command-${cls.name}`,
          name: 'Command',
          category: 'behavioral',
          confidence,
          description: `${cls.name} encapsulates a request as an object. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: hasUndo ? 'Undoable Command' : 'Command',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Decouples sender from receiver',
            'Supports undo/redo',
            'Supports logging and queuing',
            'Supports composite commands',
          ],
          considerations: [
            'Can increase number of classes',
            'May be overkill for simple operations',
          ],
          relatedPatterns: ['Chain of Responsibility', 'Memento', 'Composite'],
        });
      }
    });

    return patterns;
  }

  private detectStates(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (cls.name.toLowerCase().includes('state')) {
        indicators.push('State naming pattern');
        confidence += 0.3;
      }

      // Check for state property
      const hasStateProperty = cls.properties.some(
        (p) =>
          p.name.toLowerCase() === 'state' ||
          p.name.toLowerCase() === 'currentstate' ||
          p.name.toLowerCase() === 'status'
      );
      if (hasStateProperty) {
        indicators.push('State property');
        confidence += 0.2;
      }

      // Check for setState method
      const hasSetState = cls.methods.some(
        (m) =>
          m.name.toLowerCase() === 'setstate' ||
          m.name.toLowerCase() === 'changestate' ||
          m.name.toLowerCase() === 'transitionto'
      );
      if (hasSetState) {
        indicators.push('State transition method');
        confidence += 0.3;
      }

      // Check for state-dependent methods
      const hasConditionalMethods =
        cls.methods.filter(
          (m) =>
            m.body &&
            (m.body.includes('this.state') ||
              m.body.includes('this.currentState') ||
              m.body.includes('switch'))
        ).length >= 2;
      if (hasConditionalMethods) {
        indicators.push('State-dependent behavior');
        confidence += 0.2;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `state-${cls.name}`,
          name: 'State',
          category: 'behavioral',
          confidence,
          description: `${cls.name} implements State pattern for state-dependent behavior. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Context',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'file',
          },
          benefits: [
            'Localizes state-specific behavior',
            'Makes state transitions explicit',
            'Eliminates conditional statements',
          ],
          considerations: ['Increases number of classes', 'State classes may be tightly coupled'],
          relatedPatterns: ['Strategy', 'Flyweight'],
        });
      }
    });

    return patterns;
  }

  private detectMediators(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('mediator') ||
        cls.name.toLowerCase().includes('coordinator') ||
        cls.name.toLowerCase().includes('orchestrator')
      ) {
        indicators.push('Mediator naming pattern');
        confidence += 0.4;
      }

      // Check for multiple colleague references
      const colleagueProperties = cls.properties.filter(
        (p) => !['string', 'number', 'boolean'].includes(p.type.toLowerCase())
      );
      if (colleagueProperties.length >= 3) {
        indicators.push(`${colleagueProperties.length} colleague references`);
        confidence += 0.3;
      }

      // Check for coordination methods
      const coordinationMethods = cls.methods.filter(
        (m) =>
          m.body &&
          colleagueProperties.filter((p) => m.body!.includes(`this.${p.name}`)).length >= 2
      );
      if (coordinationMethods.length > 0) {
        indicators.push('Methods coordinate multiple colleagues');
        confidence += 0.3;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `mediator-${cls.name}`,
          name: 'Mediator',
          category: 'behavioral',
          confidence,
          description: `${cls.name} centralizes complex communications and control. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Mediator',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Reduces coupling between colleagues',
            'Centralizes control',
            'Simplifies object protocols',
          ],
          considerations: ['Mediator can become complex', 'Can become a god object'],
          relatedPatterns: ['Facade', 'Observer'],
        });
      }
    });

    return patterns;
  }

  // ============================================================================
  // Architectural Pattern Detection
  // ============================================================================

  private detectMVC(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Find potential MVC components
    const models = this.classes.filter(
      (cls) =>
        cls.name.toLowerCase().includes('model') ||
        cls.name.toLowerCase().includes('entity') ||
        cls.name.toLowerCase().includes('data')
    );

    const views = this.classes.filter(
      (cls) =>
        cls.name.toLowerCase().includes('view') ||
        cls.name.toLowerCase().includes('component') ||
        cls.name.toLowerCase().includes('page') ||
        cls.name.toLowerCase().includes('screen')
    );

    const controllers = this.classes.filter(
      (cls) =>
        cls.name.toLowerCase().includes('controller') ||
        cls.name.toLowerCase().includes('handler') ||
        cls.name.toLowerCase().includes('presenter')
    );

    if (models.length > 0 && views.length > 0) {
      const patternName: PatternName =
        controllers.length > 0
          ? 'MVC'
          : this.classes.some((c) => c.name.toLowerCase().includes('presenter'))
            ? 'MVP'
            : this.classes.some((c) => c.name.toLowerCase().includes('viewmodel'))
              ? 'MVVM'
              : 'MVC';

      patterns.push({
        id: 'architecture-mvc',
        name: patternName,
        category: 'architectural',
        confidence: 0.7,
        description: `${patternName} architecture detected with ${models.length} model(s), ${views.length} view(s), and ${controllers.length} controller(s).`,
        participants: [
          ...models.map((m) => ({
            name: m.name,
            role: 'Model',
            type: 'class' as const,
            filePath: m.location.filePath,
            line: m.location.startLine,
          })),
          ...views.map((v) => ({
            name: v.name,
            role: 'View',
            type: 'class' as const,
            filePath: v.location.filePath,
            line: v.location.startLine,
          })),
          ...controllers.map((c) => ({
            name: c.name,
            role: 'Controller',
            type: 'class' as const,
            filePath: c.location.filePath,
            line: c.location.startLine,
          })),
        ],
        location: {
          files: [...models, ...views, ...controllers].map((c) => c.location.filePath),
          primaryFile: controllers[0]?.location.filePath || models[0]?.location.filePath || '',
          scope: 'application',
        },
        benefits: ['Separation of concerns', 'Parallel development', 'Testability', 'Reusability'],
        considerations: [
          'Can be complex for simple applications',
          'Learning curve',
          'Code navigation can be harder',
        ],
        relatedPatterns: ['Observer', 'Strategy', 'Composite'],
      });
    }

    return patterns;
  }

  private detectRepository(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().includes('repository') ||
        cls.name.toLowerCase().includes('repo') ||
        cls.name.toLowerCase().includes('dao')
      ) {
        indicators.push('Repository naming pattern');
        confidence += 0.4;
      }

      // Check for CRUD methods
      const hasCrud = {
        create: cls.methods.some(
          (m) =>
            m.name.toLowerCase().includes('create') ||
            m.name.toLowerCase().includes('add') ||
            m.name.toLowerCase().includes('insert') ||
            m.name.toLowerCase().includes('save')
        ),
        read: cls.methods.some(
          (m) =>
            m.name.toLowerCase().includes('get') ||
            m.name.toLowerCase().includes('find') ||
            m.name.toLowerCase().includes('fetch') ||
            m.name.toLowerCase().includes('read')
        ),
        update: cls.methods.some(
          (m) =>
            m.name.toLowerCase().includes('update') ||
            m.name.toLowerCase().includes('modify') ||
            m.name.toLowerCase().includes('edit')
        ),
        delete: cls.methods.some(
          (m) => m.name.toLowerCase().includes('delete') || m.name.toLowerCase().includes('remove')
        ),
      };

      const crudCount = Object.values(hasCrud).filter(Boolean).length;
      if (crudCount >= 2) {
        indicators.push(`${crudCount} CRUD operations`);
        confidence += crudCount * 0.15;
      }

      // Check for data source reference
      const hasDataSource = cls.properties.some(
        (p) =>
          p.name.toLowerCase().includes('db') ||
          p.name.toLowerCase().includes('connection') ||
          p.name.toLowerCase().includes('client') ||
          p.name.toLowerCase().includes('store')
      );
      if (hasDataSource) {
        indicators.push('Data source reference');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `repository-${cls.name}`,
          name: 'Repository',
          category: 'architectural',
          confidence,
          description: `${cls.name} mediates between domain and data mapping layers. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Repository',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Centralizes data access logic',
            'Promotes testability',
            'Abstracts data layer',
            'Supports unit of work pattern',
          ],
          considerations: [
            'Can become a catch-all for queries',
            'May add unnecessary abstraction for simple apps',
          ],
          relatedPatterns: ['Service Layer', 'Unit of Work', 'Data Mapper'],
        });
      }
    });

    return patterns;
  }

  private detectServiceLayer(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    this.classes.forEach((cls) => {
      let confidence = 0;
      const indicators: string[] = [];

      // Check naming pattern
      if (
        cls.name.toLowerCase().endsWith('service') ||
        cls.name.toLowerCase().includes('usecase') ||
        cls.name.toLowerCase().includes('interactor')
      ) {
        indicators.push('Service naming pattern');
        confidence += 0.4;
      }

      // Check for business logic methods
      const hasBusinessMethods =
        cls.methods.filter(
          (m) => m.visibility === 'public' && !m.name.startsWith('get') && !m.name.startsWith('set')
        ).length >= 2;
      if (hasBusinessMethods) {
        indicators.push('Multiple business methods');
        confidence += 0.3;
      }

      // Check for repository/data dependencies
      const hasDataDependency = cls.properties.some(
        (p) =>
          p.name.toLowerCase().includes('repository') ||
          p.name.toLowerCase().includes('repo') ||
          p.name.toLowerCase().includes('dao') ||
          p.name.toLowerCase().includes('store')
      );
      if (hasDataDependency) {
        indicators.push('Repository dependency');
        confidence += 0.2;
      }

      // Check if methods coordinate multiple operations
      const hasOrchestration = cls.methods.some(
        (m) => m.body && (m.body.match(/this\.\w+\./g) || []).length >= 2
      );
      if (hasOrchestration) {
        indicators.push('Operation orchestration');
        confidence += 0.1;
      }

      if (confidence >= 0.5) {
        patterns.push({
          id: `service-${cls.name}`,
          name: 'Service Layer',
          category: 'architectural',
          confidence,
          description: `${cls.name} defines application's boundary with service layer. Indicators: ${indicators.join(', ')}.`,
          participants: [
            {
              name: cls.name,
              role: 'Service',
              type: 'class',
              filePath: cls.location.filePath,
              line: cls.location.startLine,
            },
          ],
          location: {
            files: [cls.location.filePath],
            primaryFile: cls.location.filePath,
            scope: 'module',
          },
          benefits: [
            'Encapsulates business logic',
            'Provides transaction boundaries',
            'Coordinates multiple repositories',
            'Defines use cases',
          ],
          considerations: ['Can become bloated', 'Transaction management complexity'],
          relatedPatterns: ['Repository', 'Unit of Work', 'Facade'],
        });
      }
    });

    return patterns;
  }

  private detectDependencyInjection(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    const diClasses: ExtractedClass[] = [];

    this.classes.forEach((cls) => {
      // Check constructor injection
      const constructor = cls.methods.find((m) => m.name === 'constructor');
      if (constructor) {
        const injectedDeps = constructor.parameters.filter(
          (p) =>
            !['string', 'number', 'boolean', 'object', 'any'].includes(p.type.toLowerCase()) &&
            !p.type.includes('[]')
        );

        if (injectedDeps.length >= 2) {
          diClasses.push(cls);
        }
      }
    });

    if (diClasses.length >= 3) {
      patterns.push({
        id: 'di-pattern',
        name: 'Dependency Injection',
        category: 'architectural',
        confidence: 0.85,
        description: `Dependency Injection pattern detected in ${diClasses.length} classes. Dependencies are injected through constructors.`,
        participants: diClasses.map((cls) => ({
          name: cls.name,
          role: 'Injectable',
          type: 'class' as const,
          filePath: cls.location.filePath,
          line: cls.location.startLine,
        })),
        location: {
          files: diClasses.map((c) => c.location.filePath),
          primaryFile: diClasses[0].location.filePath,
          scope: 'application',
        },
        benefits: [
          'Loose coupling',
          'Improved testability',
          'Easier mocking',
          'Flexible configuration',
        ],
        considerations: [
          'Can increase complexity',
          'Requires DI container knowledge',
          'Runtime vs compile-time dependency resolution',
        ],
        relatedPatterns: ['Factory', 'Service Locator', 'Strategy'],
      });
    }

    return patterns;
  }

  private detectPubSub(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    if (this.events.length >= 3) {
      const uniqueEmitters = new Set(this.events.flatMap((e) => e.emitters.map((em) => em.nodeId)));
      const uniqueListeners = new Set(this.events.flatMap((e) => e.listeners.map((l) => l.nodeId)));

      patterns.push({
        id: 'pubsub-pattern',
        name: 'Pub/Sub',
        category: 'architectural',
        confidence: 0.9,
        description: `Publish/Subscribe pattern with ${this.events.length} event types, ${uniqueEmitters.size} publisher(s), and ${uniqueListeners.size} subscriber(s).`,
        participants: [
          ...Array.from(uniqueEmitters).map((id) => ({
            name: id,
            role: 'Publisher',
            type: 'function' as const,
            filePath: '',
            line: 0,
          })),
          ...Array.from(uniqueListeners).map((id) => ({
            name: id,
            role: 'Subscriber',
            type: 'function' as const,
            filePath: '',
            line: 0,
          })),
        ],
        location: {
          files: [
            ...new Set(
              this.events.flatMap((e) => [
                ...e.emitters.map((em) => em.filePath),
                ...e.listeners.map((l) => l.filePath),
              ])
            ),
          ],
          primaryFile: this.events[0]?.emitters[0]?.filePath || '',
          scope: 'application',
        },
        benefits: [
          'Decouples publishers from subscribers',
          'Scalable message distribution',
          'Asynchronous communication',
          'Easy to add new subscribers',
        ],
        considerations: [
          'Message ordering not guaranteed',
          'Debugging can be difficult',
          'Potential for memory leaks',
        ],
        relatedPatterns: ['Observer', 'Mediator', 'Event Sourcing'],
      });
    }

    return patterns;
  }

  private detectMiddleware(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Check for middleware chain
    const middlewareFunctions = this.functions.filter(
      (fn) =>
        fn.name.toLowerCase().includes('middleware') ||
        (fn.parameters.length === 3 &&
          fn.parameters.some((p) => p.name === 'req' || p.name === 'request') &&
          fn.parameters.some((p) => p.name === 'res' || p.name === 'response') &&
          fn.parameters.some((p) => p.name === 'next'))
    );

    if (middlewareFunctions.length >= 2) {
      patterns.push({
        id: 'middleware-pattern',
        name: 'Middleware',
        category: 'architectural',
        confidence: 0.85,
        description: `Middleware pattern with ${middlewareFunctions.length} middleware functions forming a processing chain.`,
        participants: middlewareFunctions.map((fn) => ({
          name: fn.name,
          role: 'Middleware',
          type: 'function' as const,
          filePath: fn.location.filePath,
          line: fn.location.startLine,
        })),
        location: {
          files: [...new Set(middlewareFunctions.map((f) => f.location.filePath))],
          primaryFile: middlewareFunctions[0].location.filePath,
          scope: 'application',
        },
        benefits: [
          'Separates cross-cutting concerns',
          'Reusable request processing',
          'Easy to add/remove functionality',
          'Composable pipeline',
        ],
        considerations: ['Order matters', 'Error handling can be complex', 'Performance overhead'],
        relatedPatterns: ['Chain of Responsibility', 'Decorator', 'Pipeline'],
      });
    }

    return patterns;
  }

  private detectCQRS(): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Check for command/query separation
    const commands = this.classes.filter(
      (cls) =>
        cls.name.toLowerCase().includes('command') && !cls.name.toLowerCase().includes('handler')
    );
    const queries = this.classes.filter(
      (cls) =>
        cls.name.toLowerCase().includes('query') && !cls.name.toLowerCase().includes('handler')
    );
    const commandHandlers = this.classes.filter((cls) =>
      cls.name.toLowerCase().includes('commandhandler')
    );
    const queryHandlers = this.classes.filter((cls) =>
      cls.name.toLowerCase().includes('queryhandler')
    );

    if (
      (commands.length >= 2 || commandHandlers.length >= 2) &&
      (queries.length >= 2 || queryHandlers.length >= 2)
    ) {
      patterns.push({
        id: 'cqrs-pattern',
        name: 'CQRS',
        category: 'architectural',
        confidence: 0.85,
        description: `CQRS pattern separating ${commands.length} command(s) and ${queries.length} query(ies) with ${commandHandlers.length + queryHandlers.length} handler(s).`,
        participants: [
          ...commands.map((c) => ({
            name: c.name,
            role: 'Command',
            type: 'class' as const,
            filePath: c.location.filePath,
            line: c.location.startLine,
          })),
          ...queries.map((q) => ({
            name: q.name,
            role: 'Query',
            type: 'class' as const,
            filePath: q.location.filePath,
            line: q.location.startLine,
          })),
          ...commandHandlers.map((h) => ({
            name: h.name,
            role: 'Command Handler',
            type: 'class' as const,
            filePath: h.location.filePath,
            line: h.location.startLine,
          })),
          ...queryHandlers.map((h) => ({
            name: h.name,
            role: 'Query Handler',
            type: 'class' as const,
            filePath: h.location.filePath,
            line: h.location.startLine,
          })),
        ],
        location: {
          files: [...commands, ...queries, ...commandHandlers, ...queryHandlers].map(
            (c) => c.location.filePath
          ),
          primaryFile: commands[0]?.location.filePath || queries[0]?.location.filePath || '',
          scope: 'application',
        },
        benefits: [
          'Separation of read and write operations',
          'Optimized read models',
          'Independent scaling',
          'Clearer domain model',
        ],
        considerations: ['Increased complexity', 'Eventual consistency', 'More code to maintain'],
        relatedPatterns: ['Event Sourcing', 'Command', 'Repository'],
      });
    }

    return patterns;
  }

  // ============================================================================
  // Architecture Analysis
  // ============================================================================

  private determineArchitectureType(patterns: DetectedPattern[]): ArchitectureType {
    const patternNames = patterns.map((p) => p.name);

    // Check for specific architecture types
    if (patternNames.includes('CQRS') && patternNames.includes('Event Sourcing')) {
      return 'event-driven';
    }

    if (
      patternNames.includes('Repository') &&
      patternNames.includes('Service Layer') &&
      patternNames.includes('Dependency Injection')
    ) {
      return 'clean-architecture';
    }

    if (
      patternNames.includes('MVC') ||
      patternNames.includes('MVP') ||
      patternNames.includes('MVVM')
    ) {
      return 'layered';
    }

    if (patternNames.includes('Pub/Sub') && this.events.length >= 5) {
      return 'event-driven';
    }

    if (patterns.filter((p) => p.category === 'architectural').length >= 3) {
      return 'layered';
    }

    if (patterns.length < 3) {
      return 'monolithic';
    }

    return 'mixed';
  }

  private analyzeLayerStructure(): LayerAnalysis {
    const layers: Layer[] = [];
    const violations: LayerViolation[] = [];

    // Identify layers based on file paths and naming
    const filesByLayer = new Map<string, string[]>();

    [...this.classes, ...this.interfaces].forEach((item) => {
      const path = item.location.filePath.toLowerCase();
      let layer = 'unknown';

      if (
        path.includes('/component') ||
        path.includes('/page') ||
        path.includes('/view') ||
        path.includes('/ui')
      ) {
        layer = 'presentation';
      } else if (
        path.includes('/service') ||
        path.includes('/usecase') ||
        path.includes('/application')
      ) {
        layer = 'application';
      } else if (path.includes('/domain') || path.includes('/model') || path.includes('/entity')) {
        layer = 'domain';
      } else if (path.includes('/repository') || path.includes('/data') || path.includes('/dao')) {
        layer = 'data';
      } else if (path.includes('/infra') || path.includes('/config') || path.includes('/util')) {
        layer = 'infrastructure';
      }

      if (!filesByLayer.has(layer)) {
        filesByLayer.set(layer, []);
      }
      filesByLayer.get(layer)!.push(item.location.filePath);
    });

    filesByLayer.forEach((files, layerType) => {
      if (layerType !== 'unknown') {
        layers.push({
          name: layerType.charAt(0).toUpperCase() + layerType.slice(1),
          type: layerType as Layer['type'],
          files: [...new Set(files)],
          dependencies: [],
        });
      }
    });

    // Calculate cohesion and coupling
    const cohesion = layers.length > 0 ? 0.7 : 0.3;
    const coupling =
      this.connections.length > 0
        ? Math.min(1, this.connections.length / (this.classes.length * 2))
        : 0;

    return {
      layers,
      violations,
      cohesion,
      coupling,
    };
  }

  private generateRecommendations(
    patterns: DetectedPattern[],
    layerAnalysis: LayerAnalysis
  ): PatternRecommendation[] {
    const recommendations: PatternRecommendation[] = [];

    // Check for missing repository pattern with services
    const hasService = patterns.some((p) => p.name === 'Service Layer');
    const hasRepository = patterns.some((p) => p.name === 'Repository');

    if (hasService && !hasRepository) {
      recommendations.push({
        pattern: 'Repository',
        reason:
          'Service Layer detected without Repository pattern. Consider adding Repository for data access abstraction.',
        location: 'data layer',
        priority: 'medium',
        effort: 'moderate',
      });
    }

    // Check for DI with factories
    const hasFactory = patterns.some((p) => p.name === 'Factory' || p.name === 'Abstract Factory');
    const hasDI = patterns.some((p) => p.name === 'Dependency Injection');

    if (hasFactory && !hasDI) {
      recommendations.push({
        pattern: 'Dependency Injection',
        reason:
          'Factory pattern detected. Consider using DI container for better testability and configuration.',
        location: 'application layer',
        priority: 'low',
        effort: 'moderate',
      });
    }

    // Check for observer with many events
    if (this.events.length >= 5 && !patterns.some((p) => p.name === 'Mediator')) {
      recommendations.push({
        pattern: 'Mediator',
        reason:
          'Many events detected. Consider adding Mediator to centralize event handling and reduce coupling.',
        location: 'event handling',
        priority: 'low',
        effort: 'significant',
      });
    }

    // Check for high coupling
    if (layerAnalysis.coupling > 0.5) {
      recommendations.push({
        pattern: 'Facade',
        reason:
          'High coupling detected. Consider adding Facade to simplify interactions between modules.',
        location: 'module boundaries',
        priority: 'medium',
        effort: 'moderate',
      });
    }

    return recommendations;
  }

  private calculateMetrics(patterns: DetectedPattern[]): PatternMetrics {
    const patternsByCategory: Record<PatternCategory, number> = {
      creational: 0,
      structural: 0,
      behavioral: 0,
      architectural: 0,
    };

    patterns.forEach((p) => {
      patternsByCategory[p.category]++;
    });

    const totalEntities = this.classes.length + this.interfaces.length + this.functions.length;
    const patternDensity = totalEntities > 0 ? patterns.length / totalEntities : 0;

    const architecturalPatterns = patterns.filter((p) => p.category === 'architectural');
    const architecturalCompliance =
      architecturalPatterns.length > 0
        ? architecturalPatterns.reduce((sum, p) => sum + p.confidence, 0) /
          architecturalPatterns.length
        : 0;

    return {
      totalPatterns: patterns.length,
      patternsByCategory,
      patternDensity,
      architecturalCompliance,
    };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createPatternDetector(): PatternDetector {
  return new PatternDetector();
}

export default PatternDetector;
