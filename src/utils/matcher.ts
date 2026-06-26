/**
 * Component matching utilities for finding Compass UI library components
 */

export interface ComponentMatch {
  original: ComponentNode;
  suggested: ComponentNode | null;
  confidence: number;
  matchType: 'exact' | 'fuzzy' | 'manual' | 'none';
}

type SearchableNode = PageNode | SceneNode;

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];
  const len1 = str1.length;
  const len2 = str2.length;

  for (let i = 0; i <= len2; i++) {
    matrix[i] = [i];
  }

  for (let j = 0; j <= len1; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len2; i++) {
    for (let j = 1; j <= len1; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[len2][len1];
}

/**
 * Normalize component name for comparison
 */
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Get all components from Compass library
 * Searches both local pages and library components (via instances)
 */
async function getCompassComponents(): Promise<ComponentNode[]> {
  const components: ComponentNode[] = [];
  const componentIds = new Set<string>();
  
  // Search through all pages for local components
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      findComponents(page, components, componentIds);
    }
  }
  
  // Also find components from libraries by looking at instances
  // Library components are accessible through instances that reference them
  for (const page of figma.root.children) {
    if (page.type === 'PAGE') {
      await findLibraryComponents(page, components, componentIds);
    }
  }
  
  return components;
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
    // Check if this looks like a Compass component (you may want to add more specific checks)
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
 * Recursively find all components in a node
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
 * Compare visual properties of two components
 */
function compareVisualProperties(
  comp1: ComponentNode,
  comp2: ComponentNode
): number {
  let score = 0;
  let factors = 0;

  // Compare size
  if (Math.abs(comp1.width - comp2.width) < 10) score += 0.3;
  if (Math.abs(comp1.height - comp2.height) < 10) score += 0.3;
  factors += 0.6;

  // Compare child count
  const children1 = 'children' in comp1 ? comp1.children.length : 0;
  const children2 = 'children' in comp2 ? comp2.children.length : 0;
  if (Math.abs(children1 - children2) <= 2) score += 0.2;
  factors += 0.2;

  // Compare fills
  const fills1 = comp1.fills;
  const fills2 = comp2.fills;
  if (fills1 !== figma.mixed && fills2 !== figma.mixed && fills1.length === fills2.length && fills1.length > 0) {
    score += 0.2;
  }
  factors += 0.2;

  return factors > 0 ? score / factors : 0;
}

/**
 * Match components to Compass UI library
 */
export async function matchComponents(
  components: ComponentNode[],
  manualMappings?: Record<string, string>
): Promise<ComponentMatch[]> {
  const compassComponents = await getCompassComponents();
  const matches: ComponentMatch[] = [];

  for (const component of components) {
    let bestMatch: ComponentNode | null = null;
    let bestConfidence = 0;
    let matchType: 'exact' | 'fuzzy' | 'manual' | 'none' = 'none';

    // Check manual mappings first
    if (manualMappings && manualMappings[component.id]) {
      const manualId = manualMappings[component.id];
      const manualMatch = compassComponents.find(c => c.id === manualId);
      if (manualMatch) {
        bestMatch = manualMatch;
        bestConfidence = 1.0;
        matchType = 'manual';
      }
    }

    // If no manual match, try automatic matching
    if (!bestMatch) {
      const normalizedOriginal = normalizeName(component.name);

      for (const compassComp of compassComponents) {
        const normalizedCompass = normalizeName(compassComp.name);

        // Exact match
        if (normalizedOriginal === normalizedCompass) {
          bestMatch = compassComp;
          bestConfidence = 1.0;
          matchType = 'exact';
          break;
        }

        // Fuzzy match
        const distance = levenshteinDistance(normalizedOriginal, normalizedCompass);
        const maxLength = Math.max(normalizedOriginal.length, normalizedCompass.length);
        const similarity = 1 - distance / maxLength;
        const visualScore = compareVisualProperties(component, compassComp);
        const combinedScore = similarity * 0.7 + visualScore * 0.3;

        if (combinedScore > bestConfidence && combinedScore > 0.6) {
          bestMatch = compassComp;
          bestConfidence = combinedScore;
          matchType = 'fuzzy';
        }
      }
    }

    matches.push({
      original: component,
      suggested: bestMatch,
      confidence: bestConfidence,
      matchType,
    });
  }

  return matches;
}
