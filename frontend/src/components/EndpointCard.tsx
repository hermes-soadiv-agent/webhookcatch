import React, { useState } from 'react';
import { Copy, Check, Trash2, MoreHorizontal } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from './ui/tooltip';
import type { Endpoint } from '../api/endpoints';

interface EndpointCardProps {
  endpoint: Endpoint;
  isActive?: boolean;
  onSelect?: () => void;
  onDelete?: () => void;
}

export function EndpointCard({ endpoint, isActive, onSelect, onDelete }: EndpointCardProps) {
  const [copied, setCopied] = useState(false);
  const webhookUrl = `${window.location.origin}/hooks/${endpoint.slug}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <TooltipProvider>
      <div
        className={`group relative rounded-lg border p-4 cursor-pointer transition-all ${
          isActive
            ? 'border-accent-blue bg-accent-blue/10'
            : 'border-border hover:border-accent-blue/50 hover:bg-surface/50'
        }`}
        onClick={onSelect}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm font-medium text-text-primary truncate">
                {endpoint.name || endpoint.slug}
              </span>
              {!endpoint.expires_at && (
                <span className="inline-flex items-center rounded bg-success-green/20 px-1.5 py-0.5 text-[10px] font-medium text-success-green">
                  Active
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <code className="text-xs text-text-muted font-mono truncate max-w-[180px]">
                /hooks/{endpoint.slug}
              </code>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy();
                    }}
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-success-green" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{copied ? 'Copied!' : 'Copy URL'}</TooltipContent>
              </Tooltip>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <div className="text-right mr-2">
              <div className="text-xs font-medium text-text-primary">
                {endpoint.webhook_count ?? 0}
              </div>
              <div className="text-[10px] text-text-muted">webhooks</div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-text-muted hover:text-error-red"
              onClick={(e) => {
                e.stopPropagation();
                onDelete?.();
              }}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}