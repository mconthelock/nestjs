// common/logger/request-context.ts
import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContextData {
    requestId: string;
    method?: string;
    path?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContextData>();
