// ============================================================
// PCCS 配色判定ロジック（アクロマチック削除済み）
// ============================================================

export const SIMILAR_TONE_MAP = {
  v:   ["b", "s"],
  b:   ["v", "s", "lt", "sf"],
  s:   ["v", "b", "sf", "dp"],
  dp:  ["s", "sf", "d", "dk"],
  lt:  ["p", "sf", "b"],
  sf:  ["lt", "p", "ltg", "b", "s", "dp", "d", "g"],
  d:   ["sf", "g", "dp", "dk"],
  dk:  ["d", "dp", "dkg"],
  p:   ["lt", "sf", "ltg"],
  ltg: ["p", "sf", "g"],
  g:   ["ltg", "sf", "d", "dkg"],
  dkg: ["g", "dk"],
};

export const TONAL_TONES = ["sf", "d", "ltg", "g"];

export function hueDistance(h1, h2) {
  const d = Math.abs(h1 - h2);
  return Math.min(d, 24 - d);
}

export function toneRelation(t1, t2) {
  if (t1 === t2) return "same";
  if (SIMILAR_TONE_MAP[t1]?.includes(t2)) return "similar";
  return "different";
}

export function allTonesSimilarOrSame(colors) {
  const tones = colors.map(c => c.tone);
  for (let i = 0; i < tones.length; i++)
    for (let j = i+1; j < tones.length; j++)
      if (toneRelation(tones[i], tones[j]) === "different") return false;
  return true;
}

export function lightnessRange(colors) {
  const vals = colors.map(c => c.lightness);
  return Math.max(...vals) - Math.min(...vals);
}

function isNatural(c1, c2) {
  const dist = hueDistance(c1.hue, c2.hue);
  if (dist > 3) return false;
  const d1 = hueDistance(c1.hue, 8), d2 = hueDistance(c2.hue, 8);
  if (d1 < d2) return c1.lightness >= c2.lightness;
  if (d2 < d1) return c2.lightness >= c1.lightness;
  return true;
}
function isComplex(c1, c2) {
  const dist = hueDistance(c1.hue, c2.hue);
  if (dist === 0) return false;
  const d1 = hueDistance(c1.hue, 8), d2 = hueDistance(c2.hue, 8);
  if (d1 < d2) return c1.lightness <= c2.lightness;
  if (d2 < d1) return c2.lightness <= c1.lightness;
  return true;
}

export const HARMONY_DEFINITIONS = {
  カマイユ: {
    name: "カマイユ", colors: "2色",
    description: "色相・明度・彩度の差をほとんどなくした、一見単色に見えるような微妙な差の配色。色相差0〜1、同一〜類似トーン。",
    sampleCount: 2,
  },
  フォカマイユ: {
    name: "フォカマイユ", colors: "2色",
    description: "カマイユよりやや差がある配色。色相差2〜3の類似色相、同一〜類似トーン。",
    sampleCount: 2,
  },
  トーンオントーン: {
    name: "トーンオントーン", colors: "2色以上",
    description: "同系色相でトーンに明度差をつけた配色。色相差0〜3、明度差が大きい。",
    sampleCount: 2,
  },
  トーンイントーン: {
    name: "トーンイントーン", colors: "2色以上",
    description: "同一〜類似トーンで色相を自由に組み合わせた配色。色相差は中差以上（4以上）。",
    sampleCount: 3,
  },
  トーナル: {
    name: "トーナル", colors: "2色以上",
    description: "sf・d・ltg・gの中間色トーンだけでまとめた配色。色相は自由。",
    sampleCount: 3,
  },
  ドミナントトーン: {
    name: "ドミナントトーン", colors: "3色以上",
    description: "3色以上を同一〜類似トーンで統一した多色配色。色相は自由。",
    sampleCount: 3,
  },
  ドミナントカラー: {
    name: "ドミナントカラー", colors: "3色以上",
    description: "3色以上を同一〜類似色相（色相差0〜3）で統一した多色配色。トーンは自由。",
    sampleCount: 3,
  },
  ナチュラル: {
    name: "ナチュラル", colors: "2色以上",
    description: "黄（8:Y）に近い色相ほど明度を高くした自然な配色。色相差1〜3の類似色相。",
    sampleCount: 2,
  },
  コンプレックス: {
    name: "コンプレックス", colors: "2色以上",
    description: "黄（8:Y）に近い色相ほど明度を低くした、自然秩序に反する配色。",
    sampleCount: 2,
  },
  ビコロール: {
    name: "ビコロール", colors: "2色",
    description: "コントラストのある明快な2色配色。対照トーンや高彩度の対照色相が典型。",
    sampleCount: 2,
  },
  トリコロール: {
    name: "トリコロール", colors: "3色",
    description: "ビコロールと同様のコントラストある配色の3色版。",
    sampleCount: 3,
  },
  ダイアード: {
    name: "ダイアード", colors: "2色",
    description: "色相差12の補色配色。",
    sampleCount: 2,
  },
  スプリットコンプリメンタリー: {
    name: "スプリットコンプリメンタリー", colors: "3色",
    description: "補色の片方を左右に分裂させた3色配色（分裂補色配色）。",
    sampleCount: 3,
  },
  トライアド: {
    name: "トライアド", colors: "3色",
    description: "色相環を3等分した色相差8の3色配色。",
    sampleCount: 3,
  },
  テトラード: {
    name: "テトラード", colors: "4色",
    description: "色相環を4等分した色相差6の4色配色。2組のダイアードでもある。",
    sampleCount: 4,
  },
  ペンタード: {
    name: "ペンタード", colors: "5色",
    description: "トライアドに白と黒を組み合わせた5色配色。",
    sampleCount: 5,
  },
  ヘクサード: {
    name: "ヘクサード", colors: "6色",
    description: "色相差4の6等分配色、またはテトラードに白と黒を加えた配色。",
    sampleCount: 6,
  },
};

export const ALL_HARMONY_NAMES = Object.keys(HARMONY_DEFINITIONS);

export function identifyHarmonies(colors, hasWhite = false, hasBlack = false) {
  const results = [];
  const chromatic = colors.filter(c => c.tone !== "W" && c.tone !== "Bk");
  const nc = chromatic.length;
  if (nc === 0) return results;

  const allDists = [];
  for (let i = 0; i < nc; i++)
    for (let j = i+1; j < nc; j++)
      allDists.push(hueDistance(chromatic[i].hue, chromatic[j].hue));

  const maxDist = allDists.length > 0 ? Math.max(...allDists) : 0;
  const minDist = allDists.length > 0 ? Math.min(...allDists) : 0;
  const allSimilarHue = allDists.every(d => d <= 3);
  const allSameTone   = allTonesSimilarOrSame(chromatic);
  const lRange        = lightnessRange(chromatic);

  if (nc === 2) {
    const d  = hueDistance(chromatic[0].hue, chromatic[1].hue);
    const tr = toneRelation(chromatic[0].tone, chromatic[1].tone);
    if (d <= 1 && tr !== "different") results.push("カマイユ");
    if (d >= 2 && d <= 3 && tr !== "different") results.push("フォカマイユ");
    if (d === 12) results.push("ダイアード");
    const ld = Math.abs(chromatic[0].lightness - chromatic[1].lightness);
    if (d >= 8 || ld >= 4) results.push("ビコロール");
  }

  if (nc >= 2 && allSimilarHue && allSameTone && lRange >= 3) results.push("トーンオントーン");
  if (nc >= 2 && allSameTone && minDist >= 4) results.push("トーンイントーン");
  if (nc >= 2 && chromatic.every(c => TONAL_TONES.includes(c.tone))) results.push("トーナル");
  if (nc >= 3 && allSameTone)   results.push("ドミナントトーン");
  if (nc >= 3 && allSimilarHue) results.push("ドミナントカラー");

  if (nc >= 2) {
    let nat = true, cmp = true;
    for (let i = 0; i < nc; i++) for (let j = i+1; j < nc; j++) {
      if (!isNatural(chromatic[i], chromatic[j])) nat = false;
      if (!isComplex(chromatic[i], chromatic[j])) cmp = false;
    }
    if (nat) results.push("ナチュラル");
    if (cmp) results.push("コンプレックス");
  }

  if (nc === 3 && maxDist >= 8) results.push("トリコロール");

  if (nc === 3) {
    const hues = chromatic.map(c => c.hue);
    const d1 = hueDistance(hues[0],hues[1]), d2 = hueDistance(hues[1],hues[2]), d3 = hueDistance(hues[0],hues[2]);
    const sorted = [d1,d2,d3].sort((a,b)=>a-b);
    if (sorted.every(d => d >= 7 && d <= 9)) results.push("トライアド");

    for (let pivot = 0; pivot < 3; pivot++) {
      const h0 = hues[pivot];
      const others = hues.filter((_,i)=>i!==pivot);
      if (hueDistance(h0,others[0])>=10 && hueDistance(h0,others[1])>=10 && hueDistance(others[0],others[1])<=4)
        { results.push("スプリットコンプリメンタリー"); break; }
    }
  }

  if (nc === 4) {
    const hues = chromatic.map(c=>c.hue).sort((a,b)=>a-b);
    const ds = [hueDistance(hues[0],hues[1]),hueDistance(hues[1],hues[2]),hueDistance(hues[2],hues[3]),hueDistance(hues[3],hues[0])];
    if (ds.every(d => d >= 5 && d <= 7)) results.push("テトラード");
  }

  if (nc === 3 && hasWhite && hasBlack) {
    const hues = chromatic.map(c=>c.hue);
    const ds = [hueDistance(hues[0],hues[1]),hueDistance(hues[1],hues[2]),hueDistance(hues[0],hues[2])].sort((a,b)=>a-b);
    if (ds.every(d => d >= 7 && d <= 9)) results.push("ペンタード");
  }

  if (nc === 4 && hasWhite && hasBlack) results.push("ヘクサード");
  if (nc === 6 && !hasWhite && !hasBlack) {
    const hues = chromatic.map(c=>c.hue).sort((a,b)=>a-b);
    const ds = [];
    for (let i=0;i<5;i++) ds.push(hueDistance(hues[i],hues[i+1]));
    ds.push(hueDistance(hues[5],hues[0]));
    if (ds.every(d => d >= 3 && d <= 5)) results.push("ヘクサード");
  }

  return [...new Set(results)];
}
