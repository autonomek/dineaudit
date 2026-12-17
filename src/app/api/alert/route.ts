import { NextResponse } from 'next/server';
import { Resend } from 'resend';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const alertEmail = process.env.ALERT_EMAIL;

    if (!apiKey || !alertEmail) {
      return NextResponse.json({ ok: false, error: 'Missing env vars' }, { status: 200 });
    }

    const body = await req.json();
    const {
      locationName,
      category,
      description,
      orderNumber,
      submitterName,
      submitterContact,
      photoUrl,
    } = body;

    const resend = new Resend(apiKey);

    await resend.emails.send({
      from: 'DineAudit Alerts <onboarding@resend.dev>',
      to: alertEmail,
      subject: `New Complaint: ${locationName} — ${category}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 16px; color: #0f172a;">
          <h2 style="margin: 0 0 8px; color: #dc2626;">New Complaint Alert</h2>
          <p><strong>Location:</strong> ${locationName || '-'}</p>
          <p><strong>Category:</strong> ${category || '-'}</p>
          <p><strong>Order #:</strong> ${orderNumber || 'Not provided'}</p>
          <p><strong>Details:</strong> ${description || '-'}</p>
          <p><strong>Customer:</strong> ${submitterName || 'Anonymous'} (${submitterContact || 'No contact'})</p>
          ${photoUrl ? `<p><strong>Proof Photo:</strong> <a href="${photoUrl}">View Image</a></p>` : ''}
        </div>
      `,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}