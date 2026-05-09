import React, { useMemo } from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/tabs';
import type { Webhook } from '../api/webhooks';

interface PayloadViewerProps {
  webhook: Webhook;
}

function JsonTree({ data, depth = 0 }: { data: unknown; depth?: number }) {
  if (data === null) {
    return <span className="json-null">null</span>;
  }
  if (typeof data === 'boolean') {
    return <span className="json-boolean">{data.toString()}</span>;
  }
  if (typeof data === 'number') {
    return <span className="json-number">{data}</span>;
  }
  if (typeof data === 'string') {
    return <span className="json-string">"{data}"</span>;
  }
  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="text-text-muted">[]</span>;
    return (
      <div style={{ paddingLeft: depth > 0 ? '1.5rem' : 0 }}>
        <span className="text-text-muted">['</span>
        {data.map((item, i) => (
          <div key={i}>
            <JsonTree data={item} depth={depth + 1} />
            {i < data.length - 1 && ','}
          </div>
        ))}
        <span className="text-text-muted">']</span>
      </div>
    );
  }
  if (typeof data === 'object') {
    const entries = Object.entries(data);
    if (entries.length === 0) return <span className="text-text-muted">{'{}'}</span>;
    return (
      <div style={{ paddingLeft: depth > 0 ? '1.5rem' : 0 }}>
        <span className="text-text-muted">{`{`}</span>
        {entries.map(([key, value], i) => (
          <div key={key}>
            <span className="json-key">"{key}"</span>
            <span className="text-text-muted">: </span>
            <JsonTree data={value} depth={depth + 1} />
            {i < entries.length - 1 && ','}
          </div>
        ))}
        <span className="text-text-muted">{`}`}</span>
      </div>
    );
  }
  return <span>{String(data)}</span>;
}

export function PayloadViewer({ webhook }: PayloadViewerProps) {
  const parsedBody = useMemo(() => {
    try {
      return JSON.parse(webhook.body);
    } catch {
      return null;
    }
  }, [webhook.body]);

  const queryString = useMemo(() => {
    return new URLSearchParams(webhook.query_params).toString();
  }, [webhook.query_params]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-text-primary">
            {webhook.method} {webhook.content_type?.split(';')[0]}
          </span>
          <span className="text-xs text-text-muted">
            {new Date(webhook.received_at).toLocaleString()}
          </span>
        </div>
      </div>

      <Tabs defaultValue="body" className="flex-1 flex flex-col">
        <TabsList className="mx-4 mt-4">
          <TabsTrigger value="headers">Headers</TabsTrigger>
          <TabsTrigger value="body">Body</TabsTrigger>
          <TabsTrigger value="query">Query</TabsTrigger>
          <TabsTrigger value="raw">Raw</TabsTrigger>
        </TabsList>

        <div className="flex-1 overflow-auto p-4">
          <TabsContent value="headers" className="m-0">
            <table className="w-full text-sm">
              <tbody>
                {Object.entries(webhook.headers || {}).map(([key, value]) => (
                  <tr key={key} className="border-b border-border/50">
                    <td className="py-1.5 pr-4 font-mono text-accent-blue whitespace-nowrap">{key}</td>
                    <td className="py-1.5 font-mono text-text-primary break-all">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TabsContent>

          <TabsContent value="body" className="m-0">
            {parsedBody ? (
              <pre className="text-sm font-mono whitespace-pre-wrap break-all">
                <JsonTree data={parsedBody} />
              </pre>
            ) : (
              <pre className="text-sm font-mono whitespace-pre-wrap break-all text-text-muted">
                {webhook.body || '(empty)'}
              </pre>
            )}
          </TabsContent>

          <TabsContent value="query" className="m-0">
            {queryString ? (
              <table className="w-full text-sm">
                <tbody>
                  {Object.entries(webhook.query_params || {}).map(([key, value]) => (
                    <tr key={key} className="border-b border-border/50">
                      <td className="py-1.5 pr-4 font-mono text-accent-blue whitespace-nowrap">{key}</td>
                      <td className="py-1.5 font-mono text-text-primary break-all">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-text-muted">No query parameters</p>
            )}
          </TabsContent>

          <TabsContent value="raw" className="m-0">
            <pre className="text-sm font-mono whitespace-pre-wrap break-all bg-background p-3 rounded border border-border">
              {webhook.body || '(empty)'}
            </pre>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}