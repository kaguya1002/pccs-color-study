// ============================================================
// PCCS Color Master — メインアプリ v3
// ============================================================
import { COLOR_LIST, TONE_LABELS, RAW_PCCS_COLORS, HUE_LABELS } from "../src/data/pccsColors.js";
import {
    generateHarmonyQuiz, generateToneQuiz, generateWheelToneQuiz,
    generateHueQuiz, generateMunsellQuiz,
    ALL_HARMONY_NAMES, ALL_TONE_NAMES, EVEN_HUES, shuffle, pick
} from "../src/modules/quizGenerator.js";
import { HARMONY_DEFINITIONS } from "../src/modules/harmonyLogic.js";

// ─── 状態 ───
const state = {
    currentQuizType: null,   // "harmony"|"tone"|"hue"|"munsell"|"wheelTone"
    filterTone: null,        // 色相番号当てで絞るトーン
    filterHue: null,         // トーン当てで絞る色相番号
    answerMode: "choice",
    currentQuiz: null,
    answered: false,
    multiSelected: new Set(),
    score: { correct:0, total:0 },
    sessionQueue: [],
    sessionIndex: 0,
    sessionTotal: 0,
    cardFilter: "all",
    progressTab: "hue",
    progressFilterTone: null,  // サイドバー：色相当て進捗でトーン絞り
    progressFilterHue: null,   // サイドバー：トーン当て進捗で色相絞り
    progress: loadProgress(),
    // リプレイ用に最後の設定を保存
    lastConfig: null,
};

// ─── SRS ───
function loadProgress() { try{return JSON.parse(localStorage.getItem("pccs_progress")||"{}");}catch{return{};} }
function saveProgress() { try{localStorage.setItem("pccs_progress",JSON.stringify(state.progress));}catch{} }
function getStatus(qt, id) {
    const p=state.progress[`${qt}::${id}`];
    if(!p) return "new";
    return p.correct>=3?"mastered":"learning";
}
function recordAnswer(qt, id, ok) {
    const k=`${qt}::${id}`;
    if(!state.progress[k]) state.progress[k]={correct:0,wrong:0};
    if(ok) state.progress[k].correct++;
    else { state.progress[k].wrong++; state.progress[k].correct=Math.max(0,state.progress[k].correct-1); }
    saveProgress();
}

// ─── ユーティリティ ───
const el  = id => document.getElementById(id);
const qsa = (s,p=document) => [...p.querySelectorAll(s)];
function getContrastColor(hex) {
    const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
    return (0.299*r+0.587*g+0.114*b)/255>0.5?"#2c3e50":"#ffffff";
}

// ─── 画面遷移 ───
function switchScreen(id) {
    qsa(".screen").forEach(s=>{
        s.classList.toggle("active",s.id===id);
        s.classList.toggle("hidden",s.id!==id);
    });
    if(id==="wheel-screen") setTimeout(renderHueWheel,60);
    if(id==="cards-screen") renderColorCards();
    if(id==="list-screen")  renderHarmonyList();
}
window.switchScreen = switchScreen;

function returnToHome() { switchScreen("setup-screen"); updateProgressDisplay(); }
window.returnToHome = returnToHome;

// ─── ホーム：クイズ種別カード選択 ───
window.selectQuizType = function(qt) {
    state.currentQuizType = qt;
    el("config-title").textContent = {
        harmony:"配色名当て", tone:"トーン当て",
        hue:"色相番号当て", munsell:"マンセル値当て", wheelTone:"色相環でトーン当て"
    }[qt] || qt;

    // サブ設定の表示切替
    qsa(".sub-config").forEach(d=>d.classList.add("hidden"));
    if(qt==="hue")      { el("hue-config").classList.remove("hidden"); buildHueToneButtons(); }
    if(qt==="tone")     { el("tone-config").classList.remove("hidden"); buildToneHueButtons(); }
    if(qt==="harmony")  { el("harmony-config").classList.remove("hidden"); }
    if(qt==="munsell")  { el("other-config").classList.remove("hidden"); }
    // wheelToneは常にボタン全候補なので回答方式設定不要

    switchScreen("config-screen");
};

// 色相番号当て：トーン別ボタン生成
function buildHueToneButtons() {
    const container = el("hue-tone-btns");
    if(container.children.length) return;
    ALL_TONE_NAMES.forEach(tone => {
        const btn = document.createElement("button");
        btn.className = "tone-sel-btn";
        btn.textContent = `${tone} — ${TONE_LABELS[tone]?.name}`;
        btn.dataset.val = tone;
        btn.addEventListener("click", () => {
            qsa("#hue-tone-btns .tone-sel-btn").forEach(b=>b.classList.remove("active"));
            btn.classList.add("active");
            state.filterTone = tone;
        });
        container.appendChild(btn);
    });
    // ラジオ変更
    qsa("input[name='hue-scope']").forEach(r => r.addEventListener("change", ()=>{
        const byTone = r.value==="by-tone";
        el("hue-tone-select-wrap").classList.toggle("hidden",!byTone);
        if(!byTone) state.filterTone = null;
    }));
}

// トーン当て：色相別ボタン生成（偶数のみ）
function buildToneHueButtons() {
    const container = el("tone-hue-btns");
    if(container.children.length) return;
    EVEN_HUES.forEach(hue => {
        const btn = document.createElement("button");
        btn.className = "tone-sel-btn";
        btn.textContent = `${hue}: ${HUE_LABELS[hue]||hue}`;
        btn.dataset.val = hue;
        btn.addEventListener("click", () => {
            qsa("#tone-hue-btns .tone-sel-btn").forEach(b=>b.classList.remove("active"));
            btn.classList.add("active");
            state.filterHue = hue;
        });
        container.appendChild(btn);
    });
    qsa("input[name='tone-scope']").forEach(r => r.addEventListener("change", ()=>{
        const byHue = r.value==="by-hue";
        el("tone-hue-select-wrap").classList.toggle("hidden",!byHue);
        if(!byHue) state.filterHue = null;
    }));
}

// ─── プログレスタブ ───
window.switchProgressTab = function(tab) {
    state.progressTab = tab;
    state.progressFilterTone = null;
    state.progressFilterHue  = null;
    qsa("[data-ptab]").forEach(b=>b.classList.toggle("active",b.dataset.ptab===tab));
    buildProgressFilter();
    updateProgressDisplay();
};

function buildProgressFilter() {
    const row = el("progress-filter-row");
    row.innerHTML = "";
    if(state.progressTab==="hue") {
        // トーン別絞り込みセレクト
        const sel = document.createElement("select");
        sel.innerHTML = `<option value="">全トーン</option>`+
            ALL_TONE_NAMES.map(t=>`<option value="${t}">${t} — ${TONE_LABELS[t]?.name}</option>`).join("");
        sel.addEventListener("change",()=>{
            state.progressFilterTone = sel.value||null;
            updateProgressDisplay();
        });
        row.appendChild(sel);
    } else if(state.progressTab==="tone") {
        // 色相別絞り込みセレクト
        const sel = document.createElement("select");
        sel.innerHTML = `<option value="">全色相</option>`+
            EVEN_HUES.map(h=>`<option value="${h}">${h}: ${HUE_LABELS[h]||h}</option>`).join("");
        sel.addEventListener("change",()=>{
            state.progressFilterHue = sel.value?parseInt(sel.value):null;
            updateProgressDisplay();
        });
        row.appendChild(sel);
    }
}

function updateProgressDisplay() {
    const qt  = state.progressTab;
    let pool;
    if(qt==="hue") {
        pool = state.progressFilterTone
            ? COLOR_LIST.filter(c=>c.tone===state.progressFilterTone)
            : COLOR_LIST;
    } else if(qt==="tone") {
        pool = state.progressFilterHue
            ? COLOR_LIST.filter(c=>c.hue===state.progressFilterHue)
            : COLOR_LIST;
    } else {
        pool = COLOR_LIST;
    }
    const ids = [...new Set(pool.map(c=>c.id))];
    let nw=0,lrn=0,mst=0;
    ids.forEach(id=>{ const s=getStatus(qt,id); if(s==="new")nw++; else if(s==="mastered")mst++; else lrn++; });
    el("stat-new").textContent=nw;
    el("stat-learning").textContent=lrn;
    el("stat-mastered").textContent=mst;
}

window.showStatusList = function(status) {
    const qt=state.progressTab;
    el("status-list-title").textContent=`${{new:"未学習",learning:"学習中",mastered:"定着済み"}[status]} — ${qt}`;
    const ids=[...new Set(COLOR_LIST.map(c=>c.id))];
    const filtered=ids.filter(id=>getStatus(qt,id)===status);
    const container=el("status-list-container");
    container.innerHTML="";
    if(!filtered.length){container.innerHTML=`<p style="color:var(--sub-text);padding:20px">該当なし</p>`;}
    else{COLOR_LIST.filter(c=>filtered.includes(c.id)).forEach(c=>container.appendChild(makeColorCard(c)));}
    switchScreen("status-list-screen");
};

window.resetProgress = function() {
    if(!confirm("全ての進捗をリセットしますか？"))return;
    state.progress={};saveProgress();updateProgressDisplay();
};

// ─── クイズ開始 ───
window.initiateQuiz = function() {
    const qt = state.currentQuizType;
    if(!qt){alert("種別を選んでください");return;}

    // 絞り込み確認
    const hueScopeEl  = document.querySelector("input[name='hue-scope']:checked");
    const toneScopeEl = document.querySelector("input[name='tone-scope']:checked");
    const filterTone = (qt==="hue" && hueScopeEl?.value==="by-tone") ? state.filterTone : null;
    const filterHue  = (qt==="tone" && toneScopeEl?.value==="by-hue") ? state.filterHue : null;

    if(qt==="hue" && hueScopeEl?.value==="by-tone" && !filterTone){
        alert("トーンを選択してください");return;
    }
    if(qt==="tone" && toneScopeEl?.value==="by-hue" && !filterHue){
        alert("色相番号を選択してください");return;
    }

    // wheelTone / tone / hue は常に全候補ボタン
    if(qt==="wheelTone"||qt==="tone"||qt==="hue") {
        state.answerMode = "buttons";
    } else if(qt==="harmony") {
        state.answerMode = el("harmony-mode-select")?.value||"buttons";
    } else {
        // munsell: 4〜6択のみ（タイピング廃止）
        state.answerMode = "choice";
    }

    const count = parseInt(el("count-select").value)||10;
    state.score={correct:0,total:0};
    state.sessionIndex=0;

    // 設定保存（リプレイ用）
    state.lastConfig={qt,filterTone,filterHue,count,answerMode:state.answerMode};

    // キュー生成：完全ランダムで指定数分
    state.sessionQueue=Array.from({length:count},()=>genQuiz(qt,filterTone,filterHue)).filter(Boolean);
    state.sessionTotal=state.sessionQueue.length;
    if(!state.sessionTotal){alert("問題を生成できませんでした");return;}

    switchScreen("quiz-screen");
    loadNextFromQueue();
};

function genQuiz(qt, filterTone, filterHue) {
    switch(qt) {
        case "harmony":   return generateHarmonyQuiz();
        case "tone":      return generateToneQuiz(filterHue);
        case "wheelTone": return generateWheelToneQuiz();
        case "hue":       return generateHueQuiz(filterTone);
        case "munsell":   return generateMunsellQuiz();
        default:          return null;
    }
}

// ─── リプレイ ───
window.replayQuiz = function() {
    if(!state.lastConfig) { returnToHome(); return; }
    const {qt,filterTone,filterHue,count,answerMode} = state.lastConfig;
    state.answerMode = answerMode;
    state.score={correct:0,total:0};
    state.sessionIndex=0;
    state.sessionQueue=Array.from({length:count},()=>genQuiz(qt,filterTone,filterHue)).filter(Boolean);
    state.sessionTotal=state.sessionQueue.length;
    switchScreen("quiz-screen");
    loadNextFromQueue();
};

function loadNextFromQueue() {
    if(state.sessionIndex>=state.sessionTotal){showFinalResult();return;}
    state.currentQuiz=state.sessionQueue[state.sessionIndex];
    state.answered=false;
    state.multiSelected=new Set();
    renderQuiz(state.currentQuiz);
}

// ─── クイズ描画 ───
function renderQuiz(quiz) {
    if(!quiz){state.sessionIndex++;loadNextFromQueue();return;}

    const pct=(state.sessionIndex/state.sessionTotal)*100;
    el("progress-bar").style.width=pct+"%";
    el("counter").textContent=`${state.sessionIndex+1} / ${state.sessionTotal}`;
    el("badge").textContent={harmony:"配色名",tone:"トーン",wheelTone:"トーン(色相環)",hue:"色相番号",munsell:"マンセル"}[quiz.type]||quiz.type;

    el("result-msg").textContent="";
    el("correct-name").textContent="";
    el("correct-tags").innerHTML="";
    el("harmony-def").textContent="";
    el("action-btn").classList.add("hidden");

    // 色表示
    el("color-card").classList.add("hidden");
    el("harmony-card").classList.add("hidden");
    el("wheel-quiz-card").classList.add("hidden");

    if(quiz.type==="harmony"){
        el("harmony-card").classList.remove("hidden");
        const sw=el("harmony-swatches");sw.innerHTML="";
        quiz.colors.forEach(c=>{
            const d=document.createElement("div");
            d.className="harmony-swatch";
            d.style.background=c.hex;
            if(c.hex==="#FFFFFF")d.style.border="2px solid var(--border)";
            sw.appendChild(d);
        });
    } else if(quiz.type==="wheelTone"){
        // 色相環全体が同トーン → 単色カードで色を表示
        el("color-card").classList.remove("hidden");
        el("color-card").style.background=quiz.color.hex;
    } else {
        el("color-card").classList.remove("hidden");
        el("color-card").style.background=quiz.color.hex;
    }

    const qmap={
        harmony:"この配色の名前を選んでください（複数正解あり）",
        tone:"この色のトーンは何でしょう？",
        wheelTone:"この色のトーンは何でしょう？",
        hue:"この色のPCCS色相番号は何でしょう？",
        munsell:"この色のマンセル値はどれでしょう？",
    };
    el("quiz-question").textContent=qmap[quiz.type]||"";

    const isTyping=state.answerMode==="typing";
    el("typing-area").classList.toggle("hidden",!isTyping);
    el("choice-area").classList.toggle("hidden",isTyping);
    if(isTyping){
        const inp=el("answer-input");inp.value="";inp.disabled=false;
        setTimeout(()=>inp.focus(),100);
    } else {
        renderChoiceButtons(quiz);
    }
}

function drawMiniWheel(highlightColor) {
    const canvas=el("wheel-quiz-canvas");
    const ctx=canvas.getContext("2d");
    const size=canvas.width,cx=size/2,cy=size/2;
    const outerR=size/2-12,innerR=outerR*0.34;
    ctx.clearRect(0,0,size,size);
    for(let h=1;h<=24;h++){
        const sA=((h-1.5)/24)*Math.PI*2-Math.PI/2;
        const eA=((h-0.5)/24)*Math.PI*2-Math.PI/2;
        const hex=RAW_PCCS_COLORS["v"]?.[h]?.hex||null;
        ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,outerR,sA,eA);ctx.closePath();
        if(hex){
            ctx.fillStyle=hex;ctx.fill();
            const isHL=hex.toLowerCase()===highlightColor.hex.toLowerCase();
            ctx.strokeStyle=isHL?"#2d3436":"#fff";ctx.lineWidth=isHL?4:1;ctx.stroke();
        } else {
            ctx.fillStyle="#fafbfc";ctx.fill();
            ctx.strokeStyle="#ecf0f1";ctx.lineWidth=1;ctx.stroke();
        }
    }
    ctx.beginPath();ctx.arc(cx,cy,innerR,0,Math.PI*2);
    ctx.fillStyle="#fafbfc";ctx.fill();
    ctx.strokeStyle="#ecf0f1";ctx.lineWidth=1;ctx.stroke();
}

// ─── 選択肢ボタン ───
function renderChoiceButtons(quiz) {
    const grid=el("choice-grid");grid.innerHTML="";
    el("idk-btn").classList.remove("disabled","hidden");
    el("multi-submit-btn").classList.add("hidden");

    const isHarmonyAll=quiz.type==="harmony"&&state.answerMode==="buttons";
    const isAllButtons=quiz.type==="wheelTone"||quiz.type==="tone"||quiz.type==="hue";
    // harmony全候補: flex-wrap / それ以外全候補: 2col or 3col / 択問題: 2col
    grid.classList.toggle("grid-2col", !isHarmonyAll);
    if(isHarmonyAll){el("multi-submit-btn").classList.remove("hidden");el("idk-btn").classList.add("hidden");}
    if(isAllButtons){el("idk-btn").classList.add("hidden");}

    let options;
    if(isHarmonyAll) options=ALL_HARMONY_NAMES;
    else if(quiz.type==="wheelTone"||quiz.type==="tone") options=ALL_TONE_NAMES;
    else if(quiz.type==="hue") options=quiz.color.tone==="v" ? [...new Set(COLOR_LIST.map(c=>c.hue))].sort((a,b)=>a-b) : EVEN_HUES;
    else options=quiz.choiceOptions||[];

    options.forEach(opt=>{
        const btn=document.createElement("button");
        btn.className="choice-btn";btn.dataset.val=String(opt);
        if(quiz.type==="tone"||quiz.type==="wheelTone"){
            btn.textContent=`${opt} — ${TONE_LABELS[opt]?.name||opt}`;
        } else if(quiz.type==="hue"){
            // 数字のみ表示
            btn.textContent=String(opt);
        } else {
            btn.textContent=opt;
        }
        if(isHarmonyAll){
            btn.addEventListener("click",()=>toggleMultiSelect(btn,opt));
        } else {
            btn.addEventListener("click",()=>submitChoice(opt));
        }
        grid.appendChild(btn);
    });
}

function toggleMultiSelect(btn,val){
    if(state.answered)return;
    if(state.multiSelected.has(val)){state.multiSelected.delete(val);btn.classList.remove("selected");}
    else{state.multiSelected.add(val);btn.classList.add("selected");}
}

window.submitMultiAnswer=function(){
    if(state.answered)return;
    processAnswer([...state.multiSelected],true);
};
window.submitChoice=function(val){
    if(state.answered)return;
    processAnswer(val,false);
};

// ─── 回答処理 ───
function processAnswer(selected,isMulti){
    if(state.answered)return;
    state.answered=true;
    const quiz=state.currentQuiz;
    state.score.total++;

    let isCorrect=false,correctAnswers=[];
    if(quiz.type==="harmony"){
        correctAnswers=quiz.correctAnswers;
        if(isMulti&&Array.isArray(selected)){
            const hasCorrect=selected.some(s=>correctAnswers.includes(s));
            const hasWrong=selected.some(s=>!correctAnswers.includes(s));
            isCorrect=hasCorrect&&!hasWrong&&selected.length>0;
        } else {
            isCorrect=selected!==null&&correctAnswers.includes(selected);
        }
    } else {
        correctAnswers=[String(quiz.correctAnswer)];
        isCorrect=selected!==null&&String(selected)===String(quiz.correctAnswer);
    }
    if(isCorrect)state.score.correct++;

    // SRS記録
    if(quiz.type==="hue"||quiz.type==="tone"||quiz.type==="munsell"){
        recordAnswer(quiz.type,quiz.color?.id||"?",isCorrect);
    }

    // ボタン色付け
    qsa(".choice-btn").forEach(btn=>{
        btn.classList.add("disabled");
        const v=btn.dataset.val;
        if(quiz.type==="harmony"){
            if(correctAnswers.includes(v))btn.classList.add("reveal");
            if(isMulti){
                if(state.multiSelected.has(v)&&!correctAnswers.includes(v))btn.classList.add("wrong");
                if(state.multiSelected.has(v)&&correctAnswers.includes(v))btn.classList.add("correct");
            } else {
                if(v===String(selected)&&!isCorrect)btn.classList.add("wrong");
                if(v===String(selected)&&isCorrect)btn.classList.add("correct");
            }
        } else {
            if(v===String(quiz.correctAnswer))btn.classList.add("reveal");
            if(v===String(selected)&&!isCorrect)btn.classList.add("wrong");
        }
        btn.classList.remove("selected");
    });
    el("idk-btn")?.classList.add("disabled");
    el("multi-submit-btn")?.classList.add("hidden");

    // フィードバック
    const msg=el("result-msg");
    msg.textContent=isCorrect?"✓ 正解！":"✗ 不正解";
    msg.style.color=isCorrect?"var(--success)":"var(--error)";
    el("correct-name").textContent="";
    if(quiz.type==="harmony"){
        el("correct-tags").innerHTML=correctAnswers.map(a=>`<span class="correct-tag">${a}</span>`).join("");
        const def=HARMONY_DEFINITIONS[correctAnswers[0]];
        if(def)el("harmony-def").textContent=def.description;
    } else {
        const txt=quiz.type==="tone"||quiz.type==="wheelTone"
            ?`${quiz.correctAnswer} — ${TONE_LABELS[quiz.correctAnswer]?.name||""}`
            :quiz.type==="hue"?`${quiz.correctAnswer}: ${HUE_LABELS[quiz.correctAnswer]||""}`
            :quiz.correctAnswer;
        el("correct-name").textContent=isCorrect?"":("正解: "+txt);
    }
    el("action-btn").classList.remove("hidden");
}

window.handleNext=function(){state.sessionIndex++;loadNextFromQueue();};

// キーボード操作
document.addEventListener("DOMContentLoaded",()=>{
    // answer-input 専用 Enter（タイピングモード）
    el("answer-input")?.addEventListener("keydown",e=>{
        if(e.key!=="Enter")return;
        if(state.answered){handleNext();return;}
        processAnswer(e.target.value.trim()||null,false);
        e.target.disabled=true;
    });

    // グローバル Enter: クイズ画面で回答済みなら次へ
    document.addEventListener("keydown",e=>{
        if(e.key!=="Enter")return;
        // テキスト入力中は除外（answer-input が処理）
        if(document.activeElement===el("answer-input"))return;
        // モーダルが開いている場合は除外
        if(!el("color-modal").classList.contains("hidden"))return;
        // クイズ画面かつ回答済みのときだけ次へ
        const quizScreen=document.getElementById("quiz-screen");
        if(quizScreen&&quizScreen.classList.contains("active")&&state.answered){
            handleNext();
        }
    });

    el("modal-close-btn").addEventListener("click",()=>el("color-modal").classList.add("hidden"));
    el("color-modal").addEventListener("click",e=>{if(e.target===el("color-modal"))el("color-modal").classList.add("hidden");});
    initWheelTooltip();
    buildProgressFilter();
    updateProgressDisplay();
});

// ─── 最終結果 ───
function showFinalResult(){
    const acc=state.score.total>0?Math.round(state.score.correct/state.score.total*100):0;
    el("accuracy-val").textContent=acc;
    el("correct-count").textContent=state.score.correct;
    el("total-count").textContent=state.score.total;
    switchScreen("result-screen");
    updateProgressDisplay();
}

// ─── 配色辞典 ───
function renderHarmonyList(){
    const list=el("harmony-list");
    if(list.children.length)return;
    Object.entries(HARMONY_DEFINITIONS).forEach(([name,def])=>{
        const card=document.createElement("div");card.className="ref-card";
        const count=def.sampleCount||3;
        let swatchHtml="";
        if(name==="ペンタード"){
            swatchHtml=[...shuffle(COLOR_LIST).slice(0,3),{hex:"#FFFFFF"},{hex:"#1A1A1A"}].map(c=>swEl(c.hex,22)).join("");
        } else if(name==="ヘクサード"){
            swatchHtml=[...shuffle(COLOR_LIST).slice(0,4),{hex:"#FFFFFF"},{hex:"#1A1A1A"}].map(c=>swEl(c.hex,20)).join("");
        } else {
            swatchHtml=shuffle(COLOR_LIST).slice(0,count).map(c=>swEl(c.hex,26)).join("");
        }
        card.innerHTML=`<div class="ref-card-header"><div class="ref-card-name">${name}</div><div class="ref-card-badge">${def.colors}</div></div><div class="ref-card-body"><div class="ref-card-desc">${def.description}</div><div class="ref-card-swatches">${swatchHtml}</div></div>`;
        list.appendChild(card);
    });
}
function swEl(hex,size){return`<div class="ref-swatch" style="width:${size}px;height:${size}px;background:${hex}${hex==="#FFFFFF"?";border:2px solid var(--border)":""}"></div>`;}

// ─── 色相環 ───
window.renderHueWheel=function(){
    const canvas=el("hue-wheel-canvas");if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const size=canvas.width,cx=size/2,cy=size/2;
    const outerR=size/2-28,innerR=outerR*0.34;
    const tone=el("wheel-tone-select").value;
    ctx.clearRect(0,0,size,size);
    for(let h=1;h<=24;h++){
        const sA=((h-1.5)/24)*Math.PI*2-Math.PI/2;
        const eA=((h-0.5)/24)*Math.PI*2-Math.PI/2;
        const hex=RAW_PCCS_COLORS[tone]?.[h]?.hex||null;
        ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,outerR,sA,eA);ctx.closePath();
        if(hex){
            ctx.fillStyle=hex;ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.stroke();
        } else {
            ctx.fillStyle="#fafbfc";ctx.fill();ctx.strokeStyle="#ecf0f1";ctx.lineWidth=1;ctx.stroke();
        }
        const midA=(sA+eA)/2,lr=outerR+17;
        ctx.fillStyle="#2c3e50";ctx.font="bold 10px -apple-system,sans-serif";
        ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillText(h,cx+Math.cos(midA)*lr,cy+Math.sin(midA)*lr);
    }
    ctx.beginPath();ctx.arc(cx,cy,innerR,0,Math.PI*2);
    ctx.fillStyle="#fafbfc";ctx.fill();ctx.strokeStyle="#ecf0f1";ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle="#2d3436";ctx.font="bold 13px -apple-system,sans-serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(tone,cx,cy-7);
    ctx.fillStyle="#7f8c8d";ctx.font="10px -apple-system,sans-serif";
    ctx.fillText(TONE_LABELS[tone]?.name||"",cx,cy+9);
};

function initWheelTooltip(){
    const canvas=el("hue-wheel-canvas"),tooltip=el("wheel-tooltip");
    if(!canvas||!tooltip)return;
    canvas.addEventListener("mousemove",e=>{
        const rect=canvas.getBoundingClientRect();
        const sx=canvas.width/rect.width,sy=canvas.height/rect.height;
        const dx=(e.clientX-rect.left)*sx-canvas.width/2;
        const dy=(e.clientY-rect.top)*sy-canvas.height/2;
        const r=Math.sqrt(dx*dx+dy*dy),outerR=canvas.width/2-28,innerR=outerR*0.34;
        if(r>innerR&&r<outerR){
            let angle=Math.atan2(dy,dx)+Math.PI/2;if(angle<0)angle+=Math.PI*2;
            const hue=(Math.floor(angle/(Math.PI*2)*24)%24)+1;
            const tone=el("wheel-tone-select").value;
            const data=RAW_PCCS_COLORS[tone]?.[hue];
            if(data?.hex){
                tooltip.classList.remove("hidden");
                tooltip.style.left=(e.clientX-rect.left+12)+"px";
                tooltip.style.top=(e.clientY-rect.top-10)+"px";
                tooltip.innerHTML=`<div style="display:flex;align-items:center;gap:7px"><div style="width:12px;height:12px;border-radius:3px;background:${data.hex};border:1px solid rgba(255,255,255,0.3)"></div><span>${data.pccs||`${tone}-${hue}`}</span></div><div style="font-size:10px;opacity:0.7;margin-top:3px">${data.munsell||""}</div>`;
                return;
            }
        }
        tooltip.classList.add("hidden");
    });
    canvas.addEventListener("mouseleave",()=>tooltip.classList.add("hidden"));
}

// ─── カード一覧 ───
function renderColorCards(){
    const tabs=el("tone-filter-tabs");
    if(!tabs.children.length){
        tabs.appendChild(makeFilterBtn("all","すべて"));
        Object.entries(TONE_LABELS).forEach(([t,info])=>tabs.appendChild(makeFilterBtn(t,`${t} — ${info.name}`)));
    }
    const grid=el("color-cards-grid");grid.innerHTML="";
    const list=state.cardFilter==="all"?COLOR_LIST:COLOR_LIST.filter(c=>c.tone===state.cardFilter);
    list.forEach(c=>grid.appendChild(makeColorCard(c)));
}
function makeFilterBtn(tone,label){
    const btn=document.createElement("button");
    btn.className="tab-btn"+(tone===state.cardFilter?" active":"");
    btn.textContent=label;btn.style.flex="0 0 auto";
    btn.addEventListener("click",()=>{
        state.cardFilter=tone;
        qsa("#tone-filter-tabs .tab-btn").forEach(b=>b.classList.remove("active"));
        btn.classList.add("active");renderColorCards();
    });
    return btn;
}
function makeColorCard(c){
    const item=document.createElement("div");item.className="color-list-item";
    item.innerHTML=`<div class="color-list-swatch" style="background:${c.hex}"></div><div class="color-list-info"><span class="color-list-tone">${c.tone}</span><div class="color-list-name">${c.hueLabel}</div><div class="color-list-pccs">${c.pccs||""}</div></div>`;
    item.addEventListener("click",()=>showColorModal(c));return item;
}
function showColorModal(c){
    el("modal-color-block").style.background=c.hex;
    el("modal-title").textContent=`${c.toneName} × ${c.hueLabel}`;
    el("modal-table").innerHTML=`<tr><td>PCCS記号</td><td>${c.pccs||"—"}</td></tr><tr><td>マンセル値</td><td>${c.munsell||"—"}</td></tr><tr><td>HEX</td><td>${c.hex}</td></tr><tr><td>トーン</td><td>${c.tone} — ${c.toneName}</td></tr><tr><td>色相番号</td><td>${c.hue}: ${c.hueLabel}</td></tr><tr><td>明度</td><td>${c.lightness}</td></tr><tr><td>彩度</td><td>${c.chroma}</td></tr>`;
    el("color-modal").classList.remove("hidden");
}
