import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';
import { appendAuditLog } from '@/lib/auditLog';
import { hasPermission, AdminRole } from '@/lib/rbac';
import { createServiceClient } from '@/lib/supabase/server';
import { getAdminTenantId } from '@/lib/tenantHelper';
import { createAuthUser, emailLoginDetails, temporaryPassword, TEMP_PASSWORD_FLAGS } from '@/lib/studentLogin';
import { dbId, loginEmail, validationMessage } from '@/lib/validation';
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
  // No made-up values: a missing name, code, class or email is an error, never filled in
  name: z.string('Student name is required.').trim().min(1, 'Student name is required.'),
  student_code: z.string('Student code is required.').trim().min(1, 'Student code is required.'),
  class_level: z.coerce.number('Class is required.').int().min(1, 'Class is required.'),
  admission_date: z.string().trim().optional(),
  parent_phone: z.string().trim().optional(),
  login_email: loginEmail("Enter the student's email address."),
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

    const service = createServiceClient();
    const { data: sameCode, error: codeError } = await service
      .from('students').select('id').eq('tenant_id', tenantId).eq('student_code', body.student_code).limit(1);
    if (codeError) return NextResponse.json({ error: codeError.message }, { status: 500 });
    if (sameCode.length > 0) {
      return NextResponse.json({ error: 'This student code is already used by another student.' }, { status: 409 });
    }

    // The login comes first: if the email is taken, no student is added
    const password = temporaryPassword();
    const login = await createAuthUser(service, body.login_email, password);
    if (login.error !== null) return NextResponse.json({ error: login.error }, { status: 400 });

    // 4. Construct mapped payload for the database
    const payload: Record<string, any> = {
      name: body.name,
      student_code: body.student_code,
      class_level: body.class_level,
      admission_date: body.admission_date || new Date().toISOString().split('T')[0],
      auth_user_id: login.id,
      is_login_enabled: true,
      account_status: 'ACTIVE',
      ...TEMP_PASSWORD_FLAGS,
      login_email: body.login_email,
      email: body.login_email,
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
      // No student without a login, and no login without a student
      await service.auth.admin.deleteUser(login.id);
      console.error("Supabase Insert Error:", insertError);
      return NextResponse.json({ error: insertError.code === '23505' ? 'This student code is already used by another student.' : insertError.message }, { status: insertError.code === '23505' ? 409 : 500 });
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

    // 7. Send the temporary password to the student. Admins never see it.
    const emailSent = await emailLoginDetails(service, { tenantId, name: data.name, email: body.login_email, password });

    return NextResponse.json({ success: true, data, emailSent }, { status: 201 });
  } catch (err: any) {
    console.error("API Catch Error:", err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}