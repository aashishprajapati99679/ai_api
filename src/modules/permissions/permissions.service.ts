import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  ADMIN_ONLY_ROUTES, ASSIGNABLE_ROUTES, DEFAULT_ROUTES, USER_TYPE_IDS, roleNameOf,
} from './user-types.js';

// an Admin's own routes are fixed, so only these two can be edited
const EDITABLE_TYPES: string[] = [USER_TYPE_IDS.interviewer, USER_TYPE_IDS.user];

/** "routeLink" holds a JSON array of paths; empty means it was never saved. */
const parseRoutes = (routeLink: string): string[] => (routeLink ? (JSON.parse(routeLink) as string[]) : DEFAULT_ROUTES);

@Injectable()
export class PermissionsService {
  constructor(private readonly dataSource: DataSource) {}

  async routesFor(userTypeId: string): Promise<string[]> {
    if (userTypeId === USER_TYPE_IDS.admin) {
      return [...ASSIGNABLE_ROUTES.map((route) => route.path), ...ADMIN_ONLY_ROUTES];
    }
    const [type] = await this.dataSource.query(`SELECT "routeLink" FROM "userType" WHERE id = $1`, [userTypeId]);
    const routes = type ? parseRoutes(type.routeLink) : [];
    // interviewers always reach their own interviews
    return userTypeId === USER_TYPE_IDS.interviewer ? [...routes, '/hiring-management/my-interviews'] : routes;
  }

  async assertRoute(userTypeId: string, path: string) {
    if (!(await this.routesFor(userTypeId)).includes(path)) {
      throw new ForbiddenException('You do not have access to this page');
    }
  }

  async getUserTypes() {
    const rows: { id: string; userType: string; routeLink: string }[] = await this.dataSource.query(
      `SELECT id, "userType", "routeLink" FROM "userType" WHERE id = ANY($1)`,
      [Object.values(USER_TYPE_IDS)],
    );
    return {
      routes: ASSIGNABLE_ROUTES,
      // in the order Admin, User, Interviewer
      userTypes: Object.values(USER_TYPE_IDS)
        .flatMap((id) => rows.filter((row) => row.id === id))
        .map((row) => ({
          id: row.id,
          name: row.userType,
          editable: EDITABLE_TYPES.includes(row.id),
          routes: EDITABLE_TYPES.includes(row.id) ? parseRoutes(row.routeLink) : [],
        })),
    };
  }

  async saveRoutes(userTypeId: string, routes: string[]) {
    if (!EDITABLE_TYPES.includes(userTypeId)) {
      throw new BadRequestException('Routes can only be changed for Interviewer and User');
    }
    // for UPDATE, TypeORM answers [rows, affectedCount]
    const [, affected] = await this.dataSource.query(`UPDATE "userType" SET "routeLink" = $1 WHERE id = $2`, [
      JSON.stringify(routes),
      userTypeId,
    ]);
    if (!affected) {
      throw new NotFoundException('User type not found');
    }
    return { success: true, message: 'Route access saved' };
  }

  async getUsers() {
    const users = await this.dataSource.query(
      `SELECT id, "firstName", "lastName", email,
              COALESCE("userTypeId", CASE WHEN role = 'admin' THEN $1 ELSE $2 END) AS "userTypeId"
         FROM "user"
        ORDER BY "firstName", "lastName"`,
      [USER_TYPE_IDS.admin, USER_TYPE_IDS.user],
    );
    return { users };
  }

  async assignUserType(id: number, userTypeId: string, adminId: number) {
    if (id === adminId) {
      throw new BadRequestException('You cannot change your own role');
    }
    // "role" is kept in step, as the Users page filters on it
    const [, affected] = await this.dataSource.query(`UPDATE "user" SET "userTypeId" = $1, role = $2 WHERE id = $3`, [
      userTypeId,
      roleNameOf(userTypeId),
      id,
    ]);
    if (!affected) {
      throw new NotFoundException('User not found');
    }
    return { success: true, message: 'Role assigned' };
  }
}
