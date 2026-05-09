import React, { useState, useMemo } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { WebhookItem } from './WebhookItem';
import type { Webhook } from '../api/webhooks';

interface WebhookListProps {
  webhooks: Webhook[];
  selectedWebhookId?: string;
  onSelectWebhook: (webhook: Webhook) => void;
  onDeleteWebhook?: (id: string) => void;
  onBulkDelete?: (ids: string[]) => void;
}

export function WebhookList({
  webhooks,
  selectedWebhookId,
  onSelectWebhook,
  onDeleteWebhook,
  onBulkDelete,
}: WebhookListProps) {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredWebhooks = useMemo(() => {
    if (!search.trim()) return webhooks;
    const q = search.toLowerCase();
    return webhooks.filter(
      (w) =>
        w.method.toLowerCase().includes(q) ||
        w.content_type.toLowerCase().includes(q) ||
        w.body.toLowerCase().includes(q)
    );
  }, [webhooks, search]);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleBulkDelete = () => {
    onBulkDelete?.(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-3 border-b border-border">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-text-muted" />
          <input
            type="text"
            placeholder="Search webhooks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 rounded-md bg-background border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-blue"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2 top-2 text-text-muted hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {selectedIds.size > 0 && (
          <Button
            variant="destructive"
            size="sm"
            onClick={handleBulkDelete}
            className="h-8"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Delete ({selectedIds.size})
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredWebhooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-text-muted p-4">
            <p className="text-sm">
              {search ? 'No matching webhooks' : 'No webhooks yet'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {filteredWebhooks.map((webhook) => (
              <div key={webhook.id} className="flex items-center">
                <input
                  type="checkbox"
                  checked={selectedIds.has(webhook.id)}
                  onChange={() => toggleSelect(webhook.id)}
                  className="ml-3 mr-1 h-3.5 w-3.5 rounded border-border bg-background accent-accent-blue"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="flex-1">
                  <WebhookItem
                    webhook={webhook}
                    isSelected={webhook.id === selectedWebhookId}
                    onSelect={() => onSelectWebhook(webhook)}
                  />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteWebhook?.(webhook.id);
                  }}
                  className="mr-2 opacity-0 group-hover:opacity-100 text-text-muted hover:text-error-red"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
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