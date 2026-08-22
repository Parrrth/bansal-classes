import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { getAdminTenantId } from '@/lib/tenantHelper';

// Helper to safely extract strings and destroy empty strings
const safeStr = (val: any) => {
  if (typeof val === 'string' && val.trim() !== '') return val.trim();
  return null;
};

// Helper to extract a UUID even if it comes wrapped in an object by the frontend UI
const safeUuid = (val: any) => {
  if (typeof val === 'string' && val.length > 20) return val.trim();
  // Unwrap rogue React Hook Form objects
  if (typeof val === 'object' && val !== null) {
    if (val.value && typeof val.value === 'string') return val.value.trim();
    if (val.id && typeof val.id === 'string') return val.id.trim();
  }
  return null;
};

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const auth = await requireAdmin();
    const admin = (auth as any)?.admin || auth;

    if (!admin || (auth as any)?.error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tenantId = getAdminTenantId(admin) || admin.tenant_id;
    if (!tenantId) {
      return NextResponse.json({ error: 'Tenant context could not be resolved' }, { status: 400 });
    }

    const body = await req.json();

    // Safely map incoming UI form fields to strict Supabase schema columns
    const payload: Record<string, any> = {
      name: safeStr(body.name) || safeStr(body.full_name),
      student_code: safeStr(body.student_code),
      class_level: parseInt(body.class_level || body.class || '0', 10),
      admission_date: safeStr(body.admission_date) || new Date().toISOString().split('T')[0],
      is_login_enabled: body.is_login_enabled === true || body.create_login === true,
      must_change_password: body.must_change_password !== false,
      account_status: safeStr(body.account_status) || 'Active',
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
      tenant_id: safeUuid(tenantId)
    };

    // Strip out undefined/null keys to allow Supabase database defaults to execute natively
    Object.keys(payload).forEach(key => payload[key] == null && delete payload[key]);

    const { data, error: insertError } = await supabase
      .from('students')
      .insert(payload)
      .select()
      .single();

    if (insertError) throw insertError;

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    console.error("Student Creation Error:", err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}