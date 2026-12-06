import * as crypto from 'crypto';

const AES_ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function resolveMasterKey(): Buffer {
    const rawKey =
        process.env.VOICE_MASTER_KEY ||
        process.env.MASTER_DECRYPTION_KEY ||
        'voice-default-dev-master-key-32b';

    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
        return Buffer.from(rawKey, 'hex');
    }

    return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

export function normalizeEmpno(empno: string): string {
    return String(empno ?? '')
        .trim()
        .toUpperCase();
}

export function hashVoiceValue(value: string): string {
    const normalized = normalizeEmpno(value);
    const key = resolveMasterKey();
    return crypto.createHmac('sha256', key).update(normalized, 'utf8').digest('hex');
}

export function encryptVoiceValue(plaintext: string, aad?: string): string {
    const key = resolveMasterKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(AES_ALGORITHM, key, iv, {
        authTagLength: AUTH_TAG_LENGTH,
    });
    if (aad) {
        cipher.setAAD(Buffer.from(aad, 'utf8'));
    }
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVoiceValue(
    ciphertext: string | null | undefined,
    aad?: string,
): string | null {
    if (ciphertext === null || ciphertext === undefined || ciphertext === '') {
        return null;
    }

    const parts = ciphertext.split(':');
    if (parts.length !== 3) {
        return ciphertext;
    }

    const tryDecrypt = (useAad?: string): string | null => {
        try {
            const [ivHex, authTagHex, encryptedHex] = parts;
            const key = resolveMasterKey();
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(authTagHex, 'hex');
            const encrypted = Buffer.from(encryptedHex, 'hex');

            const decipher = crypto.createDecipheriv(AES_ALGORITHM, key, iv, {
                authTagLength: AUTH_TAG_LENGTH,
            });
            if (useAad) {
                decipher.setAAD(Buffer.from(useAad, 'utf8'));
            }
            decipher.setAuthTag(authTag);

            const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
            return decrypted.toString('utf8');
        } catch {
            return null;
        }
    };

    if (aad) {
        const withAad = tryDecrypt(aad);
        if (withAad !== null) {
            return withAad;
        }
    }

    return tryDecrypt();
}
