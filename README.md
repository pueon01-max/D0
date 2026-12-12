# D0

눌러보세요 — 농구공을 누르면 메시지가 나오는 모바일 반응형 웹페이지.

- 3D 농구공: Matter Lab 뷰어 구성(다크 쇼케이스 룩 · 라이트포머 환경광 · 키/림 조명 · 플로팅)으로 렌더링
- 버튼: Figma Button 컴포넌트(기본 · 보조 · 강조 · 텍스트 / 크게 · 보통) 토큰 그대로 적용
- 흐름: 농구공 탭 → 응원 → 더 보시겠습니까 → 데이트 제안(예 / 도망가는 아니오) → 폭죽

정적 파일(index.html · style.css · main.js)만으로 동작하며 GitHub Pages로 바로 배포할 수 있습니다.

## 호환성

- `app.js`: 흐름·버튼·폭죽. ES5로 변환해서 오래된 아이폰(iOS 9+)·안드로이드 웹뷰·카톡/인스타 앱 브라우저에서도 동작
- `ball3d.js`: 3D 농구공(three.js r162 포함, WebGL1 기기도 지원). 3D가 안 되거나 느리면 🏀 그림 공으로 대체되고 흐름은 그대로 이어짐
- 외부 CDN 없이 저장소 파일만으로 동작 (글꼴만 CDN, 실패해도 기본 글꼴로 표시)

수정할 때는 `src/`를 고친 뒤 다시 빌드:

```
npx babel src/app.src.js --config-file ./src/babel.config.json -o /tmp/app.es5.js && npx esbuild /tmp/app.es5.js --minify --target=es5 --outfile=app.js
npx esbuild src/ball3d.src.js --bundle --format=iife --minify --target=es2015 --outfile=ball3d.js   # three@0.162.0 필요
```
