# 風景與建築構圖照片驗證

2026-12-31 · CMP-011、CMP-004，相關 CMP-002、CMP-003、CMP-016

使用 Android 和 iOS 專案各自的 buildSubjectRecommendations，輸入最長邊 128 像素的灰階照片。兩端皆未提供場景標籤、物件框、人臉與姿勢。下表為原向第一名，依最近鄰、雙線性、Lanczos 排列，三者相同只列一次。「無」表示無候選。圖片連結指向 Pexels 來源頁。

| 照片 | 檢查項目 | 修改前 | 修改後 |
| --- | --- | --- | --- |
| 使用者高架橋 20250730-dpufg.jpg | S 型 | 無／對角線／對角線 | S 型 |
| [海面](https://www.pexels.com/photo/serene-ocean-horizon-under-clear-blue-sky-34145752/) | 地平線 | 三分法 | 地平線 |
| [山湖](https://www.pexels.com/photo/mountains-reflection-in-lake-5748392/) | 倒影 | 三分法 | 倒影 |
| [拱廊](https://www.pexels.com/photo/elegant-architectural-corridor-with-arches-38242916/) | 對稱 | 對角線／對稱／對稱 | 對稱 |
| [磚窗](https://www.pexels.com/photo/framed-mountain-landscape-view-through-brick-window-37044901/) | 框架 | 無／三分法／對稱 | 框架 |
| [橋索](https://www.pexels.com/photo/suspension-cables-of-bridge-17431281/) | 對角線 | 三分法／三分法／對角線 | 對角線 |
| [燈塔海岸](https://www.pexels.com/photo/a-lighthouse-near-the-beach-13024591/) | 水平三分法 | 無／三分法／三分法 | 三分法 |
| [彎道](https://www.pexels.com/photo/aerial-photography-of-cars-on-a-curve-road-9936984/) | 不應判 S 型 | 無／對角線／無 | 引導線／對角線／引導線 |
| [霧中山脈](https://www.pexels.com/photo/mystical-mountain-ranges-in-morning-mist-30325388/) | 層次風景 | 三分法 | 層次風景 |
| [鐵軌](https://www.pexels.com/photo/grayscale-photo-of-railroad-tracks-14189342/) | 引導線 | 引導線 | 引導線 |
| [孤樹](https://www.pexels.com/photo/solitary-tree-in-minimalist-black-and-white-33381235/) | 極簡留白 | 三分法 | 極簡留白 |

## 結果與限制

- 11 張照片各測三種縮圖、原向及水平鏡像，兩平台共 132 次推薦。兩平台的候選順序一致。這批照片用於調整演算法，不能用來估計新照片的準確率。
- 高架橋 12 次皆首選 S 型。另驗證實際路徑有兩次轉向、方向符合鏡像，參考線通過兩處彎道區域。未逐像素比對道路中心。其他 10 張皆未列出 S 型。
- 10 張有指定首選的照片中，每平台 60 個組合有 59 個首選符合。橋索最近鄰鏡像的引導線排第一、對角線第二，兩條支撐線在畫面約 37% 寬、50% 高處相交。單彎道路只檢查無 S 型，其餘結果在引導線和對角線間變動。
- 本輪只跑離線構圖邏輯。鏡頭實拍、影像解碼、原生標籤、遮擋、預覽裁切、耗電與流暢度需另驗。全模板的合成條件與姿勢測試見 [geometryComposition.test.ts](../__tests__/geometryComposition.test.ts) 和 [compositionFlow.test.tsx](../__tests__/compositionFlow.test.tsx)。

## 重測

將使用者照片與來源頁對應的 10 張原始 JPEG 放在同一個本機目錄。高架橋保留原檔名，其餘使用 Pexels 數字編號加 .jpg。圖片沒有加入版本庫。安裝專案依賴，選用有 Pillow 的 Python 環境後執行下列指令。

```sh
PYTHON=python3 node scripts/check-composition-photos.cjs /path/to/photos
```

每行依次輸出最近鄰原向及鏡像、雙線性原向及鏡像、Lanczos 原向及鏡像。檢查兩端候選順序、指定構圖是否進入前二、S 型正反例及高架橋參考線。變更排序後應另檢查首選差異。
