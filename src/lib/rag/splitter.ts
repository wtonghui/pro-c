import {
  RecursiveCharacterTextSplitter,
  SupportedTextSplitterLanguages,
  type RecursiveCharacterTextSplitterParams,
} from "@langchain/textsplitters"
import { Document } from "@langchain/core/documents"
import { loadDocumentWithLangChain } from "./loader"

type SupportedTextSplitterLanguage = (typeof SupportedTextSplitterLanguages)[number]

interface SplitConfig {
  chunkSize: number
  chunkOverlap: number
}

const DEFAULT_CONFIG: SplitConfig = {
  chunkSize: 500,
  chunkOverlap: 50,
}

export const langchainTextSplitterCode = (
  code: SupportedTextSplitterLanguage,
  config: SplitConfig = DEFAULT_CONFIG
) => {
  const splitterConfig: Partial<RecursiveCharacterTextSplitterParams> = config
  if (SupportedTextSplitterLanguages.includes(code)) {
    const languageSeparators = RecursiveCharacterTextSplitter.getSeparatorsForLanguage(code)
    splitterConfig.separators = languageSeparators
  }
  return new RecursiveCharacterTextSplitter(splitterConfig)
}

const langchainSplitDocument = async (documents: Document[], config: SplitConfig) => {
  const lang = (documents[0].metadata.lang as SupportedTextSplitterLanguage) || 'text'
  const splitterForDoc = langchainTextSplitterCode(lang, config)
  const allChunks = await splitterForDoc.splitDocuments(documents)
  return allChunks.map((chunk, idx) => {
    return new Document({
      pageContent: chunk.pageContent,
      metadata: {
        ...chunk.metadata,
        chunkIndex: idx,
        chunkSize: chunk.pageContent.length,
        totalChunks: allChunks.length,
      },
    })
  })
}

export async function splitTextByFile(
  buffer: Buffer | string,
  fileName: string,
  mimeType: string,
  userId?: string,
  config: SplitConfig = DEFAULT_CONFIG,
): Promise<Document[]> {
  const loadedDocs = await loadDocumentWithLangChain(
    buffer,
    fileName,
    mimeType,
    userId ? { userId } : undefined
  )

  if (!loadedDocs || loadedDocs.length === 0) {
    throw new Error(`Cannot load any content from ${fileName}`)
  }

  return langchainSplitDocument(loadedDocs, config)
}
