/**
 * Override extraction and application utilities
 */

export interface ComponentOverrides {
  textOverrides: Map<string, string>;
  booleanOverrides: Map<string, boolean>;
  instanceSwaps: Map<string, string>;
  colorOverrides: Map<string, RGBA>;
  position: { x: number; y: number };
  size: { width: number; height: number };
  constraints: {
    horizontal: 'MIN' | 'CENTER' | 'MAX' | 'STRETCH' | 'SCALE';
    vertical: 'MIN' | 'CENTER' | 'MAX' | 'STRETCH' | 'SCALE';
  };
  rotation: number;
  effects: readonly Effect[];
}

/**
 * Extract all overrides from a component instance
 */
export function extractOverrides(instance: InstanceNode): ComponentOverrides {
  const overrides: ComponentOverrides = {
    textOverrides: new Map(),
    booleanOverrides: new Map(),
    instanceSwaps: new Map(),
    colorOverrides: new Map(),
    position: { x: instance.x, y: instance.y },
    size: { width: instance.width, height: instance.height },
    constraints: {
      horizontal: instance.constraints?.horizontal || 'MIN',
      vertical: instance.constraints?.vertical || 'MIN',
    },
    rotation: instance.rotation || 0,
    effects: instance.effects || [],
  };

  // Extract text overrides
  if (instance.characters !== undefined) {
    overrides.textOverrides.set('', instance.characters);
  }

  // Extract property overrides
  if (instance.componentProperties) {
    for (const [key, prop] of Object.entries(instance.componentProperties)) {
      if (prop.type === 'TEXT') {
        overrides.textOverrides.set(key, prop.value as string);
      } else if (prop.type === 'BOOLEAN') {
        overrides.booleanOverrides.set(key, prop.value as boolean);
      } else if (prop.type === 'INSTANCE_SWAP') {
        const swapValue = prop.value as InstanceSwapPreferredValue;
        if (swapValue && typeof swapValue === 'object' && 'type' in swapValue) {
          // Handle instance swap
          overrides.instanceSwaps.set(key, '');
        }
      }
    }
  }

  // Extract nested instance swaps
  extractNestedOverrides(instance, overrides);

  return overrides;
}

/**
 * Recursively extract overrides from nested components
 */
function extractNestedOverrides(
  node: SceneNode,
  overrides: ComponentOverrides,
  path = ''
): void {
  if (node.type === 'INSTANCE') {
    const instancePath = path ? `${path}/${node.name}` : node.name;
    
    if (node.componentProperties) {
      for (const [key, prop] of Object.entries(node.componentProperties)) {
        const fullPath = `${instancePath}.${key}`;
        
        if (prop.type === 'TEXT') {
          overrides.textOverrides.set(fullPath, prop.value as string);
        } else if (prop.type === 'BOOLEAN') {
          overrides.booleanOverrides.set(fullPath, prop.value as boolean);
        } else if (prop.type === 'INSTANCE_SWAP') {
          const swapValue = prop.value as InstanceSwapPreferredValue;
          if (swapValue && typeof swapValue === 'object' && 'type' in swapValue) {
            overrides.instanceSwaps.set(fullPath, '');
          }
        }
      }
    }
  }

  if ('children' in node) {
    for (const child of node.children) {
      const childPath = path ? `${path}/${child.name}` : child.name;
      extractNestedOverrides(child, overrides, childPath);
    }
  }
}

/**
 * Apply overrides to a new component instance
 */
export async function applyOverrides(
  instance: InstanceNode,
  overrides: ComponentOverrides
): Promise<void> {
  // Apply position
  instance.x = overrides.position.x;
  instance.y = overrides.position.y;

  // Apply size (if resizable)
  if (instance.resize !== undefined) {
    instance.resize(overrides.size.width, overrides.size.height);
  }

  // Apply constraints
  if (instance.constraints) {
    instance.constraints.horizontal = overrides.constraints.horizontal;
    instance.constraints.vertical = overrides.constraints.vertical;
  }

  // Apply rotation
  if (overrides.rotation !== 0) {
    instance.rotation = overrides.rotation;
  }

  // Apply effects
  instance.effects = overrides.effects;

  // Prepare component property overrides
  const propertyOverrides: Record<string, string | boolean> = {};

  // Collect text and boolean overrides for component properties
  for (const [path, value] of overrides.textOverrides.entries()) {
    if (path === '') {
      // Root text override - apply directly if instance has characters
      if (instance.characters !== undefined) {
        instance.characters = value;
      }
    } else if (!path.includes('/')) {
      // Direct component property (not nested)
      propertyOverrides[path] = value;
    } else {
      // Nested override - handled separately
      await applyNestedTextOverride(instance, path, value);
    }
  }

  for (const [path, value] of overrides.booleanOverrides.entries()) {
    if (!path.includes('/')) {
      // Direct component property
      propertyOverrides[path] = value;
    } else {
      // Nested override - handled separately
      await applyNestedBooleanOverride(instance, path, value);
    }
  }

  // Apply component property overrides in batch
  if (Object.keys(propertyOverrides).length > 0 && instance.componentProperties) {
    try {
      await instance.setPropertiesAsync(propertyOverrides);
    } catch (error) {
      console.warn('Failed to apply some property overrides:', error);
    }
  }

  // Apply instance swaps
  for (const [path] of overrides.instanceSwaps.entries()) {
    // Instance swaps are handled separately during component swap
    // This is a placeholder for future implementation
  }
}

/**
 * Apply nested text override
 */
async function applyNestedTextOverride(
  node: SceneNode,
  path: string,
  value: string
): Promise<void> {
  const parts = path.split('/');
  let current: SceneNode | null = node;

  // Navigate to the nested instance
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current || !('children' in current)) {
      return;
    }
    const childName = parts[i];
    const child = current.children.find(c => c.name === childName);
    if (!child) {
      return;
    }
    current = child;
  }

  if (!current || current.type !== 'INSTANCE') {
    return;
  }

  const propName = parts[parts.length - 1];
  if (current.componentProperties && current.componentProperties[propName]) {
    const prop = current.componentProperties[propName];
    if (prop.type === 'TEXT') {
      try {
        await current.setPropertiesAsync({ [propName]: value });
      } catch (error) {
        console.warn(`Failed to apply nested text override at ${path}:`, error);
      }
    }
  }
}

/**
 * Apply nested boolean override
 */
async function applyNestedBooleanOverride(
  node: SceneNode,
  path: string,
  value: boolean
): Promise<void> {
  const parts = path.split('/');
  let current: SceneNode | null = node;

  // Navigate to the nested instance
  for (let i = 0; i < parts.length - 1; i++) {
    if (!current || !('children' in current)) {
      return;
    }
    const childName = parts[i];
    const child = current.children.find(c => c.name === childName);
    if (!child) {
      return;
    }
    current = child;
  }

  if (!current || current.type !== 'INSTANCE') {
    return;
  }

  const propName = parts[parts.length - 1];
  if (current.componentProperties && current.componentProperties[propName]) {
    const prop = current.componentProperties[propName];
    if (prop.type === 'BOOLEAN') {
      try {
        await current.setPropertiesAsync({ [propName]: value });
      } catch (error) {
        console.warn(`Failed to apply nested boolean override at ${path}:`, error);
      }
    }
  }
}
