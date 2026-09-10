import type { StaffRole } from '@/generated/prisma/client';

declare module 'next-auth' {
  interface User {
    role: StaffRole;
    sessionVersion: number;
  }

  interface Session {
    user: {
      id: string;
      role: StaffRole;
      sessionVersion: number;
    } & DefaultSessionUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: StaffRole;
    sessionVersion: number;
  }
}

type DefaultSessionUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};
