/**
 * Validation utilities for pre-swap and post-swap checks
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

type SearchableNode = PageNode | SceneNode;

/**
 * Validate that Compass library is available
 */
export async function validateCompassLibrary(): Promise<ValidationResult> {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
  };

  // Check if we can find any components (local or from libraries)
  const components: ComponentNode[] = [];
  const componentIds = new Set<string>();
  
  // Find local components
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      findComponents(page, components, componentIds);
    }
  }
  
  // Also check for library components via instances
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      await findLibraryComponents(page, components, componentIds);
    }
  }

  if (components.length === 0) {
    // Don't fail completely - library components might be available when instances are selected
    result.warnings.push('No Compass components found in this file. Make sure the Compass library is published and you have instances that reference it.');
  }

  return result;
}

/**
 * Find library components by examining instances
 */
async function findLibraryComponents(
  node: SearchableNode,
  components: ComponentNode[],
  componentIds: Set<string>
): Promise<void> {
  if (node.type === 'INSTANCE') {
    const comp = await node.getMainComponentAsync();
    if (comp && !componentIds.has(comp.id)) {
      components.push(comp);
      componentIds.add(comp.id);
    }
  }
  
  if ('children' in node) {
    for (const child of node.children) {
      await findLibraryComponents(child, components, componentIds);
    }
  }
}

/**
 * Recursively find all components
 */
function findComponents(
  node: SearchableNode,
  components: ComponentNode[],
  componentIds: Set<string>
): void {
  if (node.type === 'COMPONENT') {
    if (!componentIds.has(node.id)) {
      components.push(node);
      componentIds.add(node.id);
    }
  }
  
  if ('children' in node) {
    for (const child of node.children) {
      findComponents(child, components, componentIds);
    }
  }
}

/**
 * Validate selection contains component instances
 */
export function validateSelection(selection: readonly SceneNode[]): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
  };

  if (selection.length === 0) {
    result.isValid = false;
    result.errors.push('No selection found. Please select at least one component instance.');
    return result;
  }

  const instances = selection.filter(
    node => node.type === 'INSTANCE'
  ) as InstanceNode[];

  if (instances.length === 0) {
    result.isValid = false;
    result.errors.push('Selection does not contain any component instances.');
    return result;
  }

  if (instances.length < selection.length) {
    result.warnings.push(
      `${selection.length - instances.length} non-instance nodes were ignored.`
    );
  }

  return result;
}

/**
 * Validate component compatibility
 */
export function validateComponentCompatibility(
  original: ComponentNode,
  target: ComponentNode
): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
  };

  // Check if target component exists
  if (!target || target.removed) {
    result.isValid = false;
    result.errors.push(`Target component "${target?.name || 'unknown'}" is not available.`);
    return result;
  }

  // Check for significant size differences
  const sizeDiff = Math.abs(original.width - target.width) + Math.abs(original.height - target.height);
  if (sizeDiff > 100) {
    result.warnings.push(
      `Significant size difference detected. Original: ${original.width}x${original.height}, Target: ${target.width}x${target.height}`
    );
  }

  return result;
}

/**
 * Validate swap result
 */
export async function validateSwapResult(
  instance: InstanceNode,
  originalComponent: ComponentNode
): Promise<ValidationResult> {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
  };

  // Check if instance is still valid
  if (instance.removed) {
    result.isValid = false;
    result.errors.push('Instance was removed during swap.');
    return result;
  }

  // Check if instance is still an instance (not detached)
  if (instance.type !== 'INSTANCE') {
    result.isValid = false;
    result.errors.push('Instance was detached during swap.');
    return result;
  }

  const mainComponent = await instance.getMainComponentAsync();
  if (mainComponent && mainComponent.id === originalComponent.id) {
    result.warnings.push('Component swap may not have completed successfully - component unchanged.');
  }

  return result;
}

/**
 * Verify layout integrity
 */
export function validateLayoutIntegrity(
  instance: InstanceNode,
  originalPosition: { x: number; y: number },
  originalSize: { width: number; height: number }
): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
  };

  // Check position preservation (allow small floating point differences)
  const posDiff = Math.abs(instance.x - originalPosition.x) + Math.abs(instance.y - originalPosition.y);
  if (posDiff > 1) {
    result.warnings.push(`Position changed by ${posDiff.toFixed(2)}px during swap.`);
  }

  // Check size preservation
  const sizeDiff = Math.abs(instance.width - originalSize.width) + Math.abs(instance.height - originalSize.height);
  if (sizeDiff > 1) {
    result.warnings.push(`Size changed by ${sizeDiff.toFixed(2)}px during swap.`);
  }

  return result;
}

/**
 * Verify no detachment occurred
 */
export async function verifyNoDetachment(instance: InstanceNode): Promise<boolean> {
  return instance.type === 'INSTANCE' && !instance.removed && (await instance.getMainComponentAsync()) !== null;
}
