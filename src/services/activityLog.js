import { insertActivityLogToSupabase, fetchActivityLogsFromSupabase } from './supabaseClient';

const ACTIVITY_LOG_KEY = 'trendy_activity_monitor_log_v1';
const MAX_ENTRIES = 150;

function safeRead() {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeWrite(entries) {
  try {
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // ignore storage quota issues
  }
}

/**
 * Records an individual user/seller activity or issue event for monitoring and support.
 * Never stores secrets, passwords, tokens, or payment card numbers.
 */
export function logActivity({
  actorEmail = '',
  actorName = '',
  actorPhone = '',
  actorRole = '',
  eventType = 'activity',
  severity = 'info', // 'info' | 'success' | 'warning' | 'error'
  summary = '',
  detail = '',
  orderId = '',
} = {}) {
  const entry = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    actorEmail: String(actorEmail || '').trim().toLowerCase(),
    actorName: String(actorName || '').trim().slice(0, 60),
    actorPhone: String(actorPhone || '').trim().slice(0, 32),
    actorRole: String(actorRole || '').trim().slice(0, 32),
    eventType: String(eventType || 'activity').trim().slice(0, 48),
    severity: ['info', 'success', 'warning', 'error'].includes(severity) ? severity : 'info',
    summary: String(summary || '').trim().slice(0, 180),
    detail: String(detail || '').trim().slice(0, 260),
    orderId: String(orderId || '').trim().slice(0, 40),
  };
  const existing = safeRead();
  const latest = existing[0];
  if (
    latest &&
    latest.actorEmail === entry.actorEmail &&
    latest.eventType === entry.eventType &&
    latest.summary === entry.summary &&
    Math.abs(Date.now() - new Date(latest.timestamp).getTime()) < 5000
  ) {
    return latest;
  }
  const next = [entry, ...existing].slice(0, MAX_ENTRIES);
  safeWrite(next);
  try {
    window.dispatchEvent(new CustomEvent('trendy-activity-log-updated', { detail: entry }));
  } catch {
    // ignore
  }
  // Best-effort cloud sync to Supabase `activity_logs` (write-only for non-admins)
  insertActivityLogToSupabase(entry).catch(() => {});
  return entry;
}

export async function loadMergedActivityLogs() {
  const local = safeRead();
  const cloud = await fetchActivityLogsFromSupabase(120);
  if (!cloud.length) return local;
  const seen = new Set(cloud.map((e) => e.id));
  const merged = [...cloud, ...local.filter((e) => !seen.has(e.id))];
  merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return merged.slice(0, MAX_ENTRIES);
}

export function getActivityLogs() {
  return safeRead();
}

export function clearActivityLogs() {
  safeWrite([]);
  try {
    window.dispatchEvent(new CustomEvent('trendy-activity-log-updated'));
  } catch {
    // ignore
  }
}

export function isIssueEntry(entry) {
  return entry?.severity === 'error' || entry?.severity === 'warning';
}
