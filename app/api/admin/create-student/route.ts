import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { getAdminTenantId } from '@/lib/tenantHelper';

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    
    // Verify admin session
    const auth = await requireAdmin();
    const admin = (auth as any)?.admin || auth;

    if (!admin || (auth as any)?.error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // Resolve tenant ID securely
    const tenantId = getAdminTenantId(admin) || admin.tenant_id;
    if (!tenantId) {
      return NextResponse.json({ error: 'Tenant context could not be resolved' }, { status: 400 });
    }

    // Insert student with explicit tenant_id scoping
    const { data, error: insertError } = await supabase
      .from('students')
      .insert({
        ...body,
        tenant_id: tenantId,
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}