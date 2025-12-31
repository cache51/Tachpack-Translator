import Papa from 'papaparse';

export interface GlossaryItem {
    english: string;
    zhHant?: string;
    vi?: string;
}

export type GlossaryMap = Map<string, GlossaryItem>;

export async function parseGlossary(file: File): Promise<GlossaryMap> {
    return new Promise((resolve, reject) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results: Papa.ParseResult<Record<string, string>>) => {
                const map = new Map<string, GlossaryItem>();

                // results.data is array of objects
                // We expect columns: English, zh-hant, vi (case insensitive roughly)

                results.data.forEach((row: Record<string, string>) => {
                    // normalizing keys to lowercase for robust finding
                    const keys = Object.keys(row);
                    const engKey = keys.find(k => k.toLowerCase().includes('english') || k.toLowerCase() === 'en');
                    const zhKey = keys.find(k => k.toLowerCase().includes('zh') || k.toLowerCase().includes('chinese'));
                    const viKey = keys.find(k => k.toLowerCase().includes('vi') || k.toLowerCase().includes('vietnamese'));

                    if (engKey && row[engKey]) {
                        const term = row[engKey].trim();
                        if (term) {
                            map.set(term.toLowerCase(), {
                                english: term, // store original case
                                zhHant: zhKey ? row[zhKey]?.trim() : undefined,
                                vi: viKey ? row[viKey]?.trim() : undefined
                            });
                        }
                    }
                });

                resolve(map);
            },
            error: (err: Error) => reject(err)
        });
    });
}

export function applyGlossary(text: string, glossary: GlossaryMap, target: 'zhHant' | 'vi'): string | null {
    // Exact match check first (case-insensitive)
    const lower = text.toLowerCase().trim();
    if (glossary.has(lower)) {
        const item = glossary.get(lower);
        if (target === 'zhHant' && item?.zhHant) return item.zhHant;
        if (target === 'vi' && item?.vi) return item.vi;
    }
    return null;
    // Partial match could be implemented here later
}
