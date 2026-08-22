import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';

// Strongly typed extractors to prevent TypeScript compilation errors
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

// Robust UUID extractor (handles nested objects from modern UI components)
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
    const auth = await requireAdmin();
    const admin = (auth as any)?.admin || auth;

    if (!admin || (auth as any)?.error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // 1. Resolve Tenant ID securely
    let tenantId = safeUuid(body.tenant_id) || safeUuid(admin.tenant_id);

    // 2. Absolute Fallback: Superadmins testing without a bound tenant
    if (!tenantId) {
      const { data: fallbackTenant } = await supabase
        .from('tenant_settings')
        .select('id')
        .limit(1)
        .single();
      
      if (fallbackTenant?.id) {
        tenantId = fallbackTenant.id;
      } else {
        return NextResponse.json({ error: 'Tenant context could not be resolved. Please create an institute first.' }, { status: 400 });
      }
    }

    // 3. Construct strictly typed, schema-compliant payload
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
      tenant_id: tenantId // Guaranteed to satisfy the NOT NULL constraint
    };

    // 4. Clean payload of nulls so Supabase schema defaults trigger natively
    Object.keys(payload).forEach(key => payload[key] == null && delete payload[key]);

    // 5. Database Insert
    const { data, error: insertError } = await supabase
      .from('students')
      .insert(payload)
      .select()
      .single();

    if (insertError) {
      console.error("Supabase Insert Error:", insertError);
      return NextResponse.json({ error: insertError.message, details: insertError }, { status: 500 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    console.error("API Catch Error:", err);
    return NextResponse.json({ error: err.message || 'Server error', details: err }, { status: 500 });
  }
}