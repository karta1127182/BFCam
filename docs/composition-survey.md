# 智慧構圖擴充照片測試

CMP-011、CMP-004，相關 CMP-002、CMP-003、CMP-016

新增 69 張檔案內容不同的 Pexels 照片。每張用 128 像素長邊灰階影像測試原向和鏡像，各使用最近鄰、雙線性、Lanczos 縮圖。每個平台 414 次，兩端候選清單的構圖 ID 與順序全數一致。40 張在六種輸入都得到相同首選，2 張都沒有候選，27 張的首選或有無候選會變動。另有[原本 11 張回歸測試](composition-photo-qa.md)，高架橋六種輸入均為 S 型。

分類為找圖時使用的主題。以下只比較穩定性，沒有人工標註正解，也沒有輸入原生標籤、人臉、姿勢或物件框。新增彎道照片未在前兩名出現 S 型。嘗試加入反相搜尋後，兩張鐵道照片（15665375、31712587）出現 S 型次選，彎道組仍未改善，已撤回該實驗。

將來源照片存成 ID.jpg，安裝 Pillow 後執行 `node scripts/check-composition-photos.cjs <照片目錄> docs/composition-survey.json`。每格依上述縮圖順序列出首選，相同則合併，短橫線代表沒有候選。

| 來源 | 搜尋主題 | 原向 | 鏡像 |
| --- | --- | --- | --- |
| [36012567](https://www.pexels.com/photo/tranquil-sea-horizon-with-clear-sky-36012567/) | 地平線 | rule-of-thirds | rule-of-thirds / rule-of-thirds / horizon |
| [16053010](https://www.pexels.com/photo/blue-sea-surface-16053010/) | 地平線 | rule-of-thirds | rule-of-thirds |
| [10565188](https://www.pexels.com/photo/sea-and-horizon-10565188/) | 地平線 | rule-of-thirds | rule-of-thirds |
| [24800091](https://www.pexels.com/photo/landscape-of-a-clear-sea-under-a-blue-sky-24800091/) | 地平線 | - | - |
| [38175825](https://www.pexels.com/photo/serene-ocean-view-with-clear-blue-waters-38175825/) | 地平線 | rule-of-thirds / rule-of-thirds / diagonal | rule-of-thirds / rule-of-thirds / diagonal |
| [36475851](https://www.pexels.com/photo/endless-blue-ocean-horizon-under-clear-sky-36475851/) | 地平線 | rule-of-thirds | rule-of-thirds |
| [31450246](https://www.pexels.com/photo/tranquil-black-sea-horizon-with-clear-skies-31450246/) | 地平線 | rule-of-thirds | rule-of-thirds |
| [8465234](https://www.pexels.com/photo/mountain-reflecting-in-a-still-lake-at-sunset-8465234/) | 倒影 | reflection | reflection |
| [27898573](https://www.pexels.com/photo/mountain-lake-reflection-27898573/) | 倒影 | diagonal / reflection / reflection | diagonal / reflection / reflection |
| [23531520](https://www.pexels.com/photo/reflection-of-mountains-on-the-lake-23531520/) | 倒影 | layered-landscape / rule-of-thirds / rule-of-thirds | layered-landscape / rule-of-thirds / rule-of-thirds |
| [30127830](https://www.pexels.com/photo/scenic-reflection-of-mountains-on-a-calm-lake-30127830/) | 倒影 | reflection | reflection |
| [30866381](https://www.pexels.com/photo/early-morning-reflection-on-mountain-lake-30866381/) | 倒影 | rule-of-thirds | rule-of-thirds |
| [17709346](https://www.pexels.com/photo/mountains-reflecting-in-lake-in-banff-national-park-17709346/) | 倒影 | diagonal / diagonal / leading-lines | diagonal / leading-lines / leading-lines |
| [15088312](https://www.pexels.com/photo/mountains-reflecting-in-lake-15088312/) | 倒影 | rule-of-thirds / diagonal / diagonal | rule-of-thirds / diagonal / diagonal |
| [14077843](https://www.pexels.com/photo/symmetrical-view-of-a-corridor-with-an-arched-entrance-14077843/) | 對稱 | symmetry | symmetry |
| [10564008](https://www.pexels.com/photo/view-of-a-corridor-with-arches-10564008/) | 對稱 | rule-of-thirds / rule-of-thirds / leading-lines | rule-of-thirds |
| [34417028](https://www.pexels.com/photo/architectural-concrete-corridor-with-symmetric-arches-34417028/) | 對稱 | symmetry | symmetry |
| [17131335](https://www.pexels.com/photo/symmetrical-view-of-an-ottoman-style-arcade-17131335/) | 對稱 | rule-of-thirds | rule-of-thirds |
| [12010955](https://www.pexels.com/photo/concrete-arches-on-a-building-12010955/) | 對稱 | symmetry | symmetry |
| [34726051](https://www.pexels.com/photo/black-and-white-architectural-corridor-perspective-34726051/) | 對稱 | reflection | reflection |
| [30070060](https://www.pexels.com/photo/elegant-arched-corridor-in-modern-building-30070060/) | 對稱 | symmetry | symmetry |
| [35695590](https://www.pexels.com/photo/scenic-view-of-the-matterhorn-from-a-window-35695590/) | 框架 | symmetry | symmetry |
| [20837713](https://www.pexels.com/photo/trees-seen-from-a-window-20837713/) | 框架 | frame | frame |
| [34053340](https://www.pexels.com/photo/scenic-mountain-view-from-window-in-bu-teni-romania-34053340/) | 框架 | - / symmetry / symmetry | - / symmetry / symmetry |
| [8339536](https://www.pexels.com/photo/view-of-mountain-from-a-window-8339536/) | 框架 | symmetry / reflection / reflection | rule-of-thirds / reflection / reflection |
| [34340672](https://www.pexels.com/photo/view-of-snowy-mountains-through-chapel-window-34340672/) | 框架 | frame | frame |
| [2869011](https://www.pexels.com/photo/sunlight-through-window-2869011/) | 框架 | reflection | reflection / reflection / - |
| [13308696](https://www.pexels.com/photo/view-of-town-and-mountains-from-window-13308696/) | 框架 | symmetry | symmetry |
| [32307840](https://www.pexels.com/photo/modern-bridge-and-city-skyline-under-blue-sky-32307840/) | 對角線 | rule-of-thirds | rule-of-thirds |
| [28707866](https://www.pexels.com/photo/modern-bridge-architecture-with-steel-cables-28707866/) | 對角線 | leading-lines / diagonal / diagonal | leading-lines / diagonal / diagonal |
| [20402673](https://www.pexels.com/photo/view-of-a-suspension-bridge-20402673/) | 對角線 | diagonal | centered / diagonal / diagonal |
| [18063124](https://www.pexels.com/photo/suspension-cables-of-bridge-18063124/) | 對角線 | rule-of-thirds / symmetry / rule-of-thirds | rule-of-thirds / symmetry / symmetry |
| [6477511](https://www.pexels.com/photo/brooklyn-bridge-in-new-york-6477511/) | 對角線 | leading-lines / leading-lines / diagonal | symmetry / leading-lines / diagonal |
| [13210916](https://www.pexels.com/photo/symmetrical-view-of-a-walkway-on-a-bridge-13210916/) | 對角線 | symmetry | symmetry |
| [434659](https://www.pexels.com/photo/low-angle-photo-of-bridge-434659/) | 對角線 | diagonal / leading-lines / leading-lines | diagonal / leading-lines / leading-lines |
| [36498462](https://www.pexels.com/photo/moody-railway-tracks-at-twilight-36498462/) | 引導線 | rule-of-thirds | rule-of-thirds |
| [3459010](https://www.pexels.com/photo/photo-of-train-track-3459010/) | 引導線 | leading-lines | leading-lines |
| [31712587](https://www.pexels.com/photo/symmetrical-perspective-of-a-railway-bridge-31712587/) | 引導線 | leading-lines | leading-lines |
| [3668481](https://www.pexels.com/photo/gray-scale-of-railway-3668481/) | 引導線 | - / diagonal / diagonal | - / diagonal / diagonal |
| [11187960](https://www.pexels.com/photo/photo-of-train-tracks-on-a-foggy-day-11187960/) | 引導線 | diagonal / - / - | - |
| [29451972](https://www.pexels.com/photo/black-and-white-railway-tracks-in-overcast-weather-29451972/) | 引導線 | leading-lines | leading-lines |
| [15665375](https://www.pexels.com/photo/view-of-empty-railway-in-diminishing-perspective-15665375/) | 引導線 | leading-lines | leading-lines |
| [6083324](https://www.pexels.com/photo/aerial-view-of-a-road-on-the-mountain-6083324/) | 彎道 | rule-of-thirds / diagonal / diagonal | rule-of-thirds / diagonal / diagonal |
| [30734670](https://www.pexels.com/photo/aerial-view-of-winding-snowy-mountain-road-30734670/) | 彎道 | diagonal | diagonal |
| [19011634](https://www.pexels.com/photo/s-curved-road-in-mountains-19011634/) | 彎道 | leading-lines | leading-lines |
| [13408532](https://www.pexels.com/photo/aerial-shot-of-asphalt-road-near-mountain-13408532/) | 彎道 | rule-of-thirds | rule-of-thirds |
| [29065651](https://www.pexels.com/photo/winding-mountain-road-with-cyclists-and-car-29065651/) | 彎道 | - / rule-of-thirds / diagonal | - / rule-of-thirds / diagonal |
| [18781920](https://www.pexels.com/photo/aerial-footage-of-a-winding-road-18781920/) | 彎道 | leading-lines | leading-lines |
| [31634403](https://www.pexels.com/photo/winding-mountain-road-in-rugged-landscape-31634403/) | 彎道 | leading-lines | diagonal / leading-lines / rule-of-thirds |
| [36788333](https://www.pexels.com/photo/serene-misty-mountain-landscape-at-dawn-36788333/) | 分層風景 | diagonal / diagonal / rule-of-thirds | - / diagonal / - |
| [37040540](https://www.pexels.com/photo/serene-layered-mountain-landscape-at-dawn-37040540/) | 分層風景 | rule-of-thirds / - / rule-of-thirds | rule-of-thirds / - / - |
| [11887183](https://www.pexels.com/photo/beautiful-mountains-under-white-sky-11887183/) | 分層風景 | - | - |
| [15499508](https://www.pexels.com/photo/layers-15499508/) | 分層風景 | rule-of-thirds | rule-of-thirds |
| [24851001](https://www.pexels.com/photo/mountains-in-fog-at-dawn-24851001/) | 分層風景 | diagonal | diagonal |
| [29494080](https://www.pexels.com/photo/serene-misty-mountains-landscape-at-dawn-29494080/) | 分層風景 | diagonal | diagonal |
| [6230844](https://www.pexels.com/photo/silhouette-of-mountains-during-sunrise-6230844/) | 分層風景 | rule-of-thirds | rule-of-thirds |
| [11398975](https://www.pexels.com/photo/lone-tree-in-winter-scenery-11398975/) | 留白 | reflection | reflection |
| [30543954](https://www.pexels.com/photo/serene-snowy-landscape-with-isolated-trees-30543954/) | 留白 | rule-of-thirds | rule-of-thirds |
| [10780084](https://www.pexels.com/photo/photograph-of-a-tree-near-white-snow-10780084/) | 留白 | - / reflection / reflection | - / reflection / reflection |
| [36352661](https://www.pexels.com/photo/lone-tree-in-pristine-snowy-mountain-landscape-36352661/) | 留白 | diagonal / rule-of-thirds / rule-of-thirds | diagonal / rule-of-thirds / rule-of-thirds |
| [29704565](https://www.pexels.com/photo/serene-winter-landscape-with-lone-tree-on-icy-lake-29704565/) | 留白 | rule-of-thirds | rule-of-thirds |
| [35491123](https://www.pexels.com/photo/minimalist-winter-scene-with-bare-tree-35491123/) | 留白 | diagonal | diagonal |
| [28199273](https://www.pexels.com/photo/a-lone-tree-on-a-snow-covered-hill-28199273/) | 留白 | rule-of-thirds / - / diagonal | rule-of-thirds / - / diagonal |
| [34721937](https://www.pexels.com/photo/minimalist-tower-against-beige-sky-34721937/) | 置中 | rule-of-thirds / reflection / reflection | diagonal / reflection / reflection |
| [17205885](https://www.pexels.com/photo/building-in-city-17205885/) | 置中 | diagonal | diagonal / symmetry / symmetry |
| [13173621](https://www.pexels.com/photo/modern-metallic-tower-on-black-background-13173621/) | 置中 | centered | centered |
| [30662747](https://www.pexels.com/photo/modern-architectural-design-of-concrete-tower-30662747/) | 置中 | rule-of-thirds | rule-of-thirds |
| [7004256](https://www.pexels.com/photo/a-beautifully-designed-facade-of-a-building-7004256/) | 置中 | horizon | horizon |
| [32287524](https://www.pexels.com/photo/modern-minimalist-architectural-building-design-32287524/) | 置中 | leading-lines | leading-lines |
