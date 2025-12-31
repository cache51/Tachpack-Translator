export interface TranslationRequest {
    texts: string[];
    targetLang: 'zh-hant' | 'vi';
}

export interface TranslationResponse {
    translations: string[];
}

const API_KEY = "sk-f6ca488ef42a4a13aae5d6a0c6a33f50";
const API_URL = "https://api.deepseek.com/chat/completions";

export async function translateBatch(request: TranslationRequest): Promise<TranslationResponse> {
    if (request.texts.length === 0) return { translations: [] };

    const targetLangName = request.targetLang === 'zh-hant' ? "Traditional Chinese (Taiwan standard)" : "Vietnamese (Garment industry standard)";

    // Convert array to numbered object to ensure alignment
    // { "0": "text1", "1": "text2" }
    const inputMap: Record<string, string> = {};
    request.texts.forEach((text, idx) => {
        inputMap[String(idx)] = text;
    });

    const systemPrompt = `You are a professional garment industry translator. 
    Translate the values of the provided JSON object into ${targetLangName}.
    
    Rules:
    1. Preserve all keys ("0", "1", ...) and numeric values/units exactly (e.g., '11 1/2"', '200 gsm'). Do NOT translate units (keep "inch", "cm", etc. unless common standard).
    2. **Fix broken English before translating**: Treat "le g" as "leg", "Non-Critic al" as "Non-Critical".
    3. **Specific Mappings**: 
       - "Non-Critical" -> "非-關鍵" (Do NOT add 'dimensions' or 'size').
       - "A&E" -> "A&E" (Do not translate).
    4. **Skip Translation (Keep English)** for:
       - Color names (e.g. "Dark Navy", "Heather Grey").
       - Person names (e.g. "Schmidt", "Minji").
       - Brand names / Capitalized Codes.
    5. Return ONLY a JSON object. No conversational text.
    `;

    const userPrompt = JSON.stringify(inputMap);

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: "deepseek-chat",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt }
                ],
                temperature: 0.1,
                stream: false
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Deepseek API Error: ${response.status} - ${errText}`);
        }

        const data = await response.json();
        const content = data.choices[0].message.content;
        const cleanContent = content.replace(/```json\n?|```/g, '').trim();

        let resultMap: Record<string, string>;
        try {
            resultMap = JSON.parse(cleanContent);
        } catch {
            console.warn("Failed to parse JSON response. Content:", cleanContent);
            // If parse fails, we can't recover easily with map approach, so return originals
            // But we could try a regex fallback for "key": "value" patterns if needed
            // For now, fail safe
            return { translations: request.texts };
        }

        // Reconstruct array ensuring order and existence
        const translations = request.texts.map((original, idx) => {
            const key = String(idx);
            if (Object.prototype.hasOwnProperty.call(resultMap, key)) {
                return resultMap[key] || original; // Handle null/empty string return
            }
            console.warn(`Missing key ${key} in translation response. Keeping original.`);
            return original;
        });

        return { translations };

    } catch (error) {
        console.error("Translation API Call Failed", error);
        return { translations: request.texts };
    }
}

// Batching utility
// Returns a map of original -> translated
export async function batchTranslate(
    items: string[],
    targetLang: 'zh-hant' | 'vi',
    progressCallback?: (completed: number, total: number) => void
): Promise<Map<string, string>> {
    const BATCH_SIZE = 10;
    const results = new Map<string, string>();

    // Remove duplicates to save tokens
    const uniqueItems = Array.from(new Set(items));
    const total = uniqueItems.length;
    let completed = 0;

    // Create chunks
    const chunks = [];
    for (let i = 0; i < total; i += BATCH_SIZE) {
        chunks.push(uniqueItems.slice(i, i + BATCH_SIZE));
    }

    // Process chunks with limited concurrency
    const CONCURRENCY = 3;

    for (let i = 0; i < chunks.length; i += CONCURRENCY) {
        const activeChunks = chunks.slice(i, i + CONCURRENCY);

        await Promise.all(activeChunks.map(async (batch) => {
            try {
                const response = await translateBatch({ texts: batch, targetLang });

                batch.forEach((original, idx) => {
                    results.set(original, response.translations[idx]);
                });

                completed += batch.length;
                if (progressCallback) progressCallback(completed, total);

            } catch (error) {
                console.error("Batch translation failed", error);
                batch.forEach((original) => {
                    results.set(original, original);
                });
            }
        }));
    }

    return results;
}
