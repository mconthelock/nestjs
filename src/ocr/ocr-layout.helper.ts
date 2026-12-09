import { FormattedRow, NormalizedBoxItem, RawOcrLine } from './dto/ocr-response.dto';

export class OcrLayoutHelper {
    /**
     * แปลง Raw lines จาก Python Sidecar ให้กลายเป็นข้อความตารางที่อ่านง่าย
     * และปรับพิกัดให้ตรงแม้ภาพจะถ่ายมาเอียงหรือติดขอบโต๊ะ
     */
    static formatPage(rawLines: RawOcrLine[]) {
        if (!rawLines || rawLines.length === 0) {
            return {
                detectedSkewDeg: 0,
                layoutText: '',
                rows: [] as FormattedRow[],
                tableMatrix: [] as string[][],
            };
        }

        // 1. แปลง box เป็นมุม 4 จุด และคำนวณมุมเอียงเฉลี่ย (Median Skew Angle)
        const parsed = rawLines
            .filter((l) => l.text && l.text.trim().length > 0 && l.box)
            .map((l) => {
                const pts = this.toFourPoints(l.box);
                const dx = pts[1][0] - pts[0][0];
                const dy = pts[1][1] - pts[0][1];
                const width = Math.hypot(dx, dy);
                const height = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
                const angleRad = Math.atan2(dy, dx);
                return { raw: l, pts, width, height, angleRad };
            });

        if (parsed.length === 0) {
            return {
                detectedSkewDeg: 0,
                layoutText: '',
                rows: [] as FormattedRow[],
                tableMatrix: [] as string[][],
            };
        }

        // เลือกเฉพาะกล่องที่กว้างกว่าความสูงอย่างน้อย 2 เท่า มาหามุมเอียง (กันตัวเลขสั้น ๆ ทำมุมเพี้ยน)
        const validAngles = parsed
            .filter((p) => p.width > p.height * 2 && p.width > 30)
            .map((p) => p.angleRad)
            .sort((a, b) => a - b);

        const medianAngle =
            validAngles.length > 0 ? validAngles[Math.floor(validAngles.length / 2)] : 0;

        // 2. หมุนพิกัดทุกกล่องกลับด้วยมุม -medianAngle เพื่อแก้ภาพเอียง
        const cosA = Math.cos(-medianAngle);
        const sinA = Math.sin(-medianAngle);

        const deskewed = parsed.map((p) => {
            const rotatedPts = p.pts.map(([x, y]) => [x * cosA - y * sinA, x * sinA + y * cosA]);
            const xs = rotatedPts.map((pt) => pt[0]);
            const ys = rotatedPts.map((pt) => pt[1]);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);

            return {
                text: p.raw.text.trim(),
                confidence: Number(p.raw.confidence ?? 0),
                x: minX,
                y: minY,
                width: Math.max(maxX - minX, 1),
                height: Math.max(maxY - minY, 1),
                centerY: (minY + maxY) / 2,
            };
        });

        // 3. หาขอบเขตข้อความทั้งหมด (Content Bounding Box) เพื่อทำ Normalized 0.0 - 1.0
        const docMinX = Math.min(...deskewed.map((d) => d.x));
        const docMaxX = Math.max(...deskewed.map((d) => d.x + d.width));
        const docMinY = Math.min(...deskewed.map((d) => d.y));
        const docMaxY = Math.max(...deskewed.map((d) => d.y + d.height));
        const docW = Math.max(docMaxX - docMinX, 1);
        const docH = Math.max(docMaxY - docMinY, 1);

        const items: (NormalizedBoxItem & { centerY: number })[] = deskewed.map((d) => ({
            text: d.text,
            confidence: d.confidence,
            x: Math.round(d.x),
            y: Math.round(d.y),
            width: Math.round(d.width),
            height: Math.round(d.height),
            centerY: d.centerY,
            xNorm: Number(((d.x - docMinX) / docW).toFixed(4)),
            yNorm: Number(((d.y - docMinY) / docH).toFixed(4)),
            wNorm: Number((d.width / docW).toFixed(4)),
            hNorm: Number((d.height / docH).toFixed(4)),
        }));

        // 4. จัดกลุ่มกล่องที่อยู่ใน "แถวเดียวกัน" (Row Clustering)
        items.sort((a, b) => a.centerY - b.centerY);

        const rawGroups: (NormalizedBoxItem & { centerY: number })[][] = [];
        for (const item of items) {
            let placed = false;
            for (const group of rawGroups) {
                const avgY = group.reduce((sum, g) => sum + g.centerY, 0) / group.length;
                const avgH = group.reduce((sum, g) => sum + g.height, 0) / group.length;

                if (Math.abs(item.centerY - avgY) <= Math.max(avgH, item.height) * 0.55) {
                    group.push(item);
                    placed = true;
                    break;
                }
            }
            if (!placed) rawGroups.push([item]);
        }

        // 5. เรียงแต่ละแถวจากซ้ายไปขวา และประกอบเป็น Layout Text
        const rows: FormattedRow[] = rawGroups.map((group, idx) => {
            group.sort((a, b) => a.x - b.x);
            const cells: NormalizedBoxItem[] = group.map(({ centerY: _cy, ...rest }) => rest);
            const rowText = cells.map((c) => c.text).join(' | ');
            const avgYNorm = Number(
                (cells.reduce((s, c) => s + c.yNorm, 0) / cells.length).toFixed(4),
            );

            return { rowIndex: idx + 1, yNorm: avgYNorm, cells, rowText };
        });

        const tableMatrix = rows.map((r) => r.cells.map((c) => c.text));
        const layoutText = rows.map((r) => r.rowText).join('\n');

        return {
            detectedSkewDeg: Number(((medianAngle * 180) / Math.PI).toFixed(2)),
            layoutText,
            rows,
            tableMatrix,
        };
    }

    /**
     * หาคำหลัก (Anchor) ในตาราง แล้วดึงค่าที่อยู่ทางขวาในแถวเดียวกัน
     * รองรับทั้งข้อความที่มี ":" ติดในช่องเดียวกัน และค่าที่อยู่ช่องถัดไป
     */
    static findValueRightOf(tableMatrix: string[][], keywords: string[]): string | null {
        const lowerKeywords = keywords.map((k) => k.toLowerCase());

        for (const row of tableMatrix) {
            for (let i = 0; i < row.length; i++) {
                const cellText = (row[i] || '').trim();
                const lowerCell = cellText.toLowerCase();

                const matchedKey = lowerKeywords.find((k) => lowerCell.includes(k));
                if (!matchedKey) continue;

                // กรณีค่าติดมาในช่องเดียวกัน เช่น "PO No: PO-2026-0889"
                const colonMatch = cellText.match(/[:：](.+)$/);
                const afterColon = colonMatch?.[1]?.trim();
                if (afterColon && afterColon.length > 0) {
                    return afterColon;
                }

                // กรณีค่าอยู่อีกช่องทางขวาในแถวเดียวกัน
                if (i + 1 < row.length && row[i + 1]?.trim()) {
                    return row[i + 1].trim();
                }
            }
        }
        return null;
    }

    /** ดึงเลขประจำตัวผู้เสียภาษี 13 หลักจากข้อความทั้งหมด */
    static findTaxId(text: string): string | null {
        const match = text.match(/\b\d{13}\b/) || text.match(/\d-\d{4}-\d{5}-\d{2}-\d/);
        return match ? match[0].replace(/-/g, '') : null;
    }

    private static toFourPoints(box: number[][] | number[]): number[][] {
        if (Array.isArray(box[0])) {
            const pts = box as number[][];
            if (pts.length >= 4) return pts.slice(0, 4);
        }
        const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = box as number[];
        return [
            [x1, y1],
            [x2, y1],
            [x2, y2],
            [x1, y2],
        ];
    }
}
