import React, { useState } from 'react';
import { X, Send, Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from './ui/dialog';
import { Button } from './ui/button';
import { replayWebhook, type Webhook } from '../api/webhooks';

interface ReplayModalProps {
  webhook: Webhook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTargetUrl?: string;
}

export function ReplayModal({ webhook, open, onOpenChange, defaultTargetUrl }: ReplayModalProps) {
  const [targetUrl, setTargetUrl] = useState(defaultTargetUrl || '');
  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<{
    status: number;
    status_text: string;
    body: string;
    timing_ms: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addHeader = () => {
    setHeaders([...headers, { key: '', value: '' }]);
  };

  const updateHeader = (index: number, field: 'key' | 'value', value: string) => {
    const next = [...headers];
    next[index][field] = value;
    setHeaders(next);
  };

  const removeHeader = (index: number) => {
    setHeaders(headers.filter((_, i) => i !== index));
  };

  const handleReplay = async () => {
    if (!targetUrl) return;
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const headerObj: Record<string, string> = {};
      headers.forEach(({ key, value }) => {
        if (key.trim()) {
          headerObj[key.trim()] = value;
        }
      });

      const result = await replayWebhook(webhook.id, {
        target_url: targetUrl,
        headers: headerObj,
      });
      setResponse(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Replay failed');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'text-success-green';
    if (status >= 400 && status < 500) return 'text-warning-yellow';
    if (status >= 500) return 'text-error-red';
    return 'text-text-primary';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Replay Webhook</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto space-y-4 py-4">
          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Target URL
            </label>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com/webhook"
              className="w-full h-9 px-3 rounded-md bg-background border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-text-primary">
                Custom Headers
              </label>
              <Button variant="ghost" size="sm" onClick={addHeader}>
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add
              </Button>
            </div>
            {headers.map((header, index) => (
              <div key={index} className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={header.key}
                  onChange={(e) => updateHeader(index, 'key', e.target.value)}
                  placeholder="Header name"
                  className="flex-1 h-8 px-2 rounded border border-border bg-background text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue"
                />
                <input
                  type="text"
                  value={header.value}
                  onChange={(e) => updateHeader(index, 'value', e.target.value)}
                  placeholder="Value"
                  className="flex-1 h-8 px-2 rounded border border-border bg-background text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-text-muted hover:text-error-red"
                  onClick={() => removeHeader(index)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          {error && (
            <div className="p-3 rounded-md bg-error-red/10 border border-error-red/30 text-sm text-error-red">
              {error}
            </div>
          )}

          {response && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-md bg-background border border-border">
                <span className={`text-lg font-bold ${getStatusColor(response.status)}`}>
                  {response.status}
                </span>
                <span className="text-sm text-text-muted">{response.status_text}</span>
                <span className="ml-auto text-xs text-text-muted">{response.timing_ms}ms</span>
              </div>
              <pre className="p-3 rounded-md bg-background border border-border text-xs font-mono overflow-auto max-h-48">
                {response.body || '(empty response)'}
              </pre>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleReplay} disabled={!targetUrl || loading}>
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Sending...
              </span>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Send
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}