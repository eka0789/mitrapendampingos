// Hono Context variables (set by middleware)
export type OrgContext = {
  orgId: string;
  roleCodes: string[];
  partnerId?: string | null;
  userId: string;
  email?: string | null;
  token: string;
  isPlatformAdmin: boolean;
};

export type AppEnv = {
  Variables: { ctx: OrgContext };
};
