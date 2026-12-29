import { DataSourceOptions } from 'typeorm';
import "dotenv/config";
import { Application, ApplicationHistory } from '../modules/hiringManagement/entities/application.entity.js';
import { Candidate } from '../modules/hiringManagement/entities/candidate.entity.js';
import { JobPosting } from '../modules/hiringManagement/entities/job-posting.entity.js';
import { Interview, InterviewPanel } from '../modules/hiringManagement/entities/interview.entity.js';
import { Interviewer } from '../modules/hiringManagement/entities/interviewer.entity.js';
import { UserRigestration } from '../modules/users/entities/user.register.entities.js';

export const pgConfig : DataSourceOptions = {
    type : 'postgres',
    url : process.env.DB_POSTGRESS_URL,
    entities : [UserRigestration, Interviewer, Interview, InterviewPanel, JobPosting, Candidate, Application, ApplicationHistory],
    synchronize : true,
    // dropSchema : true, // TEMP: Drops & recreates schema on start — remove after first successful run!
}