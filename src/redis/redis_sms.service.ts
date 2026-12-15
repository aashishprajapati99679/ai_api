import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RedisSmsService implements OnModuleDestroy{
    private readonly client : Redis;
    constructor(private readonly configService : ConfigService){const redisUrl = this.configService.get<string>('redis.url') ||   'redis://127.0.0.1:6379'; this.client = new Redis(redisUrl);}


    
    async onModuleDestroy() {
        await this.client.quit();
    }
}