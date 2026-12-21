# 로컬 실행

Node.js 22.18 이상에서 `npm ci`, `npm run dev`를 실행한 뒤 http://127.0.0.1:3002 에 접속합니다. 정적 호스팅은 `npm run build` 후 저장소의 `index.html`, `build/`, `assets/`, `static/`을 함께 제공합니다. 생성된 번들은 Git에 저장하지 않습니다.

브라우저 QA는 `npx playwright install chromium`, `npm test` 순서로 실행합니다. 기존 호환 브라우저는 `CHROMIUM_EXECUTABLE`로 지정할 수 있습니다.

# Game Concept

산타의 선물꾸러미를 찾아주세요

## (1) Click to jump and find her bag

![game](https://github.com/jo8937/santajump/blob/master/assets/info-start0.png)

## (2) Get gift bag

![game](https://github.com/jo8937/santajump/blob/master/assets/info-goal0.png)

## (3) Ending CG

![game](https://github.com/jo8937/santajump/blob/master/assets/info-ending.png)

# Demo Play

http://game.nostia.com

phaser3 + typescript 토이 프로젝트로 html5게임을 만들었습니다!
크리스마스 당일날 인사 겸 주변에 뿌리려구 열코딩 했는데, 결국 어제 되서야 완성했네요 ㅜㅜ

스페이스바나 클릭으로 점프해서 올라가는 단순한 게임이에요.
맨 윗층에 선물보따리를 찾으면 엔딩 CG?도 나옵니다ㅎㅎ

간단한 게임인데도 막상 혼자서 바닥부터 만들라하니 빡세군요.
BGM이랑 점프 효과음 만든게 젤 보람있는데, 보통 사운드 끄고 하니 의미가 없는거 같아 슬프근영
그래도 그래픽이나 프로그램은 한만큼 눈에 보이니 좋네요.
