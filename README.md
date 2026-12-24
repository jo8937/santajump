# SantaJump 🎅

**원버튼으로 설원에서 우주까지!**  
자동으로 달리는 산타를 점프시켜 더 높은 곳으로 올라가는 캐주얼 액션 게임입니다. 2019년 원작의 캐릭터, 그래픽, 음악과 조작 감각을 유지하면서, 절차적으로 생성되는 무한 상승 모드로 확장했습니다.

## 🎮 [지금 플레이 / Play now](https://jo8937.github.io/santajump/)

설치 없이 PC와 모바일 브라우저에서 플레이할 수 있습니다. 타이틀에서 **게임 시작**을 선택하면 무한 상승 모드가 시작됩니다. 원작 고정 스테이지는 **클래식 모드**에서 플레이할 수 있습니다.

## 핵심 재미 / What makes it fun

스페이스바, 클릭, 터치 하나로 시작하지만, 타이밍과 공중 스킬을 익힐수록 더 높이 올라갈 수 있습니다. 매번 달라지는 발판, 위험을 감수하는 지름길, 선물 수집과 아찔한 낙하 구제가 반복 도전의 재미를 만듭니다. 눈 내리는 아이슬란드 마을에서 오로라, 행성, 먼 은하까지 이어지는 풍경도 하나의 보상입니다.

## 조작 방법

산타는 자동으로 좌우 이동하며 벽에서 방향을 바꿉니다. 별도의 방향키는 필요하지 않습니다.

| 입력 | 동작 |
| --- | --- |
| Space / 마우스 클릭 / 화면 터치 | 점프 (누르는 길이로 기본 점프 높이 조절) |
| 하단 일시정지 / Esc | 일시정지, 획득한 스킬 확인 |
| 상단 소리 아이콘 | 일반 / 저소음(BGM 끄기, 작은 효과음) / 음소거 |
| 상단 1× / 2× | 산타의 이동과 점프 속도 전환 |

### 고도에 따라 해금되는 스킬

| 고도 | 스킬 | 조작 |
| ---: | --- | --- |
| 500m | 벽 점프 (Wall Jump) | 벽에 닿아 금빛 화살표가 뜰 때 다시 누릅니다. |
| 1,000m | 2단 점프 (Double Jump) | 공중에서 다시 누르면 한 번 더 점프합니다. |
| 2,000m | 공중 반전 (Air Turn) | 하강 중 누르고 있으면 가로 이동과 낙하가 감속되고, 계속 누르면 반대 방향으로 돌아갑니다. 반전 후 놓으면 수직으로 떨어집니다. |
| 3,000m | 로켓 점프 (Sky Step) | 2단 점프 사용 후 하강 중 짧게 두 번 눌러 제자리에서 크게 수직 상승합니다. 상승 중 탭으로 방향을 선택할 수 있습니다. |

벽 점프와 2단 점프의 충전은 각각 독립적이며, 벽 점프가 우선합니다. 기술의 사용 가능 여부는 산타 주변의 색상과 이펙트로 확인할 수 있습니다.

## 무한 상승 모드 (Endless)

- **절차적 맵과 학습 가능한 패턴:** 시드에 따라 발판과 초반 네 가지 패턴의 순서가 달라집니다. 생성기는 실제 점프 물리를 바탕으로 연속해서 도달할 수 있는 경로를 검증합니다.
- **다양한 기믹:** 좌우·상하 이동, 점멸, 얼음, 붕괴, 대점프, 중앙 가시 발판과 복합 기믹. 후반에는 운석과 크툴루의 등장에 주의해야 합니다.
- **선물과 별빛 부활:** 모자 두 개로 시작하므로 한 번 부활할 수 있습니다. 일반 선물은 +1, 별이 붙은 희귀 선물은 +10이며, 누적 5 → 10 → 20 → 40 → … → 9,999개에 도달할 때마다 목숨이 하나씩 추가됩니다. 중반에는 선물비가 내리는 피버 타임도 있습니다. 마지막 모자가 사라지면 게임 오버입니다.
- **낙하 구제:** 1회차에는 카메라가 제한된 범위에서 하강을 따라갑니다. 지나간 발판은 점차 녹아 없어지므로 되돌아갈 기회가 제한됩니다. 살아남기 위해 공중 스킬과 안전한 착지점을 활용하세요.
- **기록 도전:** 최고 도달 고도(m), 선물 수, 개인 최고 기록을 표시합니다. 5,200m 이후에는 마지막 도달 스테이지부터 재도전할 수 있습니다. 현재 개인 기록은 이 브라우저에 저장하며, 온라인 세계 랭킹은 아직 연결되지 않았습니다.

### 설원에서 우주까지

| 고도 | 여행 구간 |
| --- | --- |
| 0–1,599m | 아이슬란드 마을, 설산, 빙하, 구름 |
| 1,600–1,999m | 오로라 |
| 2,000–4,399m | 달, 화성, 목성, 토성, 천왕성, 해왕성 |
| 4,400–6,999m | 외우주, 먼 은하, 안드로메다 |
| 7,000–9,799m | 펄서, 마그네타, 블랙홀 |
| 9,800–10,000m | 화이트홀과 마지막 도전 |

배경, 날씨·빛의 연출, 전면 게임 화면이 서로 다른 속도로 스크롤됩니다. 7,000m 이후에는 일반 점프만으로 닿기 어려운 스킬 관문과 빠르게 상승하는 웜홀을 만납니다.

**10,000m는 첫 번째 하늘의 목표입니다.** 마지막 특수 발판에 착지하면 엔딩을 거쳐 새로운 시드의 지상으로 돌아옵니다. 누적 고도, 선물, 목숨과 스킬을 계승하며, 2회차부터는 화면 아래로 지나간 발판이 즉시 사라져 더 어려운 기록 도전이 이어집니다.

## 클래식 모드 (Classic)

원작의 목표는 나무 위에 잃어버린 선물보따리를 되찾는 것입니다. 고정 스테이지, 원버튼 점프와 엔딩 CG를 유지합니다.

<details>
<summary>원작 플레이 화면 / Original game screenshots (ending spoiler)</summary>

1. Click to jump and find her bag.

   ![Original gameplay](assets/info-start0.png)

2. Get the gift bag.

   ![Original goal](assets/info-goal0.png)

3. Ending CG.

   ![Original ending CG](assets/info-ending.png)

</details>

## English overview

SantaJump is a one-button vertical platformer that expands the original 2019 game into a procedurally generated endless ascent. Press Space, click or tap to jump; Santa moves automatically. Learn Wall Jump, Double Jump, Air Turn and Sky Step as you climb, chain shortcuts, avoid hazards and collect gifts for extra lives. Travel from snowy Iceland to distant galaxies and beyond. Reach the final platform at 10,000m to begin a new, harder lap with your accumulated height, gifts, lives and skills. Classic mode remains available from the title screen.

The game supports Korean, English and Japanese. On first launch it uses your browser's preferred supported language; change it in Options at any time.

## 개발 / Development

- Phaser 4.3.0 · TypeScript · esbuild
- Node.js 22.18 이상 / or newer
- GitHub Pages 정적 호스팅 / static hosting

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3002.

For static hosting, run `npm run build` and serve the repository root (including `index.html`, `build/`, `assets/`, and `static/`). The generated bundle is not checked into the source branch.

### Tests

```sh
npx playwright install chromium
npm test
```

`npm test` runs the build, model tests (seeded reachability, collision, movement and game rules), and Playwright browser tests. A compatible Chromium binary can be selected via `CHROMIUM_EXECUTABLE`.

Optional iPhone-profile WebKit smoke tests (browser emulation, not a physical iPhone):

```sh
npx playwright install webkit
npm run build
npx playwright test --config=playwright.webkit.config.cjs
```

### Project documentation

- [Development rules](AGENTS.md)
- [Game design](docs/GAME_DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Art guide](docs/ART_GUIDE.md)
- [Roadmap](docs/ROADMAP.md)
- [QA](docs/QA.md)
- [Progress log](docs/PROGRESS.md)
