/**
 * React UI for the Compass UI Swap plugin
 */

import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

interface ComponentMatch {
  oldComponentId: string;
  oldComponentName: string;
  compassComponentId: string | null;
  compassComponentName: string | null;
  confidence: number;
  matchType: 'exact' | 'fuzzy' | 'manual' | 'none';
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

interface SwapResult {
  success: boolean;
  instanceId: string;
  oldComponentName: string;
  newComponentName: string;
  errors: string[];
  warnings: string[];
}

function App() {
  const [libraryValidation, setLibraryValidation] = useState<ValidationResult | null>(null);
  const [selectionValidation, setSelectionValidation] = useState<ValidationResult | null>(null);
  const [matches, setMatches] = useState<ComponentMatch[]>([]);
  const [selectedMatches, setSelectedMatches] = useState<Set<string>>(new Set());
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapProgress, setSwapProgress] = useState<{ total: number; completed: number; current?: string } | null>(null);
  const [swapResults, setSwapResults] = useState<SwapResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const msg = event.data.pluginMessage;

        if (!msg || !msg.type) {
          return;
        }

        switch (msg.type) {
          case 'library-validation':
            setLibraryValidation(msg);
            setError(null);
            break;
          case 'selection-validation':
            setSelectionValidation(msg);
            break;
          case 'matches-found': {
            if (!msg.matches || !Array.isArray(msg.matches)) {
              setError('Invalid matches data received from plugin.');
              return;
            }

            const validMatches = msg.matches.filter((match: unknown): match is ComponentMatch => {
              if (!match || typeof match !== 'object') {
                return false;
              }

              const maybeMatch = match as Partial<ComponentMatch>;
              return typeof maybeMatch.oldComponentId === 'string' &&
                typeof maybeMatch.oldComponentName === 'string';
            });
            setMatches(validMatches);

            const matchedIds = validMatches
              .filter((m: ComponentMatch) => m.compassComponentId !== null && m.oldComponentId)
              .map((m: ComponentMatch) => m.oldComponentId);
            setSelectedMatches(new Set(matchedIds));
            setError(null);
            break;
          }
          case 'swap-progress':
            setSwapProgress(msg);
            break;
          case 'swap-complete':
            setSwapResults(msg.results);
            setIsSwapping(false);
            setSwapProgress(null);
            break;
          case 'error':
            setError(msg.message || 'An error occurred');
            break;
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        setError(`Error processing message: ${errorMsg}`);
      }
    };

    window.addEventListener('message', handleMessage);

    try {
      parent.postMessage({ pluginMessage: { type: 'request-validation' } }, '*');
    } catch (err) {
      setError('Failed to connect to plugin. Please reload the plugin.');
    }

    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleAnalyze = () => {
    setError(null);
    try {
      parent.postMessage({ pluginMessage: { type: 'analyze-selection' } }, '*');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      setError(`Failed to send analyze message: ${errorMsg}`);
    }
  };

  const handleSwap = () => {
    if (selectedMatches.size === 0) {
      alert('Please select at least one component to swap');
      return;
    }

    const matchesToSwap = matches
      .filter(m => selectedMatches.has(m.oldComponentId) && m.compassComponentId !== null)
      .map(m => ({
        oldComponentId: m.oldComponentId,
        compassComponentId: m.compassComponentId!
      }));

    setIsSwapping(true);
    setSwapResults(null);
    parent.postMessage({
      pluginMessage: {
        type: 'swap-components',
        matches: matchesToSwap
      }
    }, '*');
  };

  const handleMatchToggle = (oldComponentId: string) => {
    const newSelected = new Set(selectedMatches);
    if (newSelected.has(oldComponentId)) {
      newSelected.delete(oldComponentId);
    } else {
      newSelected.add(oldComponentId);
    }
    setSelectedMatches(newSelected);
  };

  const getMatchStatusColor = (match: ComponentMatch) => {
    if (match.matchType === 'exact' || match.matchType === 'manual') return '#0C8CE9';
    if (match.matchType === 'fuzzy') return '#FFA500';
    return '#FF4444';
  };

  const getMatchStatusText = (match: ComponentMatch) => {
    if (match.matchType === 'exact') return 'Exact Match';
    if (match.matchType === 'manual') return 'Manual';
    if (match.matchType === 'fuzzy') return `Fuzzy (${Math.round(match.confidence * 100)}%)`;
    return 'No Match';
  };

  return (
    <div style={{ padding: '16px', fontFamily: 'Inter, sans-serif', fontSize: '12px' }}>
      <h2 style={{ marginTop: 0, marginBottom: '16px' }}>Compass UI Swap</h2>

      {/* Error Display */}
      {error && (
        <div style={{
          padding: '12px',
          marginBottom: '16px',
          backgroundColor: error.startsWith('✓') ? '#E8F5E9' : '#FFEBEE',
          borderRadius: '4px',
          fontSize: '11px',
          color: error.startsWith('✓') ? '#2E7D32' : '#C62828'
        }}>
          {error}
        </div>
      )}

      {/* Library Validation */}
      {libraryValidation && (
        <div style={{
          padding: '12px',
          marginBottom: '16px',
          backgroundColor: libraryValidation.isValid ? '#E8F5E9' : '#FFEBEE',
          borderRadius: '4px',
          fontSize: '11px'
        }}>
          {libraryValidation.isValid ? (
            <div style={{ color: '#2E7D32' }}>
              ✓ Compass library found
              {libraryValidation.warnings.length > 0 && (
                <div style={{ marginTop: '8px', color: '#F57C00' }}>
                  {libraryValidation.warnings.map((w, i) => (
                    <div key={i}>⚠ {w}</div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ color: '#C62828' }}>
              ✗ {libraryValidation.errors.join(', ')}
            </div>
          )}
        </div>
      )}

      {/* Selection Validation */}
      {selectionValidation && !selectionValidation.isValid && (
        <div style={{
          padding: '12px',
          marginBottom: '16px',
          backgroundColor: '#FFEBEE',
          borderRadius: '4px',
          fontSize: '11px',
          color: '#C62828'
        }}>
          {selectionValidation.errors.map((e, i) => (
            <div key={i}>✗ {e}</div>
          ))}
        </div>
      )}

      {/* Analyze Button */}
      <button
        onClick={handleAnalyze}
        style={{
          width: '100%',
          padding: '10px',
          marginBottom: '16px',
          backgroundColor: '#0C8CE9',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '12px',
          fontWeight: '500'
        }}
      >
        Analyze Selection
      </button>

      {/* Matches List */}
      {matches.length > 0 ? (
        <div style={{ marginBottom: '16px' }}>
          <h3 style={{ fontSize: '13px', marginBottom: '12px' }}>
            Component Matches ({selectedMatches.size} selected)
          </h3>
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {matches.map((match) => (
              <div
                key={match.oldComponentId}
                style={{
                  padding: '10px',
                  marginBottom: '8px',
                  border: selectedMatches.has(match.oldComponentId)
                    ? '2px solid #0C8CE9'
                    : '1px solid #E0E0E0',
                  borderRadius: '4px',
                  backgroundColor: selectedMatches.has(match.oldComponentId)
                    ? '#E3F2FD'
                    : 'white',
                  cursor: match.compassComponentId ? 'pointer' : 'default'
                }}
                onClick={() => match.compassComponentId && handleMatchToggle(match.oldComponentId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '500', marginBottom: '4px' }}>
                      {match.oldComponentName}
                    </div>
                    {match.compassComponentName ? (
                      <div style={{ fontSize: '11px', color: '#666' }}>
                        → {match.compassComponentName}
                      </div>
                    ) : (
                      <div style={{ fontSize: '11px', color: '#999' }}>
                        No match found
                      </div>
                    )}
                  </div>
                  <div style={{
                    padding: '4px 8px',
                    borderRadius: '4px',
                    backgroundColor: getMatchStatusColor(match),
                    color: 'white',
                    fontSize: '10px',
                    fontWeight: '500'
                  }}>
                    {getMatchStatusText(match)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ padding: '12px', marginBottom: '16px', backgroundColor: '#FFFBE5', borderRadius: '4px', fontSize: '11px', color: '#666' }}>
          No component instances found in selection or no matches identified.
        </div>
      )}

      {/* Swap Progress */}
      {isSwapping && swapProgress && (
        <div style={{
          padding: '12px',
          marginBottom: '16px',
          backgroundColor: '#E3F2FD',
          borderRadius: '4px',
          fontSize: '11px'
        }}>
          <div style={{ marginBottom: '8px' }}>
            Swapping components... {swapProgress.completed} / {swapProgress.total}
          </div>
          {swapProgress.current && (
            <div style={{ color: '#666' }}>Current: {swapProgress.current}</div>
          )}
          <div style={{
            width: '100%',
            height: '4px',
            backgroundColor: '#BBDEFB',
            borderRadius: '2px',
            marginTop: '8px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${(swapProgress.completed / swapProgress.total) * 100}%`,
              height: '100%',
              backgroundColor: '#0C8CE9',
              transition: 'width 0.3s'
            }} />
          </div>
        </div>
      )}

      {/* Swap Results */}
      {swapResults && (
        <div style={{ marginBottom: '16px' }}>
          <h3 style={{ fontSize: '13px', marginBottom: '12px' }}>Swap Results</h3>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {swapResults.map((result, i) => (
              <div
                key={i}
                style={{
                  padding: '10px',
                  marginBottom: '8px',
                  backgroundColor: result.success ? '#E8F5E9' : '#FFEBEE',
                  borderRadius: '4px',
                  fontSize: '11px'
                }}
              >
                <div style={{ fontWeight: '500', marginBottom: '4px' }}>
                  {result.success ? '✓' : '✗'} {result.oldComponentName}
                  {result.newComponentName && ` → ${result.newComponentName}`}
                </div>
                {result.errors.length > 0 && (
                  <div style={{ color: '#C62828', marginTop: '4px' }}>
                    {result.errors.map((e, j) => (
                      <div key={j}>• {e}</div>
                    ))}
                  </div>
                )}
                {result.warnings.length > 0 && (
                  <div style={{ color: '#F57C00', marginTop: '4px' }}>
                    {result.warnings.map((w, j) => (
                      <div key={j}>⚠ {w}</div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={handleSwap}
          disabled={isSwapping || selectedMatches.size === 0}
          style={{
            flex: 1,
            padding: '10px',
            backgroundColor: isSwapping || selectedMatches.size === 0 ? '#CCC' : '#0C8CE9',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isSwapping || selectedMatches.size === 0 ? 'not-allowed' : 'pointer',
            fontSize: '12px',
            fontWeight: '500'
          }}
        >
          {isSwapping ? 'Swapping...' : 'Swap Components'}
        </button>
        <button
          onClick={() => parent.postMessage({ pluginMessage: { type: 'cancel' } }, '*')}
          style={{
            padding: '10px 16px',
            backgroundColor: '#F5F5F5',
            color: '#333',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px'
          }}
        >
          Close
        </button>
      </div>
    </div>
  );
}

const rootElement = document.getElementById('compass-plugin-root');

if (!rootElement) {
  throw new Error('Compass plugin root element not found. UI bundle may be running outside the plugin iframe.');
}

createRoot(rootElement).render(<App />);
