// src/app/api/admin/update-fee-installment/route.ts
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

    const id = String(body?.id || '').trim();
    const status =
      String(body?.status || '').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID';

    if (!id) {
      return NextResponse.json(
        { error: 'Installment id is required.' },
        { status: 400 }
      );
    }

    const paid_at = status === 'PAID' ? new Date().toISOString() : null;

    const updateResult = await supabaseAdmin
      .from('fee_installments')
      .update({
        status,
        paid_at,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateResult.error) {
      return NextResponse.json(
        { error: updateResult.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Fee installment updated successfully.',
    });
  } catch (error) {
    console.log(error);

    return NextResponse.json(
      { error: 'Unexpected server error while updating fee installment.' },
      { status: 500 }
    );
  }
}
