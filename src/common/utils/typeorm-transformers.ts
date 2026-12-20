import { ValueTransformer } from 'typeorm';

/**
 * Converts database DECIMAL/NUMBER strings to JavaScript numbers.
 */
export const numericTransformer: ValueTransformer = {
    to: (value: number | null | undefined) => value,
    from: (value: string | number | null | undefined) =>
        value === null || value === undefined ? null : Number(value),
};

/**
 * Converts database 0/1 numeric flags to JavaScript booleans.
 */
export const boolIntTransformer: ValueTransformer = {
    to: (value: boolean | number | null | undefined) =>
        value === null || value === undefined ? value : value ? 1 : 0,
    from: (value: number | boolean | string | null | undefined) => {
        if (value === null || value === undefined) {
            return false;
        }
        if (typeof value === 'boolean') {
            return value;
        }
        return Boolean(Number(value));
    },
};
