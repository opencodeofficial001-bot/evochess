// ══════════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════════
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('screen-'+id).classList.add('active');
  const idx={play:0,learn:1,history:2}[id];
  document.querySelectorAll('.nav-tab')[idx].classList.add('active');
}

function showLesson(id){
  document.querySelectorAll('.lesson').forEach(l=>l.classList.remove('active'));
  document.querySelectorAll('.ltab').forEach(t=>t.classList.remove('active'));
  document.getElementById('lesson-'+id).classList.add('active');
  event.target.classList.add('active');
  if(id==='quiz') buildQuiz();
}

// ══════════════════════════════════════════════
// CHESS ENGINE
// ══════════════════════════════════════════════
const FILES=['a','b','c','d','e','f','g','h'];
const GLYPHS={wK:'♔',wQ:'♕',wR:'♖',wB:'♗',wN:'♘',wP:'♙',bK:'♚',bQ:'♛',bR:'♜',bB:'♝',bN:'♞',bP:'♟'};
const VALS={K:0,Q:9,R:5,B:3,N:3,P:1};

// Piece-square tables for bot evaluation
const PST={
  P:[[0,0,0,0,0,0,0,0],[50,50,50,50,50,50,50,50],[10,10,20,30,30,20,10,10],[5,5,10,25,25,10,5,5],[0,0,0,20,20,0,0,0],[5,-5,-10,0,0,-10,-5,5],[5,10,10,-20,-20,10,10,5],[0,0,0,0,0,0,0,0]],
  N:[[-50,-40,-30,-30,-30,-30,-40,-50],[-40,-20,0,0,0,0,-20,-40],[-30,0,10,15,15,10,0,-30],[-30,5,15,20,20,15,5,-30],[-30,0,15,20,20,15,0,-30],[-30,5,10,15,15,10,5,-30],[-40,-20,0,5,5,0,-20,-40],[-50,-40,-30,-30,-30,-30,-40,-50]],
  B:[[-20,-10,-10,-10,-10,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,10,10,5,0,-10],[-10,5,5,10,10,5,5,-10],[-10,0,10,10,10,10,0,-10],[-10,10,10,10,10,10,10,-10],[-10,5,0,0,0,0,5,-10],[-20,-10,-10,-10,-10,-10,-10,-20]],
  R:[[0,0,0,0,0,0,0,0],[5,10,10,10,10,10,10,5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[-5,0,0,0,0,0,0,-5],[0,0,0,5,5,0,0,0]],
  Q:[[-20,-10,-10,-5,-5,-10,-10,-20],[-10,0,0,0,0,0,0,-10],[-10,0,5,5,5,5,0,-10],[-5,0,5,5,5,5,0,-5],[0,0,5,5,5,5,0,-5],[-10,5,5,5,5,5,0,-10],[-10,0,5,0,0,0,0,-10],[-20,-10,-10,-5,-5,-10,-10,-20]],
  K:[[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-30,-40,-40,-50,-50,-40,-40,-30],[-20,-30,-30,-40,-40,-30,-30,-20],[-10,-20,-20,-20,-20,-20,-20,-10],[20,20,0,0,0,0,20,20],[20,30,10,0,0,10,30,20]]
};

let board,turn,selected,legalMoves,moveHistory,capturedW,capturedB;
let enPassant,castling,lastMove,promoResolve,inCheck,gameOver,flipped;
let gameMode='bot',difficulty='medium';
let boardHistory=[];
let gameResults=[];
let botThinking=false;

function rc(r,c){return r*8+c;}
function row(i){return Math.floor(i/8);}
function col(i){return i%8;}
function clr(p){return p?p[0]:null;}
function typ(p){return p?p[1]:null;}
function opp(c){return c==='w'?'b':'w';}

function resetGame(){
  board=Array(64).fill(null);
  const back=['R','N','B','Q','K','B','N','R'];
  for(let c=0;c<8;c++){
    board[rc(0,c)]='b'+back[c];
    board[rc(1,c)]='bP';
    board[rc(6,c)]='wP';
    board[rc(7,c)]='w'+back[c];
  }
  turn='w';selected=null;legalMoves=[];
  moveHistory=[];capturedW=[];capturedB=[];
  enPassant=null;
  castling={w:{k:true,q:true},b:{k:true,q:true}};
  lastMove=null;inCheck=false;gameOver=false;
  boardHistory=[JSON.stringify({board:[...board],castling:JSON.parse(JSON.stringify(castling)),enPassant})];
  document.getElementById('result-overlay').classList.remove('active');
  document.getElementById('promo-overlay').classList.remove('active');
  render();updateUI();
}

// ── RENDER ──
function render(){
  const el=document.getElementById('board');
  el.innerHTML='';
  buildCoords();
  const moveSet=new Set(legalMoves);
  const kingPos=board.findIndex(p=>p===turn+'K');

  for(let i=0;i<64;i++){
    const ri=flipped?(63-i):i;
    const r=row(ri),c=col(ri);
    const sq=document.createElement('div');
    sq.className='sq '+((r+c)%2===0?'light':'dark');
    sq.dataset.idx=ri;

    if(selected===ri) sq.classList.add('selected');
    if(lastMove&&(lastMove.from===ri||lastMove.to===ri)){
      sq.classList.add((r+c)%2===0?'last-l':'last-d');
    }
    if(inCheck&&ri===kingPos) sq.classList.add('in-check');

    if(moveSet.has(ri)){
      if(board[ri]&&clr(board[ri])===opp(turn)) sq.classList.add('cap-hint');
      else if(enPassant===ri&&typ(board[selected])==='P') sq.classList.add('cap-hint');
      else sq.classList.add('hint');
    }

    if(board[ri]){
      const sp=document.createElement('span');
      sp.className='piece';sp.textContent=GLYPHS[board[ri]];
      sq.appendChild(sp);
    }
    sq.addEventListener('click',()=>onSqClick(ri));
    el.appendChild(sq);
  }
}

function buildCoords(){
  const fEl=document.getElementById('coord-files');
  const rEl=document.getElementById('coord-ranks');
  fEl.innerHTML='';rEl.innerHTML='';
  const fs=flipped?[...FILES].reverse():FILES;
  const rs=flipped?Array.from({length:8},(_,i)=>i+1):Array.from({length:8},(_,i)=>8-i);
  fs.forEach(f=>{const s=document.createElement('span');s.textContent=f;fEl.appendChild(s);});
  rs.forEach(r=>{const s=document.createElement('span');s.textContent=r;rEl.appendChild(s);});
}

function updateUI(){
  // player bars active state
  document.getElementById('bar-white').classList.toggle('active-turn',turn==='w'&&!gameOver);
  document.getElementById('bar-black').classList.toggle('active-turn',turn==='b'&&!gameOver);
  // captures
  document.getElementById('cap-white-row').textContent=capturedW.map(p=>GLYPHS[p]).join('');
  document.getElementById('cap-black-row').textContent=capturedB.map(p=>GLYPHS[p]).join('');
  // status
  let icon='⚡',txt='';
  if(gameOver){icon='🏁';txt='Partida encerrada';}
  else if(inCheck){icon='⚠️';txt=`Rei em xeque! ${turn==='w'?'Brancas':'Pretas'} devem sair.`;}
  else{
    const who=turn==='w'?'Brancas':'Pretas';
    if(gameMode==='bot'&&turn==='b') txt='Bot pensando…';
    else txt=`${who} jogam`;
  }
  document.getElementById('status-icon').textContent=icon;
  document.getElementById('status-text').textContent=txt;
  // black name
  document.getElementById('black-name').textContent=gameMode==='bot'?`Bot (${difficulty==='easy'?'Fácil':difficulty==='medium'?'Médio':'Difícil'})`:'Jogador 2';
  // move list
  const mg=document.getElementById('move-grid');mg.innerHTML='';
  for(let i=0;i<moveHistory.length;i+=2){
    const num=document.createElement('span');num.className='move-num';num.textContent=(i/2+1)+'.';
    const mw=document.createElement('span');mw.className='move-w';mw.textContent=moveHistory[i]||'';
    const mb=document.createElement('span');mb.className='move-b';mb.textContent=moveHistory[i+1]||'';
    mg.append(num,mw,mb);
  }
  mg.scrollTop=mg.scrollHeight;
}

// ── CLICK ──
async function onSqClick(idx){
  if(gameOver||promoResolve||botThinking) return;
  if(gameMode==='bot'&&turn==='b') return;

  if(selected!==null&&legalMoves.includes(idx)){
    await doMove(selected,idx);return;
  }
  if(board[idx]&&clr(board[idx])===turn){
    selected=idx;legalMoves=getLegal(idx);
  } else {selected=null;legalMoves=[];}
  render();
}

// ── MOVE ──
async function doMove(from,to){
  const p=board[from],pt=typ(p),pc=clr(p);
  const cap=board[to];
  let note='';let epCap=null;
  const prevEP=enPassant;

  board[to]=p;board[from]=null;enPassant=null;

  if(pt==='P'&&to===prevEP){
    const dir=pc==='w'?1:-1;
    epCap=to+dir*8;board[epCap]=null;
  }
  if(pt==='P'&&Math.abs(row(from)-row(to))===2) enPassant=(from+to)>>1;
  if(pt==='K'){
    if(to-from===2){board[to-1]=board[to+1];board[to+1]=null;}
    if(from-to===2){board[to+1]=board[to-2];board[to-2]=null;}
    castling[pc].k=false;castling[pc].q=false;
  }
  if(pt==='R'){
    if(col(from)===7) castling[pc].k=false;
    if(col(from)===0) castling[pc].q=false;
  }

  // Promotion
  if(pt==='P'&&(row(to)===0||row(to)===7)){
    let choice;
    if(pc==='b'&&gameMode==='bot'){choice='Q';}
    else{choice=await askPromo(pc);}
    board[to]=pc+choice;note='='+choice;
  }

  if(cap)(pc==='w'?capturedW:capturedB).push(cap);
  if(epCap!=null){const epP=board[epCap];if(!epP)(pc==='w'?capturedW:capturedB).push('bP');}

  const fN=FILES[col(from)]+(8-row(from));
  const tN=FILES[col(to)]+(8-row(to));
  if(pt==='K'&&to-from===2) note='O-O'+note;
  else if(pt==='K'&&from-to===2) note='O-O-O'+note;
  else note=(pt==='P'?'':pt)+fN+(cap||epCap!=null?'x':'')+tN+note;

  lastMove={from,to};
  turn=opp(pc);selected=null;legalMoves=[];

  boardHistory.push(JSON.stringify({board:[...board],castling:JSON.parse(JSON.stringify(castling)),enPassant}));

  inCheck=isInCheck(turn);
  const allM=getAllLegal(turn);

  if(allM.length===0){
    if(inCheck){note+='#';endGame(pc==='w'?'♔ Brancas Vencem!':'♚ Pretas Vencem!','Por xeque-mate.',pc);}
    else endGame('Empate!','Por afogamento.',null);
  } else if(inCheck){note+='+';}

  moveHistory.push(note);
  render();updateUI();

  // Bot move
  if(!gameOver&&gameMode==='bot'&&turn==='b') scheduleBotMove();
}

function endGame(title,sub,winner){
  gameOver=true;
  document.getElementById('res-title').textContent=title;
  document.getElementById('res-sub').textContent=sub;
  document.getElementById('result-overlay').classList.add('active');
  // Save to history
  const diff=difficulty==='easy'?'Fácil':difficulty==='medium'?'Médio':'Difícil';
  const date=new Date().toLocaleDateString('pt-BR');
  const moves=Math.ceil(moveHistory.length/2);
  gameResults.unshift({title,sub,diff,date,moves,mode:gameMode});
  renderHistory();
}

function closeResult(){
  document.getElementById('result-overlay').classList.remove('active');
}

function renderHistory(){
  const el=document.getElementById('history-list');
  if(gameResults.length===0){el.innerHTML='<div class="history-empty">Nenhuma partida finalizada ainda.<br>Jogue e vença para ver aqui! ♟</div>';return;}
  el.innerHTML=gameResults.map(g=>`
    <div class="history-card">
      <h3>${g.title}</h3>
      <p>${g.sub} — ${g.mode==='bot'?'Bot '+g.diff:'2 Jogadores'} — ${g.moves} lances — ${g.date}</p>
    </div>
  `).join('');
}

// ── PROMO ──
function askPromo(pc){
  return new Promise(res=>{
    promoResolve=res;
    const ch=document.getElementById('promo-choices');ch.innerHTML='';
    ['Q','R','B','N'].forEach(t=>{
      const b=document.createElement('button');
      b.className='promo-btn';b.textContent=GLYPHS[pc+t];
      b.onclick=()=>{
        document.getElementById('promo-overlay').classList.remove('active');
        promoResolve=null;res(t);
      };
      ch.appendChild(b);
    });
    document.getElementById('promo-overlay').classList.add('active');
  });
}

// ── UNDO ──
function undoMove(){
  if(gameOver||boardHistory.length<2) return;
  // If bot mode, undo 2 moves (bot + player)
  const steps=(gameMode==='bot'&&boardHistory.length>=3)?2:1;
  for(let i=0;i<steps;i++){
    if(boardHistory.length>1){
      boardHistory.pop();
      moveHistory.pop();
    }
  }
  const state=JSON.parse(boardHistory[boardHistory.length-1]);
  board=[...state.board];castling=state.castling;enPassant=state.enPassant;
  turn=moveHistory.length%2===0?'w':'w'; // always white after undo in bot mode
  // recalc turn from history
  turn=moveHistory.length%2===0?'w':'b';
  if(gameMode==='bot') turn='w';
  selected=null;legalMoves=[];inCheck=isInCheck(turn);
  lastMove=null;gameOver=false;
  // recalc captures — just reset and replay (lightweight)
  capturedW=[];capturedB=[];
  render();updateUI();
}

// ── FLIP ──
function flipBoard(){flipped=!flipped;render();}

// ── MODE / DIFF ──
function setMode(m){
  gameMode=m;
  document.getElementById('mode-bot').classList.toggle('active-mode',m==='bot');
  document.getElementById('mode-pvp').classList.toggle('active-mode',m==='pvp');
  document.getElementById('diff-row').style.display=m==='bot'?'flex':'none';
  resetGame();
}
function setDiff(d){
  difficulty=d;
  document.querySelectorAll('.diff-btn').forEach(b=>b.classList.remove('active-diff'));
  document.getElementById('d-'+d.slice(0,4)).classList.add('active-diff');
  resetGame();
}

// ══════════════════════════════════════════════
// LEGAL MOVES
// ══════════════════════════════════════════════
function getLegal(from){
  return getPseudo(from,board,turn,enPassant,castling)
    .filter(to=>!leavesCheck(from,to,turn,board,enPassant));
}
function getAllLegal(c){
  const m=[];
  for(let i=0;i<64;i++){
    if(board[i]&&clr(board[i])===c){
      getPseudo(i,board,c,enPassant,castling)
        .filter(to=>!leavesCheck(i,to,c,board,enPassant))
        .forEach(to=>m.push({from:i,to}));
    }
  }
  return m;
}
function leavesCheck(from,to,c,b,ep){
  const tmp=[...b];
  const pt=typ(tmp[from]);
  tmp[to]=tmp[from];tmp[from]=null;
  if(pt==='P'&&to===ep){const dir=c==='w'?1:-1;tmp[to+dir*8]=null;}
  if(pt==='K'){
    if(to-from===2){tmp[to-1]=tmp[to+1];tmp[to+1]=null;}
    if(from-to===2){tmp[to+1]=tmp[to-2];tmp[to-2]=null;}
  }
  return inCheckBoard(c,tmp);
}
function isInCheck(c){return inCheckBoard(c,board);}
function inCheckBoard(c,b){
  const k=b.findIndex(p=>p===c+'K');
  if(k===-1) return true;
  return attacked(k,opp(c),b);
}
function attacked(sq,byC,b){
  for(let i=0;i<64;i++){
    if(b[i]&&clr(b[i])===byC){
      if(getPseudo(i,b,byC,null,{w:{k:false,q:false},b:{k:false,q:false}},true).includes(sq)) return true;
    }
  }
  return false;
}
function getPseudo(from,b,c,ep,cr,atk=false){
  const p=b[from];if(!p) return[];
  const pt=typ(p),r=row(from),cf=col(from);
  const moves=[];
  const add=to=>{if(to<0||to>63) return;if(clr(b[to])===c) return;moves.push(to);};
  const slide=(dr,dc)=>{
    let nr=r+dr,nc=cf+dc;
    while(nr>=0&&nr<8&&nc>=0&&nc<8){
      const t=rc(nr,nc);
      if(b[t]){if(clr(b[t])!==c)moves.push(t);break;}
      moves.push(t);nr+=dr;nc+=dc;
    }
  };
  if(pt==='P'){
    const dir=c==='w'?-1:1,start=c==='w'?6:1;
    if(!atk){
      const one=rc(r+dir,cf);
      if(one>=0&&one<64&&!b[one]){
        moves.push(one);
        if(r===start&&!b[rc(r+2*dir,cf)]) moves.push(rc(r+2*dir,cf));
      }
    }
    [-1,1].forEach(dc=>{
      const nr2=r+dir,nc2=cf+dc;
      if(nr2<0||nr2>7||nc2<0||nc2>7) return;
      const t=rc(nr2,nc2);
      if(b[t]&&clr(b[t])!==c) moves.push(t);
      else if(!atk&&t===ep) moves.push(t);
      else if(atk) moves.push(t);
    });
  }
  if(pt==='N')[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(([dr,dc])=>{
    const nr=r+dr,nc=cf+dc;if(nr<0||nr>7||nc<0||nc>7) return;add(rc(nr,nc));
  });
  if(pt==='B'||pt==='Q')[[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr,dc])=>slide(dr,dc));
  if(pt==='R'||pt==='Q')[[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc])=>slide(dr,dc));
  if(pt==='K'){
    [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]].forEach(([dr,dc])=>{
      const nr=r+dr,nc=cf+dc;if(nr<0||nr>7||nc<0||nc>7) return;add(rc(nr,nc));
    });
    if(!atk){
      if(cr[c].k){
        const r1=rc(r,5),r2=rc(r,6);
        if(!b[r1]&&!b[r2]&&!attacked(from,opp(c),b)&&!attacked(r1,opp(c),b)&&!attacked(r2,opp(c),b)) moves.push(rc(r,6));
      }
      if(cr[c].q){
        const r1=rc(r,3),r2=rc(r,2),r3=rc(r,1);
        if(!b[r1]&&!b[r2]&&!b[r3]&&!attacked(from,opp(c),b)&&!attacked(r1,opp(c),b)&&!attacked(r2,opp(c),b)) moves.push(rc(r,2));
      }
    }
  }
  return moves;
}

// ══════════════════════════════════════════════
// BOT AI
// ══════════════════════════════════════════════
function scheduleBotMove(){
  botThinking=true;
  const delay=difficulty==='easy'?600:difficulty==='medium'?400:300;
  showThinking(delay);
  setTimeout(()=>{
    const mv=getBotMove();
    botThinking=false;
    stopThinking();
    if(mv) doMove(mv.from,mv.to);
  },delay);
}

function showThinking(ms){
  const bar=document.getElementById('thinking-bar');
  const fill=document.getElementById('thinking-fill');
  bar.classList.add('active');fill.style.width='0%';
  const start=Date.now();
  function step(){
    const pct=Math.min(100,(Date.now()-start)/ms*100);
    fill.style.width=pct+'%';
    if(pct<100) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function stopThinking(){
  document.getElementById('thinking-bar').classList.remove('active');
  document.getElementById('thinking-fill').style.width='0%';
}

function getBotMove(){
  const all=getAllLegal('b');
  if(all.length===0) return null;

  if(difficulty==='easy') return getBotEasy(all);
  if(difficulty==='medium') return getBotMedium(all);
  return getBotHard(all);
}

function getBotEasy(moves){
  // Captures if possible (random among captures), else random
  const caps=moves.filter(m=>board[m.to]);
  const pool=caps.length>Math.random()*3?caps:moves;
  return pool[Math.floor(Math.random()*pool.length)];
}

function getBotMedium(moves){
  // Minimax depth 2
  let best=null,bestScore=-Infinity;
  for(const m of moves){
    const score=simulateAndEval(m,'b',1);
    if(score>bestScore){bestScore=score;best=m;}
  }
  return best;
}

function getBotHard(moves){
  // Minimax depth 3 with alpha-beta
  let best=null,bestScore=-Infinity;
  for(const m of moves){
    const score=alphaBeta(m,'b',2,-Infinity,Infinity);
    if(score>bestScore){bestScore=score;best=m;}
  }
  return best;
}

function simulateAndEval(move,c,depth){
  const saved=saveState();
  applyMove(move);
  let score;
  if(depth===0){
    score=evaluate();
  } else {
    const oMoves=getAllLegalOn(opp(c),board,enPassant,castling);
    if(oMoves.length===0){score=c==='b'?10000:-10000;}
    else{
      const scores=oMoves.map(m=>simulateAndEval(m,opp(c),depth-1));
      score=c==='b'?Math.min(...scores):Math.max(...scores);
    }
  }
  restoreState(saved);
  return score;
}

function alphaBeta(move,c,depth,alpha,beta){
  const saved=saveState();
  applyMove(move);
  let score;
  if(depth===0){score=evaluate();}
  else{
    const oMoves=getAllLegalOn(opp(c),board,enPassant,castling);
    if(oMoves.length===0){score=c==='b'?10000:-10000;}
    else if(opp(c)==='b'){
      score=-Infinity;
      for(const m of oMoves){
        score=Math.max(score,alphaBeta(m,opp(c),depth-1,alpha,beta));
        alpha=Math.max(alpha,score);
        if(beta<=alpha) break;
      }
    } else {
      score=Infinity;
      for(const m of oMoves){
        score=Math.min(score,alphaBeta(m,opp(c),depth-1,alpha,beta));
        beta=Math.min(beta,score);
        if(beta<=alpha) break;
      }
    }
  }
  restoreState(saved);
  return score;
}

function applyMove(m){
  const p=board[m.from],pt=typ(p),pc=clr(p);
  board[m.to]=p;board[m.from]=null;
  const prevEP=enPassant;enPassant=null;
  if(pt==='P'&&m.to===prevEP){const dir=pc==='w'?1:-1;board[m.to+dir*8]=null;}
  if(pt==='P'&&Math.abs(row(m.from)-row(m.to))===2) enPassant=(m.from+m.to)>>1;
  if(pt==='K'){
    if(m.to-m.from===2){board[m.to-1]=board[m.to+1];board[m.to+1]=null;}
    if(m.from-m.to===2){board[m.to+1]=board[m.to-2];board[m.to-2]=null;}
    castling[pc].k=false;castling[pc].q=false;
  }
  if(pt==='R'){if(col(m.from)===7)castling[pc].k=false;if(col(m.from)===0)castling[pc].q=false;}
  if(pt==='P'&&(row(m.to)===0||row(m.to)===7)) board[m.to]=pc+'Q';
  turn=opp(pc);
}

function getAllLegalOn(c,b,ep,cr){
  const tmp=board,tmpEP=enPassant,tmpCR=castling,tmpT=turn;
  board=b;enPassant=ep;castling=cr;turn=c;
  const moves=getAllLegal(c);
  board=tmp;enPassant=tmpEP;castling=tmpCR;turn=tmpT;
  return moves;
}

function saveState(){
  return{board:[...board],ep:enPassant,cr:JSON.parse(JSON.stringify(castling)),turn};
}
function restoreState(s){
  board=[...s.board];enPassant=s.ep;castling=s.cr;turn=s.turn;
}

function evaluate(){
  let score=0;
  for(let i=0;i<64;i++){
    const p=board[i];if(!p) continue;
    const pc=clr(p),pt=typ(p);
    const v=(VALS[pt]||0)*100;
    const r=row(i),c=col(i);
    let pst=0;
    if(PST[pt]){
      const pr=pc==='w'?r:7-r;
      pst=PST[pt][pr][c];
    }
    const sign=pc==='b'?1:-1;
    score+=sign*(v+pst);
  }
  return score;
}

// ══════════════════════════════════════════════
// LEARN — KNIGHT BOARD DEMO
// ══════════════════════════════════════════════
function buildKnightBoard(){
  const el=document.getElementById('knight-board');
  if(!el) return;
  el.innerHTML='';
  const knightAt=rc(3,3);
  const knightMoves=new Set([[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
    .map(([dr,dc])=>{const nr=3+dr,nc=3+dc;return(nr>=0&&nr<8&&nc>=0&&nc<8)?rc(nr,nc):-1;})
    .filter(x=>x>=0));

  for(let i=0;i<64;i++){
    const r=row(i),c=col(i);
    const sq=document.createElement('div');
    sq.className='msq '+((r+c)%2===0?'ml':'md');
    if(i===knightAt) sq.textContent='♞';
    else if(knightMoves.has(i)){sq.className+=' mhi';sq.textContent='⬤';}
    el.appendChild(sq);
  }
}

// ══════════════════════════════════════════════
// QUIZ
// ══════════════════════════════════════════════
const QUIZ=[
  {q:'Qual peça pode pular por cima de outras peças?',opts:['Torre','Bispo','Cavalo','Rainha'],ans:2},
  {q:'O que acontece quando um Peão chega à última fileira?',opts:['Ele é removido','Ele vira Rei','Ele pode ser promovido','Ele recomeça'],ans:2},
  {q:'Qual peça é a mais poderosa do xadrez?',opts:['Rei','Torre','Bispo','Rainha'],ans:3},
  {q:'O que é "xeque-mate"?',opts:['O Rei é capturado','O Rei não pode escapar do xeque','O Rei está em xeque','Empate'],ans:1},
  {q:'O roque envolve quais peças?',opts:['Rei e Rainha','Rainha e Torre','Rei e Torre','Rei e Bispo'],ans:2},
  {q:'Quantos peões cada jogador começa?',opts:['6','8','7','16'],ans:1},
  {q:'O Bispo sempre fica em qual tipo de casa?',opts:['Qualquer casa','Casas da mesma cor','Casas do centro','Casas da borda'],ans:1},
  {q:'O que é "en passant"?',opts:['Um tipo de roque','Uma captura especial de peão','Uma promoção','Uma abertura famosa'],ans:1},
];

let quizAnswered=[];
function buildQuiz(){
  const cont=document.getElementById('quiz-container');
  cont.innerHTML='';
  quizAnswered=Array(QUIZ.length).fill(null);
  QUIZ.forEach((q,qi)=>{
    const div=document.createElement('div');
    div.className='quiz-section';div.style.marginBottom='18px';
    div.innerHTML=`<div class="quiz-q">${qi+1}. ${q.q}</div>
      <div class="quiz-opts" id="qopts-${qi}">
        ${q.opts.map((o,oi)=>`<button class="quiz-opt" onclick="answerQuiz(${qi},${oi})">${o}</button>`).join('')}
      </div>
      <div class="quiz-result" id="qres-${qi}"></div>`;
    cont.appendChild(div);
  });
}
function answerQuiz(qi,chosen){
  if(quizAnswered[qi]!==null) return;
  quizAnswered[qi]=chosen;
  const q=QUIZ[qi];
  const opts=document.querySelectorAll(`#qopts-${qi} .quiz-opt`);
  opts.forEach((o,i)=>{
    if(i===q.ans) o.classList.add('correct');
    else if(i===chosen&&chosen!==q.ans) o.classList.add('wrong');
    o.style.pointerEvents='none';
  });
  const res=document.getElementById('qres-'+qi);
  res.className='quiz-result show '+(chosen===q.ans?'ok':'no');
  res.textContent=chosen===q.ans?'✅ Correto! Muito bem!':'❌ Errado. A resposta correta é: '+q.opts[q.ans];
}

// ══════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════
flipped=false;
document.getElementById('diff-row').style.display='flex';
resetGame();
setTimeout(buildKnightBoard,300);