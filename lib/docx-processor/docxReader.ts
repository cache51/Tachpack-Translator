import JSZip from 'jszip';

export async function unzipDocx(file: File): Promise<{ zip: JSZip; documentXml: string }> {
    const zip = await JSZip.loadAsync(file);
    const documentXml = await zip.file("word/document.xml")?.async("string");

    if (!documentXml) {
        throw new Error("Invalid DOCX: word/document.xml not found");
    }

    return { zip, documentXml };
}

export async function zipDocx(zip: JSZip, newDocumentXml: string): Promise<Blob> {
    // Update the document.xml in the zip
    zip.file("word/document.xml", newDocumentXml);

    // Generate the new blob
    return await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
