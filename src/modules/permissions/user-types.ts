/** Ids of the rows in the "userType" table. Super Admin is not handled yet. */
export const USER_TYPE_IDS = {
  admin: '60a792878499ab24067e66de12asx',
  user: '60a792998499ab24067e66dfwas2f',
  interviewer: '60lskd46dk29ab24067e66df12a',
} as const;

export type RoleName = keyof typeof USER_TYPE_IDS;

/** Pages an Admin can switch on for Interviewer and User. The paths match the Angular routes. */
export const ASSIGNABLE_ROUTES = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/system-admin/user-management', label: 'Users' },
  { path: '/system-admin/audit-log', label: 'Audit Logs' },
  { path: '/system-admin/setting', label: 'Settings' },
];

export const ADMIN_ONLY_ROUTES = [
  '/system-admin/role-permission',
  '/hiring-management/job-positions',
  '/hiring-management/candidates',
  '/hiring-management/interviewers',
  '/hiring-management/applications',
];

/** What a role gets until an Admin saves its routes for the first time. */
export const DEFAULT_ROUTES = ['/dashboard'];

/** Accounts saved before "userTypeId" existed fall back to their old role text. */
export const userTypeIdOf = (user: { userTypeId?: string | null; role: string }): string =>
  user.userTypeId ?? (user.role === 'admin' ? USER_TYPE_IDS.admin : USER_TYPE_IDS.user);

export const roleNameOf = (userTypeId: string): string =>
  Object.entries(USER_TYPE_IDS).find(([, id]) => id === userTypeId)?.[0] ?? 'other';
