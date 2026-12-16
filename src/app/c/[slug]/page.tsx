'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { CheckCircle2, AlertCircle, ThumbsUp, Send, Loader2 } from 'lucide-react';

const COMPLAINT_CATEGORIES = [
  'Food Quality / Taste',
  'Hygiene & Cleanliness',
  'Staff Behavior',
  'Delay / Slow Service',
  'Pricing / Overcharging',
  'Other',
];

const COMPLIMENT_CATEGORIES = [
  'Great Food / Taste',
  'Clean & Hygienic',
  'Helpful & Polite Staff',
  'Fast Service',
  'Value for Money',
  'Other',
];

function QRFeedbackContent() {
  const params = useParams<{ slug?: string }>();
  const slug = params?.slug ? String(params.slug) : '';

  const [location, setLocation] = useState<{ id: string; name: string; organization_id: string } | null>(null);
  const [loadingLoc, setLoadingLoc] = useState(true);
  const [type, setType] = useState<'complaint' | 'compliment'>('complaint');
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchLocation() {
      const supabase = createClient();
      if (!supabase || !slug) {
        setLoadingLoc(false);
        return;
      }

      const { data } = await supabase
        .from('locations')
        .select('id, name, organization_id')
        .eq('slug', slug)
        .eq('is_active', true)
        .single();

      setLocation(data);
      setLoadingLoc(false);
    }

    fetchLocation();
  }, [slug]);

  const handleTypeSwitch = (newType: 'complaint' | 'compliment') => {
    setType(newType);
    setCategory(newType === 'complaint' ? COMPLAINT_CATEGORIES[0] : COMPLIMENT_CATEGORIES[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !location || !description.trim()) return;

    const lastSubmit = localStorage.getItem('dineaudit_last_submit');
    if (lastSubmit && Date.now() - Number(lastSubmit) < 30000) {
      setError('Please wait 30 seconds before submitting again.');
      return;
    }

    setSubmitting(true);
    setError('');

    const { error: insertError } = await supabase.from('feedback').insert({
      organization_id: location.organization_id,
      location_id: location.id,
      type,
      category,
      description: description.trim(),
      submitter_name: name.trim() || null,
      submitter_contact: contact.trim() || null,
    });

    setSubmitting(false);

    if (insertError) {
      setError('Failed to submit. Please try again.');
      return;
    }

    localStorage.setItem('dineaudit_last_submit', String(Date.now()));
    setSubmitted(true);
  };

  if (loadingLoc) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!location) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
        <h1 className="text-xl font-bold text-slate-800">Invalid or Inactive QR Code</h1>
        <p className="text-sm text-slate-500 mt-1">Please scan an active QR code at the counter.</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 max-w-md w-full">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-900">Thank You!</h2>
          <p className="text-slate-600 mt-2 text-sm">
            Your {type} for <span className="font-semibold text-slate-800">{location.name}</span> has been sent directly to management.
          </p>
          <button
            onClick={() => {
              setSubmitted(false);
              setDescription('');
            }}
            className="mt-6 w-full py-2.5 px-4 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800"
          >
            Submit Another Response
          </button>
          <p className="mt-6 text-[11px] text-slate-400 tracking-wide uppercase">
            DineAudit • Powered by Quinlume
          </p>
        </div>
      </div>
    );
  }

  const categories = type === 'complaint' ? COMPLAINT_CATEGORIES : COMPLIMENT_CATEGORIES;

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4 flex flex-col items-center">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 text-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              DineAudit
            </span>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">
              Powered by Quinlume
            </span>
          </div>
          <h1 className="text-xl font-bold mt-1">{location.name}</h1>
          <p className="text-xs text-slate-300 mt-0.5">Share your feedback in 30 seconds</p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeSwitch('complaint')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                type === 'complaint'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlertCircle className="w-4 h-4" /> Complaint
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('compliment')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                type === 'compliment'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ThumbsUp className="w-4 h-4" /> Compliment
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Details *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                type === 'complaint'
                  ? 'Tell us what went wrong...'
                  : 'Tell us what you liked...'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Name (Optional)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Anonymous"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Phone/Email (Optional)
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="0300-XXXXXXX"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" /> Submit {type === 'complaint' ? 'Complaint' : 'Compliment'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function QRFeedbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <QRFeedbackContent />
    </Suspense>
  );
}