'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
  Lock,
  Search,
  ShieldCheck,
  ArrowRight,
  FileDown,
  Trophy,
  Image as ImageIcon,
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
  order_number?: string | null;
  photo_url?: string | null;
  submitter_name: string | null;
  submitter_contact: string | null;
  status: 'new' | 'under_review' | 'resolved' | 'closed';
  internal_notes: string;
  created_at: string;
  updated_at?: string;
  locations?: { name: string };
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'all';

const STAGES: { key: FeedbackItem['status']; label: string }[] = [
  { key: 'new', label: '1. New' },
  { key: 'under_review', label: '2. Under Review' },
  { key: 'resolved', label: '3. Resolved' },
  { key: 'closed', label: '4. Closed & Locked' },
];

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  daily: 'Daily Report (Today)',
  weekly: 'Weekly Report (Last 7 Days)',
  monthly: 'Monthly Report (This Month)',
  all: 'All-Time Report',
};

function formatDuration(minutes: number): string {
  if (!minutes || minutes < 1) return '< 1m';
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export default function DashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [orgName, setOrgName] = useState('Riz Services Plus');
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');
  const [searchQuery, setSearchQuery] = useState('');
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

  const handleStatusChange = async (
    item: FeedbackItem,
    nextStatus: FeedbackItem['status']
  ) => {
    if (item.status === 'closed') return;
    const supabase = createClient();
    if (!supabase) return;

    setSavingId(item.id);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('feedback')
      .update({ status: nextStatus, updated_at: now })
      .eq('id', item.id);

    setSavingId(null);
    if (!error) {
      setFeedbackList((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, status: nextStatus, updated_at: now } : row
        )
      );
    }
  };

  const handleSaveNote = async (item: FeedbackItem) => {
    if (item.status === 'closed') return;
    const supabase = createClient();
    if (!supabase) return;

    setSavingId(item.id);
    const noteText = notesDraft[item.id] ?? '';
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('feedback')
      .update({ internal_notes: noteText, updated_at: now })
      .eq('id', item.id);

    setSavingId(null);
    if (!error) {
      setFeedbackList((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, internal_notes: noteText, updated_at: now } : row
        )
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

  const handleExportPDF = () => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const reportItems = feedbackList.filter((item) => {
      const locMatch = selectedLocation === 'all' || item.location_id === selectedLocation;
      if (!locMatch) return false;

      const created = new Date(item.created_at);
      if (reportPeriod === 'daily') return created >= startOfToday;
      if (reportPeriod === 'weekly') return created >= sevenDaysAgo;
      if (reportPeriod === 'monthly') return created >= startOfMonth;
      return true;
    });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header Bar
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 28, 'F');
    doc.setTextColor(52, 211, 153);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text('DINEAUDIT  •  POWERED BY QUINLUME', 14, 10);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text(`${orgName} — ${PERIOD_LABELS[reportPeriod]}`, 14, 18);

    const activeLocName =
      selectedLocation === 'all'
        ? 'All Active Locations'
        : locations.find((l) => l.id === selectedLocation)?.name || 'Selected Location';

    doc.setTextColor(203, 213, 225);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Location: ${activeLocName}   |   Generated: ${now.toLocaleString()}`, 14, 24);

    // KPI Summary Row
    const total = reportItems.length;
    const complaints = reportItems.filter((i) => i.type === 'complaint').length;
    const compliments = reportItems.filter((i) => i.type === 'compliment').length;
    const open = reportItems.filter(
      (i) => i.type === 'complaint' && (i.status === 'new' || i.status === 'under_review')
    ).length;
    const resolved = reportItems.filter(
      (i) => i.status === 'resolved' || i.status === 'closed'
    ).length;

    autoTable(doc, {
      startY: 34,
      head: [
        ['Total Feedback', 'Complaints', 'Compliments', 'Open Action Needed', 'Resolved / Closed'],
      ],
      body: [[String(total), String(complaints), String(compliments), String(open), String(resolved)]],
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: 255,
        halign: 'center',
        fontSize: 8.5,
      },
      bodyStyles: {
        halign: 'center',
        fontStyle: 'bold',
        fontSize: 11,
        textColor: [15, 23, 42],
      },
      margin: { left: 14, right: 14 },
    });

    // Branch-Wise Breakdown
    const branchMap = new Map<
      string,
      { total: number; complaints: number; compliments: number; open: number; resolved: number }
    >();
    reportItems.forEach((item) => {
      const name = item.locations?.name || 'Unknown';
      const entry = branchMap.get(name) || {
        total: 0,
        complaints: 0,
        compliments: 0,
        open: 0,
        resolved: 0,
      };
      entry.total += 1;
      if (item.type === 'complaint') {
        entry.complaints += 1;
        if (item.status === 'new' || item.status === 'under_review') entry.open += 1;
      } else {
        entry.compliments += 1;
      }
      if (item.status === 'resolved' || item.status === 'closed') entry.resolved += 1;
      branchMap.set(name, entry);
    });

    const branchRows =
      branchMap.size > 0
        ? Array.from(branchMap.entries()).map(([name, s]) => [
            name,
            String(s.total),
            String(s.complaints),
            String(s.compliments),
            String(s.open),
            String(s.resolved),
          ])
        : [['No entries in this period', '0', '0', '0', '0', '0']];

    const afterKpiY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 54;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Location Breakdown', 14, afterKpiY + 9);

    autoTable(doc, {
      startY: afterKpiY + 12,
      head: [['Location', 'Total', 'Complaints', 'Compliments', 'Open', 'Resolved/Closed']],
      body: branchRows,
      theme: 'striped',
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        1: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    // Detailed Feedback Table
    const afterBranchY =
      (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 90;

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Detailed Feedback Log', 14, afterBranchY + 9);

    const detailRows =
      reportItems.length > 0
        ? reportItems.map((item) => [
            new Date(item.created_at).toLocaleDateString() +
              '\n' +
              new Date(item.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            item.locations?.name || '-',
            item.type.toUpperCase(),
            item.category + (item.order_number ? `\nOrder: ${item.order_number}` : ''),
            item.description,
            item.status.replace('_', ' ').toUpperCase(),
            item.internal_notes || '-',
          ])
        : [['-', '-', '-', '-', 'No feedback submitted for this period.', '-', '-']];

    autoTable(doc, {
      startY: afterBranchY + 12,
      head: [['Date', 'Location', 'Type', 'Category', 'Details', 'Status', 'Action Note']],
      body: detailRows,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7.2, textColor: [30, 41, 59], cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 19 },
        1: { cellWidth: 26 },
        2: { cellWidth: 18 },
        3: { cellWidth: 22 },
        4: { cellWidth: 46 },
        5: { cellWidth: 20 },
        6: { cellWidth: 31 },
      },
      margin: { left: 14, right: 14 },
    });

    // Footer Page Numbers
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `DineAudit Operations Report  •  Page ${i} of ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 8,
        { align: 'center' }
      );
    }

    const dateTag = now.toISOString().slice(0, 10);
    doc.save(`DineAudit-${reportPeriod}-report-${dateTag}.pdf`);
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
    const statusMatch = selectedStatus === 'all' || item.status === selectedStatus;
    const q = searchQuery.trim().toLowerCase();
    const searchMatch =
      !q ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.order_number || '').toLowerCase().includes(q) ||
      (item.submitter_name || '').toLowerCase().includes(q) ||
      (item.submitter_contact || '').toLowerCase().includes(q) ||
      (item.locations?.name || '').toLowerCase().includes(q);
    return locMatch && typeMatch && statusMatch && searchMatch;
  });

  const totalComplaints = feedbackList.filter((i) => i.type === 'complaint').length;
  const totalCompliments = feedbackList.filter((i) => i.type === 'compliment').length;
  const openComplaints = feedbackList.filter(
    (i) => i.type === 'complaint' && (i.status === 'new' || i.status === 'under_review')
  ).length;
  const resolvedCount = feedbackList.filter(
    (i) => i.status === 'resolved' || i.status === 'closed'
  ).length;

  // Branch Performance Score Calculation
  const branchScores = locations
    .map((loc) => {
      const locComplaints = feedbackList.filter(
        (i) => i.location_id === loc.id && i.type === 'complaint'
      );
      const locCompliments = feedbackList.filter(
        (i) => i.location_id === loc.id && i.type === 'compliment'
      ).length;
      const resolvedComplaints = locComplaints.filter(
        (i) => i.status === 'resolved' || i.status === 'closed'
      );
      const resolveRate =
        locComplaints.length > 0
          ? Math.round((resolvedComplaints.length / locComplaints.length) * 100)
          : 100;

      let totalMins = 0;
      let timedCount = 0;
      resolvedComplaints.forEach((c) => {
        if (c.updated_at) {
          const diffMs =
            new Date(c.updated_at).getTime() - new Date(c.created_at).getTime();
          if (diffMs > 0) {
            totalMins += diffMs / 60000;
            timedCount += 1;
          }
        }
      });

      const avgMins = timedCount > 0 ? totalMins / timedCount : null;

      return {
        id: loc.id,
        name: loc.name,
        complaints: locComplaints.length,
        compliments: locCompliments,
        resolved: resolvedComplaints.length,
        resolveRate,
        avgTime: avgMins !== null ? formatDuration(avgMins) : '-',
      };
    })
    .sort((a, b) => b.resolveRate - a.resolveRate || b.compliments - a.compliments);

  const getStageIndex = (status: FeedbackItem['status']) =>
    STAGES.findIndex((s) => s.key === status);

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

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center bg-slate-800 rounded-xl p-1 border border-slate-700">
            <select
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value as ReportPeriod)}
              className="bg-transparent text-white text-xs font-semibold px-2 py-1 focus:outline-none cursor-pointer"
            >
              <option value="daily" className="text-slate-900">
                Daily
              </option>
              <option value="weekly" className="text-slate-900">
                Weekly
              </option>
              <option value="monthly" className="text-slate-900">
                Monthly
              </option>
              <option value="all" className="text-slate-900">
                All Time
              </option>
            </select>
            <button
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition"
            >
              <FileDown className="w-3.5 h-3.5" /> Export PDF
            </button>
          </div>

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
            <p className="text-2xl font-bold text-amber-600 mt-2">{openComplaints}</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Resolved / Closed</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 mt-2">{resolvedCount}</p>
          </div>
        </div>

        {/* Branch Performance Score */}
        {branchScores.length > 0 && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h2 className="text-sm font-bold text-slate-900">
                Branch Performance Score
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="py-2 pr-4 font-semibold">Location</th>
                    <th className="py-2 px-3 font-semibold text-center">Compliments</th>
                    <th className="py-2 px-3 font-semibold text-center">Complaints</th>
                    <th className="py-2 px-3 font-semibold text-center">Resolved</th>
                    <th className="py-2 px-3 font-semibold text-center">Resolve %</th>
                    <th className="py-2 pl-3 font-semibold text-right">Avg Time</th>
                  </tr>
                </thead>
                <tbody>
                  {branchScores.map((b) => (
                    <tr
                      key={b.id}
                      className="border-b border-slate-50 last:border-0 text-slate-700"
                    >
                      <td className="py-2 pr-4 font-semibold text-slate-900">{b.name}</td>
                      <td className="py-2 px-3 text-center text-emerald-700 font-medium">
                        {b.compliments}
                      </td>
                      <td className="py-2 px-3 text-center text-red-600 font-medium">
                        {b.complaints}
                      </td>
                      <td className="py-2 px-3 text-center">{b.resolved}</td>
                      <td className="py-2 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold ${
                            b.resolveRate >= 80
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.resolveRate >= 50
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {b.resolveRate}%
                        </span>
                      </td>
                      <td className="py-2 pl-3 text-right font-medium text-slate-600">
                        {b.avgTime}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
            {[
              { id: 'all', label: `All (${feedbackList.length})` },
              {
                id: 'new',
                label: `New (${feedbackList.filter((i) => i.status === 'new').length})`,
              },
              {
                id: 'under_review',
                label: `Under Review (${
                  feedbackList.filter((i) => i.status === 'under_review').length
                })`,
              },
              {
                id: 'resolved',
                label: `Resolved (${feedbackList.filter((i) => i.status === 'resolved').length})`,
              },
              {
                id: 'closed',
                label: `Closed & Locked (${
                  feedbackList.filter((i) => i.status === 'closed').length
                })`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  selectedStatus === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                Location ({locations.length} Active)
              </label>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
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
                Response Type
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
              >
                <option value="all">All Responses</option>
                <option value="complaint">Complaints Only</option>
                <option value="compliment">Compliments Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, phone, order #, issue..."
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {filtered.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 text-sm">
              No feedback items match your current filter.
            </div>
          ) : (
            filtered.map((item) => {
              const isLocked = item.status === 'closed';
              const isResolved = item.status === 'resolved' || item.status === 'closed';
              const currentStageIdx = getStageIndex(item.status);

              return (
                <div
                  key={item.id}
                  className={`bg-white p-5 rounded-2xl border space-y-4 ${
                    isLocked ? 'border-slate-300 bg-slate-50/60' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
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
                      {item.order_number && (
                        <span className="text-xs px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold">
                          Order: {item.order_number}
                        </span>
                      )}

                      {isResolved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {isLocked ? 'Resolved & Locked' : 'Resolved'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                          <Clock className="w-3.5 h-3.5" /> Unresolved
                        </span>
                      )}
                    </div>

                    <span className="text-xs text-slate-400">
                      Submitted: {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>

                  {/* 4-Stage Visual Progress Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STAGES.map((stage, idx) => {
                      const active = idx <= currentStageIdx;
                      const current = idx === currentStageIdx;
                      return (
                        <div
                          key={stage.key}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-between border ${
                            current
                              ? 'bg-slate-900 text-white border-slate-900'
                              : active
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          <span>{stage.label}</span>
                          {stage.key === 'closed' && <Lock className="w-3 h-3" />}
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-sm text-slate-800 leading-relaxed">{item.description}</p>

                  {item.photo_url && (
                    <a
                      href={item.photo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition"
                    >
                      <img
                        src={item.photo_url}
                        alt="Complaint proof"
                        className="w-16 h-16 object-cover rounded-lg border border-slate-200"
                      />
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 pr-2">
                        <ImageIcon className="w-3.5 h-3.5" /> View Proof Photo
                      </span>
                    </a>
                  )}

                  <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-4">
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

                    {isResolved && item.updated_at && (
                      <span className="text-emerald-700 font-medium">
                        Resolved at: {new Date(item.updated_at).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {/* Stage Action Buttons (Disabled when Closed) */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {isLocked ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-200/70 px-3 py-1.5 rounded-xl">
                        <Lock className="w-3.5 h-3.5 text-slate-700" />
                        Audit Closed — Editing is permanently locked for this record.
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === 'new' && (
                          <button
                            onClick={() => handleStatusChange(item, 'under_review')}
                            disabled={savingId === item.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-xl transition"
                          >
                            Start Review <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {(item.status === 'new' || item.status === 'under_review') && (
                          <button
                            onClick={() => handleStatusChange(item, 'resolved')}
                            disabled={savingId === item.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                          </button>
                        )}

                        {item.status === 'resolved' && (
                          <button
                            onClick={() => handleStatusChange(item, 'closed')}
                            disabled={savingId === item.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition"
                          >
                            <Lock className="w-3.5 h-3.5" /> Close & Lock Record
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Management Notes */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      disabled={isLocked}
                      value={notesDraft[item.id] ?? ''}
                      onChange={(e) =>
                        setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder={
                        isLocked
                          ? 'No management notes recorded.'
                          : 'Add action taken / resolution note...'
                      }
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    {!isLocked && (
                      <button
                        onClick={() => handleSaveNote(item)}
                        disabled={savingId === item.id}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Note
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}