import { EventEmitter } from 'events';
import { spawn } from 'child_process';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

import { PrintedMergeService } from 'src/amecmfg/idtag/printed/printedMerge.service';

jest.mock('child_process', () => ({
    spawn: jest.fn(),
}));

describe('PrintedMergeService', () => {
    let tmpDir: string;

    beforeEach(async () => {
        jest.clearAllMocks();
        tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'idtag-merge-test-'));
    });

    afterEach(async () => {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    });

    it('uses a unique ghostscript output filename for each PDF job instead of reusing output.pdf', async () => {
        const inputPath = path.join(tmpDir, 'my-file.pdf');
        await fs.writeFile(inputPath, Buffer.from('%PDF-1.7\n%%EOF\n'));

        const child = new EventEmitter() as EventEmitter & {
            stdout: EventEmitter;
            stderr: EventEmitter;
        };
        child.stdout = new EventEmitter();
        child.stderr = new EventEmitter();

        (spawn as jest.Mock).mockImplementation((_cmd: string, args: string[]) => {
            const outArg = args.find((arg) => arg.startsWith('-sOutputFile='));
            const outPath = outArg?.replace('-sOutputFile=', '');
            process.nextTick(async () => {
                if (outPath) {
                    await fs.writeFile(outPath, Buffer.from('%PDF-1.7\n%%EOF\n'));
                }
                child.emit('close', 0);
            });
            return child;
        });

        const service = new PrintedMergeService(
            { writeLog: jest.fn().mockResolvedValue(undefined) } as any,
            { extract: {} } as any,
        );

        const compressedPath = await service.compressPdfWithGhostscript(inputPath);

        const outputArg = (spawn as jest.Mock).mock.calls[0][1].find((arg: string) =>
            arg.startsWith('-sOutputFile='),
        );

        expect(outputArg).toContain('my-file.compressed-');
        expect(outputArg).not.toContain('output.pdf');
        expect(compressedPath).toContain('my-file.compressed-');
    });
});
