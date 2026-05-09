import client from './client';

export interface Webhook {
  id: string;
  endpoint_id: string;
  method: string;
  headers: Record<string, string>;
  query_params: Record<string, string>;
  body: string;
  body_binary: string | null;
  content_type: string;
  size_bytes: number;
  ip_address: string;
  received_at: string;
  replay_count: number;
  last_replayed_at: string | null;
}

export interface WebhookListResponse {
  webhooks: Webhook[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReplayResponse {
  status: number;
  status_text: string;
  headers: Record<string, string>;
  body: string;
  timing_ms: number;
}

export const listWebhooks = async (
  endpointId: string,
  params?: { page?: number; page_size?: number; search?: string }
): Promise<WebhookListResponse> => {
  const { data } = await client.get(`/endpoints/${endpointId}/webhooks`, { params });
  return data;
};

export const getWebhook = async (endpointId: string, webhookId: string): Promise<Webhook> => {
  const { data } = await client.get(`/endpoints/${endpointId}/webhooks/${webhookId}`);
  return data;
};

export const deleteWebhook = async (endpointId: string, webhookId: string): Promise<void> => {
  await client.delete(`/endpoints/${endpointId}/webhooks/${webhookId}`);
};

export const bulkDeleteWebhooks = async (endpointId: string, webhookIds: string[]): Promise<void> => {
  await client.delete(`/endpoints/${endpointId}/webhooks`, { data: { ids: webhookIds } });
};

export const replayWebhook = async (
  webhookId: string,
  payload: { target_url: string; headers?: Record<string, string> }
): Promise<ReplayResponse> => {
  const { data } = await client.post(`/webhooks/${webhookId}/replay`, payload);
  return data;
};

export const exportWebhook = async (webhookId: string): Promise<string> => {
  const { data } = await client.get(`/webhooks/${webhookId}/export`, {
    responseType: 'text',
  });
  return data;
};