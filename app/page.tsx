import { Header } from "@/components/Header";
import { TechpackTranslator } from "@/components/TechpackTranslator";

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1 w-full bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto space-y-8">
            {/* Promo / Intro */}
            <div className="text-center space-y-4 py-8">
              <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl text-balance">
                Translate Techpacks with Precision
              </h2>
              <p className="text-lg leading-8 text-gray-600 max-w-2xl mx-auto text-balance">
                Preserve formatting, enforce glossary terms, and automate multi-language techpack generation for J.Crew and other garment standards.
              </p>
            </div>

            {/* Main Workspace */}
            <TechpackTranslator />
          </div>
        </div>
      </main>
    </>
  );
}
