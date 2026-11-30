'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/upload-client';
import type { Trip } from '@/lib/trips-model';

const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Her trips, and a small form to start a new one. A friend sees the trips shared with them. */
export default function TripsHome({ initial, base, canCreate }: { initial: Trip[]; base: string; canCreate: boolean }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ title: '', startDate: today, endDate: today, budget: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const t = await api<Trip>('/api/trips', 'POST', { ...form, budget: Number(form.budget) || 0 });
      router.push(`${base}/${t.id}`);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="tp-home">
      {canCreate && (
        <form className="tp-new" onSubmit={create}>
          <h2 className="cn-h2">Plan a new trip</h2>
          <input className="h-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={80} placeholder="e.g. Lake Como with Ananya" aria-label="Trip name" required />
          <div className="tp-dates">
            <label>
              <span>From</span>
              <input className="h-input" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: e.target.value > form.endDate ? e.target.value : form.endDate })} />
            </label>
            <label>
              <span>To</span>
              <input className="h-input" type="date" value={form.endDate} min={form.startDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </label>
            <label>
              <span>Budget €</span>
              <input className="h-input" inputMode="decimal" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="optional" />
            </label>
          </div>
          {err && <p className="h-err">{err}</p>}
          <button className="cn-btn primary" disabled={busy || !form.title.trim()}>
            {busy ? 'Creating…' : 'Start planning'}
          </button>
        </form>
      )}
      {initial.length === 0 ? (
        <p className="tp-note">{canCreate ? 'No trips yet. Start one above, then add places from your Milano guide or search for new ones.' : 'Nothing has been shared with you yet.'}</p>
      ) : (
        <ul className="tp-list">
          {initial.map((t) => (
            <li key={t.id}>
              <Link href={`${base}/${t.id}`} className="tp-card">
                <b>{t.title}</b>
                <small>
                  {fmt(t.startDate)}
                  {t.endDate !== t.startDate ? ` – ${fmt(t.endDate)}` : ''}
                  {t.sharedWith.length ? ` · shared with ${t.sharedWith.length}` : ''}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
