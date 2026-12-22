import { AppSettings, GocExportBundle, IndividualMatch, Tournament } from '@/types';
import { StorageRepository } from './repository';

export interface MongoHealthResponse {
  ok: boolean;
  backend?: string;
  database?: string;
  error?: string;
}

export class MongoRepository implements StorageRepository {
  readonly backendName = 'mongodb' as const;
  private readonly baseUrl: string;

  constructor(baseUrl = '/api/goc') {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      let detail = '';
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) detail = `: ${body.error}`;
      } catch {
        // ignore parse failure
      }
      throw new Error(`MongoRepository request failed (${res.status})${detail}`);
    }
    return res.json() as Promise<T>;
  }

  async checkHealth(): Promise<MongoHealthResponse> {
    const res = await fetch(`${this.baseUrl}/health`, { cache: 'no-store' });
    return (await res.json()) as MongoHealthResponse;
  }

  listTournaments(): Promise<Tournament[]> {
    return this.request<Tournament[]>('/tournaments');
  }

  async getTournament(id: string): Promise<Tournament | null> {
    const res = await fetch(`${this.baseUrl}/tournaments/${encodeURIComponent(id)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Failed to fetch tournament (${res.status})`);
    return res.json() as Promise<Tournament | null>;
  }

  saveTournament(tournament: Tournament): Promise<Tournament> {
    return this.request<Tournament>(`/tournaments/${encodeURIComponent(tournament.id)}`, {
      method: 'PUT',
      body: JSON.stringify(tournament),
    });
  }

  async deleteTournament(id: string): Promise<void> {
    await this.request<void>(`/tournaments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  listIndividualMatches(): Promise<IndividualMatch[]> {
    return this.request<IndividualMatch[]>('/matches');
  }

  async getIndividualMatch(id: string): Promise<IndividualMatch | null> {
    const res = await fetch(`${this.baseUrl}/matches/${encodeURIComponent(id)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Failed to fetch match (${res.status})`);
    return res.json() as Promise<IndividualMatch | null>;
  }

  saveIndividualMatch(match: IndividualMatch): Promise<IndividualMatch> {
    return this.request<IndividualMatch>(`/matches/${encodeURIComponent(match.id)}`, {
      method: 'PUT',
      body: JSON.stringify(match),
    });
  }

  async deleteIndividualMatch(id: string): Promise<void> {
    await this.request<void>(`/matches/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  getSettings(): Promise<AppSettings> {
    return this.request<AppSettings>('/settings');
  }

  saveSettings(settings: AppSettings): Promise<AppSettings> {
    return this.request<AppSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  exportAll(): Promise<GocExportBundle> {
    return this.request<GocExportBundle>('/export');
  }

  importBundle(
    bundle: GocExportBundle,
    options?: { skipExisting?: boolean }
  ): Promise<{
    tournamentsImported: number;
    matchesImported: number;
  }> {
    return this.request('/import', {
      method: 'POST',
      body: JSON.stringify({
        ...bundle,
        skipExisting: options?.skipExisting ?? false,
      }),
    });
  }

  async resetAll(): Promise<void> {
    await this.request('/reset', { method: 'DELETE' });
  }
}
