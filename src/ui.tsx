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

interface InstanceInfo {
  id: string;
  name: string;
  componentId: string | null;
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
  const [instances, setInstances] = useState<InstanceInfo[]>([]);
  const [selectedMatches, setSelectedMatches] = useState<Set<string>>(new Set());
  const [manualMappings, setManualMappings] = useState<Record<string, string>>({});
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapProgress, setSwapProgress] = useState<{ total: number; completed: number; current?: string } | null>(null);
  const [swapResults, setSwapResults] = useState<SwapResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messageCount, setMessageCount] = useState(0);
  const [lastMessageType, setLastMessageType] = useState<string | null>(null);

  useEffect(() => {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:53',message:'useEffect hook initialized',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    console.log('[DEBUG] UI useEffect hook initialized');
    
    // Listen for messages from plugin code
    window.onmessage = (event: MessageEvent) => {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:57',message:'Message received from plugin',data:{hasPluginMessage:!!event.data.pluginMessage,messageType:event.data.pluginMessage?.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      try {
        setIsConnected(true);
        setMessageCount(prev => prev + 1);
        const msg = event.data.pluginMessage;
        setLastMessageType(msg?.type || 'unknown');
        
        console.log('[DEBUG] Message received from plugin', { 
          type: msg?.type, 
          hasMatches: !!msg?.matches, 
          matchCount: msg?.matches?.length 
        });
        
        if (!msg || !msg.type) {
          console.warn('[WARN] Received message without type:', event.data);
          return;
        }
        
        switch (msg.type) {
          case 'library-validation':
            console.log('[DEBUG] Processing library-validation', { isValid: msg.isValid });
            setLibraryValidation(msg);
            setError(null);
            break;
          case 'selection-validation':
            setSelectionValidation(msg);
            break;
          case 'matches-found':
            console.log('[DEBUG] Processing matches-found', { 
              matchCount: msg.matches?.length, 
              firstMatchStructure: msg.matches?.[0] 
            });
            if (!msg.matches || !Array.isArray(msg.matches)) {
              console.error('[ERROR] Invalid matches data received:', msg);
              setError('Invalid matches data received from plugin.');
              return;
            }
            // Validate each match has required fields
            const validMatches = msg.matches.filter((m: any) => {
              const isValid = m && typeof m === 'object' && 
                typeof m.oldComponentId === 'string' && 
                typeof m.oldComponentName === 'string';
              if (!isValid) {
                console.warn('[WARN] Invalid match structure:', m);
              }
              return isValid;
            });
            console.log('[DEBUG] Validated matches', { total: msg.matches.length, valid: validMatches.length });
            setMatches(validMatches);
            setInstances(msg.instances || []);
            // Auto-select all matched components
            const matchedIds = validMatches
              .filter((m: ComponentMatch) => m.compassComponentId !== null && m.oldComponentId)
              .map((m: ComponentMatch) => m.oldComponentId);
            console.log('[DEBUG] Auto-selected matches', { selectedCount: matchedIds.length });
            setSelectedMatches(new Set(matchedIds));
            setError(null);
            break;
          case 'swap-progress':
            setSwapProgress(msg);
            break;
          case 'swap-complete':
            setSwapResults(msg.results);
            setIsSwapping(false);
            setSwapProgress(null);
            break;
          case 'test-response':
            console.log('[DEBUG] Test response received', msg);
            setError(`✓ Connection test successful! (${new Date(msg.timestamp).toLocaleTimeString()})`);
            setTimeout(() => setError(null), 3000);
            break;
          case 'error':
            setError(msg.message || 'An error occurred');
            console.error('[ERROR] Error from plugin:', msg.message);
            break;
          default:
            console.warn('[WARN] Unknown message type:', msg.type);
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error('[ERROR] Error processing message:', error, event.data);
        setError(`Error processing message: ${errorMsg}`);
      }
    };
    
    console.log('[DEBUG] Message handler registered');
    
    // Request initial library validation
    try {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:145',message:'Sending request-validation message',data:{hasParent:typeof parent !== 'undefined'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      parent.postMessage({ pluginMessage: { type: 'request-validation' } }, '*');
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:147',message:'request-validation message sent successfully',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      console.log('[DEBUG] Initial validation request sent');
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:149',message:'Failed to send request-validation',data:{error:err instanceof Error ? err.message : String(err)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      console.error('[ERROR] Failed to send initial validation request:', err);
      setError('Failed to connect to plugin. Please reload the plugin.');
    }
  }, []);

  const handleAnalyze = () => {
    console.log('[DEBUG] Analyze button clicked');
    setError(null);
    try {
      parent.postMessage({ pluginMessage: { type: 'analyze-selection' } }, '*');
      console.log('[DEBUG] Analyze message sent to plugin');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error('[ERROR] Failed to send analyze message:', error);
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
        matches: matchesToSwap,
        manualMappings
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

      {/* Debug Info Panel */}
      <div style={{
        padding: '8px',
        marginBottom: '16px',
        backgroundColor: '#F0F0F0',
        borderRadius: '4px',
        fontSize: '10px',
        color: '#333'
      }}>
        <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>Debug Info:</div>
        <div>Status: {isConnected ? `Connected (${messageCount} messages)` : 'Disconnected'}</div>
        <div>Last Message: {lastMessageType || 'None'}</div>
        <div>Matches: {matches.length}</div>
        <div>Selected: {selectedMatches.size}</div>
        {matches.length > 0 && (
          <div>First match keys: {Object.keys(matches[0]).join(', ')}</div>
        )}
      </div>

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

      {/* Test Connection Button */}
      <button
        onClick={() => {
          console.log('[DEBUG] Test connection button clicked');
          setError(null);
          try {
            parent.postMessage({ pluginMessage: { type: 'test-connection' } }, '*');
            setError('Test message sent - check console');
            setTimeout(() => setError(null), 2000);
          } catch (err) {
            setError('Failed to send test: ' + (err instanceof Error ? err.message : String(err)));
          }
        }}
        style={{
          width: '100%',
          padding: '8px',
          marginBottom: '8px',
          backgroundColor: '#9E9E9E',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '11px'
        }}
      >
        Test Connection
      </button>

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

// Initialize React app
// #region agent log
fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:514',message:'React initialization started',data:{documentReady:document.readyState,bodyExists:!!document.body},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
// #endregion
const reactPageElement = document.getElementById('react-page');
// #region agent log
fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:516',message:'React root element lookup',data:{hasElement:!!reactPageElement,elementId:reactPageElement?.id,bodyHTML:document.body?.innerHTML?.substring(0,100)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
// #endregion
console.log('[DEBUG] React root initialization', { hasElement: !!reactPageElement });
if (!reactPageElement) {
  // #region agent log
  fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:519',message:'React root element NOT FOUND',data:{bodyHTML:document.body?.innerHTML?.substring(0,200)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  console.error('[ERROR] React page element not found!');
  document.body.innerHTML = '<div style="padding: 20px; color: red;">Error: React page element not found</div>';
} else {
  try {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:523',message:'Creating React root',data:{elementExists:!!reactPageElement},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    const root = createRoot(reactPageElement);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:525',message:'Rendering App component',data:{rootCreated:!!root},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    console.log('[DEBUG] Rendering App component');
    root.render(<App />);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:528',message:'App component rendered successfully',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/6bb9beb8-561e-4220-ac43-cfe54128a3c6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'ui.tsx:530',message:'React render ERROR',data:{error:error instanceof Error ? error.message : String(error),stack:error instanceof Error ? error.stack : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    console.error('[ERROR] Failed to render React app:', error);
    reactPageElement.innerHTML = '<div style="padding: 20px; color: red;">Error rendering app: ' + (error instanceof Error ? error.message : String(error)) + '</div>';
  }
}
