import type { UserRole } from '@tixcraft/contracts';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}
