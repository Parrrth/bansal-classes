// src/app/dashboard/student/change-password/page.tsx
// @ts-nocheck

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

export default function StudentChangePasswordPage() {
  const router = useRouter();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async () => {
    const cleanPassword = String(newPassword ?? '').trim();
    const cleanConfirmPassword = String(confirmPassword ?? '').trim();

    if (!cleanPassword) {
      setMessage('Please enter a new password.');
      return;
    }

    if (cleanPassword.length < 6) {
      setMessage('Password must be at least 6 characters.');
      return;
    }

    if (cleanPassword !== cleanConfirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    try {
      setSaving(true);
      setMessage('');

      const authResult = await supabase.auth.updateUser({
        password: cleanPassword,
      });

      if (authResult.error) {
        setMessage(`Failed to update password: ${authResult.error.message}`);
        return;
      }

      const userResult = await supabase.auth.getUser();

      if (userResult.error || !userResult.data.user) {
        setMessage('Password changed, but failed to fetch current user.');
        return;
      }

      const authUserId = userResult.data.user.id;

      const studentResult = await supabase
        .from('students')
        .update({
          must_change_password: false,
        })
        .eq('auth_user_id', authUserId);

      if (studentResult.error) {
        setMessage(`Password changed, but failed to update student record: ${studentResult.error.message}`);
        return;
      }

      setMessage('Password changed successfully.');

      setTimeout(() => {
        router.push('/dashboard/student');
      }, 800);
    } catch (error) {
      console.log(error);
      setMessage('Unexpected error while changing password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 max-w-xl space-y-4">
      <h1 className="text-xl font-semibold">Change Password</h1>

      <div className="text-sm text-gray-700">
        Your institute has provided a temporary password. Please set your own password now.
      </div>

      {message && (
        <div className="rounded bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-800">
          {message}
        </div>
      )}

      <div className="border rounded p-4 space-y-4">
        <div className="flex flex-col">
          <label className="text-sm font-medium mb-1">New password</label>
          <input
            type="password"
            className="border rounded px-2 py-1 text-sm"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password"
          />
        </div>

        <div className="flex flex-col">
          <label className="text-sm font-medium mb-1">Confirm new password</label>
          <input
            type="password"
            className="border rounded px-2 py-1 text-sm"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
          />
        </div>

        <button
          type="button"
          onClick={handleChangePassword}
          disabled={saving}
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Update Password'}
        </button>
      </div>
    </div>
  );
}
