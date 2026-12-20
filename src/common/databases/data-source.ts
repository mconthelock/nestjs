import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

dotenv.config();

const isOracle = process.env.HOST === 'AMEC';

const dataSourceOptions: DataSourceOptions = isOracle
    ? {
          type: 'oracle',
          username: process.env.PUR_USER,
          password: process.env.PUR_PASSWORD,
          connectString: `${process.env.PUR_HOST}:${process.env.PUR_PORT}/${process.env.PUR_SERVICE}?expire_time=5`,
          entities: [],
          migrations: [__dirname + '/migrations/*{.ts,.js}'],
          synchronize: false,
      }
    : {
          type: 'mysql',
          host: process.env.HOME_HOST || 'localhost',
          port: parseInt(process.env.HOME_PORT || '33061', 10),
          username: process.env.HOME_USER,
          password: process.env.HOME_PASSWORD,
          database: process.env.PUR_DATABASE || 'pursys',
          entities: [],
          migrations: [__dirname + '/migrations/*{.ts,.js}'],
          synchronize: false,
      };

export const AppDataSource = new DataSource(dataSourceOptions);
