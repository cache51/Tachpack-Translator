"use client";

import { useState } from "react";
import { FileUpload } from "./FileUpload";
import { unzipDocx, zipDocx } from "../lib/docx-processor/docxReader";
import { extractTextNodes, replaceTextNodes } from "../lib/docx-processor/xmlTraverser";
import { parseGlossary, applyGlossary, GlossaryMap } from "../lib/translation/glossaryEngine";
import { batchTranslate } from "../lib/translation/llmService";
import { ArrowRight, Download, AlertCircle, CheckCircle, FileText } from "lucide-react";

export function TechpackTranslator() {
    const [docxFile, setDocxFile] = useState<File | null>(null);
    const [glossaryFile, setGlossaryFile] = useState<File | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0); // 0-100
    const [status, setStatus] = useState("");
    const [results, setResults] = useState<{ zhUrl: string; viUrl: string; debugUrl: string; stats: { totalSegments: number; translatedSegments: number; glossaryHits: number } } | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleProcess = async () => {
        if (!docxFile) return;
        setIsProcessing(true);
        setProgress(0);
        setError(null);
        setResults(null);

        try {
            // 1. Parse Glossary
            let glossary: GlossaryMap = new Map();
            if (glossaryFile) {
                setStatus("Parsing glossary...");
                glossary = await parseGlossary(glossaryFile);
            }

            // 2. Unzip Docx
            setStatus("Reading DOCX structure...");
            const { zip, documentXml } = await unzipDocx(docxFile);

            // 3. Extract Text
            setStatus("Extracting text content...");
            const nodes = extractTextNodes(documentXml);

            // Filter nodes that need translation
            // e.g. skip numbers, short alphanumeric codes if needed
            const translatableNodes = nodes.filter(n => /[a-zA-Z\u4e00-\u9fa5]/.test(n.original));
            const textsToTranslate = translatableNodes.map(n => n.original);

            setStatus(`Found ${textsToTranslate.length} text segments. Translating...`);

            // 4. Translate (Simulated Parallel for ZH and VI)
            // We'll do them sequentially here just to be safe in this prototype, 
            // or Promise.all if we are confident. Let's do Promise.all for speed.

            const translateTask = async (lang: 'zhHant' | 'vi') => {
                // Apply Glossary First
                // We can pre-fill the map with glossary hits
                const glossaryHits = new Map<string, string>();
                const neededFromLLM: string[] = [];

                textsToTranslate.forEach(text => {
                    const hit = applyGlossary(text, glossary, lang);
                    if (hit) {
                        glossaryHits.set(text, hit);
                    } else {
                        neededFromLLM.push(text);
                    }
                });

                // Call LLM for the rest
                // Note: batchTranslate handles duplicates internaly
                const llmTranslations = await batchTranslate(neededFromLLM, lang === 'zhHant' ? 'zh-hant' : 'vi', () => {
                    // rough progress update
                    // this is tricky with parallel tasks, but good enough
                    setProgress(p => Math.min(p + (100 / uniqueCount * 5), 90));
                });

                // Merge results
                const finalMap = new Map<string, string>();
                glossaryHits.forEach((v, k) => finalMap.set(k, v));
                llmTranslations.forEach((v, k) => finalMap.set(k, v));

                return { finalMap, glossaryHitCount: glossaryHits.size };
            };

            const uniqueCount = new Set(textsToTranslate).size || 1;

            const [{ finalMap: zhMap, glossaryHitCount: zhGlossaryHits }, { finalMap: viMap, glossaryHitCount: viGlossaryHits }] = await Promise.all([
                translateTask('zhHant'),
                translateTask('vi')
            ]);

            // 5. Reconstruct
            setStatus("Reconstructing documents...");

            const createBlob = async (map: Map<string, string>) => {
                const newNodes = nodes.map(node => {
                    if (map.has(node.original)) {
                        return { ...node, translated: map.get(node.original) };
                    }
                    return node;
                });
                const newXml = replaceTextNodes(documentXml, newNodes);
                const blob = await zipDocx(zip, newXml);
                return URL.createObjectURL(blob);
            };

            const zhUrl = await createBlob(zhMap);
            const viUrl = await createBlob(viMap);

            // Generate Debug Log
            const debugData = nodes.map(node => {
                const isNumericOrCode = !/[a-zA-Z\u4e00-\u9fa5]/.test(node.original);
                const hasTranslation = zhMap.has(node.original) || viMap.has(node.original);

                let status = "Translated (AI)";
                if (!hasTranslation) {
                    status = isNumericOrCode ? "Skipped (Numeric/Code)" : "Not Translated";
                }

                return {
                    id: node.id,
                    original: node.original,
                    zh: zhMap.get(node.original) || null,
                    vi: viMap.get(node.original) || null,
                    status: status
                };
            });

            const debugBlob = new Blob([JSON.stringify(debugData, null, 2)], { type: 'application/json' });
            const debugUrl = URL.createObjectURL(debugBlob);

            setResults({
                zhUrl,
                viUrl,
                debugUrl,
                stats: {
                    totalSegments: nodes.length,
                    translatedSegments: textsToTranslate.length,
                    glossaryHits: zhGlossaryHits + viGlossaryHits // Sum of glossary hits for both languages
                }
            });
            setProgress(100);
            setStatus("Complete!");

        } catch (e: unknown) {
            console.error(e);
            const msg = e instanceof Error ? e.message : "An unexpected error occurred";
            setError(msg);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-8 border-b border-gray-100">
                <h2 className="text-xl font-bold text-gray-900 mb-2">Upload Techpack</h2>
                <p className="text-gray-500">Upload your J.Crew formatted DOCX and an optional Glossary CSV.</p>
            </div>

            <div className="p-8 space-y-8">
                <div className="grid md:grid-cols-2 gap-6">
                    <FileUpload
                        label="Techpack (DOCX)"
                        accept=".docx"
                        selectedFile={docxFile}
                        onFileSelect={setDocxFile}
                        onClear={() => setDocxFile(null)}
                        required
                    />
                    <FileUpload
                        label="Glossary (CSV)"
                        accept=".csv"
                        selectedFile={glossaryFile}
                        onFileSelect={setGlossaryFile}
                        onClear={() => setGlossaryFile(null)}
                    />
                </div>

                {error && (
                    <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
                        <AlertCircle size={20} />
                        <p>{error}</p>
                    </div>
                )}

                {isProcessing && (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 space-y-3">
                        <div className="flex items-center justify-between text-sm font-medium text-indigo-900">
                            <span>{status}</span>
                            <span>{Math.round(progress)}%</span>
                        </div>
                        <div className="h-2 bg-indigo-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-indigo-600 transition-all duration-500 ease-out"
                                style={{ width: `${progress}%` }}
                            ></div>
                        </div>
                    </div>
                )}

                {!isProcessing && !results && (
                    <button
                        onClick={handleProcess}
                        disabled={!docxFile}
                        className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-bold text-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                    >
                        Start Translation <ArrowRight size={20} />
                    </button>
                )}

                {results && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="bg-green-50 border border-green-100 p-6 rounded-xl">
                            <h3 className="text-green-800 font-bold mb-4 flex items-center gap-2">
                                <CheckCircle size={20} /> Translation Complete
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <a
                                    href={results.zhUrl}
                                    download={`[ZH] ${docxFile?.name}`}
                                    className="flex items-center justify-center gap-2 bg-white border border-green-200 text-green-700 py-3 rounded-lg font-semibold hover:bg-green-50 transition-colors"
                                >
                                    <Download size={18} /> Download ZH-Hant
                                </a>
                                <a
                                    href={results.viUrl}
                                    download={`[VI] ${docxFile?.name}`}
                                    className="flex items-center justify-center gap-2 bg-white border border-green-200 text-green-700 py-3 rounded-lg font-semibold hover:bg-green-50 transition-colors"
                                >
                                    <Download size={18} /> Download Vietnamese
                                </a>
                                <a
                                    href={results.debugUrl}
                                    download={`debug_log_${docxFile?.name}.json`}
                                    className="col-span-2 flex items-center justify-center gap-2 bg-gray-100 border border-gray-200 text-gray-600 py-2 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
                                >
                                    <FileText size={16} /> Download Debug Log (JSON)
                                </a>
                            </div>
                        </div>
                        <button
                            onClick={() => { setResults(null); setDocxFile(null); }}
                            className="text-sm text-gray-500 hover:text-gray-900 mx-auto block"
                        >
                            Translate Another File
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
