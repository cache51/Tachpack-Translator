import { Languages } from "lucide-react";
import Link from "next/link";

export function Header() {
    return (
        <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                <Link href="/" className="flex items-center gap-2 group">
                    <div className="bg-indigo-600 p-2 rounded-lg text-white group-hover:bg-indigo-700 transition-colors">
                        <Languages size={20} />
                    </div>
                    <div>
                        <h1 className="font-bold text-gray-900 text-lg leading-tight">Techpack Translator</h1>
                        <p className="text-xs text-gray-500 font-medium">Garment Industry Edition</p>
                    </div>
                </Link>
                <nav className="flex items-center gap-6">
                    <a href="#" className="text-sm font-medium text-gray-600 hover:text-indigo-600 transition-colors">How it Works</a>
                    <a href="#" className="text-sm font-medium text-gray-600 hover:text-indigo-600 transition-colors">Glossary Guide</a>
                    <div className="h-4 w-px bg-gray-300"></div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        System Ready
                    </div>
                </nav>
            </div>
        </header>
    );
}
