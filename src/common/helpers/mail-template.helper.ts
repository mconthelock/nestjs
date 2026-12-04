import { readdir, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, relative } from 'path';
import Handlebars from 'handlebars';
import mjml2html from 'mjml';

const PARTIAL_DIRS = ['layouts', 'partials'];

function getTemplatesRoot(): string {
    const candidates = [
        join(process.cwd(), 'src', 'common', 'services', 'mail', 'templates'),
        join(process.cwd(), 'dist', 'src', 'common', 'services', 'mail', 'templates'),
    ];
    const root = candidates.find((p) => existsSync(p));
    if (!root) {
        throw new Error('Mail templates directory not found');
    }
    return root;
}

export function resolveMailAssetPath(assetRelativePath: string): string | null {
    const candidates = [
        join(process.cwd(), 'src', 'common', 'services', 'mail', 'templates', assetRelativePath),
        join(
            process.cwd(),
            'dist',
            'src',
            'common',
            'services',
            'mail',
            'templates',
            assetRelativePath,
        ),
    ];
    return candidates.find((p) => existsSync(p)) ?? null;
}

async function collectPartialFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];

    for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectPartialFiles(fullPath)));
        } else if (entry.isFile() && entry.name.endsWith('.mjml.hbs')) {
            files.push(fullPath);
        }
    }

    return files;
}

async function registerMailPartials(templatesRoot: string): Promise<void> {
    for (const subDir of PARTIAL_DIRS) {
        const dirPath = join(templatesRoot, subDir);
        if (!existsSync(dirPath)) {
            continue;
        }
        const files = await collectPartialFiles(dirPath);
        await Promise.all(
            files.map(async (filePath) => {
                const partialName = relative(templatesRoot, filePath)
                    .replace(/\\/g, '/')
                    .replace(/\.mjml\.hbs$/, '');
                const content = await readFile(filePath, 'utf-8');
                Handlebars.registerPartial(partialName, content);
            }),
        );
    }
}

export async function renderMailTemplate(
    templateName: string,
    data: Record<string, any> = {},
): Promise<string> {
    const templatesRoot = getTemplatesRoot();
    const templatePath = join(templatesRoot, `${templateName}.mjml.hbs`);
    if (!existsSync(templatePath)) {
        throw new Error(`Mail template not found: ${templateName}.mjml.hbs`);
    }

    await registerMailPartials(templatesRoot);

    const source = await readFile(templatePath, 'utf-8');

    // 1) HBS render
    const mjmlMarkup = Handlebars.compile(source, { strict: true })(data);

    // 2) MJML -> HTML
    const { html, errors } = await mjml2html(mjmlMarkup, {
        validationLevel: 'soft',
    });

    if (errors?.length) {
        throw new Error(`MJML render error: ${errors.map((e) => e.formattedMessage).join(' | ')}`);
    }

    return html;
}
