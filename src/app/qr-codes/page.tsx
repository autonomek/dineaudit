'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeCanvas } from 'qrcode.react';
import { createClient } from '@/lib/supabase/client';
import {
  ArrowLeft,
  Printer,
  Loader2,
  MessageSquareWarning,
  Star,
  ThumbsUp,
  Utensils,
} from 'lucide-react';

interface LocationItem {
  id: string;
  name: string;
  slug: string;
}

const HEARTEES_SLUGS = ['afic-nihd-cafe', 'afic-opd-basement'];

export default function QRCodesPage() {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState('https://dineaudit.quinlume.com');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }

    async function loadLocations() {
      const supabase = createClient();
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
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <Loader2 className="w-8 h-8 animate-spin text-[#E6C79C]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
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
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141312] hover:bg-black text-[#E6C79C] border border-[#C59B63] text-sm font-semibold rounded-xl transition shadow-sm"
          >
            <Printer className="w-4 h-4" /> Print Luxury QR Plaques
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-6 print:gap-4">
          {locations.map((loc) => {
            const url = `${origin}/c/${loc.slug}`;
            const isHeartees = HEARTEES_SLUGS.includes(loc.slug);
            const brandTitle = isHeartees ? 'Heartees Fast Food' : 'Riz Services Plus';
            const displayLocation =
              loc.slug === 'afic-nihd-cafe' ? 'AFIC Main' : loc.name;

            return (
              <div
                key={loc.id}
                className="relative rounded-3xl overflow-hidden bg-[#141312] text-[#F5EFE6] border-2 border-[#C59B63] shadow-lg print:shadow-none break-inside-avoid flex flex-col justify-between"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                {/* Top Gold Curve Accent */}
                <div className="h-3 w-full bg-gradient-to-r from-[#E6C79C] via-[#C59B63] to-[#E6C79C]" />

                {/* Top Branding: Brand Name + Location Name */}
                <div className="px-6 pt-5 pb-3 text-center">
                  <div className="inline-flex items-center justify-center gap-2 text-[#D4A86A]">
                    <Utensils className="w-4 h-4" />
                    <span className="text-base font-serif font-bold tracking-wide text-[#F5E6D3]">
                      {brandTitle}
                    </span>
                  </div>

                  {/* Location Pill */}
                  <div className="mt-2">
                    <span className="inline-block px-4 py-1 rounded-full bg-[#24211E] border border-[#C59B63]/60 text-sm font-bold text-[#E6C79C] tracking-wide">
                      {displayLocation}
                    </span>
                  </div>

                  <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#D6C7B2] mt-3">
                    YOUR FEEDBACK MATTERS
                  </p>
                </div>

                {/* Center QR Code Box */}
                <div className="px-6 py-2 flex flex-col items-center">
                  <div className="p-3.5 rounded-2xl bg-[#F7EFE2] border-[3px] border-[#C59B63] shadow-inner">
                    <QRCodeCanvas
                      value={url}
                      size={168}
                      level="H"
                      bgColor="#F7EFE2"
                      fgColor="#141312"
                    />
                  </div>
                </div>

                {/* 3 Icon Pillars */}
                <div className="px-5 pt-3 pb-4 grid grid-cols-3 divide-x divide-[#C59B63]/30 text-center">
                  <div className="flex flex-col items-center px-1">
                    <MessageSquareWarning className="w-4 h-4 text-[#E6C79C] mb-1" />
                    <span className="text-[10px] font-semibold leading-tight text-[#EFE6D8]">
                      Share
                      <br />
                      Complaint
                    </span>
                  </div>

                  <div className="flex flex-col items-center px-1">
                    <Star className="w-4 h-4 text-[#E6C79C] mb-1" />
                    <span className="text-[10px] font-semibold leading-tight text-[#EFE6D8]">
                      Give
                      <br />
                      Feedback
                    </span>
                  </div>

                  <div className="flex flex-col items-center px-1">
                    <ThumbsUp className="w-4 h-4 text-[#E6C79C] mb-1" />
                    <span className="text-[10px] font-semibold leading-tight text-[#EFE6D8]">
                      Rate
                      <br />
                      Our Service
                    </span>
                  </div>
                </div>

                {/* Bottom Champagne Gold Footer */}
                <div className="bg-gradient-to-r from-[#DFBE93] via-[#EBD2B0] to-[#DFBE93] text-[#141312] px-5 py-3.5 text-center border-t-2 border-[#C59B63]">
                  <p className="text-sm font-extrabold tracking-tight">Scan the QR Code</p>
                  <p className="text-[11px] font-medium text-[#2E2924]">
                    Help us serve you better
                  </p>

                  <div className="mt-2 pt-1.5 border-t border-[#141312]/15 flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#141312]">
                    <span>DineAudit</span>
                    <span>•</span>
                    <span>Powered by Quinlume</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}