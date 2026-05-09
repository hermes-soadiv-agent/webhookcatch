import React from 'react';
import { Badge } from './ui/badge';
import { formatBytes, formatRelativeTime } from '../lib/utils';

interface WebhookItemProps {
  webhook: {
    id: string;
    method: string;
    content_type: string;
    size_bytes: number;
    received_at: string;
  };
  isSelected?: boolean;
  onSelect?: () => void;
}

export function WebhookItem({ webhook, isSelected, onSelect }: WebhookItemProps) {
  const contentType = webhook.content_type?.split(';')[0] || 'text/plain';

  return (
    <div
      className={`group flex items-center gap-3 px-3 py-2 cursor-pointer transition-all ${
        isSelected
          ? 'bg-accent-blue/10 border-l-2 border-accent-blue'
          : 'hover:bg-surface/50 border-l-2 border-transparent'
      }`}
      onClick={onSelect}
    >
      <Badge method={webhook.method} />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted">
            {formatRelativeTime(webhook.received_at)}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface text-text-muted font-mono truncate max-w-[80px]">
            {contentType}
          </span>
          <span className="text-[10px] text-text-muted">{formatBytes(webhook.size_bytes)}</span>
        </div>
      </div>
    </div>
  );
}