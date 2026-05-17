/**
 * Main plugin code - handles component swapping logic
 */

import { matchComponents, ComponentMatch } from './utils/matcher';
import { extractOverrides, applyOverrides, ComponentOverrides } from './utils/overrides';
import {
  validateCompassLibrary,
  validateSelection,
  validateComponentCompatibility,
  validateSwapResult,
  validateLayoutIntegrity,
  verifyNoDetachment
} from './utils/validator';

interface SwapResult {
  success: boolean;
  instanceId: string;
  oldComponentName: string;
  newComponentName: string;
  errors: string[];
  warnings: string[];
}

interface SwapProgress {
  total: number;
  completed: number;
  current?: string;
}

// Store original instances for rollback
const originalInstances = new Map<string, InstanceNode>();

/**
 * Main plugin initialization
 */
figma.on('run', async () => {
  // #region agent log
  fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'code.ts:37',message:'Plugin run event triggered',data:{hasHtml:!!__html__,htmlLength:__html__?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
  // #endregion
  console.log('[DEBUG] Plugin run event triggered', { timestamp: Date.now() });
  try {
    // Show UI first
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'code.ts:43',message:'Calling figma.showUI',data:{htmlLength:__html__?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    figma.showUI(__html__, {
      width: 400,
      height: 600,
      themeColors: true
    });
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'code.ts:48',message:'figma.showUI completed',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion

    // #region agent log
    console.log('[DEBUG] UI shown, validating library');
    // #endregion

    // Validate Compass library availability (non-blocking)
    const libraryValidation = validateCompassLibrary();
    
    // #region agent log
    console.log('[DEBUG] Library validation result', { isValid: libraryValidation.isValid, errors: libraryValidation.errors, warnings: libraryValidation.warnings });
    // #endregion
    
        // Send initial validation status
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'code.ts:60',message:'Sending library-validation message',data:{isValid:libraryValidation.isValid},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
        // #endregion
        figma.ui.postMessage({
          type: 'library-validation',
          ...libraryValidation
        });
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'code.ts:66',message:'library-validation message sent',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
        // #endregion
        console.log('[DEBUG] Library validation message sent to UI');

    // Show notification if there are errors (but don't close plugin)
    if (!libraryValidation.isValid && libraryValidation.errors.length > 0) {
      figma.notify('Warning: ' + libraryValidation.errors.join(', '), { timeout: 3000 });
    }
  } catch (error) {
    console.error('[ERROR] Plugin initialization failed:', error);
    figma.notify('Error initializing plugin: ' + (error instanceof Error ? error.message : String(error)), { error: true });
  }
});

/**
 * Handle analyze selection request
 */
async function handleAnalyzeSelection() {
  try {
    // #region agent log
    console.log('[DEBUG] handleAnalyzeSelection called');
    // #endregion
    
    const selection = figma.currentPage.selection;
    // #region agent log
    console.log('[DEBUG] Current selection', { count: selection.length, types: selection.map(s => s.type) });
    // #endregion
    
    const instances = selection.filter(node => node.type === 'INSTANCE') as InstanceNode[];

    if (instances.length === 0) {
      figma.notify('Please select at least one component instance to analyze.', { error: true });
      // Send validation message to UI
      figma.ui.postMessage({
        type: 'selection-validation',
        isValid: false,
        errors: ['No component instances selected'],
        warnings: []
      });
      return;
    }

    // #region agent log
    console.log('[DEBUG] Found instances', { count: instances.length, instanceIds: instances.map(i => i.id) });
    // #endregion

    // Validate Compass library availability
    const libraryValidation = validateCompassLibrary();
    if (!libraryValidation.isValid) {
      figma.notify('Error: ' + libraryValidation.errors.join(', '), { error: true });
      figma.closePlugin();
      return;
    }

    // Get main components from instances
    const components = instances
      .map(inst => inst.mainComponent)
      .filter((comp): comp is ComponentNode => comp !== null);

    // #region agent log
    console.log('[DEBUG] Extracted components', { count: components.length, componentIds: components.map(c => c.id), componentNames: components.map(c => c.name) });
    // #endregion

    if (components.length === 0) {
      figma.notify('No valid components found in selected instances.', { error: true });
      return;
    }

    // Match components to Compass library
    const matches = matchComponents(components);

    // #region agent log
    console.log('[DEBUG] Matches found, preparing to send', { matchCount: matches.length, firstMatchStructure: matches[0] ? { originalId: matches[0].original.id, originalName: matches[0].original.name, suggestedId: matches[0].suggested?.id, suggestedName: matches[0].suggested?.name } : null });
    // #endregion

    // Send matches to UI - FIX: Map to expected UI structure
    const mappedMatches = matches.map(match => {
      const mapped = {
        oldComponentId: match.original.id,
        oldComponentName: match.original.name,
        compassComponentId: match.suggested ? match.suggested.id : null,
        compassComponentName: match.suggested ? match.suggested.name : null,
        confidence: match.confidence,
        matchType: match.matchType,
      };
      // #region agent log
      if (matches.indexOf(match) === 0) {
        console.log('[DEBUG] First match mapping', { original: match, mapped });
      }
      // #endregion
      return mapped;
    });

    // #region agent log
    console.log('[DEBUG] Mapped matches structure', { mappedCount: mappedMatches.length, firstMapped: mappedMatches[0], allKeys: mappedMatches[0] ? Object.keys(mappedMatches[0]) : null });
    // #endregion

    const messagePayload = {
      type: 'matches-found',
      matches: mappedMatches,
      instances: instances.map(inst => ({
        id: inst.id,
        name: inst.name,
        componentId: inst.mainComponent?.id || null,
      })),
    };

    // #region agent log
    console.log('[DEBUG] Message payload prepared', { matchCount: messagePayload.matches.length, instanceCount: messagePayload.instances.length });
    // #endregion

    figma.ui.postMessage(messagePayload);

    // #region agent log
    console.log('[DEBUG] Matches message sent to UI', { matchCount: mappedMatches.length });
    // #endregion
  } catch (error) {
    console.error('[ERROR] handleAnalyzeSelection failed:', error);
    figma.notify('Error analyzing selection: ' + (error instanceof Error ? error.message : String(error)), { error: true });
  }
}

/**
 * Handle component swap request
 */
async function handleSwapComponents(
  matches: Array<{ oldComponentId: string; compassComponentId: string }>,
  manualMappings: Record<string, string>
) {
  const selection = figma.currentPage.selection;
  const instances = selection.filter(node => node.type === 'INSTANCE') as InstanceNode[];

  if (instances.length === 0) {
    figma.notify('No component instances selected.', { error: true });
    return;
  }

  const results: SwapResult[] = [];
  const total = matches.length;
  let completed = 0;

  // Create a map for quick lookup
  const matchMap = new Map(
    matches.map(m => [m.oldComponentId, m.compassComponentId])
  );

  for (const instance of instances) {
    if (instance.type !== 'INSTANCE' || !instance.mainComponent) {
      continue;
    }

    const oldComponentId = instance.mainComponent.id;
    const compassComponentId = matchMap.get(oldComponentId);

    if (!compassComponentId) {
      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName: instance.mainComponent.name,
        newComponentName: '',
        errors: ['No matching Compass component found'],
        warnings: [],
      });
      continue;
    }

    // Find the target component (from local or library)
    const targetComponent = findComponentByIdAnywhere(compassComponentId);

    if (!targetComponent) {
      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName: instance.mainComponent.name,
        newComponentName: '',
        errors: ['Target Compass component not found'],
        warnings: [],
      });
      continue;
    }

    // Store original for rollback
    originalInstances.set(instance.id, instance);

    // Extract overrides before swap
    const overrides = extractOverrides(instance);
    const originalPosition = { x: instance.x, y: instance.y };
    const originalSize = { width: instance.width, height: instance.height };

    try {
      // Validate compatibility
      const compatibility = validateComponentCompatibility(
        instance.mainComponent,
        targetComponent
      );

      // Swap the component - use direct assignment which preserves overrides better
      const originalMainComponent = instance.mainComponent;
      instance.mainComponent = targetComponent;

      // Apply preserved overrides
      await applyOverrides(instance, overrides);

      // Verify no detachment
      if (!verifyNoDetachment(instance)) {
        throw new Error('Component was detached during swap');
      }

      // Validate swap result - check that swap was successful
      const swapValidation = validateSwapResult(instance, originalMainComponent);
      const layoutValidation = validateLayoutIntegrity(
        instance,
        originalPosition,
        originalSize
      );

      completed++;
      figma.ui.postMessage({
        type: 'swap-progress',
        total,
        completed,
        current: instance.name,
      });

      results.push({
        success: true,
        instanceId: instance.id,
        oldComponentName: instance.mainComponent.name,
        newComponentName: targetComponent.name,
        errors: [...swapValidation.errors],
        warnings: [
          ...compatibility.warnings,
          ...swapValidation.warnings,
          ...layoutValidation.warnings,
        ],
      });
    } catch (error) {
      // Rollback on error
      try {
        const originalInstance = originalInstances.get(instance.id);
        if (originalInstance && originalInstance.mainComponent) {
          instance.mainComponent = originalInstance.mainComponent;
        }
      } catch (rollbackError) {
        // Rollback failed, log error
        console.error('Rollback failed:', rollbackError);
      }

      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName: instance.mainComponent.name,
        newComponentName: targetComponent.name,
        errors: [error instanceof Error ? error.message : 'Unknown error during swap'],
        warnings: [],
      });
    }
  }

  // Send completion message
  figma.ui.postMessage({
    type: 'swap-complete',
    results,
  });

  const successCount = results.filter(r => r.success).length;
  figma.notify(
    `Swap complete: ${successCount}/${total} components swapped successfully.`,
    successCount === total ? {} : { error: true }
  );
}

/**
 * Find component by ID recursively in local pages
 */
function findComponentById(node: SceneNode, id: string): ComponentNode | null {
  if (node.type === 'COMPONENT' && node.id === id) {
    return node;
  }

  if ('children' in node) {
    for (const child of node.children) {
      const found = findComponentById(child, id);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Find component by ID from all available sources (local and library)
 * Note: Library components are accessed through instances that reference them
 */
function findComponentByIdAnywhere(id: string): ComponentNode | null {
  // First, search local pages
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      const found = findComponentById(page, id);
      if (found) return found;
    }
  }
  
  // If not found locally, try to find it through instances that reference it
  // This handles library components
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      const instance = findInstanceByComponentId(page, id);
      if (instance && instance.mainComponent && instance.mainComponent.id === id) {
        return instance.mainComponent;
      }
    }
  }
  
  return null;
}

/**
 * Find an instance that references a component with the given ID
 */
function findInstanceByComponentId(node: SceneNode, componentId: string): InstanceNode | null {
  if (node.type === 'INSTANCE' && node.mainComponent && node.mainComponent.id === componentId) {
    return node;
  }

  if ('children' in node) {
    for (const child of node.children) {
      const found = findInstanceByComponentId(child, componentId);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Handle messages from UI
 */
figma.ui.onmessage = async (msg) => {
  // #region agent log
  console.log('[DEBUG] Message received from UI', { type: msg.type });
  // #endregion
  
  try {
    switch (msg.type) {
      case 'test-connection':
        // Test connection - send back a test message
        console.log('[DEBUG] Test connection received');
        figma.ui.postMessage({
          type: 'test-response',
          message: 'Connection test successful',
          timestamp: Date.now()
        });
        figma.notify('Connection test successful', { timeout: 2000 });
        break;
      case 'request-validation':
        // Send library validation on request
        const libraryValidation = validateCompassLibrary();
        figma.ui.postMessage({
          type: 'library-validation',
          ...libraryValidation
        });
        break;
      case 'analyze-selection':
        await handleAnalyzeSelection();
        break;
      case 'swap-components':
        await handleSwapComponents(msg.matches, msg.manualMappings || {});
        break;
      case 'cancel':
        figma.closePlugin();
        break;
      default:
        console.warn('[WARN] Unknown message type:', msg.type);
    }
  } catch (error) {
    console.error('[ERROR] Error handling UI message:', error);
    figma.ui.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
  }
};
