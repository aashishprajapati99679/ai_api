import { Module } from '@nestjs/common';
import { CloudinaryModule } from '../../cloudinary/cloudinary.module.js';
import { ApplicationsService } from './applications.service.js';
import { CandidatesService } from './candidates.service.js';
import { ApplicationsController, CandidatesController, JobPostingsController } from './hiring.controllers.js';
import { JobPostingsService } from './job-postings.service.js';
import { MyInterviewsController } from './my-interviews.controller.js';
import { InterviewersController } from './interviewers.controller.js';
import { InterviewersService } from './interviewers.service.js';

@Module({
  imports: [CloudinaryModule],
  controllers: [
    InterviewersController, MyInterviewsController, JobPostingsController, CandidatesController, ApplicationsController,
  ],
  providers: [InterviewersService, JobPostingsService, CandidatesService, ApplicationsService],
})
export class HiringManagementModule {}
