'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeCanvas } from 'qrcode.react';
import { createClient } from '@/lib/supabase/client';
import { ArrowLeft, Printer, Loader2 } from 'lucide-react';

interface LocationItem {
  id: string;
  name: string;
  slug: string;
}

export default function QRCodesPage() {
  const supabase = createClient();
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState('http://localhost:3000');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }

    async function loadLocations() {
      if (!supabase) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from('locations')
        .select('id, name, slug')
        .eq('is_active', true)
        .order('name');

      setLocations(data || []);
      setLoading(false);
    }

    loadLocations();
  }, [supabase]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-slate-900" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition"
          >
            <Printer className="w-4 h-4" /> Print All QR Cards
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {locations.map((loc) => {
            const url = `${origin}/c/${loc.slug}`;
            return (
              <div
                key={loc.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col items-center text-center"
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">
                  DineAudit • Quinlume
                </span>
                <h2 className="text-base font-bold text-slate-900 mt-1">{loc.name}</h2>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-4">
                  Scan to share Complaint or Compliment
                </p>

                <div className="p-3 bg-white border border-slate-100 rounded-xl">
                  <QRCodeCanvas value={url} size={156} />
                </div>

                <p className="text-[10px] text-slate-400 mt-3 break-all">{url}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}