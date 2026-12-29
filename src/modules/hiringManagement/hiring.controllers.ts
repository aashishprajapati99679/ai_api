import { CurrentUser } from '@nestjs/authentication';
import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminOnly } from '../permissions/admin.guard.js';
import { ApplicationsService } from './applications.service.js';
import { CandidatesService } from './candidates.service.js';
import { CandidateDto, CreateApplicationDto, JobPostingDto, UpdateApplicationDto } from './hiring.dto.js';
import { JobPostingsService } from './job-postings.service.js';

const upload = (field: string, megabytes: number) =>
  FileInterceptor(field, { limits: { fileSize: megabytes * 1024 * 1024, files: 1 } });

@Controller('job-postings')
@UseGuards(AdminOnly)
export class JobPostingsController {
  constructor(private readonly jobs: JobPostingsService) {}

  @Get() list() { return this.jobs.list(); }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) { return this.jobs.get(id); }
  @Post() create(@Body() dto: JobPostingDto) { return this.jobs.create(dto); }
  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: JobPostingDto) { return this.jobs.update(id, dto); }
  @Delete(':id') remove(@Param('id', ParseIntPipe) id: number) { return this.jobs.remove(id); }
}

@Controller('candidates')
@UseGuards(AdminOnly)
export class CandidatesController {
  constructor(private readonly candidates: CandidatesService) {}

  @Get() list() { return this.candidates.list(); }
  @Post('import') importRegistered() { return this.candidates.importRegistered(); }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) { return this.candidates.get(id); }
  @Post() create(@Body() dto: CandidateDto) { return this.candidates.create(dto); }
  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: CandidateDto) { return this.candidates.update(id, dto); }
  @Delete(':id') remove(@Param('id', ParseIntPipe) id: number) { return this.candidates.remove(id); }
  @Get(':id/resume') resume(@Param('id', ParseIntPipe) id: number) { return this.candidates.resume(id); }

  @Post(':id/resume')
  @UseInterceptors(upload('resume', 5))
  setResume(@Param('id', ParseIntPipe) id: number, @UploadedFile() file?: Express.Multer.File) {
    return this.candidates.setResume(id, file);
  }

  @Post(':id/photo')
  @UseInterceptors(upload('photo', 2))
  setPhoto(@Param('id', ParseIntPipe) id: number, @UploadedFile() file?: Express.Multer.File) {
    return this.candidates.setPhoto(id, file);
  }
}

@Controller('applications')
@UseGuards(AdminOnly)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get() list() { return this.applications.list(); }
  @Get(':id') get(@Param('id', ParseIntPipe) id: number) { return this.applications.get(id); }

  @Post()
  create(@Body() dto: CreateApplicationDto, @CurrentUser('id') userId: number) {
    return this.applications.create(dto, userId);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateApplicationDto, @CurrentUser('id') userId: number) {
    return this.applications.update(id, dto, userId);
  }

  @Delete(':id') remove(@Param('id', ParseIntPipe) id: number) { return this.applications.remove(id); }
}
