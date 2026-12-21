# Future City · 2186

[**▶ Play in browser · 브라우저에서 바로 플레이**](https://t9t9.github.io/FutureCity/)　·　[Offline ZIP](https://github.com/t9t9/FutureCity/releases/download/v1.1.0/FutureCity.zip)　·　[20s film · Full HD](https://github.com/t9t9/FutureCity/releases/download/v1.1.0/FutureCity.mp4)　·　[Build from source](BUILD.md)　·　[Credits](CREDITS.md)

<a href="https://t9t9.github.io/FutureCity/"><img src="media/future-city.gif" width="800" height="450" alt="Fly from the cloud layer through the rainy streets to Dragon Pavilion"></a>

Choose a starting view with **←** or **→**, then select **Enter City**. Choose **Play Cinematic** to watch the eight shots of *Last Tram*. The English player runs in a WebGL 2 browser. To play offline, extract the ZIP and open **FutureCity.html**.

**←**와 **→**로 출발 지점을 고르고 **Enter City**를 누르세요. **Play Cinematic**은 여덟 장면으로 이어지는 단편 *막차가 지나간 뒤*를 재생합니다. 메뉴와 조작 안내는 모두 영어입니다. 오프라인에서는 ZIP을 풀고 **FutureCity.html**을 여세요.

## 막차가 지나간 뒤

막차가 떠난 뒤에도 공중 교차로에는 사람이 많다. 빗물에 번진 주황색 미등을 따라 지상으로 내려가면, 야시장의 상인들이 아직 가게 문을 열어 두고 있다. 붉은 등 너머로 푸른 용이 누각을 한 바퀴 돈다.

시장 위 100미터, 유리 승강기에서 내린 주민이 정원 계단을 오른다. 건너편 발코니에 모인 이웃들은 누군가의 이야기가 끝나기를 기다린다. 잠시 그 자리에 머물면, 듣고 있던 사람이 손을 들어 다음 이야기를 시작한다.

### 도시를 만든 과정

- **v1.1.0** — 메인 메뉴에서 네 곳의 전경을 미리 볼 수 있다. 거리와 창가를 오갈 때 자동 화질 설정이 프레임 시간에 따라 해상도를 조절한다. WebGPU를 지원하면 간접광 계산에 사용하고, 지원하지 않는 환경에서는 CPU가 계산을 맡는다.
- **거리에서 창가까지** — 건물마다 폭과 깊이, 상층부의 형태를 달리했다. 창문에는 방의 깊이와 보는 각도에 따라 가구가 다르게 보이는 실내 시차 셰이더를 적용했다.
- **비와 빛** — 젖은 아스팔트와 유리에 간판과 자동차 불빛이 비친다. HDR 환경광, 계단식 그림자와 높이에 따라 농도가 달라지는 구름으로 거리와 상공을 구분했다.
- **주민과 교통** — Blender로 쿠페와 건축 부품을 모델링하고 보행자 모델을 다듬었다. 두 계단 구역에 64명이 오가며, 유리 승강기 두 대는 다섯 층을 잇는다. 발코니 113곳에는 268명이 모여 있다.
- **소리** — 도로를 떠나 위로 올라갈수록 전자음악의 리듬이 잦아들고 신스 선율이 드러난다. 차량이 지나가는 방향과 거리에 따라 엔진과 경적이 움직인다.

## After the last tram

The last tram has gone, but the crossing above the avenue is still crowded. Follow the streak of orange taillights down to street level. The night market is open, and beyond the lanterns a blue dragon circles the pavilion.

A hundred metres overhead, a neighbour steps out of a glass lift and takes the garden stairs. Across the gap, three people on a balcony wait for a story to end. Stay a moment. One of the listeners raises a hand and starts the next one.

### Building the city

- **v1.1.0** — The new menu previews four starting views. Automatic quality adapts resolution to frame time. WebGPU computes indirect light on supported devices, with a CPU fallback.
- **From the street to the window** — Towers vary in depth, width and silhouette. A parallax shader shifts the view into furnished rooms as the camera passes each window.
- **Rain and light** — Wet asphalt and glazing pick up signs and passing headlights. HDR lighting, cascaded shadows and layers of cloud give the skyline a different atmosphere from the streets below.
- **People in motion** — Blender was used to build the coupé and architectural parts and to adapt the pedestrian models. Sixty-four residents walk the two stair routes. Two glass lifts connect five levels, and 268 neighbours gather in 113 balcony groups.
- **A score that follows the camera** — Climb above the road and the beat gives way to a synth melody. Engines and horns move with the vehicles below.

## 조작 · Controls

| Keys | 한국어 | English |
| --- | --- | --- |
| C · Esc | 시네마틱 전환 · 이전 화면으로 | Toggle the film · go back |
| W A S D · Shift | 수평 이동 · 가속 | Move · boost |
| E · Q | 상승 · 하강 | Rise · descend |
| LMB · RMB · Wheel | 드래그 이동 · 궤도 회전 · 거리 조절 | Pan · orbit · zoom |
| 1–8 | 도심에서 공중 교차로까지 | City viewpoints |
| 9 · 0 · − · = | 오피스 · 라운지 · 시장 · 쿠페 | Office · lounge · market · coupé |
| J · I · K · L | 계단 · 승강장 · 승강기 추적 · 발코니 | Stairs · landing · follow lift · balcony |
| H | 화면 정보 표시 전환 | Toggle HUD |

## 도시의 열두 장면 · Twelve views

Chrome에서 직접 촬영한 1920 × 1080 화면입니다. 사진을 선택하면 원본 크기로 볼 수 있습니다.
Select any frame to see the full 1920 × 1080 capture from Chrome.

| 01　번화가 · Downtown | 02　홍등 아래 · Chinatown |
| --- | --- |
| [![Night bus below the neon billboards](media/01.jpg)](media/01.jpg) | [![Red lanterns at the market gate](media/02.jpg)](media/02.jpg) |
| **03　운해 · Above the clouds** | **04　공중 교차로 · Sky crossing** |
| [![Aircraft among the towers](media/03.jpg)](media/03.jpg) | [![Pedestrian crossing above the avenue](media/04.jpg)](media/04.jpg) |
| **05　비 내리는 대로 · Rain on the avenue** | **06　쿠페 · The coupé** |
| [![Brake lights reflected in a wet lane](media/05.jpg)](media/05.jpg) | [![Orange sports coupé beside the shops](media/06.jpg)](media/06.jpg) |
| **07　정원 계단 · Garden stairs** | **08　유리 승강기 · Glass lift** |
| [![Neighbours on the garden stairway](media/07.jpg)](media/07.jpg) | [![A resident travelling in the lift](media/08.jpg)](media/08.jpg) |
| **09　발코니 · The neighbours** | **10　야시장 · Night market** |
| [![Three neighbours talking on a balcony](media/09.jpg)](media/09.jpg) | [![Crowd beneath the lanterns](media/10.jpg)](media/10.jpg) |
| **11　공중 보행교 · Skybridge** | **12　용의 누각 · Dragon pavilion** |
| [![Skybridge between neon towers](media/11.jpg)](media/11.jpg) | [![Luminous dragon coiled around a pavilion](media/12.jpg)](media/12.jpg) |
