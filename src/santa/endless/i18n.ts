export type Language='ko'|'en'|'ja';
export const LANGUAGE_KEY='santajump.language.v1';
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
type TextPair=readonly [string,string];
type Values=Record<string,string|number>;

// The English source keys make the original UI and its tests easy to audit.
// Non-English values are Korean, Japanese respectively.
export const translations:Record<string,TextPair>={
  'Christmas night':['크리스마스 밤','クリスマスの夜'],
  'Hold Space, click or touch to jump higher.':['길게 누르면 더 높이 점프!\n스페이스 · 클릭 · 터치','長押しで高くジャンプ！\nスペース・クリック・タッチ'],
  'Game Start':['게임 시작','ゲームスタート'],
  'Endless score mode':['무한 상승 모드','無限上昇モード'],
  'Classic mode':['클래식 모드','クラシックモード'],
  'Options':['옵션','オプション'],
  'Language':['언어','言語'],
  'Apply':['적용','適用'],
  'Cancel':['취소','キャンセル'],
  'Start':['시작','スタート'],
  'Developer practice':['개발자 연습','開発者練習'],
  'SantaJump / Endless':['SantaJump / 무한 상승','SantaJump / 無限上昇'],
  '{lives} lives · All skills · No records':['목숨 {lives}개 · 모든 스킬 · 기록 제외','残機 {lives} · 全スキル · 記録対象外'],
  'Start at stage':['시작 스테이지','開始ステージ'],
  'Challenge sky':['고난도 우주','高難度宇宙'],
  'Mode select':['모드 선택','モード選択'],
  'Pause':['일시정지','一時停止'],
  'Paused':['일시정지','一時停止中'],
  'Continue':['계속하기','つづける'],
  'Restart':['다시 시작','最初から'],
  'Title screen':['타이틀','タイトルへ'],
  'Unlocked skills':['획득 스킬','習得スキル'],
  'Pause and view unlocked skills':['일시정지 및 획득 스킬 보기','一時停止して習得スキルを確認'],
  'Double Santa speed':['산타 이동 속도 2배','サンタの移動速度を2倍にする'],
  'SantaJump play area':['SantaJump 게임 화면','SantaJump プレイ画面'],
  'Wall Jump':['벽 점프','壁ジャンプ'],
  'Double Jump':['2단 점프','二段ジャンプ'],
  'Air Turn':['공중 반전','空中反転'],
  'Sky Step':['로켓 점프','ロケットジャンプ'],
  'Tap when the solid gold arrow appears at the wall. Works while falling, too.':['벽의 금색 화살표에 맞춰 탭. 하강 중에도 가능.','壁の金色の矢印に合わせてタップ。落下中も可。'],
  'Tap again in midair while Santa’s hat pompom is purple. Recharges on landing.':['모자 방울이 보라색일 때 공중에서 다시 탭. 착지하면 충전.','帽子のポンポンが紫の間に空中で再タップ。着地で回復。'],
  'Hold while falling to brake as the orange gauge appears. Repeat brief holds to float; hold 0.2s to turn, then release to drop.':['하강 중 홀드로 감속. 짧게 반복하면 저속 낙하. 0.2초 홀드로 반전, 떼면 수직 낙하.','落下中の長押しで減速。短く繰り返すとゆっくり落下。0.2秒で反転、離すと真下に落下。'],
  'After Double Jump, tap twice while falling (even after Air Turn) to rise straight up. Tap during ascent to choose heading; one tap on descent can reverse.':['2단 점프 후 하강 중 2연타로 수직 상승(공중 반전 후에도 가능). 상승 중 탭으로 방향 선택, 하강 중 1회 반전.','二段ジャンプ後、落下中に2連打で垂直上昇（空中反転後も可）。上昇中は向きを選択、落下中に1度反転可。'],
  'SKILL UNLOCKED!':['스킬 획득!','スキル習得！'],
  'Sound: {state}':['사운드: {state}','サウンド：{state}'],
  'On':['켜짐','オン'],
  'Quiet':['저소음','静音'],
  'Muted':['음소거','ミュート'],
  'Off':['꺼짐','オフ'],
  'Switch between normal, quiet (no music), and muted':['일반 / 저소음(BGM 끄기) / 음소거 전환','通常／静音（BGMなし）／ミュート切替'],
  'Practice  ·  Gifts {gifts}':['연습 · 선물 {gifts}','練習 · プレゼント {gifts}'],
  'Gifts {gifts}  ·  Best {best} m':['선물 {gifts} · 최고 {best} m','ギフト {gifts} · 最高 {best} m'],
  'Safe landing':['안전 착지','安全着地'],
  'Tap to switch the landing':['누르면 착지 위치 변경','タップで着地点を変更'],
  '★  Star Rescue':['★ 별 부활','★ スター復活'],
  '★  GIFT FEVER  ·  {seconds}s':['★ 선물 피버 · {seconds}초','★ ギフトフィーバー · {seconds}秒'],
  '★  MY STAR':['★ 나의 별','★ 私の星'],
  '◈  WHITE HOLE':['◈ 화이트홀','◈ ホワイトホール'],
  '10,000 m · Clear':['10,000 m · 클리어','10,000 m · クリア'],
  'White Hole':['화이트홀','ホワイトホール'],
  'Back to the snow':['설원으로 귀환','雪原に帰還'],
  'Skip descent':['하강 건너뛰기','降下をスキップ'],
  'Santa arrives with her red gift sack':['산타가 빨간 선물 보따리와 함께 도착','サンタが赤いプレゼント袋とともに到着'],
  'Run over':['게임 오버','ゲームオーバー'],
  '★ NEW BEST':['★ 신기록','★ 新記録'],
  'Highest stage':['최고 도달 스테이지','最高到達ステージ'],
  'Lap {lap} · ':['{lap}회차 · ','{lap}周目 · '],
  'Gifts collected · {gifts}':['획득 선물 · {gifts}','獲得ギフト · {gifts}'],
  'Practice · Score not saved':['연습 · 기록 미저장','練習 · 記録対象外'],
  'Best: {meters} m · Gifts {gifts}':['최고: {meters} m · 선물 {gifts}','最高: {meters} m · ギフト {gifts}'],
  ' (not saved)':[' (저장 안 됨)','（未保存）'],
  'Retry':['재도전','リトライ'],
  'Retry {stage} · {meters} m':['{stage} 재도전 · {meters} m','{stage}から再挑戦 · {meters} m'],
  'Solo ranking':['개인 최고 기록','個人ランキング'],
  'World ranking':['세계 랭킹','世界ランキング'],
  'You':['나','自分'],
  'You: {rank}':['내 순위: {rank}','自分: {rank}'],
  'On this device only.':['이 기기의 기록만 표시','この端末の記録のみ'],
  'Unranked run. This score is not submitted.':['비기록 도전 · 랭킹 제외','記録対象外 · ランキング未登録'],
  'Online standings':['온라인 순위','オンライン順位'],
  'Stage retry · Personal record only':['스테이지 재도전 · 개인 기록만','ステージ再挑戦 · 個人記録のみ'],
  'Practice · Saved best only.':['연습 · 기존 최고 기록만','練習 · 保存済み記録のみ'],
  'Nordic Village':['북유럽 마을','北欧の村'],
  'Snowcap Ridge':['눈 덮인 산맥','雪の峰'],
  'Glacier Valley':['빙하 계곡','氷河の谷'],
  'Snowcloud Belt':['눈구름 지대','雪雲地帯'],
  'Aurora Arc':['오로라','オーロラ'],
  'Lunar Reach':['달','月'],
  'Red Dust':['화성의 붉은 먼지','火星の赤い砂'],
  'Jupiter Storm':['목성의 폭풍','木星の嵐'],
  'Saturn Rings':['토성의 고리','土星の環'],
  'Tilted Uranus':['천왕성','天王星'],
  'Neptune Winds':['해왕성의 바람','海王星の風'],
  'Deep Space':['외우주','深宇宙'],
  'Distant Galaxies':['머나먼 은하','遥かなる銀河'],
  'Andromeda':['안드로메다','アンドロメダ'],
  'Andromeda Core':['안드로메다 중심부','アンドロメダ中心部'],
  'Andromeda Rift':['안드로메다 균열','アンドロメダの裂け目'],
  'Last Orbit':['마지막 궤도','最後の軌道'],
  'Pulsar':['펄서','パルサー'],
  'Magnetar':['마그네타','マグネター'],
  'Black Hole':['블랙홀','ブラックホール'],
  'Game Over':['게임 오버','ゲームオーバー'],
  'Click to restart game':['눌러서 다시 시작','タップでリスタート'],
  'Click to resume game':['눌러서 계속하기','タップで再開'],
  'C L E A R':['클리어','クリア'],
  'Time Attack : {seconds}s':['클리어 시간 : {seconds}초','クリアタイム : {seconds}秒'],
  'Merry Christmas and':['메리 크리스마스!','メリークリスマス！'],
  'Happy New Year !!':['새해 복 많이 받으세요!','よいお年を！'],
};

const defaultStore=()=>window.localStorage;
type BrowserLanguages=Pick<Navigator,'languages'|'language'>;
export function detectLanguage(browser:BrowserLanguages|undefined=typeof window==='undefined'?undefined:window.navigator):Language{
  const preferences=[...(browser?.languages??[]),browser?.language??''];
  for(const preference of preferences){
    const base=preference.toLowerCase().split(/[-_]/)[0];
    if(base==='ko'||base==='en'||base==='ja')return base;
  }
  return 'en';
}
export function readLanguage(source:()=>StorageLike=defaultStore,browser?:BrowserLanguages):Language{
  try{
    const stored=source().getItem(LANGUAGE_KEY);
    if(stored==='en'||stored==='ja'||stored==='ko')return stored;
  }catch{}
  return detectLanguage(browser);
}
let language:Language=readLanguage();
export const currentLanguage=()=>language;
export function setLanguage(value:Language,source:()=>StorageLike=defaultStore){
  language=value==='en'||value==='ja'?value:'ko';
  try{source().setItem(LANGUAGE_KEY,language);}catch{}
}
export function tr(key:string,values:Values={}):string{
  const pair=translations[key];
  const text=language==='en'||!pair?key:pair[language==='ko'?0:1];
  return text.replace(/\{(\w+)\}/g,(all,k)=>k in values?String(values[k]):all);
}
export function applyLanguage(doc:Document){
  doc.documentElement.lang=language;
  for(const el of doc.querySelectorAll<HTMLElement>('[data-i18n]'))el.textContent=tr(el.dataset.i18n!);
  for(const el of doc.querySelectorAll<HTMLElement>('[data-i18n-aria]'))el.setAttribute('aria-label',tr(el.dataset.i18nAria!));
  for(const el of doc.querySelectorAll<HTMLElement>('[data-i18n-alt]'))el.setAttribute('alt',tr(el.dataset.i18nAlt!));
}
export const uiFont=()=>language==='en'?'system-ui, sans-serif':
  language==='ko'?'system-ui, Apple SD Gothic Neo, Malgun Gothic, Noto Sans CJK KR, sans-serif':
  'system-ui, Hiragino Sans, Meiryo, Noto Sans CJK JP, sans-serif';
