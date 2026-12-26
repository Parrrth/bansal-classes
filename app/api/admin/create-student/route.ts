import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { appendAuditLog } from '@/lib/auditLog';
import { hasPermission, AdminRole } from '@/lib/rbac';
import { createServiceClient } from '@/lib/supabase/server';
import { getAdminTenantId } from '@/lib/tenantHelper';
import { createStudentLogin } from '@/lib/studentLogin';
import { dbId, validationMessage } from '@/lib/validation';
import { z } from 'zod';

// Pre-processor to safely extract UUIDs from React-Select objects or raw strings
const extractId = (val: unknown) => {
  if (typeof val === 'string' && val.trim() !== '') return val.trim();
  if (typeof val === 'object' && val !== null) {
    if ('value' in val && typeof (val as any).value === 'string') return (val as any).value.trim();
    if ('id' in val && typeof (val as any).id === 'string') return (val as any).id.trim();
  }
  return undefined;
};

// Strict, type-safe Zod schema for incoming payloads
const StudentPayloadSchema = z.object({
  name: z.string().trim().optional(),
  full_name: z.string().trim().optional(),
  student_code: z.string().trim().optional(),
  class_level: z.coerce.number().int().optional(),
  class: z.coerce.number().int().optional(),
  admission_date: z.string().trim().optional(),
  is_login_enabled: z.coerce.boolean().optional(),
  create_login: z.coerce.boolean().optional(),
  must_change_password: z.coerce.boolean().optional(),
  account_status: z.string().trim().optional(),
  email: z.string().trim().email("Invalid email format").or(z.literal('')).optional(),
  temp_password: z.string().trim().optional(),
  parent_phone: z.string().trim().optional(),
  login_email: z.string().trim().email("Invalid email format").or(z.literal('')).optional(),
  phone: z.string().trim().optional(),
  student_phone: z.string().trim().optional(),
  parent_phone_whatsapp: z.string().trim().optional(),
  parent_whatsapp: z.string().trim().optional(),
  gender: z.string().trim().optional(),
  address: z.string().trim().optional(),
  school_name: z.string().trim().optional(),
  stream: z.string().trim().optional(),
  batch_id: z.preprocess(extractId, dbId('Invalid Batch ID').optional()),
  dob: z.string().trim().optional(),
  tenant_id: z.preprocess(extractId, dbId('Invalid Tenant ID').optional()),
});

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

    const rawBody = await req.json();
    
    // 2. Validate payload using Zod
    const parsedResult = StudentPayloadSchema.safeParse(rawBody);
    if (!parsedResult.success) {
      return NextResponse.json({ error: validationMessage(parsedResult.error) }, { status: 400 });
    }
    
    const body = parsedResult.data;

    // 3. Resolve Tenant ID securely
    // Only a superadmin may choose the institute; everyone else gets their own
    const tenantId = await getAdminTenantId(admin, body.tenant_id);

    const loginAddress = body.login_email || body.email;
    if (body.create_login && (!loginAddress || (body.temp_password ?? '').length < 6)) {
      return NextResponse.json({ error: 'A login email and a password of at least 6 characters are required.' }, { status: 400 });
    }

    // 4. Construct mapped payload for the database
    const payload: Record<string, any> = {
      name: body.name || body.full_name || 'Unknown Student',
      student_code: body.student_code || `STU-${Date.now()}`,
      class_level: body.class_level || body.class || 1,
      admission_date: body.admission_date || new Date().toISOString().split('T')[0],
      is_login_enabled: body.create_login ? body.is_login_enabled ?? true : false,
      must_change_password: body.must_change_password ?? true,
      account_status: (body.account_status || 'ACTIVE').toUpperCase(),
      login_email: (body.login_email || body.email)?.toLowerCase() || null,
      email: body.email || body.login_email || null,
      phone: body.phone || body.student_phone || null,
      parent_phone_whatsapp: body.parent_phone_whatsapp || body.parent_whatsapp || body.parent_phone || null,
      gender: body.gender || null,
      address: body.address || null,
      school_name: body.school_name || null,
      stream: body.stream || null,
      batch_id: body.batch_id || null,
      dob: body.dob || null,
      tenant_id: tenantId 
    };

    // Strip out null values so Supabase default column constraints apply natively
    Object.keys(payload).forEach(key => payload[key] == null && delete payload[key]);

    // 5. Database Insert
    const { data, error: insertError } = await supabase
      .from('students')
      .insert(payload)
      .select()
      .single();

    if (insertError) {
      console.error("Supabase Insert Error:", insertError);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // 6. Immutable System Audit Trail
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

    // 7. Create and link the login in the same step, so Student Accounts shows it straight away
    let loginError: string | null = null;
    if (body.create_login) {
      ({ error: loginError } = await createStudentLogin(createServiceClient(), {
        studentId: data.id,
        tenantId,
        email: loginAddress!.toLowerCase(),
        password: body.temp_password!,
        mustChangePassword: body.must_change_password,
        loginEnabled: body.is_login_enabled,
      }));
    }

    return NextResponse.json({ success: true, data, loginError }, { status: 201 });
  } catch (err: any) {
    console.error("API Catch Error:", err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}