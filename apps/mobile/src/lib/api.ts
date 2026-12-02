// Cliente HTTP do backend Run Territory.
import Constants from 'expo-constants';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { Emblem, Look, TerritoryPattern } from './look';

const fromConfig = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
let baseUrl = process.env.EXPO_PUBLIC_API_URL ?? fromConfig ?? 'http://localhost:3000';
let token: string | null = null;

export const getBaseUrl = () => baseUrl;
/** Aceita "192.168.0.10:3000" ou "http://192.168.0.10:3000/" e devolve "http://192.168.0.10:3000". */
export const normalizeUrl = (u: string) => {
  let s = u.trim().replace(/\/+$/, '');
  if (s && !/^https?:\/\//i.test(s)) s = `http://${s}`;
  return s;
};
export const setBaseUrl = (u: string) => {
  baseUrl = normalizeUrl(u);
};
export const setToken = (t: string | null) => {
  token = t;
};
export const wsUrl = () => `${baseUrl.replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(token ?? '')}`;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  // Sem isso, um endereço errado deixa a tela "carregando" por minutos.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    res = await fetch(`${baseUrl}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Sem conexão com o servidor (${baseUrl}). Confira o endereço em "Configurar servidor".`);
  } finally {
    clearTimeout(timer);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Erro ${res.status}`);
  return data as T;
}

// ---------- tipos ----------
export interface User {
  id: string;
  username: string;
  email: string;
  color: string;
  /** ausente em servidores antigos: use sanitizeLook(user.look) */
  look?: Look;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
}
export interface GpsPoint {
  lat: number;
  lng: number;
  t: number;
  acc?: number | null;
}
export interface Run {
  id: string;
  status: 'active' | 'paused' | 'finished';
  startedAt: string;
  endedAt: string | null;
  distanceM: number;
  movingTimeS: number;
  areaGainedM2: number;
  areaStolenM2: number;
  captures: number;
  xpEarned: number;
  /** XP extra do bairro da semana (já somado em xpEarned) */
  bonusXp?: number;
  trail?: [number, number][];
  pace?: string;
}
export interface RunEvent {
  type: 'base' | 'capture' | 'loop_capture' | 'trail_start' | 'trail_broken' | 'trail_lost';
  area?: number;
  geom?: MultiPolygon;
  stolen?: { victimId: string; username: string; area: number }[];
}
export interface PointsResponse {
  events: RunEvent[];
  rejected: number;
  trail: [number, number][];
  stats: { distanceM: number; movingTimeS: number };
}
export interface RunSummary extends Run {
  pace: string;
  avgSpeedKmh: number;
  path: [number, number][];
  conquests: { kind: string; areaM2: number; geom: MultiPolygon }[];
  steals: { victim: string; areaM2: number; geom: MultiPolygon }[];
  trailLost?: boolean;
}
export interface TerritoryProps {
  userId: string;
  username: string;
  color: string;
  areaM2: number;
  relation: 'me' | 'friend' | 'rival';
  pattern?: TerritoryPattern;
  emblem?: Emblem;
}
export type Territories = FeatureCollection<MultiPolygon, TerritoryProps>;
export interface LiveRunner {
  userId: string;
  username: string;
  color: string;
  lat: number;
  lng: number;
  trail: [number, number][];
}
export interface RankingRow {
  rank: number;
  userId: string;
  username: string;
  color: string;
  level: number;
  value: number;
}
export interface Medal {
  id: string;
  name: string;
  description: string;
  earned: boolean;
}
export interface Profile {
  id: string;
  username: string;
  color: string;
  /** ausente em servidores antigos: use sanitizeLook(user.look) */
  look?: Look;
  memberSince: string;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  isFriend: boolean;
  totals: { areaM2: number; runs: number; distanceM: number; movingTimeS: number; captures: number; steals: number; losses: number; pace: string };
  medals: Medal[];
  /** bairros onde este jogador é a lenda (quem mais correu lá nos últimos 90 dias) */
  legendOf?: { regionId: number; name: string; city: string; runs: number }[];
}
export interface ConquestLog {
  id: number;
  kind: 'base' | 'capture' | 'loop_capture' | 'steal';
  direction: 'gain' | 'loss';
  areaM2: number;
  createdAt: string;
  runId: string | null;
  byUsername: string;
  victimUsername: string | null;
}
export interface Friend {
  id: string;
  username: string;
  color: string;
  level: number;
  areaM2: number;
}

export interface Mission {
  id: string;
  period: 'day' | 'week';
  metric: 'distance_m' | 'runs' | 'captures' | 'steals' | 'area_m2';
  goal: number;
  xp: number;
  title: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  periodStart: string;
  endsAt: string;
}
export type ChallengeMetric = 'distance' | 'area' | 'conquests';
export interface Challenge {
  id: string;
  metric: ChallengeMetric;
  days: number;
  status: 'pending' | 'active' | 'declined' | 'cancelled' | 'finished';
  createdAt: string;
  startsAt: string | null;
  endsAt: string | null;
  role: 'challenger' | 'opponent';
  me: { userId: string; score: number };
  rival: { userId: string; username: string; color: string; score: number };
  winnerId: string | null;
  result: 'won' | 'lost' | 'draw' | null;
}
export interface Region {
  id: number;
  name: string;
  city: string;
  kind: string;
  areaM2: number;
  geom: Polygon | MultiPolygon;
  players: number;
  leader: { userId: string; username: string; color: string; areaM2: number; share: number } | null;
  myAreaM2: number;
  /** quem mais correu no bairro nos últimos 90 dias */
  legend?: { userId: string; username: string; color: string; runs: number } | null;
  /** bairro da semana: XP em dobro */
  hot?: boolean;
}
export interface RegionRanking {
  region: { id: number; name: string; city: string; kind: string; areaM2: number; hot?: boolean };
  legend?: { rank: number; userId: string; username: string; color: string; runs: number }[];
  period: 'now' | 'week' | 'month';
  rows: (RankingRow & { share: number })[];
}

export interface Milestone {
  id: string;
  km: number;
  xp: number;
  reached: boolean;
  claimed: boolean;
}
export interface Progress {
  streak: { days: number; ranToday: boolean; week: boolean[] };
  milestones: { weekStart: string; endsAt: string; distanceM: number; items: Milestone[] };
  hotRegions: { id: number; name: string; city: string; endsAt: string }[];
  newbieProtection: { active: boolean; until?: string; untilLevel?: number };
}

// ---------- endpoints ----------
export const api = {
  register: (username: string, email: string, password: string) =>
    req<{ token: string; user: User }>('POST', '/api/auth/register', { username, email, password }),
  login: (login: string, password: string) => req<{ token: string; user: User }>('POST', '/api/auth/login', { login, password }),
  logout: () => req<{ ok: true }>('POST', '/api/auth/logout'),
  me: () => req<User>('GET', '/api/me'),
  updateMe: (color: string) => req<User>('PATCH', '/api/me', { color }),
  updateLook: (look: Look) => req<User>('PATCH', '/api/me', { look }),
  palette: () => req<string[]>('GET', '/api/palette'),
  deleteMe: (password: string) => req<{ ok: boolean }>('DELETE', '/api/me', { password }),
  health: () => req<{ ok: boolean }>('GET', '/api/health'),

  territories: (bbox?: [number, number, number, number]) =>
    req<Territories>('GET', `/api/territories${bbox ? `?bbox=${bbox.join(',')}` : ''}`),
  live: () => req<LiveRunner[]>('GET', '/api/live'),

  startRun: () => req<Run>('POST', '/api/runs'),
  currentRun: () => req<Run | null>('GET', '/api/runs/current'),
  sendPoints: (id: string, points: GpsPoint[]) => req<PointsResponse>('POST', `/api/runs/${id}/points`, { points }),
  pauseRun: (id: string) => req<Run>('POST', `/api/runs/${id}/pause`),
  resumeRun: (id: string) => req<Run>('POST', `/api/runs/${id}/resume`),
  finishRun: (id: string) => req<RunSummary>('POST', `/api/runs/${id}/finish`),
  runs: () => req<Run[]>('GET', '/api/runs'),
  run: (id: string) => req<RunSummary>('GET', `/api/runs/${id}`),

  events: () => req<ConquestLog[]>('GET', '/api/events'),
  rankings: (by: 'area' | 'distance' | 'conquests', period: 'week' | 'month' | 'all', scope: 'all' | 'friends' = 'all') =>
    req<RankingRow[]>('GET', `/api/rankings?by=${by}&period=${period}&scope=${scope}`),
  profile: (id: string) => req<Profile>('GET', `/api/users/${id}`),

  missions: () => req<Mission[]>('GET', '/api/missions'),
  claimMission: (id: string) => req<{ xpEarned: number; level: number; missions: Mission[] }>('POST', `/api/missions/${id}/claim`),

  progress: () => req<Progress>('GET', '/api/progress'),
  claimMilestone: (id: string) => req<{ xpEarned: number; level: number; progress: Progress }>('POST', `/api/milestones/${id}/claim`),
  challenges: () => req<Challenge[]>('GET', '/api/challenges'),
  createChallenge: (opponentId: string, metric: ChallengeMetric, days: number) =>
    req<Challenge>('POST', '/api/challenges', { opponentId, metric, days }),
  challengeAction: (id: string, action: 'accept' | 'decline' | 'cancel') => req<Challenge>('POST', `/api/challenges/${id}/${action}`),

  regions: (bbox?: [number, number, number, number]) => req<Region[]>('GET', `/api/regions${bbox ? `?bbox=${bbox.join(',')}` : ''}`),
  regionRanking: (id: number, period: 'now' | 'week' | 'month') => req<RegionRanking>('GET', `/api/regions/${id}/ranking?period=${period}`),

  friends: () => req<Friend[]>('GET', '/api/friends'),
  addFriend: (username: string) => req<{ ok: true }>('POST', '/api/friends', { username }),
  removeFriend: (id: string) => req<{ ok: true }>('DELETE', `/api/friends/${id}`),
  searchUsers: (q: string) => req<{ id: string; username: string; color: string }[]>('GET', `/api/users?q=${encodeURIComponent(q)}`),
};
