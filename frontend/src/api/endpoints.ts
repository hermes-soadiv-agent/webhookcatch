import client from './client';

export interface Endpoint {
  id: string;
  slug: string;
  name: string;
  created_at: string;
  expires_at: string | null;
  retention_count: number;
  retention_days: number;
  replay_target_url: string | null;
  webhook_count?: number;
}

export interface CreateEndpointData {
  name?: string;
  slug?: string;
  retention_count?: number;
  retention_days?: number;
}

export interface UpdateEndpointData {
  name?: string;
  slug?: string;
  retention_count?: number;
  retention_days?: number;
  expires_at?: string | null;
  replay_target_url?: string | null;
}

export const listEndpoints = async (): Promise<Endpoint[]> => {
  const { data } = await client.get('/endpoints');
  return data;
};

export const createEndpoint = async (payload: CreateEndpointData): Promise<Endpoint> => {
  const { data } = await client.post('/endpoints', payload);
  return data;
};

export const getEndpoint = async (id: string): Promise<Endpoint> => {
  const { data } = await client.get(`/endpoints/${id}`);
  return data;
};

export const updateEndpoint = async (id: string, payload: UpdateEndpointData): Promise<Endpoint> => {
  const { data } = await client.put(`/endpoints/${id}`, payload);
  return data;
};

export const deleteEndpoint = async (id: string): Promise<void> => {
  await client.delete(`/endpoints/${id}`);
};