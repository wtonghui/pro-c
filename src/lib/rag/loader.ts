import { Document } from '@langchain/core/documents'
import * as path from 'path'
import * as fs from 'fs'
import * as os from 'os'
import { JSONLoader } from "@langchain/classic/document_loaders/fs/json"
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv"
import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf'
import { TextLoader } from "@langchain/classic/document_loaders/fs/text"
import { DocxLoader } from "@langchain/community/document_loaders/fs/docx"
import { PPTXLoader } from "@langchain/community/document_loaders/fs/pptx"

export enum FileType {
  TEXT = 'text',
  MARKDOWN = 'markdown',
  TYPESCRIPT = 'typescript',
  JAVASCRIPT = 'javascript',
  PYTHON = 'python',
  JAVA = 'java',
  CPP = 'cpp',
  RUST = 'rust',
  JSON = 'json',
  CSV = 'csv',
  YAML = 'yaml',
  XML = 'xml',
  PDF = 'pdf',
  DOCX = 'docx',
  DOC = 'doc',
  PPTX = 'pptx',
  XLSX = 'xlsx',
}

export function detectFileType(fileName: string, mimeType?: string): FileType {
  const ext = path.extname(fileName).toLowerCase()

  if (mimeType) {
    if (mimeType.includes('json')) return FileType.JSON
    if (mimeType.includes('csv')) return FileType.CSV
    if (mimeType.includes('yaml') || mimeType.includes('yml')) return FileType.YAML
    if (mimeType.includes('xml')) return FileType.XML
    if (mimeType.includes('pdf')) return FileType.PDF
    if (mimeType.includes('word') || mimeType.includes('document')) return FileType.DOCX
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return FileType.XLSX
    if (mimeType.startsWith('text/')) return FileType.TEXT
  }

  switch (ext) {
    case '.txt': return FileType.TEXT
    case '.md': case '.markdown': return FileType.MARKDOWN
    case '.ts': case '.tsx': return FileType.TYPESCRIPT
    case '.js': case '.jsx': return FileType.JAVASCRIPT
    case '.py': return FileType.PYTHON
    case '.java': return FileType.JAVA
    case '.cpp': case '.cc': case '.cxx': case '.h': return FileType.CPP
    case '.rs': return FileType.RUST
    case '.json': return FileType.JSON
    case '.csv': return FileType.CSV
    case '.yaml': case '.yml': return FileType.YAML
    case '.xml': return FileType.XML
    case '.pdf': return FileType.PDF
    case '.docx': return FileType.DOCX
    case '.doc': return FileType.DOC
    case '.xlsx': case '.xls': return FileType.XLSX
    default: return FileType.TEXT
  }
}

function createTempFile(buffer: Buffer, fileName: string): { tempPath: string; cleanup: () => void } {
  const ext = path.extname(fileName)
  const tempDir = os.tmpdir()
  const tempPath = path.join(tempDir, `langchain-${Date.now()}${ext}`)
  fs.writeFileSync(tempPath, buffer)
  return {
    tempPath,
    cleanup: () => {
      try { fs.unlinkSync(tempPath) } catch { /* ignore */ }
    },
  }
}

async function loadTextFile(tempPath: string): Promise<Document[]> {
  const loader = new TextLoader(tempPath)
  return loader.load()
}

async function loadJsonFile(tempPath: string): Promise<Document[]> {
  const loader = new JSONLoader(tempPath, '')
  return loader.load()
}

async function loadCsvFile(tempPath: string): Promise<Document[]> {
  try {
    const loader = new CSVLoader(tempPath)
    return await loader.load()
  } catch (error) {
    console.warn('CSVLoader failed, falling back to TextLoader', error)
    return loadTextFile(tempPath)
  }
}

async function loadPdfFile(tempPath: string): Promise<Document[]> {
  const loader = new PDFLoader(tempPath)
  return loader.load()
}

async function loadDocxFile(tempPath: string): Promise<Document[]> {
  const loader = new DocxLoader(tempPath)
  return loader.load()
}

async function loadPptxFile(tempPath: string): Promise<Document[]> {
  const loader = new PPTXLoader(tempPath)
  return loader.load()
}

function enhanceTextDocuments(docs: Document[], fileType: FileType, fileName: string): Document[] {
  return docs.map((doc, idx) => {
    let pageContent = doc.pageContent
    let lang = 'text'

    if (
      fileType === FileType.TYPESCRIPT || fileType === FileType.JAVASCRIPT ||
      fileType === FileType.PYTHON || fileType === FileType.JAVA ||
      fileType === FileType.CPP || fileType === FileType.RUST
    ) {
      lang = getLanguageIdentifier(fileType)
      pageContent = `\`\`\`${lang}\n${pageContent}\n\`\`\``
    }

    if (fileType === FileType.MARKDOWN) {
      lang = 'markdown'
      pageContent = `# File: ${fileName}\n\n${pageContent}`
    }

    return new Document({
      pageContent,
      metadata: { lang, type: fileType, ...doc.metadata },
    })
  })
}

function getLanguageIdentifier(fileType: FileType): string {
  switch (fileType) {
    case FileType.TYPESCRIPT: return 'typescript'
    case FileType.JAVASCRIPT: return 'javascript'
    case FileType.PYTHON: return 'python'
    case FileType.JAVA: return 'java'
    case FileType.CPP: return 'cpp'
    case FileType.RUST: return 'rust'
    default: return 'text'
  }
}

async function loadWithSpecializedLoader(tempPath: string, fileType: FileType): Promise<Document[]> {
  switch (fileType) {
    case FileType.JSON: return loadJsonFile(tempPath)
    case FileType.CSV: return loadCsvFile(tempPath)
    case FileType.PDF: return loadPdfFile(tempPath)
    case FileType.DOCX: return loadDocxFile(tempPath)
    case FileType.PPTX: return loadPptxFile(tempPath)
    default: return loadTextFile(tempPath)
  }
}

export async function loadDocumentWithLangChain(
  buffer: Buffer | string,
  fileName: string,
  mimeType?: string,
  metadata?: Record<string, unknown>
): Promise<Document[]> {
  const fileType = detectFileType(fileName, mimeType)
  const { tempPath, cleanup } = createTempFile(buffer as Buffer, fileName)

  try {
    let docs = await loadWithSpecializedLoader(tempPath, fileType)
    docs = enhanceTextDocuments(docs, fileType, fileName)
    docs = docs.map((doc, idx) => {
      return new Document({
        pageContent: doc.pageContent,
        metadata: {
          source: fileName,
          type: fileType,
          loadedAt: new Date().toISOString(),
          docIndex: idx,
          ...metadata,
          ...doc.metadata,
        },
      })
    })
    return docs
  } finally {
    cleanup()
  }
}

export async function loadDocumentsWithLangChain(
  files: Array<{
    buffer: Buffer
    name: string
    mimeType?: string
    metadata?: Record<string, unknown>
  }>
): Promise<Document[]> {
  const results = await Promise.all(
    files.map(file =>
      loadDocumentWithLangChain(file.buffer, file.name, file.mimeType, file.metadata)
    )
  )
  return results.flat()
}
