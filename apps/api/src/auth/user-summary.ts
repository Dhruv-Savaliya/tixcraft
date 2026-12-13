import type { UserSummary } from '@tixcraft/contracts';

export interface UserRowLike {
  id: string;
  email: string;
  role: string;
  name?: string | null;
  passwordHash?: string | null;
  emailVerifiedAt?: Date | null;
  googleSub?: string | null;
}

/** The only shape of a user the API returns: never the hash, never the Google subject id. */
export function toUserSummary(user: UserRowLike): UserSummary {
  return {
    id: user.id,
    email: user.email,
    role: user.role as UserSummary['role'],
    name: user.name ?? null,
    emailVerified: !!user.emailVerifiedAt,
    hasPassword: !!user.passwordHash,
    googleLinked: !!user.googleSub,
  };
}
