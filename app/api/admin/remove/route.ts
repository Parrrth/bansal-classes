import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/requireAdmin';

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    
    // Verify admin authentication
    const auth = await requireAdmin();
    const admin = (auth as any)?.admin || auth;
    
    if (!admin || (auth as any)?.error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Role check: Only superadmin can remove other admins
    if (admin.role !== 'superadmin') {
      return NextResponse.json(
        { error: 'Forbidden. Only superadmins can remove admin accounts.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { targetAdminId, adminId } = body;
    const idToDelete = targetAdminId || adminId;

    if (!idToDelete) {
      return NextResponse.json({ error: 'Target admin ID is required' }, { status: 400 });
    }

    // Prevent self-deletion
    if (admin.id === idToDelete) {
      return NextResponse.json({ error: 'You cannot remove your own admin account' }, { status: 400 });
    }

    // Fetch target admin to check tenant boundary
    const { data: targetAdmin, error: fetchError } = await supabase
      .from('admins')
      .select('id, tenant_id')
      .eq('id', idToDelete)
      .single();

    if (fetchError || !targetAdmin) {
      return NextResponse.json({ error: 'Target admin not found' }, { status: 404 });
    }

    // Strict multi-tenant isolation check
    if (targetAdmin.tenant_id !== admin.tenant_id) {
      return NextResponse.json(
        { error: 'Forbidden. Cannot delete an admin belonging to another tenant.' },
        { status: 403 }
      );
    }

    // Delete admin record
    const { error: deleteError } = await supabase
      .from('admins')
      .delete()
      .eq('id', idToDelete);

    if (deleteError) {
      throw deleteError;
    }

    return NextResponse.json({ success: true, message: 'Admin deleted successfully' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}