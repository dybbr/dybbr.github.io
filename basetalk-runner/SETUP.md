# 베이스톡 러너 개발 환경 (SETUP)

이 게임을 만들 때 쓴 Claude 환경, 도구, 작업 규칙을 정리한 문서예요. 새 계정에서 같은 방식으로 이어서 작업할 때 참고하세요.
키, 토큰, 비밀번호 값은 일부러 적지 않았어요. 개인 정보도 뺐어요.

## 1. 모델과 노력값

| 역할 | 모델 | 노력값 |
|---|---|---|
| 팀장 세션(기획·검수·배포) | Claude Opus 5.5 (`claude-opus-5-5`) | 작업마다 바꿈. 보통은 중간 |
| 팀원1 br-engine (`game/`) | Opus 5.5 | 낮음~중간 |
| 팀원2 br-charts (`charts/`, `tools/`) | Opus 5.5 | 낮음 |
| 팀원3 (인계 문서) | Opus 5.5 | 낮음 |

노력값 규칙(사용자 요청):
- 질문이나 짧은 수정은 낮음, 시안 다듬기는 중간, 오디오 싱크·판정·채보 생성·서버 랭킹 같은 핵심 코드는 높음으로 해요. 최고는 거의 쓰지 않아요.
- 작업이 끝나면 꼭 보통(중간)으로 되돌려요.
- 팀원 세션의 노력값은 팀장보다 높게 줄 수 없어요.

## 2. 실행 환경

- Claude Code **데스크톱 앱 (Windows, Code 탭)**. 휴대폰에서 원격 제어(Remote Control)와 음성으로도 대화했어요.
- 작업 PC: Windows 10 노트북. **배터리로 돌면 작업이 꺼지니 충전기를 꽂아 두세요**(한 번 방전으로 꺼진 적 있어요).
- 셸: PowerShell 5.1과 Git Bash
- Python 3.14, librosa 1.0.1, numpy 2.5.5, openpyxl 3.1.5 (채보 생성과 엑셀 읽기)
- Node.js 26 (엔진 테스트: `node game/tests/*.test.js`)
- git 2.56. 개발 저장소는 로컬 전용이고 원격이 없어요(`D:\클로드\base-runner`).
- 로컬 실행: `base-runner` 폴더에서 `python -m http.server 8080` → `http://localhost:8080/game/`

## 3. 플러그인 (enabledPlugins)

| 플러그인 | 마켓플레이스 출처 | 쓴 곳 |
|---|---|---|
| superpowers | anthropics/claude-plugins-official | 작업 절차(브레인스토밍, 디버깅, 검증) |
| frontend-design | anthropics/claude-plugins-official | 화면 디자인 방향 |
| mattpocock-skills | anthropics/claude-plugins-official | TDD, 진단 |
| context7 | anthropics/claude-plugins-official | 라이브러리 문서 조회(MCP) |
| playwright | anthropics/claude-plugins-official | 화면 자동 확인, 폰 크기 스크린샷(MCP) |
| github | anthropics/claude-plugins-official | GitHub(MCP) |
| ponytail | DietrichGebert/ponytail | "최소 변경" 코딩 모드(세션 시작 때 자동으로 켜짐) |
| ui-ux-pro-max | nextlevelbuilder/ui-ux-pro-max-skill | UI 디자인 |
| marketing-skills | coreyhaines31/marketingskills | (이 게임에서는 거의 안 씀) |
| humanizer | blader/humanizer | 글 다듬기 |
| humanize-korean | epoko77-ai/im-not-ai | 한국어 글 다듬기 |
| hyperframes | heygen-com/hyperframes | 영상(안 씀) |
| claude-mem | thedotmack/claude-mem | 대화 기억 검색(MCP) |
| claude-hud | jarrodwatts/claude-hud | 상태 줄(사용량 표시) |
| usage-meter | 로컬 플러그인 | 사용량 표시 |

사용자가 직접 설치한 스킬(`~/.claude/skills`): archify, archify-pr, hallmark, find-skills.
Claude 기본 스킬(Anthropic 제공, 계정에 내장): artifact-design, docs, pdf, xlsx, docx, pptx, chrome-browser, built-in-browser, computer-use 등.

스킬 파일 복사본은 `skills/` 폴더에 있어요. 각 플러그인의 LICENSE 파일도 같이 넣었어요.
- 라이선스 파일이 없는 스킬(claude-mem 30개, find-skills)은 재배포할 수 없어서 복사하지 않았어요. 위 출처에서 직접 설치하세요.
- 복사본 안에 있던 분석용 키 1개(hyperframes의 telemetry)는 값을 지웠어요.
- `skills/_index.json`에 복사한 것과 뺀 것 목록이 있어요.

## 4. 연결(커넥터·MCP)

| 연결 | 용도 |
|---|---|
| Claude in Chrome (브라우저 확장) | 사용자 크롬에서 게임을 직접 열어 확인. 이 PC의 크롬을 골라야 localhost에 접속돼요 |
| 내장 브라우저(Claude Browser) | 폰 크기(375×812) 화면 확인 |
| Claude Docs | 문서 작성 |
| Higgsfield AI | 실사 배경 이미지 생성 예정. **지금 연결은 조회 도구만 있고 생성 도구가 없어요.** 커넥터 설정에서 생성 도구를 켜야 해요 |
| scheduled-tasks | 예약 작업 |
| context7, playwright, github, claude-mem | 플러그인이 제공하는 MCP |
| Artifact(claude.ai 페이지) | 화면 시안 캔버스 공유 |

GitHub 배포에는 환경 변수 `GITHUB_PERSONAL_ACCESS_TOKEN`(dybbr/dybbr.github.io 저장소의 Contents 읽기·쓰기 권한이 있는 fine-grained 토큰)을 써요. 값은 채팅에 붙여 넣지 말고 환경 변수로만 넣어요. 바꾼 뒤에는 앱을 다시 켜야 해요.

## 5. 지시와 규칙 (전역 지시 + 메모리)

대화 방식
- **항상 한국어로 답해요.** 휴대폰 음성과 원격으로 자주 대화하니 짧고 말하기 쉽게 써요.
- 작업을 시작할 때 `[작업코드-순번]`(예: `[BR-엔진-27]`)과 `모델 · 노력값`을 먼저 알려요.
  - 접두어: BR = 베이스톡 러너, PZ = 파크존 미니게임, SYS = 설정, ETC = 기타
- 작업이 끝나면 "[작업코드] 작업 끝", 2~4줄 요약, "노력값을 보통으로 되돌렸어요"를 알려요.

팀 운영
- 팀장 세션 1개와 팀원 세션(엔진 `game/`, 채보 `charts/`·`tools/`)으로 나눠 일했어요. 각 팀원은 자기 폴더만 고쳐요. `SPEC.md`, `songs/`, `prep_songs.py`, `make_*.py`는 팀장 담당이에요.
- **팀원은 하위 세션(새 팀원)을 마음대로 열면 안 돼요.** 팀장에게 이유를 말해 허락받고, 팀장은 다시 사용자 허락을 받은 뒤에만 열어요.
- 사용량이 90%가 되면 사용자가 알려 줘요. 그때는 팀원을 바로 멈추고 상태를 저장해요(95%는 위험했어요).
- 팀원 보고는 그대로 믿지 말고 커밋과 화면으로 직접 확인해요.

코드와 저장소
- **MP3 같은 음원은 어떤 GitHub 저장소에도 올리지 않아요**(`.gitignore`에 `*.mp3`). 웹은 엑셀에 있는 CDN 주소에서 받아 기기(IndexedDB)에 저장해요.
- 개발 저장소는 원격 없이 로컬에서만 써요. 웹 배포는 사용자 허락을 받고 `dybbr/dybbr.github.io`의 `basetalk-runner/` 폴더만 올려요. 그 사이트의 다른 파일(특히 루트 `sw.js`)은 건드리지 않아요.
- 커밋 작성자: `-c user.name=msparkzon -c user.email=msparkzon@users.noreply.github.com`. 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`을 붙여요.
- 토큰은 붙여 넣지 않고 환경 변수로만 써요.
- 외부 계약이나 거래처 이야기는 문서와 대화 밖으로 꺼내지 않아요.
- 랭킹과 기록에는 닉네임만 보여 줘요.

디자인 기준(자세한 건 HANDOFF.md)
- 만화풍이 아니라 **실사풍** 그래픽이에요. EZ2DJ 느낌이지만 독자 디자인이에요(턴테이블 없음).
- 스마트폰 버전은 버튼 중심이고 키보드 안내를 두지 않아요. 스크롤은 부드러운 관성으로 해요.

## 6. 관련 위치

- 개발 폴더: `D:\클로드\base-runner` (SPEC.md, songs/, charts/, game/, tools/, package/)
- 원본 음원과 곡 목록 엑셀: `D:\클로드\대연초_응원곡\` (`응원곡_목록.xlsx`의 'CDN 주소' 열)
- PC용 오프라인 zip: `D:\클로드\배포\BASETALK_RUNNER_<날짜>.zip` (`make_package.py`)
- 화면 시안: https://claude.ai/artifact/MQs4EUMxjgCTeFWNZmfaG8 , https://claude.ai/artifact/UrNwEfVoKjzG7rjjXiSsyn (원래 계정 소유, 공유해야 열려요)
- 파크존 미니게임 인계서: `D:\클로드\파크존_미니게임\인계서.md` (이 게임의 엔진을 재사용하는 별도 프로젝트)
