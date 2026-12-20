# AGENTS.md

Project rules and conventions for AI coding agents working in this NestJS API repository.

---

## 1. Test Files Must Be Outside `src/`

- **NEVER** create `*.spec.ts` or `*.test.ts` files inside `src/`.
- Place all unit and integration test files under `test/`, mirroring the module path under `src/`.
  - Example:
    - Source: `src/webform/isform/is-form2/is-form2.service.ts`
    - Test: `test/webform/isform/is-form2/is-form2.service.spec.ts`
- Use `src/...` path aliases for imports in test files (mapped in `jest.config.ts` via `moduleNameMapper: { '^src/(.*)$': '<rootDir>/src/$1' }`).
- Run targeted tests with:
  ```bash
  npx jest test/<module-path>/<file>.spec.ts
  ```

---

## 2. Entity Files Must Live in `src/common/Entities/` with UPPERCASE Table Names

- **NEVER** create `*.entity.ts` files inside feature module folders (e.g., `src/pursys/<module>/entities/`).
- Place all TypeORM entity files under `src/common/Entities/<db>/table/` (or `views/` for database views), named in **UPPERCASE** matching the exact database table name:
  - Example:
    - `src/common/Entities/pursys/table/CATEGORIES.entity.ts`
    - `src/common/Entities/pursys/table/QUOTATIONS.entity.ts`
    - `src/common/Entities/pursys/table/PRODUCT_PRICES.entity.ts`
- Always specify both `schema` (for Oracle) and `database` (for MySQL) on `@Entity(...)` when targeting cross-schema tables on `mitsuConnection`, e.g.:
  ```ts
  @Entity({ name: 'QUOTATIONS', schema: 'PURSYS', database: 'pursys' })
  ```

---

## 3. Multi-Table Writes Must Use `<object>.repository.ts` and `@UseTransaction()`

Whenever an endpoint or workflow performs writes (`save`, `insert`, `update`, `delete`) across **multiple tables together** — or performs multi-step writes that must succeed or roll back atomically (e.g., `delete` + `save`, header + detail rows, or writing across multiple entities/services):

1. **Use the object's `.repository.ts` extending `BaseRepository`**
   - Create or use `<object>.repository.ts` in the module folder.
   - Extend `BaseRepository` (`src/common/repositories/base-repository.ts`) and pass `@InjectDataSource('<connectionName>') ds: DataSource` to `super(ds)`.
   - Perform all transactional database operations inside `.repository.ts` using `this.getRepository(Entity)` or `this.manager`.
   - Register the repository class in the module's `providers`.
   - **Do NOT** perform transactional writes through `@InjectRepository(Entity, ...)` directly inside a Service. Repositories injected via `@InjectRepository` bypass `transactionContext` (`AsyncLocalStorage`) and **will not** participate in transaction commit/rollback.

2. **Always apply `@UseTransaction('<connectionName>')` on the Controller endpoint**
   - Import `UseTransaction` (and `UseForceTransaction` when a single transaction must span multiple repositories/services) from `src/common/decorator/transaction.decorator`.
   - Supported connection names in `TransactionInterceptor` (`src/common/interceptors/transaction.interceptor.ts`):
     - `'mitsuConnection'`
     - `'datacenterConnection'`
     - `'elmesConnection'`

### Example

```ts
// <object>.repository.ts
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';

@Injectable()
export class ExampleRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveHeader(data: Partial<HEADER_ENTITY>) {
        const repo = this.getRepository(HEADER_ENTITY);
        return repo.save(repo.create(data));
    }

    async replaceDetails(key: KeyDto, items: Partial<DETAIL_ENTITY>[]) {
        const repo = this.getRepository(DETAIL_ENTITY);
        await repo.delete(key);
        return items.length ? repo.save(items.map((item) => repo.create(item))) : [];
    }
}
```

```ts
// <object>.controller.ts
import { Body, Controller, Post } from '@nestjs/common';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';

@Controller('example')
export class ExampleController {
    constructor(private readonly service: ExampleService) {}

    @Post('save')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    save(@Body() dto: SaveExampleDto) {
        return this.service.save(dto);
    }
}
```

---

## 4. Pre-Completion Checklist

Before finishing a task:
- [ ] No `*.spec.ts` or `*.test.ts` files were created inside `src/`.
- [ ] All TypeORM entities live under `src/common/Entities/<db>/{table,views}/` with **UPPERCASE** `<TABLE_NAME>.entity.ts` filenames.
- [ ] Every multi-table or multi-step write uses `<object>.repository.ts` extending `BaseRepository` (`this.getRepository(...)` / `this.manager`) instead of `@InjectRepository(...)` in the service.
- [ ] Every controller endpoint performing multi-table / transactional writes is decorated with `@UseTransaction('<connectionName>')` (and `@UseForceTransaction()` where appropriate).
- [ ] Relevant tests under `test/` pass via `npx jest`.
