import type { StaffRole } from '@/generated/prisma/client';

declare module 'next-auth' {
  interface User {
    role: StaffRole;
  }

  interface Session {
    user: {
      id: string;
      role: StaffRole;
    } & DefaultSessionUser;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: StaffRole;
  }
}

type DefaultSessionUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
};
