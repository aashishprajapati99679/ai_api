import { Global, Module } from "@nestjs/common";
import { redisProvider } from "./redis.config.js";
import { RedisSmsService } from "./redis_sms.service.js";

@Global()
@Module({
    providers : [redisProvider ,RedisSmsService ],
    exports : [redisProvider ,RedisSmsService ],
})
export class RedisModule{}