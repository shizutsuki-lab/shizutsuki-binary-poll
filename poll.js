// netlify/functions/poll.js
//
// 全ユーザー共通の投票データを Netlify Blobs（Netlifyに標準搭載の無料データストア）に保存する。
// Netlify上にデプロイすると、APIキーなどを自分で発行・設定しなくても
// このFunction内から自動的にBlobsへ安全にアクセスできる。
//
// GET  /.netlify/functions/poll      → 現在の集計結果を返す
// POST /.netlify/functions/poll      → { choice: 1 or 2 } を受け取り、票を1増やして結果を返す

import { getStore } from "@netlify/blobs";

const STORE_NAME = "binary-poll";
const KEY_NAME = "counts";

function corsHeaders() {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
}

export default async (req) => {
  const store = getStore(STORE_NAME);

  if (req.method === "GET") {
    const data = (await store.get(KEY_NAME, { type: "json" })) || {
      vote1: 0,
      vote2: 0,
    };
    return new Response(JSON.stringify(data), { headers: corsHeaders() });
  }

  if (req.method === "POST") {
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return new Response(JSON.stringify({ error: "invalid_json" }), {
        status: 400,
        headers: corsHeaders(),
      });
    }

    const choice = body && body.choice;
    if (choice !== 1 && choice !== 2) {
      return new Response(JSON.stringify({ error: "invalid_choice" }), {
        status: 400,
        headers: corsHeaders(),
      });
    }

    // 読み込み→加算→書き込み。
    // 同時アクセスが極端に集中した場合、ごく稀に1票のずれが起き得るが、
    // note記事の読者投票用途としては実用上問題ない設計としている。
    const current = (await store.get(KEY_NAME, { type: "json" })) || {
      vote1: 0,
      vote2: 0,
    };

    if (choice === 1) {
      current.vote1 = (current.vote1 || 0) + 1;
    } else {
      current.vote2 = (current.vote2 || 0) + 1;
    }

    await store.setJSON(KEY_NAME, current);

    return new Response(JSON.stringify(current), { headers: corsHeaders() });
  }

  return new Response(JSON.stringify({ error: "method_not_allowed" }), {
    status: 405,
    headers: corsHeaders(),
  });
};
