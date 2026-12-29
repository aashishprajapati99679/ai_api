import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Get, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { EvaluationDto } from './interviewer.dto.js';
import { InterviewersService } from './interviewers.service.js';

/** An interviewer's own interviews. The interviewer is found from the token, never from the request. */
@Controller('my-interviews')
export class MyInterviewsController {
  constructor(private readonly interviewers: InterviewersService) {}

  @Get()
  list(@CurrentUser('id') userId: number) {
    return this.interviewers.mine(userId);
  }

  @Patch(':interviewId')
  evaluate(
    @CurrentUser('id') userId: number,
    @Param('interviewId', ParseIntPipe) interviewId: number,
    @Body() dto: EvaluationDto,
  ) {
    return this.interviewers.evaluateMine(userId, interviewId, dto);
  }
}
