'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  QrCode,
  LogOut,
  AlertCircle,
  ThumbsUp,
  CheckCircle2,
  Clock,
  Loader2,
  Save,
} from 'lucide-react';

interface LocationItem {
  id: string;
  name: string;
  slug: string;
}

interface FeedbackItem {
  id: string;
  location_id: string;
  type: 'complaint' | 'compliment';
  category: string;
  description: string;
  submitter_name: string | null;
  submitter_contact: string | null;
  status: 'new' | 'under_review' | 'resolved' | 'closed';
  internal_notes: string;
  created_at: string;
  locations?: { name: string };
}

export default function DashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [orgName, setOrgName] = useState('Riz Services Plus');
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();
      if (!supabase) {
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id, organizations(name)')
        .eq('id', user.id)
        .single();

      if (profile?.organizations && !Array.isArray(profile.organizations)) {
        setOrgName((profile.organizations as { name: string }).name);
      }

      const { data: locs } = await supabase
        .from('locations')
        .select('id, name, slug')
        .eq('is_active', true)
        .order('name');

      setLocations(locs || []);

      const { data: fb } = await supabase
        .from('feedback')
        .select('*, locations(name)')
        .order('created_at', { ascending: false });

      const items = (fb as FeedbackItem[]) || [];
      setFeedbackList(items);

      const initialNotes: Record<string, string> = {};
      items.forEach((item) => {
        initialNotes[item.id] = item.internal_notes || '';
      });
      setNotesDraft(initialNotes);
      setLoading(false);
    }

    loadData();
  }, [router]);

  const handleStatusChange = async (id: string, nextStatus: FeedbackItem['status']) => {
    const supabase = createClient();
    if (!supabase) return;
    setSavingId(id);
    const { error } = await supabase
      .from('feedback')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id);

    setSavingId(null);
    if (!error) {
      setFeedbackList((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
      );
    }
  };

  const handleSaveNote = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    setSavingId(id);
    const noteText = notesDraft[id] ?? '';
    const { error } = await supabase
      .from('feedback')
      .update({ internal_notes: noteText, updated_at: new Date().toISOString() })
      .eq('id', id);

    setSavingId(null);
    if (!error) {
      setFeedbackList((prev) =>
        prev.map((item) => (item.id === id ? { ...item, internal_notes: noteText } : item))
      );
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-slate-900" />
      </div>
    );
  }

  const filtered = feedbackList.filter((item) => {
    const locMatch = selectedLocation === 'all' || item.location_id === selectedLocation;
    const typeMatch = selectedType === 'all' || item.type === selectedType;
    return locMatch && typeMatch;
  });

  const totalComplaints = feedbackList.filter((i) => i.type === 'complaint').length;
  const totalCompliments = feedbackList.filter((i) => i.type === 'compliment').length;
  const openComplaints = feedbackList.filter(
    (i) => i.type === 'complaint' && (i.status === 'new' || i.status === 'under_review')
  ).length;
  const resolvedCount = feedbackList.filter(
    (i) => i.status === 'resolved' || i.status === 'closed'
  ).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              DineAudit
            </span>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">
              • Powered by Quinlume
            </span>
          </div>
          <h1 className="text-lg font-bold mt-0.5">{orgName} — Operations Dashboard</h1>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/qr-codes"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl transition"
          >
            <QrCode className="w-4 h-4" /> Print 8 QR Codes
          </Link>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl transition"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Complaints</span>
              <AlertCircle className="w-4 h-4 text-red-500" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{totalComplaints}</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Compliments</span>
              <ThumbsUp className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{totalCompliments}</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Open Action Needed</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{openComplaints}</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Resolved / Closed</span>
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{resolvedCount}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
              Location ({locations.length} Active)
            </label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
              Type
            </label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
            >
              <option value="all">All Responses</option>
              <option value="complaint">Complaints Only</option>
              <option value="compliment">Compliments Only</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {filtered.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
              No feedback items match your current filter.
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                        item.type === 'complaint'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {item.locations?.name || 'Location'}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                      {item.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                    <select
                      value={item.status}
                      disabled={savingId === item.id}
                      onChange={(e) =>
                        handleStatusChange(item.id, e.target.value as FeedbackItem['status'])
                      }
                      className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50"
                    >
                      <option value="new">New</option>
                      <option value="under_review">Under Review</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">{item.description}</p>

                <div className="text-xs text-slate-500 flex flex-wrap gap-4">
                  <span>
                    Submitted by:{' '}
                    <strong className="text-slate-700">
                      {item.submitter_name || 'Anonymous'}
                    </strong>
                  </span>
                  {item.submitter_contact && (
                    <span>
                      Contact:{' '}
                      <strong className="text-slate-700">{item.submitter_contact}</strong>
                    </span>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={notesDraft[item.id] ?? ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Add internal management note (only visible to staff/owner)..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <button
                    onClick={() => handleSaveNote(item.id)}
                    disabled={savingId === item.id}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Note
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}