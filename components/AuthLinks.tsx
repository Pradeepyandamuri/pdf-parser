// components/AuthLinks.tsx
'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function AuthLinks() {
  const { user, logout } = useAuth();

  return (
    <div>
      {user ? (
        <>
          <span className="mr-4">Welcome, {user.name || user.userId}</span>
          <button onClick={logout} className="font-bold">Logout</button>
        </>
      ) : (
        <>
          <Link href="/login" className="mr-4">Login</Link>
          <Link href="/register">Register</Link>
        </>
      )}
    </div>
  );
}
