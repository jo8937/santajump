const {test,expect}=require('@playwright/test');
test.use({storageState:{cookies:[],origins:[]},locale:"ko-KR"});

test('Korean browser, Japanese and English option switching, localized stages, skills, and result',async({page,isMobile},info)=>{
  if(isMobile)await page.setViewportSize({width:320,height:550});
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Phaser',{configurable:true,set(p){
      Object.defineProperty(window,'Phaser',{value:p,writable:true,configurable:true});
      const Game=p.Game;p.Game=class extends Game{constructor(...a){super(...a);window.langGame=this;}};
    }});
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang','ko');
  await expect(page.getByRole('link',{name:'게임 시작',exact:true})).toBeVisible();
  await expect(page.locator('#title-ranking .rank-title')).toBeVisible();
  if(isMobile)await page.screenshot({path:info.outputPath('ko-title.png'),scale:'css'});
  const change=async(lang,buttonText,applyText)=>{
    await page.getByRole('button',{name:buttonText,exact:true}).click();
    const d=page.locator('#options-dialog');
    await expect(d).toBeVisible();
    await d.locator('select').selectOption(lang);
    if(isMobile&&lang==='ja')await page.screenshot({path:info.outputPath('language-options.png'),scale:'css'});
    await d.getByRole('button',{name:applyText}).click();
    await expect(d).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    expect(await page.evaluate(()=>localStorage.getItem('santajump.language.v1'))).toBe(lang);
  };
  await change('ja','옵션','적용');
  await expect(page.getByRole('link',{name:'ゲームスタート',exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link',{name:'ゲームスタート',exact:true})).toBeVisible();
  await page.locator('#practice-open').click();
  await expect(page.getByRole('dialog',{name:'開発者練習'})).toBeVisible();
  await expect(page.locator('#practice-stage-form option[value=white-hole]')).toHaveText('ホワイトホール · 9800 m');
  await page.locator('#practice-stage-form select').selectOption('aurora');
  await page.getByRole('button',{name:'スタート',exact:true}).click();
  await expect(page.getByRole('button',{name:'サウンド：オン'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.langGame?.scene.getScene('EndlessScene')?.stageStamp?.title.text)).toBe('オーロラ');
  await page.getByRole('button',{name:'一時停止',exact:true}).click();
  const jpPause=page.getByRole('dialog',{name:'一時停止中'});
  await expect(jpPause.locator('dt')).toHaveText(['壁ジャンプ','二段ジャンプ','空中反転','ロケットジャンプ']);
  if(isMobile)await page.screenshot({path:info.outputPath('ja-skill-guide.png'),scale:'css'});
  await jpPause.getByRole('link',{name:'タイトルへ'}).click();
  await change('en','オプション','適用');
  await expect(page.getByRole('link',{name:'Game Start',exact:true})).toBeVisible();
  await change('ko','Options','Apply');
  await page.goto('/?mode=endless&practice=1&stage=white-hole&seed=77');
  await expect(page.getByRole('button',{name:'사운드: 켜짐'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.langGame?.scene.getScene('EndlessScene')?.stageStamp?.title.text)).toBe('화이트홀');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const paused=page.getByRole('dialog',{name:'일시정지'});
  await expect(paused).toBeVisible();
  await expect(paused.locator('dt')).toHaveText(['벽 점프','2단 점프','공중 반전','로켓 점프']);
  await expect(paused.getByText(/벽의 금색 화살표/)).toBeVisible();
  if(isMobile)await page.screenshot({path:info.outputPath('ko-skill-guide.png'),scale:'css'});
  await paused.getByRole('button',{name:'계속하기'}).click();
  await page.evaluate(()=>{
    const s=window.langGame.scene.getScene('EndlessScene');
    s.showResult();
  });
  await expect(page.getByRole('heading',{name:'게임 오버'})).toBeVisible();
  await expect(page.locator('#run-stage')).toHaveText('화이트홀');
  await expect(page.locator('#run-record')).toHaveText('연습 · 기록 미저장');
  await expect(page.getByRole('button',{name:'재도전'})).toBeVisible();
  if(isMobile)await page.screenshot({path:info.outputPath('ko-result.png'),scale:'css'});
});


for(const [locale,lang,label,options] of [
  ['ko-KR','ko','게임 시작','옵션'],
  ['ja-JP','ja','ゲームスタート','オプション'],
  ['en-GB','en','Game Start','Options'],
  ['fr-FR','en','Game Start','Options']
]){
  test.describe(`fresh browser locale ${locale}`,()=>{
    test.use({locale});
    test('automatically selects UI language, does not save a manual preference',async({page})=>{
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await expect(page.getByRole('link',{name:label,exact:true})).toBeVisible();
      expect(await page.evaluate(()=>localStorage.getItem('santajump.language.v1'))).toBeNull();
      await page.getByRole('button',{name:options,exact:true}).click();
      await expect(page.locator('#options-dialog select')).toHaveValue(lang);
      await page.locator('#options-cancel').click();
      await page.reload();
      await expect(page.getByRole('link',{name:label,exact:true})).toBeVisible();
    });
    test('a stored manual preference wins over the browser language',async({page})=>{
      const saved=lang==='ja'?'ko':'ja';
      await page.addInitScript(value=>localStorage.setItem('santajump.language.v1',value),saved);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang',saved);
      await expect(page.getByRole('link',{name:saved==='ko'?'게임 시작':'ゲームスタート',exact:true})).toBeVisible();
    });
  });
}
