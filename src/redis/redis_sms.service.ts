import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

@Injectable()
export class RedisSmsService {
    private readonly logger = new Logger(RedisSmsService.name);

    constructor(private readonly configService: ConfigService) {}

    generateOtp(): string {
        return randomInt(100000, 1000000).toString();
    }

    hashOtp(mobileno: string, otp: string): string {
        const secret = this.configService.getOrThrow<string>('otp.secret');
        return createHmac('sha256', secret).update(`${mobileno}:${otp}`).digest('hex');
    }

    isOtpValid(mobileno: string, otp: string, otpHash: string): boolean {
        const actual = Buffer.from(this.hashOtp(mobileno, otp), 'hex');
        const expected = Buffer.from(otpHash, 'hex');
        return actual.length === expected.length && timingSafeEqual(actual, expected);
    }

    async sendOtp(mobileno: string, otp: string): Promise<boolean> {
        const sms = (key: string) => this.configService.getOrThrow<string>(`sms.${key}`);

        // Must match the DLT registered template exactly, or the carrier drops the SMS
        const text =
            `Dear Entercraft User\n` +
            `Your OTP to reset password is ${otp}. Valid for 10 minutes. ` +
            `Do not share this OTP with anyone.\n` +
            `Thank You`;

        try {
            const response = await axios.get(`${sms('baseUrl').replace(/\/$/, '')}/SendSMS`, {
                params: {
                    apikey: sms('apiKey'),
                    senderid: sms('senderId'),
                    channel: sms('channel'),
                    DCS: sms('dcs'),
                    flashsms: sms('flashSms'),
                    route: sms('route'),
                    dlttemplateid: sms('templateId'),
                    number: mobileno,
                    text,
                },
                timeout: 15000,
            });

            const code = response.data?.ErrorCode;
            if (code && code !== '000') {
                this.logger.error(`SMS rejected [${code}]: ${response.data.ErrorMessage}`);
                return false;
            }
            return true;
        } catch (error) {
            // Log the message only: the axios error object carries the API key and OTP
            this.logger.error(`SMS request failed: ${(error as Error).message}`);
            return false;
        }
    }
}
