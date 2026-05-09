import React, { useState } from 'react';
import { Settings, Copy, RefreshCw, Trash2, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { EndpointCard } from './EndpointCard';
import {
  listEndpoints,
  createEndpoint,
  updateEndpoint,
  deleteEndpoint,
  type Endpoint,
} from '../api/endpoints';

interface SettingsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentEndpointId?: string;
  onSelectEndpoint?: (endpoint: Endpoint) => void;
}

const RETENTION_OPTIONS = [
  { label: '50 webhooks', value: 50 },
  { label: '100 webhooks', value: 100 },
  { label: '500 webhooks', value: 500 },
  { label: '1000 webhooks', value: 1000 },
];

const EXPIRY_OPTIONS = [
  { label: '1 hour', value: 1 },
  { label: '24 hours', value: 24 },
  { label: '7 days', value: 168 },
  { label: '30 days', value: 720 },
  { label: 'Never', value: 0 },
];

export function SettingsPanel({
  open,
  onOpenChange,
  currentEndpointId,
  onSelectEndpoint,
}: SettingsPanelProps) {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [newEndpointName, setNewEndpointName] = useState('');
  const [apiToken, setApiToken] = useState(localStorage.getItem('api_token') || '');
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (open) {
      loadEndpoints();
    }
  }, [open]);

  const loadEndpoints = async () => {
    setLoading(true);
    try {
      const data = await listEndpoints();
      setEndpoints(data);
    } catch (err) {
      console.error('Failed to load endpoints:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEndpoint = async () => {
    try {
      const endpoint = await createEndpoint({
        name: newEndpointName || undefined,
      });
      setEndpoints([...endpoints, endpoint]);
      setNewEndpointName('');
      onSelectEndpoint?.(endpoint);
    } catch (err) {
      console.error('Failed to create endpoint:', err);
    }
  };

  const handleDeleteEndpoint = async (id: string) => {
    try {
      await deleteEndpoint(id);
      setEndpoints(endpoints.filter((e) => e.id !== id));
    } catch (err) {
      console.error('Failed to delete endpoint:', err);
    }
  };

  const handleSaveToken = () => {
    localStorage.setItem('api_token', apiToken);
  };

  const handleCopyToken = async () => {
    await navigator.clipboard.writeText(apiToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto space-y-6 py-4">
          {/* Endpoints Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">Endpoints</h3>
            <div className="space-y-2">
              {loading ? (
                <div className="text-sm text-text-muted">Loading...</div>
              ) : endpoints.length === 0 ? (
                <div className="text-sm text-text-muted">No endpoints yet</div>
              ) : (
                endpoints.map((endpoint) => (
                  <div key={endpoint.id} className="group">
                    <EndpointCard
                      endpoint={endpoint}
                      isActive={endpoint.id === currentEndpointId}
                      onSelect={() => {
                        onSelectEndpoint?.(endpoint);
                        onOpenChange(false);
                      }}
                      onDelete={() => handleDeleteEndpoint(endpoint.id)}
                    />
                  </div>
                ))
              )}
            </div>
            <div className="flex items-center gap-2">
              <Input
                value={newEndpointName}
                onChange={(e) => setNewEndpointName(e.target.value)}
                placeholder="New endpoint name (optional)"
                className="flex-1"
              />
              <Button onClick={handleCreateEndpoint}>
                <Plus className="h-4 w-4 mr-2" />
                Create
              </Button>
            </div>
          </div>

          {/* Retention Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">Retention Policy</h3>
            <p className="text-xs text-text-muted">
              Choose how many webhooks to keep per endpoint and how long to store them.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-text-muted mb-1">Max webhooks</label>
                <select className="w-full h-9 px-3 rounded-md bg-background border border-border text-sm text-text-primary focus:outline-none focus:border-accent-blue">
                  {RETENTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">Expiry</label>
                <select className="w-full h-9 px-3 rounded-md bg-background border border-border text-sm text-text-primary focus:outline-none focus:border-accent-blue">
                  {EXPIRY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* API Access Section */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-text-primary">API Access</h3>
            <p className="text-xs text-text-muted">
              Use this token to authenticate API requests programmatically.
            </p>
            <div className="flex items-center gap-2">
              <Input
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder="Enter or generate API token"
                className="flex-1 font-mono"
              />
              <Button variant="outline" onClick={handleCopyToken}>
                {copied ? (
                  <span className="text-success-green">Copied!</span>
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button variant="outline" onClick={handleSaveToken}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Save
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue ${className || ''}`}
      {...props}
    />
  );
}