import { DataSourceOptions } from 'typeorm';
import "dotenv/config";

export const pgConfig : DataSourceOptions = {
    type : 'postgres',
    url : process.env.DB_POSTGRESS_URL,
    entities : [],
    synchronize : true,
    // dropSchema : true, // TEMP: Drops & recreates schema on start — remove after first successful run!
}