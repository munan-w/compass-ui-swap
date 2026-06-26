/**
 * Main plugin code - handles component swapping logic
 */

import { matchComponents } from './utils/matcher';
import { extractOverrides, applyOverrides } from './utils/overrides';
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

type SearchableNode = PageNode | SceneNode;

/**
 * Main plugin initialization
 */
async function initializePlugin() {
  try {
    figma.showUI(__html__, {
      width: 400,
      height: 600,
      themeColors: true
    });

    await figma.loadAllPagesAsync();
    const libraryValidation = await validateCompassLibrary();
    figma.ui.postMessage({
      type: 'library-validation',
      ...libraryValidation
    });

    if (!libraryValidation.isValid && libraryValidation.errors.length > 0) {
      figma.notify('Warning: ' + libraryValidation.errors.join(', '), { timeout: 3000 });
    }
  } catch (error) {
    console.error('[ERROR] Plugin initialization failed:', error);
    figma.notify('Error initializing plugin: ' + (error instanceof Error ? error.message : String(error)), { error: true });
  }
}

/**
 * Handle analyze selection request
 */
async function handleAnalyzeSelection() {
  try {
    await figma.loadAllPagesAsync();

    const selection = figma.currentPage.selection;
    const selectionValidation = validateSelection(selection);

    if (!selectionValidation.isValid) {
      figma.notify(selectionValidation.errors.join(' '), { error: true });
      figma.ui.postMessage({
        type: 'selection-validation',
        ...selectionValidation
      });
      return;
    }

    const instances = selection.filter(node => node.type === 'INSTANCE') as InstanceNode[];
    const libraryValidation = await validateCompassLibrary();
    if (!libraryValidation.isValid) {
      figma.notify('Error: ' + libraryValidation.errors.join(', '), { error: true });
      figma.closePlugin();
      return;
    }

    const instanceInfos = await Promise.all(instances.map(async instance => ({
      instance,
      component: await instance.getMainComponentAsync(),
    })));
    const components = instanceInfos
      .map(info => info.component)
      .filter((comp): comp is ComponentNode => comp !== null);

    if (components.length === 0) {
      figma.notify('No valid components found in selected instances.', { error: true });
      return;
    }

    const matches = await matchComponents(components);

    const mappedMatches = matches.map(match => ({
      oldComponentId: match.original.id,
      oldComponentName: match.original.name,
      compassComponentId: match.suggested ? match.suggested.id : null,
      compassComponentName: match.suggested ? match.suggested.name : null,
      confidence: match.confidence,
      matchType: match.matchType,
    }));

    const messagePayload = {
      type: 'matches-found',
      matches: mappedMatches,
      instances: instanceInfos.map(({ instance, component }) => ({
        id: instance.id,
        name: instance.name,
        componentId: component?.id || null,
      })),
    };

    figma.ui.postMessage(messagePayload);
  } catch (error) {
    console.error('[ERROR] handleAnalyzeSelection failed:', error);
    figma.notify('Error analyzing selection: ' + (error instanceof Error ? error.message : String(error)), { error: true });
  }
}

/**
 * Handle component swap request
 */
async function handleSwapComponents(
  matches: Array<{ oldComponentId: string; compassComponentId: string }>
) {
  await figma.loadAllPagesAsync();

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
    if (instance.type !== 'INSTANCE') {
      continue;
    }

    const originalMainComponent = await instance.getMainComponentAsync();
    if (!originalMainComponent) {
      continue;
    }

    const oldComponentId = originalMainComponent.id;
    const oldComponentName = originalMainComponent.name;
    const compassComponentId = matchMap.get(oldComponentId);

    if (!compassComponentId) {
      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName,
        newComponentName: '',
        errors: ['No matching Compass component found'],
        warnings: [],
      });
      continue;
    }

    // Find the target component (from local or library)
    const targetComponent = await findComponentByIdAnywhere(compassComponentId);

    if (!targetComponent) {
      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName,
        newComponentName: '',
        errors: ['Target Compass component not found'],
        warnings: [],
      });
      continue;
    }

    const overrides = extractOverrides(instance);
    const originalPosition = { x: instance.x, y: instance.y };
    const originalSize = { width: instance.width, height: instance.height };

    try {
      const compatibility = validateComponentCompatibility(
        originalMainComponent,
        targetComponent
      );

      instance.swapComponent(targetComponent);

      await applyOverrides(instance, overrides);

      if (!(await verifyNoDetachment(instance))) {
        throw new Error('Component was detached during swap');
      }

      const swapValidation = await validateSwapResult(instance, originalMainComponent);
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
        oldComponentName,
        newComponentName: targetComponent.name,
        errors: [...swapValidation.errors],
        warnings: [
          ...compatibility.warnings,
          ...swapValidation.warnings,
          ...layoutValidation.warnings,
        ],
      });
    } catch (error) {
      try {
        instance.swapComponent(originalMainComponent);
        await applyOverrides(instance, overrides);
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }

      results.push({
        success: false,
        instanceId: instance.id,
        oldComponentName,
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
function findComponentById(node: SearchableNode, id: string): ComponentNode | null {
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
async function findComponentByIdAnywhere(id: string): Promise<ComponentNode | null> {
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
      const instance = await findInstanceByComponentId(page, id);
      const component = instance ? await instance.getMainComponentAsync() : null;
      if (component && component.id === id) {
        return component;
      }
    }
  }
  
  return null;
}

/**
 * Find an instance that references a component with the given ID
 */
async function findInstanceByComponentId(node: SearchableNode, componentId: string): Promise<InstanceNode | null> {
  if (node.type === 'INSTANCE') {
    const component = await node.getMainComponentAsync();
    if (component && component.id === componentId) {
      return node;
    }
  }

  if ('children' in node) {
    for (const child of node.children) {
      const found = await findInstanceByComponentId(child, componentId);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Handle messages from UI
 */
figma.ui.onmessage = async (msg) => {
  try {
    switch (msg.type) {
      case 'request-validation': {
        await figma.loadAllPagesAsync();
        const libraryValidation = await validateCompassLibrary();
        figma.ui.postMessage({
          type: 'library-validation',
          ...libraryValidation
        });
        break;
      }
      case 'analyze-selection':
        await handleAnalyzeSelection();
        break;
      case 'swap-components':
        await handleSwapComponents(msg.matches);
        break;
      case 'cancel':
        figma.closePlugin();
        break;
      default:
        console.warn('Unknown message type:', msg.type);
    }
  } catch (error) {
    console.error('[ERROR] Error handling UI message:', error);
    figma.ui.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
  }
};

initializePlugin();
