import { CurrentUser, Public } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRegistationDto, VerifyOtpDto } from './userdto/user.registation.dto.js';
import { ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto, VerifyResetOtpDto } from './userdto/password-reset.dto.js';
import { GetUsersDto } from './userdto/get-users.dto.js';
import { UpdateUserDto } from './userdto/update-user.dto.js';
import { UserLoginDto } from './userdto/UserLoginDto.js';
import { UsersService } from './users.service.js';
import { assertAdmin } from '../permissions/assert-admin.js';
import { PermissionsService } from '../permissions/permissions.service.js';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

@Controller('auth')
export class UsersController {
  constructor(
    private readonly userService: UsersService,
    private readonly permissions: PermissionsService,
  ) {}

  // multipart/form-data: the UserRegistationDto fields plus resume (PDF)
  @Public()
  @Post('register')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('resume', { limits: { fileSize: MAX_RESUME_BYTES, files: 1 } }))
  register(
    @Body() dto: UserRegistationDto,
    @UploadedFile() resume?: Express.Multer.File,
  ) {
    return this.userService.registerUser(dto, resume);
  }

  @Public()
  @Post('register/verify')
  verify(@Body() dto: VerifyOtpDto) {
    return this.userService.verifyRegistration(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: UserLoginDto) {
    return this.userService.userLogin(dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.userService.forgotPassword(dto);
  }

  @Public()
  @Post('verify-reset-otp')
  @HttpCode(200)
  verifyResetOtp(@Body() dto: VerifyResetOtpDto) {
    return this.userService.verifyResetOtp(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.userService.resetPassword(dto);
  }

  // no @Public(): these need a valid access token
  @Post('change-password')
  @HttpCode(200)
  changePassword(@CurrentUser('id') userId: number, @Body() dto: ChangePasswordDto) {
    return this.userService.changePassword(userId, dto);
  }

  @Post('logout')
  @HttpCode(200)
  logout(@CurrentUser('id') userId: number) {
    return this.userService.logout(userId);
  }

  @Post('get-users')
  @HttpCode(200)
  async getUserByRole(@CurrentUser('userTypeId') userTypeId: string, @Body() { role }: GetUsersDto) {
    await this.permissions.assertRoute(userTypeId, '/system-admin/user-management');
    return this.userService.getUsersByRole(role);
  }

  @Get('users/:id')
  getUserById(@CurrentUser('role') role: string, @Param('id', ParseIntPipe) id: number) {
    assertAdmin(role);
    return this.userService.getUserById(id);
  }

  @Patch('users/:id')
  updateUserById(
    @CurrentUser('role') role: string,
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    assertAdmin(role);
    return this.userService.updateUserById(id, dto, adminId);
  }

  @Delete('users/:id')
  deleteUserById(
    @CurrentUser('role') role: string,
    @CurrentUser('id') adminId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    assertAdmin(role);
    return this.userService.deleteUserById(id, adminId);
  }
}
