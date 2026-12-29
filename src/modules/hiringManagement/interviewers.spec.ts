import { ValidationPipe } from '@nestjs/common';
import { unavailableReason } from './availability.js';
import { CreateInterviewerDto, UpdateInterviewerDto } from './interviewer.dto.js';

describe('interviewer availability', () => {
  const interviewer = { availableDays: ['Mon'], timeSlots: ['10:00-12:00'], maxPerDay: 2, timeZone: 'Asia/Kolkata' };
  // Monday 4 Jan 2027, 10:30 in India
  const monday = new Date('2027-01-04T05:00:00Z');

  it('accepts a free time inside a slot', () => {
    expect(unavailableReason(interviewer, [], monday)).toBeNull();
  });

  it('refuses another day, another hour, a clash and a full day', () => {
    const later = (hours: number) => new Date(monday.getTime() + hours * 3_600_000);

    expect(unavailableReason(interviewer, [], later(24))).toContain('Tue');
    expect(unavailableReason(interviewer, [], later(2))).toContain('12:30');
    expect(unavailableReason(interviewer, [later(0.5)], monday)).toContain('at that time');
    expect(unavailableReason(interviewer, [later(3), later(5)], monday)).toContain('2 interviews');
  });
});

describe('interviewer validation', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it('needs every field to create, but not to update', async () => {
    await expect(pipe.transform({ userId: 1 }, { type: 'body', metatype: CreateInterviewerDto })).rejects.toThrow();
    await expect(pipe.transform({ jobTitle: 'Lead' }, { type: 'body', metatype: UpdateInterviewerDto })).resolves.toEqual(
      expect.objectContaining({ jobTitle: 'Lead' }),
    );
  });
});
