# 全部 24 種構圖的雙平台測試

CMP-002、CMP-003、CMP-011，相關 CMP-004、CMP-008、CMP-016

原有 [11 張](composition-photo-qa.md) 和 [69 張](composition-survey.md)，另加下方 40 張，共 120 張不同檔案。每張用三種縮圖和原向、水平鏡像，得到 720 組輸入。兩端依模板 ID 比對，清單順序不同。

- 每組都在兩平台套用 24 種模板。每端 17,280 次預覽資料檢查，參考線與輪廓一致。找不到相符的背景線條時可使用預設模板。另以模擬 SVG 元件測試各構圖原向及鏡像，並用直橫兩種尺寸檢查半身、全身縮圖位置。
- 受控推薦使用 geometryComposition.test.ts 的指定骨架、場景標籤、人臉、物件、傾角或線條輸入。通過表示目標有進入候選，兩端候選順序相同。
- 照片推薦僅提供灰階像素。次數為 720 組中出現的次數，沒有提供原生偵測訊號。這些計數無法代表實機準確率。原生相機及實機畫面未驗收。

|構圖|ID|受控推薦|預覽資料比對|照片首選|照片前二|
|---|---|---|---:|---:|---:|
|三分法|rule-of-thirds|通過|720/720|198|396|
|置中|centered|通過|720/720|7|15|
|留白|negative-space|通過|720/720|0|0|
|對角線|diagonal|通過|720/720|157|384|
|框架|frame|通過|720/720|24|24|
|低角度|low-angle|通過|720/720|0|0|
|高角度|high-angle|通過|720/720|0|0|
|三角構圖|triangle|通過|720/720|0|0|
|S 型|s-curve|通過|720/720|10|10|
|引導線|leading-lines|通過|720/720|137|142|
|對稱|symmetry|通過|720/720|63|93|
|前景|foreground|通過|720/720|0|0|
|大景小人|wide-scene-person|通過|720/720|0|0|
|視線留白|gaze-space|通過|720/720|0|0|
|倒影構圖|reflection|通過|720/720|53|130|
|填滿畫面|fill-frame|通過|720/720|0|0|
|黃金分割|golden-ratio|通過|720/720|0|0|
|高低雙主體|high-low-subjects|通過|720/720|0|0|
|黃金螺旋|golden-spiral|通過|720/720|0|0|
|極簡留白|minimal-space|通過|720/720|6|6|
|層次風景|layered-landscape|通過|720/720|8|9|
|地平線|horizon|通過|720/720|13|13|
|平鋪俯拍|overhead-flatlay|通過|720/720|0|0|
|三角餐盤|food-triangle|通過|720/720|0|0|

## 改善後重測

高架橋六組都推薦 S 型。新增橫向追蹤後，[山路 19011634](https://www.pexels.com/photo/s-curved-road-in-mountains-19011634/) 的 S 型首選由 0/6 增至 4/6，最近鄰仍為引導線。其餘六張彎道照未出現 S 型前二。食物 12662756 和人物 6453462 的 S 型誤判分別從 6/6、2/6 降至 0/6。120 張中僅這三張的前兩項有變。以上為同一批調整與回歸樣本，未另做獨立驗證。

灰階測試仍有 13 種構圖未進入前二。另加受控測試，以匯聚線為背景，確認加入偏頭角度、俯拍傾角、雙腳張開或手臂側伸時，視線留白、高角度、三角構圖或留白可排進前二。

## 補充照片

分類是搜尋主題。依最近鄰、雙線性、Lanczos 列出原向及鏡像首選，完全相同時合併。短橫線表示沒有候選。

|來源|搜尋主題|原向|鏡像|
|---|---|---|---|
|[6144300](https://www.pexels.com/photo/close-up-shot-of-a-pretty-woman-s-face-6144300/)|置中|對角線|對角線|
|[31492772](https://www.pexels.com/photo/portrait-of-confident-adult-framing-face-31492772/)|置中|三分法|三分法／引導線／三分法|
|[7964212](https://www.pexels.com/photo/man-looking-to-his-side-7964212/)|留白|引導線|引導線|
|[41610130](https://www.pexels.com/photo/contemplative-portrait-in-black-and-white-41610130/)|留白|對角線|對角線／-／對角線|
|[14530901](https://www.pexels.com/photo/black-and-white-photo-of-man-looking-sideways-14530901/)|留白|對角線|對角線|
|[20640276](https://www.pexels.com/photo/portrait-of-man-20640276/)|低角度|對角線／對角線／引導線|對角線|
|[9775533](https://www.pexels.com/photo/low-angle-photo-of-two-young-men-9775533/)|低角度|引導線|引導線|
|[7561758](https://www.pexels.com/photo/low-angle-shot-of-a-man-with-a-beard-7561758/)|低角度|三分法|三分法|
|[19964396](https://www.pexels.com/photo/selection-of-food-on-table-19964396/)|高角度|引導線|引導線|
|[5733204](https://www.pexels.com/photo/food-in-a-bowl-and-a-drink-on-a-cup-5733204/)|高角度|引導線|引導線|
|[16020700](https://www.pexels.com/photo/food-on-plate-16020700/)|高角度|三分法|引導線／引導線／三分法|
|[6453462](https://www.pexels.com/photo/sportive-woman-stretching-legs-on-terrace-6453462/)|三角構圖|對角線／對角線／引導線|對角線／對角線／引導線|
|[6957883](https://www.pexels.com/photo/a-woman-in-black-leggings-doing-yoga-6957883/)|三角構圖|對角線／三分法／對角線|對角線／對角線／三分法|
|[4056725](https://www.pexels.com/photo/photo-of-women-standing-on-one-leg-4056725/)|三角構圖|對角線|對角線|
|[27200179](https://www.pexels.com/photo/landscape-of-hill-behind-flowers-27200179/)|前景|框架|框架|
|[33653967](https://www.pexels.com/photo/majestic-mountain-with-pink-flowers-in-foreground-33653967/)|前景|三分法|三分法／三分法／引導線|
|[9181811](https://www.pexels.com/photo/scenic-view-of-a-mountain-9181811/)|前景|三分法／對角線／對角線|三分法／對角線／三分法|
|[12650776](https://www.pexels.com/photo/a-person-with-a-dog-12650776/)|高低雙主體|引導線|引導線|
|[16212618](https://www.pexels.com/photo/portrait-of-a-man-sitting-with-a-dog-16212618/)|高低雙主體|對角線／引導線／引導線|引導線|
|[11408637](https://www.pexels.com/photo/a-brown-dog-sitting-11408637/)|高低雙主體|三分法|三分法／三分法／對角線|
|[10752139](https://www.pexels.com/photo/coffee-in-cups-10752139/)|黃金螺旋|對角線|對角線|
|[10772486](https://www.pexels.com/photo/cup-of-coffee-10772486/)|黃金螺旋|三分法|對角線／三分法／三分法|
|[15067760](https://www.pexels.com/photo/close-up-of-coffee-cup-15067760/)|黃金螺旋|對角線|對角線|
|[12662756](https://www.pexels.com/photo/top-view-of-food-on-plate-12662756/)|平鋪俯拍|引導線|引導線|
|[7223295](https://www.pexels.com/photo/flat-lay-photography-of-sliced-vegetables-7223295/)|平鋪俯拍|引導線／對角線／引導線|引導線／對角線／引導線|
|[5208255](https://www.pexels.com/photo/a-healthy-breakfast-food-flatlay-5208255/)|平鋪俯拍|引導線／對角線／對角線|三分法／對角線／對角線|
|[19409028](https://www.pexels.com/photo/three-course-dinner-19409028/)|三角餐盤|三分法|三分法|
|[25324590](https://www.pexels.com/photo/pasta-and-meat-three-course-dinner-served-on-wooden-table-25324590/)|三角餐盤|引導線|引導線|
|[8190281](https://www.pexels.com/photo/family-preparing-the-dinner-table-8190281/)|三角餐盤|三分法／對角線／對角線|三分法|
|[30215037](https://www.pexels.com/photo/person-in-autumn-landscape-with-misty-mountains-30215037/)|大景小人|三分法／三分法／對角線|三分法／三分法／對角線|
|[36282566](https://www.pexels.com/photo/lone-figure-in-snowy-mountain-landscape-36282566/)|大景小人|三分法|對角線／三分法／三分法|
|[33773204](https://www.pexels.com/photo/person-in-outdoor-landscape-with-mountains-in-black-and-white-33773204/)|大景小人|三分法|對角線／三分法／三分法|
|[2513218](https://www.pexels.com/photo/side-view-portrait-photo-of-woman-in-black-top-looking-up-2513218/)|視線留白|對角線|對角線|
|[32224555](https://www.pexels.com/photo/contemplative-side-profile-portrait-of-man-32224555/)|視線留白|三分法／-／-|三分法／-／-|
|[5312188](https://www.pexels.com/photo/sunflower-in-close-up-photography-5312188/)|填滿畫面|引導線|引導線|
|[8759582](https://www.pexels.com/photo/sunflower-in-close-up-photography-8759582/)|填滿畫面|倒影構圖／對角線／引導線|對角線／對角線／引導線|
|[29233535](https://www.pexels.com/photo/close-up-of-a-vibrant-sunflower-center-29233535/)|填滿畫面|對角線／三分法／倒影構圖|三分法|
|[8789733](https://www.pexels.com/photo/a-glass-bottle-8789733/)|黃金分割|-|-|
|[8102145](https://www.pexels.com/photo/a-bottle-with-a-dropper-in-a-bowl-8102145/)|黃金分割|引導線|引導線|
|[37203522](https://www.pexels.com/photo/artistic-still-life-of-bottles-with-reflections-37203522/)|黃金分割|對稱／三分法／對稱|對稱／三分法／對稱|

## 重跑

將三批 JPG 放在同一目錄，檔名為照片 ID 加 .jpg，高架橋沿用原檔名。Python 需有 Pillow。

```sh
node scripts/check-composition-photos.cjs <照片目錄> --all
node_modules/.bin/jest --watchman=false --runInBand __tests__/allCompositionPreviews.test.tsx __tests__/geometryComposition.test.ts
```
