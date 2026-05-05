// src/app/api/admin/add-fee-installment/route.ts
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/client';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
  return authHeader.slice(7).trim();
}

async function requireAdminUser(request: Request) {
  const accessToken = getBearerToken(request);

  if (!accessToken) {
    return { ok: false, status: 401, error: 'Missing access token.' };
  }

  const userResult = await supabaseAdmin.auth.getUser(accessToken);

  if (userResult.error || !userResult.data.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session.' };
  }

  const role = String(userResult.data.user.app_metadata?.role || '').toLowerCase();

  if (role !== 'admin') {
    return { ok: false, status: 403, error: 'Forbidden. Admin access required.' };
  }

  return { ok: true, user: userResult.data.user };
}

export async function POST(request: Request) {
  try {
    const adminCheck = await requireAdminUser(request);

    if (!adminCheck.ok) {
      return NextResponse.json(
        { error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const body = await request.json();

    const student_id = String(body?.student_id || '').trim();
    const label = String(body?.label || '').trim();
    const due_date = String(body?.due_date || '').trim();
    const installment_no = Number(body?.installment_no);
    const amount = Number(body?.amount);
    const status =
      String(body?.status || '').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID';

    if (!student_id) {
      return NextResponse.json({ error: 'Student is required.' }, { status: 400 });
    }

    if (!label) {
      return NextResponse.json({ error: 'Label is required.' }, { status: 400 });
    }

    if (!due_date) {
      return NextResponse.json({ error: 'Due date is required.' }, { status: 400 });
    }

    if (Number.isNaN(installment_no) || installment_no <= 0) {
      return NextResponse.json(
        { error: 'Installment number must be a valid positive number.' },
        { status: 400 }
      );
    }

    if (Number.isNaN(amount) || amount < 0) {
      return NextResponse.json(
        { error: 'Amount must be a valid number.' },
        { status: 400 }
      );
    }

    const paid_at = status === 'PAID' ? new Date().toISOString() : null;

    const insertResult = await supabaseAdmin
      .from('fee_installments')
      .insert({
        student_id,
        installment_no,
        label,
        due_date,
        amount,
        status,
        paid_at,
      });

    if (insertResult.error) {
      return NextResponse.json(
        { error: insertResult.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Fee installment added successfully.',
    });
  } catch (error) {
    console.log(error);

    return NextResponse.json(
      { error: 'Unexpected server error while adding fee installment.' },
      { status: 500 }
    );
  }
}
