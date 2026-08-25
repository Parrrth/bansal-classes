import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { appendAuditLog } from '@/lib/auditLog';
import { hasPermission, AdminRole } from '@/lib/rbac';

const safeStr = (val: any, fallback: string | null = null): string | null => {
  if (typeof val === 'string' && val.trim() !== '') return val.trim();
  return fallback;
};

const safeInt = (val: any, fallback: number = 0): number => {
  const parsed = parseInt(val as string, 10);
  return isNaN(parsed) ? fallback : parsed;
};

const safeBool = (val: any, fallback: boolean = false): boolean => {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === 1) return true;
  if (val === 'false' || val === 0) return false;
  return fallback;
};

const safeUuid = (val: any): string | null => {
  if (typeof val === 'string' && val.length > 20) return val.trim();
  if (typeof val === 'object' && val !== null) {
    if (val.value && typeof val.value === 'string') return val.value.trim();
    if (val.id && typeof val.id === 'string') return val.id.trim();
  }
  return null;
};

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { admin, error: authError } = await requireAdmin(req as any);

    if (authError || !admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Strict RBAC Enforcement
    const isAllowed = hasPermission(admin.role as AdminRole, 'can_manage_students', admin.permissions || {});
    if (!isAllowed) {
      return NextResponse.json({ error: 'Forbidden: Insufficient permissions to create students.' }, { status: 403 });
    }

    const body = await req.json();

    // 2. Resolve Tenant ID securely
    let tenantId = safeUuid(body.tenant_id) || safeUuid(admin.tenant_id);

    if (!tenantId) {
      const { data: fallbackTenant } = await supabase
        .from('tenant_settings')
        .select('id')
        .limit(1)
        .single();
      
      if (fallbackTenant?.id) {
        tenantId = fallbackTenant.id;
      } else {
        return NextResponse.json({ error: 'Tenant context could not be resolved.' }, { status: 400 });
      }
    }

    const payload: Record<string, any> = {
      name: safeStr(body.name) || safeStr(body.full_name) || 'Unknown Student',
      student_code: safeStr(body.student_code) || `STU-${Date.now()}`,
      class_level: safeInt(body.class_level || body.class, 1),
      admission_date: safeStr(body.admission_date, new Date().toISOString().split('T')[0]),
      is_login_enabled: safeBool(body.is_login_enabled ?? body.create_login, false),
      must_change_password: safeBool(body.must_change_password, true),
      account_status: safeStr(body.account_status, 'Active'),
      login_email: safeStr(body.email) || safeStr(body.login_email),
      email: safeStr(body.email) || safeStr(body.login_email),
      phone: safeStr(body.phone) || safeStr(body.student_phone),
      parent_phone_whatsapp: safeStr(body.parent_phone_whatsapp) || safeStr(body.parent_whatsapp),
      gender: safeStr(body.gender),
      address: safeStr(body.address),
      school_name: safeStr(body.school_name),
      stream: safeStr(body.stream),
      batch_id: safeUuid(body.batch_id),
      dob: safeStr(body.dob),
      tenant_id: tenantId 
    };

    Object.keys(payload).forEach(key => payload[key] == null && delete payload[key]);

    const { data, error: insertError } = await supabase
      .from('students')
      .insert(payload)
      .select()
      .single();

    if (insertError) {
      console.error("Supabase Insert Error:", insertError);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // 3. Immutable System Audit Trail
    await appendAuditLog({
      tenant_id: tenantId,
      actor_admin_id: admin.id,
      action_type: 'student_created',
      target_type: 'student',
      target_id: data.id,
      target_label: data.name,
      metadata: { student_code: data.student_code, batch_id: data.batch_id },
      ip_address: req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? undefined,
      user_agent: req.headers.get('user-agent') ?? undefined,
    });

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    console.error("API Catch Error:", err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}