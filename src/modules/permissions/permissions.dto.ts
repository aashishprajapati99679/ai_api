import { ArrayUnique, IsArray, IsIn } from 'class-validator';
import { ASSIGNABLE_ROUTES, USER_TYPE_IDS } from './user-types.js';

export class SaveRoutesDto {
  @IsArray()
  @ArrayUnique()
  @IsIn(ASSIGNABLE_ROUTES.map((route) => route.path), { each: true })
  routes: string[];
}

export class AssignUserTypeDto {
  @IsIn(Object.values(USER_TYPE_IDS))
  userTypeId: string;
}
