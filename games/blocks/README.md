# 더블 플레이 (야구 블록 퍼즐) — D9-01

서버를 쓰지 않는 독립 게임입니다. 이 폴더(`games/blocks`)만 있으면 돌아가고, 기록은 기기(localStorage)에만 저장합니다.

## 파일
- `index.html` 화면 틀과 꾸밈(CSS)
- `config.js` **팀 설정 한 파일** — 팀 이름, 게임 이름, 색, 캐릭터 그림, 배경, 음악, 황금공 규칙, 뒤로 가기 주소, 저장 이름
- `art.js` 블록 그림(코드로 그린 타일 + `assets/items/*.webp` 아이콘)
- `sfx.js` 효과음과 배경 음악(음악 파일 없이 코드로 연주)
- `game.js` 게임 규칙·화면 흐름
- `assets/` 배경 사진, 글꼴(Russo One, OFL), 캐릭터, 블록 아이콘, 목록용 대표 그림(`cover.jpg`)

## 다른 앱(예: 베이스톡)에 넣을 때
1. 이 폴더를 통째로 복사한다.
2. `config.js` 만 고친다: `team`, `title`, `colors`, `mascot`(그림 3장), `bg`, `music`(팀 응원가 파일 주소), `home`, `storage`(팀마다 다른 글자).
3. 점수를 서버에 남기려면 `config.js` 의 `onResult` 에 함수를 넣는다. 경기가 끝날 때마다 `{ score, best, newBest, diff, inning, runs, maxChain, homers }` 를 받는다.
4. 켜기·끄기(슈퍼관리자 통제)는 게임 밖(게임 목록·탭)에서 한다. 게임 안에는 서버 호출이 없다.

## 시험용 주소
- `?demo=1|2|3` 멈춘 장면(캡처용), `?seed=숫자` 난수 고정, `?d=rookie|pro|allstar` 난이도 미리 고르기
