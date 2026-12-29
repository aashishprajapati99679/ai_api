import { CurrentUser } from '@nestjs/authentication';
import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UploadedFile,
  UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminOnly } from '../permissions/admin.guard.js';
import { AssignInterviewDto, CreateInterviewerDto, EvaluationDto, UpdateInterviewerDto } from './interviewer.dto.js';
import { InterviewersService } from './interviewers.service.js';

@Controller('interviewers')
@UseGuards(AdminOnly)
export class InterviewersController {
  constructor(private readonly interviewers: InterviewersService) {}

  @Get()
  list() {
    return this.interviewers.list();
  }

  // the fixed paths come before ':id'
  @Get('accounts')
  accounts() {
    return this.interviewers.accounts();
  }

  @Post('interviews')
  assign(@Body() dto: AssignInterviewDto, @CurrentUser('id') userId: number) {
    return this.interviewers.assign(dto, userId);
  }

  @Patch('interviews/:interviewId/cancel')
  cancel(@Param('interviewId', ParseIntPipe) interviewId: number, @CurrentUser('id') userId: number) {
    return this.interviewers.cancel(interviewId, userId);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.interviewers.get(id);
  }

  @Post()
  create(@Body() dto: CreateInterviewerDto) {
    return this.interviewers.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateInterviewerDto) {
    return this.interviewers.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.interviewers.remove(id);
  }

  @Post(':id/photo')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  photo(@Param('id', ParseIntPipe) id: number, @UploadedFile() file?: Express.Multer.File) {
    return this.interviewers.setPhoto(id, file);
  }

  @Patch(':id/interviews/:interviewId')
  evaluate(
    @Param('id', ParseIntPipe) id: number,
    @Param('interviewId', ParseIntPipe) interviewId: number,
    @Body() dto: EvaluationDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.interviewers.evaluate(id, interviewId, dto, userId);
  }
}
