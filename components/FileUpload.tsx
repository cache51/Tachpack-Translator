"use client";

import { Upload, CheckCircle, X } from "lucide-react";
import { useCallback, useState } from "react";
import { clsx } from "clsx";

interface FileUploadProps {
    label: string;
    accept: string;
    onFileSelect: (file: File) => void;
    selectedFile: File | null;
    onClear: () => void;
    required?: boolean;
}

export function FileUpload({ label, accept, onFileSelect, selectedFile, onClear, required }: FileUploadProps) {
    const [isDragging, setIsDragging] = useState(false);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            onFileSelect(e.dataTransfer.files[0]);
        }
    }, [onFileSelect]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            onFileSelect(e.target.files[0]);
        }
    };

    if (selectedFile) {
        return (
            <div className="relative border-2 border-indigo-100 bg-indigo-50 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="bg-indigo-600 p-3 rounded-lg text-white">
                        <CheckCircle size={24} />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-gray-500">{label}</p>
                        <p className="font-semibold text-gray-900 truncate max-w-[200px]" title={selectedFile.name}>{selectedFile.name}</p>
                        <p className="text-xs text-gray-400">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                </div>
                <button onClick={onClear} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                    <X size={20} />
                </button>
            </div>
        )
    }

    return (
        <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={clsx(
                "relative border-2 border-dashed rounded-xl p-8 transition-all duration-200 text-center cursor-pointer",
                isDragging ? "border-indigo-500 bg-indigo-50 scale-[1.01]" : "border-gray-300 hover:border-gray-400 hover:bg-gray-50",
                required && !selectedFile ? "bg-white" : ""
            )}
        >
            <input
                type="file"
                accept={accept}
                onChange={handleChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="flex flex-col items-center gap-3">
                <div className={clsx("p-3 rounded-lg", isDragging ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 text-gray-400")}>
                    <Upload size={24} />
                </div>
                <div>
                    <p className="font-semibold text-gray-900">Click or drag {label}</p>
                    <p className="text-sm text-gray-500 mt-1">Supports {accept.split(',').join(', ')}</p>
                </div>
            </div>
        </div>
    );
}
