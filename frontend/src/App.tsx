import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, Settings, Trash2, RefreshCw, Play, Download, ChevronLeft } from 'lucide-react';
import { Button } from './components/ui/button';
import { Badge } from './components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from './components/ui/tooltip';
import { EndpointCard } from './components/EndpointCard';
import { WebhookList } from './components/WebhookList';
import { PayloadViewer } from './components/PayloadViewer';
import { ReplayModal } from './components/ReplayModal';
import { SettingsPanel } from './components/SettingsPanel';
import {
  listEndpoints,
  createEndpoint,
  deleteEndpoint,
  type Endpoint,
} from './api/endpoints';
import { listWebhooks, deleteWebhook, bulkDeleteWebhooks, type Webhook } from './api/webhooks';
import { cn, formatBytes } from './lib/utils';

function App() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [currentEndpoint, setCurrentEndpoint] = useState<Endpoint | null>(null);
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  const loadEndpoints = useCallback(async () => {
    try {
      const data = await listEndpoints();
      setEndpoints(data);
      if (data.length > 0 && !currentEndpoint) {
        setCurrentEndpoint(data[0]);
      }
    } catch (err) {
      console.error('Failed to load endpoints:', err);
      // Create default endpoint if none exist
      try {
        const newEndpoint = await createEndpoint({ name: 'Default Endpoint' });
        setEndpoints([newEndpoint]);
        setCurrentEndpoint(newEndpoint);
      } catch (createErr) {
        console.error('Failed to create default endpoint:', createErr);
      }
    }
  }, [currentEndpoint]);

  const loadWebhooks = useCallback(async () => {
    if (!currentEndpoint) return;
    try {
      const data = await listWebhooks(currentEndpoint.id, { page_size: 100 });
      setWebhooks(data.webhooks);
    } catch (err) {
      console.error('Failed to load webhooks:', err);
    }
  }, [currentEndpoint]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await loadEndpoints();
      setLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    if (currentEndpoint) {
      loadWebhooks();
    }
  }, [currentEndpoint, loadWebhooks]);

  const handleCopyUrl = async () => {
    if (!currentEndpoint) return;
    const url = `${window.location.origin}/hooks/${currentEndpoint.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDeleteWebhook = async (id: string) => {
    if (!currentEndpoint) return;
    try {
      await deleteWebhook(currentEndpoint.id, id);
      setWebhooks(webhooks.filter((w) => w.id !== id));
      if (selectedWebhook?.id === id) {
        setSelectedWebhook(null);
      }
    } catch (err) {
      console.error('Failed to delete webhook:', err);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    if (!currentEndpoint) return;
    try {
      await bulkDeleteWebhooks(currentEndpoint.id, ids);
      setWebhooks(webhooks.filter((w) => !ids.includes(w.id)));
      if (selectedWebhook && ids.includes(selectedWebhook.id)) {
        setSelectedWebhook(null);
      }
    } catch (err) {
      console.error('Failed to bulk delete webhooks:', err);
    }
  };

  const handleDeleteEndpoint = async (id: string) => {
    try {
      await deleteEndpoint(id);
      const remaining = endpoints.filter((e) => e.id !== id);
      setEndpoints(remaining);
      if (currentEndpoint?.id === id) {
        setCurrentEndpoint(remaining[0] || null);
        setWebhooks([]);
        setSelectedWebhook(null);
      }
    } catch (err) {
      console.error('Failed to delete endpoint:', err);
    }
  };

  const handleRefresh = () => {
    loadWebhooks();
  };

  const webhookUrl = currentEndpoint
    ? `${window.location.origin}/hooks/${currentEndpoint.slug}`
    : '';

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 border-2 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin" />
          <p className="text-sm text-text-muted">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex flex-col h-screen bg-background">
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent-blue/20 flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-accent-blue"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>
              <span className="text-lg font-semibold text-text-primary">WebhookCatch</span>
            </div>

            {currentEndpoint && (
              <div className="hidden md:flex items-center gap-2 ml-4 pl-4 border-l border-border">
                <code className="text-sm font-mono text-text-muted bg-background px-2 py-1 rounded">
                  {webhookUrl}
                </code>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleCopyUrl}>
                      {copied ? (
                        <Check className="h-4 w-4 text-success-green" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{copied ? 'Copied!' : 'Copy URL'}</TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSettingsOpen(true)}>
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <aside className="w-80 border-r border-border flex flex-col bg-surface/50">
            {/* Endpoint selector */}
            <div className="p-3 border-b border-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-text-muted uppercase tracking-wider">
                  Endpoints
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs"
                  onClick={async () => {
                    const ep = await createEndpoint({});
                    setEndpoints([...endpoints, ep]);
                    setCurrentEndpoint(ep);
                  }}
                >
                  + New
                </Button>
              </div>
              <div className="space-y-1">
                {endpoints.map((endpoint) => (
                  <button
                    key={endpoint.id}
                    onClick={() => {
                      setCurrentEndpoint(endpoint);
                      setSelectedWebhook(null);
                      setMobileView('list');
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-md text-sm transition-colors',
                      currentEndpoint?.id === endpoint.id
                        ? 'bg-accent-blue/10 text-accent-blue'
                        : 'text-text-muted hover:bg-surface hover:text-text-primary'
                    )}
                  >
                    <div className="font-medium truncate">{endpoint.name || endpoint.slug}</div>
                    <div className="text-xs text-text-muted font-mono truncate">
                      /hooks/{endpoint.slug}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Webhook list */}
            <div className="flex-1 overflow-hidden">
              <WebhookList
                webhooks={webhooks}
                selectedWebhookId={selectedWebhook?.id}
                onSelectWebhook={(webhook) => {
                  setSelectedWebhook(webhook);
                  setMobileView('detail');
                }}
                onDeleteWebhook={handleDeleteWebhook}
                onBulkDelete={handleBulkDelete}
              />
            </div>
          </aside>

          {/* Main Panel */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {selectedWebhook ? (
              <>
                {/* Mobile back button */}
                <div className="md:hidden p-2 border-b border-border">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setMobileView('list')}
                    className="text-text-muted"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Back to list
                  </Button>
                </div>

                {/* Webhook actions */}
                <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-surface/50">
                  <div className="flex items-center gap-2">
                    <Badge method={selectedWebhook.method} />
                    <span className="text-sm text-text-muted">
                      {new Date(selectedWebhook.received_at).toLocaleString()}
                    </span>
                    <span className="text-xs text-text-muted">
                      {formatBytes(selectedWebhook.size_bytes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setReplayOpen(true)}
                      className="text-text-muted"
                    >
                      <Play className="h-4 w-4 mr-1" />
                      Replay
                    </Button>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-text-muted hover:text-error-red"
                          onClick={() => handleDeleteWebhook(selectedWebhook.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete webhook</TooltipContent>
                    </Tooltip>
                  </div>
                </div>

                {/* Payload viewer */}
                <div className="flex-1 overflow-hidden">
                  <PayloadViewer webhook={selectedWebhook} />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-text-muted">
                <div className="text-center">
                  <svg
                    className="w-12 h-12 mx-auto mb-4 text-text-muted/50"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                    />
                  </svg>
                  <p className="text-sm">Select a webhook to view its payload</p>
                  <p className="text-xs mt-1">Or copy your endpoint URL to start receiving webhooks</p>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Modals */}
        <SettingsPanel
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          currentEndpointId={currentEndpoint?.id}
          onSelectEndpoint={(endpoint) => {
            setCurrentEndpoint(endpoint);
            setSelectedWebhook(null);
          }}
        />

        {selectedWebhook && (
          <ReplayModal
            webhook={selectedWebhook}
            open={replayOpen}
            onOpenChange={setReplayOpen}
            defaultTargetUrl={currentEndpoint?.replay_target_url || ''}
          />
        )}
      </div>
    </TooltipProvider>
  );
}

export default App;