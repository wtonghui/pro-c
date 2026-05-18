import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hybridSearch } from "@/lib/ai/hybrid-search";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const { query, knowledgeBaseIds } = await req.json();

  if (!query || !knowledgeBaseIds?.length) {
    return NextResponse.json(
      { error: "缺少查询或知识库ID" },
      { status: 400 }
    );
  }

  const results = await hybridSearch(query, knowledgeBaseIds, 10);

  return NextResponse.json({ results });
}
