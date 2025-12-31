/**
 * Simple XML traversal for DOCX.
 * DOCX text is stored in <w:t> nodes.
 * We need to extract them, translate them, and put them back.
 */

export interface TextNode {
    id: string; // unique identifier (e.g. index)
    original: string;
    translated?: string;
}

// Regex to find <w:t> tags. 
// Note: <w:t> can have attributes like xml:space="preserve".
// We use a non-greedy capturer for content.
const TEXT_NODE_REGEX = /<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g;

export function extractTextNodes(xml: string): TextNode[] {
    const nodes: TextNode[] = [];
    let match;
    let index = 0;

    // Clone regex for iteration
    const regex = new RegExp(TEXT_NODE_REGEX);

    while ((match = regex.exec(xml)) !== null) {
        const content = match[1];
        if (content.trim()) { // Skip empty nodes if desired, but sometimes preserving whitespace is important
            nodes.push({
                id: `node-${index++}`,
                original: content
            });
        }
    }

    return nodes;
}

export function replaceTextNodes(xml: string, nodes: TextNode[]): string {
    let nodeIndex = 0;

    // We can't just use simple replace because duplicate strings would match the first one.
    // We need to re-iterate and match by order.
    // WARNING: This assumes the text nodes are in the exact same order as extracted.

    return xml.replace(TEXT_NODE_REGEX, (fullMatch, content) => {
        // If content is empty/whitespace only and we skipped it during extraction, ignore
        if (!content.trim()) return fullMatch;

        const node = nodes[nodeIndex];

        // Safety check: ensure content matches (mostly) or we successfully aligned
        // Actually, if we just skipped purely empty ones, we can perform the same check

        if (node && node.original === content) {
            nodeIndex++; // Move to next node map
            // Replace content with translated content if available, else usage original
            // We need to escape XML entities in the translated text if we were inserting raw text
            const escapeXml = (unsafe: string) => unsafe.replace(/[<>&]/g, c => {
                switch (c) {
                    case '<': return '&lt;';
                    case '>': return '&gt;';
                    case '&': return '&amp;';
                }
                return c;
            });

            const replacement = escapeXml(node.translated || node.original);

            // Robust reconstruction of the tag
            // fullMatch is exactly: OpenTag + Content + CloseTag
            // We know CloseTag is </w:t> (length 6) based on regex
            const closeTag = '</w:t>';
            const openTagLength = fullMatch.length - closeTag.length - content.length;
            const openTag = fullMatch.substring(0, openTagLength);

            return `${openTag}${replacement}${closeTag}`;
        }

        // If we didn't match (e.g. skipped node), return as is
        return fullMatch;
    });
}
