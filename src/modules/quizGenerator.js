// ============================================================
// クイズ生成アルゴリズム
// ============================================================
import { COLOR_LIST, TONE_LABELS, HUE_LABELS, RAW_PCCS_COLORS } from "../data/pccsColors.js";
import { hueDistance, ALL_HARMONY_NAMES, HARMONY_DEFINITIONS, identifyHarmonies } from "./harmonyLogic.js";

export { ALL_HARMONY_NAMES };
export const ALL_TONE_NAMES = Object.keys(TONE_LABELS);

// 偶数色相のみ（トーン当て・色相番号別で使う）
export const EVEN_HUES = [2,4,6,8,10,12,14,16,18,20,22,24];

function randInt(min, max) { return Math.floor(Math.random()*(max-min))+min; }
export function pick(arr)  { return arr[Math.floor(Math.random()*arr.length)]; }
export function shuffle(arr) {
    const a=[...arr];
    for(let i=a.length-1;i>0;i--){const j=randInt(0,i+1);[a[i],a[j]]=[a[j],a[i]];}
    return a;
}

// ── 配色名当て ──
function byHue(hue) { return COLOR_LIST.filter(c=>c.hue===hue); }
function byTone(t)  { return COLOR_LIST.filter(c=>c.tone===t); }
function genDiad()  { const c=pick(COLOR_LIST),h2=((c.hue-1+12)%24)+1,c2=pick(byHue(h2)||[]); return c2?{colors:[c,c2]}:null; }
function genTriad() { const c=pick(COLOR_LIST),h2=((c.hue-1+8)%24)+1,h3=((c.hue-1+16)%24)+1,c2=pick(byHue(h2)),c3=pick(byHue(h3)); return c2&&c3?{colors:[c,c2,c3]}:null; }
function genTetrad(){ const c=pick(COLOR_LIST),hs=[((c.hue-1+6)%24)+1,((c.hue-1+12)%24)+1,((c.hue-1+18)%24)+1],cs=hs.map(h=>{const a=byHue(h);return a.length?pick(a):null;}); return cs.every(x=>x)?{colors:[c,...cs]}:null; }
function genDomTone(){const t=pick(ALL_TONE_NAMES),p=byTone(t);return p.length>=3?{colors:shuffle(p).slice(0,3+randInt(0,2))}:null;}
function genDomColor(){const c=pick(COLOR_LIST),p=COLOR_LIST.filter(x=>hueDistance(x.hue,c.hue)<=3&&x.id!==c.id);return p.length>=2?{colors:[c,...shuffle(p).slice(0,2+randInt(0,2))]}:null;}
function genCamaieu(){const c=pick(COLOR_LIST),p=COLOR_LIST.filter(x=>hueDistance(x.hue,c.hue)<=1&&x.id!==c.id);return p.length?{colors:[c,pick(p)]}:null;}
function genFaux(){const c=pick(COLOR_LIST),p=COLOR_LIST.filter(x=>{const d=hueDistance(x.hue,c.hue);return d>=2&&d<=3&&x.id!==c.id;});return p.length?{colors:[c,pick(p)]}:null;}
function genTonal(){const p=COLOR_LIST.filter(c=>["sf","d","ltg","g"].includes(c.tone));return p.length>=2?{colors:shuffle(p).slice(0,2+randInt(0,3))}:null;}
function genTonOnTone(){const c=pick(COLOR_LIST),p=COLOR_LIST.filter(x=>hueDistance(x.hue,c.hue)<=3&&Math.abs(x.lightness-c.lightness)>=3&&x.id!==c.id);return p.length?{colors:[c,pick(p)]}:null;}
function genSplit(){const c=pick(COLOR_LIST),comp=((c.hue-1+12)%24)+1,h2=((comp-2+24)%24)+1,h3=comp%24+1,c2=pick(byHue(h2)),c3=pick(byHue(h3));return c2&&c3?{colors:[c,c2,c3]}:null;}
const WH={id:"W",tone:"W",hue:0,hex:"#FFFFFF",pccs:"W",munsell:"N 9.5",lightness:9.5,chroma:0,toneName:"無彩色",hueLabel:"白"};
const BK={id:"Bk",tone:"Bk",hue:0,hex:"#1A1A1A",pccs:"Bk",munsell:"N 1.5",lightness:1.5,chroma:0,toneName:"無彩色",hueLabel:"黒"};
function genPentard(){const t=genTriad();return t?{colors:[...t.colors,WH,BK],hasWhite:true,hasBlack:true}:null;}
function genHexard(){const t=genTetrad();return t?{colors:[...t.colors,WH,BK],hasWhite:true,hasBlack:true}:null;}
function genNatural(){const c=pick(COLOR_LIST),p=COLOR_LIST.filter(x=>{const d=hueDistance(x.hue,c.hue);if(d===0||d>3)return false;const d1=hueDistance(c.hue,8),d2=hueDistance(x.hue,8);return d1<d2?c.lightness>=x.lightness:d2<d1?x.lightness>=c.lightness:true;});return p.length?{colors:[c,pick(p)]}:null;}
const GEN={ダイアード:genDiad,トライアド:genTriad,テトラード:genTetrad,ドミナントトーン:genDomTone,ドミナントカラー:genDomColor,カマイユ:genCamaieu,フォカマイユ:genFaux,トーナル:genTonal,トーンオントーン:genTonOnTone,スプリットコンプリメンタリー:genSplit,ペンタード:genPentard,ヘクサード:genHexard,ナチュラル:genNatural};

export function generateHarmonyQuiz() {
    const names=Object.keys(GEN);let g=null,target=null;
    for(let i=0;i<60;i++){target=pick(names);g=GEN[target]?.();if(g)break;}
    if(!g)return null;
    const hw=g.hasWhite||false,hb=g.hasBlack||false;
    const actual=identifyHarmonies(g.colors,hw,hb);
    if(!actual.length)actual.push(target);
    const correct=actual[0];
    const wrongs=shuffle(ALL_HARMONY_NAMES.filter(n=>!actual.includes(n))).slice(0,5);
    return{type:"harmony",colors:g.colors,correctAnswers:actual,allOptions:ALL_HARMONY_NAMES,choiceOptions:shuffle([correct,...wrongs]),hasWhite:hw,hasBlack:hb};
}

// ── トーン当て（全色相 or 指定色相番号） ──
export function generateToneQuiz(filterHue = null) {
    const pool = filterHue !== null
        ? COLOR_LIST.filter(c => c.hue === filterHue)
        : COLOR_LIST;
    if (!pool.length) return null;
    const color = pick(pool);
    const correct = color.tone;
    const wrongs = shuffle(ALL_TONE_NAMES.filter(t=>t!==correct)).slice(0,5);
    return{type:"tone",color,correctAnswer:correct,choiceOptions:shuffle([correct,...wrongs])};
}

// ── 色相環見ながらトーン当て ──
export function generateWheelToneQuiz() {
    const color = pick(COLOR_LIST);
    const correct = color.tone;
    const wrongs = shuffle(ALL_TONE_NAMES.filter(t=>t!==correct)).slice(0,5);
    return{type:"wheelTone",color,correctAnswer:correct,choiceOptions:shuffle([correct,...wrongs])};
}

// ── 色相番号当て（全トーン or 指定トーン） ──
export function generateHueQuiz(filterTone = null) {
    const pool = filterTone !== null
        ? COLOR_LIST.filter(c => c.tone === filterTone)
        : COLOR_LIST;
    if (!pool.length) return null;
    const color = pick(pool);
    const correct = color.hue;
    const allHues = [...new Set(pool.map(c=>c.hue))];
    const wrongs  = shuffle(allHues.filter(h=>h!==correct)).slice(0,5);
    const choiceOptions = shuffle([correct,...wrongs]);
    return{type:"hue",color,correctAnswer:correct,choiceOptions};
}

// ── マンセル値当て ──
export function generateMunsellQuiz() {
    const color = pick(COLOR_LIST);
    const correct = color.munsell;
    const wrongs = shuffle(COLOR_LIST.filter(c=>c.id!==color.id)).slice(0,5).map(c=>c.munsell);
    return{type:"munsell",color,correctAnswer:correct,choiceOptions:shuffle([correct,...wrongs])};
}
