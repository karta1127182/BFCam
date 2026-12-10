# BFCamExpo 功能分類與同步狀態

更新：2026-12-02。新版以本機 BFCam 1.1.4（`64f632c`）為同步基準。功能編號沿用 BFCam 的 FEATURE_CATALOG.md。

這份表記錄程式位置與差異，不代表 iOS 已完成實機或商店驗收。編號只用於文件，不加入 App；新增續編、不重排、不重用。輪廓調整 OVL-001 與照片參數 EDT-003 分開處理。

| 編號 | 功能 | Expo 程式位置 | 同步狀態與限制 |
|---|---|---|---|
| CAM-001 | 相機預覽與權限 | [src/components/Camera/CameraPreview.tsx](src/components/Camera/CameraPreview.tsx) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| CAM-002 | 相機錯誤恢復 | [src/utils/cameraErrors.ts](src/utils/cameraErrors.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| CAM-003 | 快門與照片取得 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| CAM-004 | 倍率與超廣角切換 | [src/hooks/useCameraZoom.ts](src/hooks/useCameraZoom.ts)<br>[CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | iOS 拍照倍率直接顯示於取景底部，依裝置提供最多三個快捷鍵。選中倍率有獨立圓底與 × 標記，超廣角使用 .5 入口。切回主鏡頭時套用點選的倍率，換鏡或倍率時保留智慧構圖並重新判定。 |
| CAM-005 | 前後鏡頭與閃光燈 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| CAM-006 | 主畫面工具列與面板 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | iOS 相機主畫面的「濾鏡」捷徑可直接開關濾鏡，工具列收合時也能使用（EDT-002、CAM-008）。輪廓可從相機主畫面進入調整、旋轉與重設，選單可垂直捲動。 |
| CAM-007 | 相機偏好保存 | [src/store/cameraPreferences.ts](src/store/cameraPreferences.ts) | 保留舊偏好格式，加入美食盤杯、角度、排列。 |
| CAM-008 | 工具面板收合 | [CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | iOS 收合／展開按鈕只顯示箭頭，保留 VoiceOver 操作標籤與展開狀態。收合工具仍可使用取景上的浮動倍率；Android 收合工具時同步收起倍率。 |
| CAM-009 | iOS 錄影與構圖引導 | [useVideoRecording.ts](src/hooks/useVideoRecording.ts) | H.264 錄影預設 1080p，可切換為 720p 並保留選擇。取景與三分線對齊 16:9。儲存時優先無轉碼封裝為 MP4，完整照片權限下寫入 BFCam 相簿。停止錄影後回到拍照，並短暫顯示儲存結果。錄影時隱藏上方模式切換。 |
| CAM-010 | 相機相簿入口與照片匯入 | [LibraryAndOnboarding.tsx](src/components/Camera/LibraryAndOnboarding.tsx) | 從相機底列開啟相簿，可選照片進入編輯並另存副本。 清單沒有可存取的照片時提供系統設定及重試入口，方便更新個別照片授權後重新讀取。 |
| CMP-001 | 拍攝情境預設 | [src/scenarios/index.ts](src/scenarios/index.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| CMP-002 | 構圖模板與線條顯示 | [src/templates/index.ts](src/templates/index.ts)<br>[GuideRenderer.tsx](src/components/GuideRenderer/GuideRenderer.tsx) | 取景與構圖卡使用固定細線寬及柔和暖白。保留 Expo 額外模板，追加來源最新五種模板；subjectScale 支援手動輪廓縮放。 兩版均提供 24 個模板，既有模板索引保留。 構圖面板可左右反轉參考線與站位。 |
| CMP-003 | 人物智慧構圖推薦 | [src/utils/compositionRecommender.ts](src/utils/compositionRecommender.ts) | 同步參考輪廓選擇：站／坐姿、排除自拍與對鏡；不依骨架斷言性別。 專用場景、線條與人物建議一起排序，移除重複模板。高低角度使用手機重力與場景線索。 視線留白、極簡留白及單手伸展依取景左右對稱推薦。 |
| CMP-004 | 景物與背景分析 | [src/utils/sceneComposition.ts](src/utils/sceneComposition.ts) | 同步背景構圖策略；原生回傳全部物件框而非僅美食。 保留美食、風景與物件的專用候選，符合物件位置及背景低邊緣密度時可推薦極簡留白。 |
| CMP-005 | 寵物與人物合照推薦 | [src/utils/subjectComposition.ts](src/utils/subjectComposition.ts) | 同步人物／寵物策略；原生 cat／dog 物件標籤是否可用須實機確認，不足時退回基本推薦。 兩版均支援高低雙主體。 |
| CMP-006 | 美食構圖 | [src/components/FoodComposition/FoodCompositionPicker.tsx](src/components/FoodComposition/FoodCompositionPicker.tsx) | 盤杯各 0～4、五種排列、三種角度及 iOS CoreMotion 自動角度；可拖曳縮放與旋轉的 SVG 輪廓。單盤放大並置中。「推薦」的一盤一杯將主餐放在左前方，杯子放在右後方。選擇 3 盤 2 杯時，「推薦」改用主餐居中，並可手動選擇「斜向錯落」。更改成其他盤杯數量時，斜向錯落會回到推薦。 |
| CMP-007 | 構圖評分與提示 | [src/utils/compositionScore.ts](src/utils/compositionScore.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 取景以人臉位置、大小與邊距評分。iOS 進入智慧構圖即保留右上角分數卡，等候人臉時顯示「–/100」。選構圖與姿勢時用可用的預覽幀更新分數，姿勢追蹤可改用照片分析。iPhone 單張人臉分數達 80 且連續兩次有效後，開始 3 秒自動快門倒數；多人姿勢使用手動快門。開啟自動快門時若正在調整輪廓，會先完成調整。 |
| CMP-008 | 智慧構圖狀態與清除 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 讀取場景後由使用者選構圖，選完直接進入姿勢清單；可返回上一步或直接重試場景。 |
| CMP-009 | 構圖分類瀏覽 | [src/templates/categories.ts](src/templates/categories.ts) | 新增靠牆、樓梯構圖分類；篩選保留原陣列索引，並補上 Expo 額外模板的分類。構圖縮圖沿用目前選取的姿勢，依各模板顯示站位、角度與參考線。 |
| CMP-010 | 人物骨架選構圖 | [geometryComposition.ts](src/utils/geometryComposition.ts) | 依肩、髖與肢體關節決定推薦模板。 兩版初次分析都讀取姿勢，可依手肘外展或雙腳站寬提供三角構圖，風景小人物可用骨架尺寸。 |
| CMP-011 | 背景主線條 | [compositionFrame.ts](src/utils/compositionFrame.ts) | 以低解析灰階畫面辨識風景、建築或未分類畫面的主要線條。 兩版同步 S 型及倒影判定。有長水平線時，倒影只作條件式備選。 |
| CMP-012 | 實際主體輪廓與骨架 | [smartSubjectGeometry.ts](src/utils/smartSubjectGeometry.ts) | 顯示偵測骨架或可信的物件像素邊界。 |
| CMP-013 | 主體追蹤與穩定提示 | [liveComposition.ts](src/utils/liveComposition.ts) | 錄影以預覽快照維持主要人臉與提示，拍照沿用 Expo 的歷史穩定流程。 |
| CMP-014 | 構圖推薦姿勢 | [poseSuggestions.ts](src/templates/poseSuggestions.ts) | 提供模板推薦與其他可選單人／多人姿勢；姿勢卡標示自動快門支援；選定姿勢後關閉提示面板，取景顯示構圖分數、提示與參考輪廓。 |
| CMP-015 | 場景快速搭配 | [guidedCapture.ts](src/scenarios/guidedCapture.ts) | 靠牆、樓梯、咖啡廳可一次套用模板與姿勢，重開 App 後保留搭配與位置。 |
| OVL-001 | 輪廓調整入口與鎖定 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | 主畫面獨立調整輪廓／完成調整；智慧構圖保留，調整時暫停自動快門，完成後重新比對。 |
| OVL-002 | 輪廓拖曳與雙指縮放 | [src/components/CompositionOverlay/CompositionOverlay.tsx](src/components/CompositionOverlay/CompositionOverlay.tsx) | 參考 PNG 與美食 SVG 共用手勢；iPhone 手感待驗收。 |
| OVL-003 | 輪廓旋轉與重設 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | 調整中直接顯示左右旋轉與重設。 輪廓調整可用「左右反轉」反轉姿勢，並可用「重設輪廓」還原。 |
| OVL-004 | 輪廓分類、選擇與素材 | [src/silhouettes/catalog.ts](src/silhouettes/catalog.ts) | 移除兩款舊綠色樓梯人形。樓梯場景與構圖推薦採用紅色參考輪廓，既有相機設定會轉換到對應姿勢（OVL-007、CAM-007、CMP-014、CMP-015）。iOS 縮圖與取景採紅色參考輪廓，智慧構圖隱藏偵測輪廓圖層。 替換人物與寵物姿勢素材，沿用原姿勢 ID、分類及手勢入口（OVL-007、POS-001／002）。 |
| OVL-005 | 輪廓透明度、顯示及跟隨倍率 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| OVL-006 | 新輪廓初始位置 | [src/utils/posePlacement.ts](src/utils/posePlacement.ts) | 同步安全區位置，選取新姿勢時重設手勢與旋轉。 |
| OVL-007 | 姿勢場景交叉篩選 | [src/silhouettes/poseScenes.ts](src/silhouettes/poseScenes.ts) | 支援九種場景、姿態、人物分類交叉篩選；含結果數、清除、無結果提示。 |
| POS-001 | 分步姿勢教學 | [src/components/PoseCoaching/PoseCoaching.tsx](src/components/PoseCoaching/PoseCoaching.tsx) | 同步分步教學；選姿勢、換鏡頭、重設後重啟。 |
| POS-002 | 基本動作自動判定 | [src/utils/poseReadiness.ts](src/utils/poseReadiness.ts) | 同步基本動作判定；連續兩次符合才到位；坐姿／多人／對鏡等不支援項目請自行確認。 |
| POS-003 | 原生關節、標籤與物件辨識 | [src/utils/poseDetection.ts](src/utils/poseDetection.ts) | 已有 Expo ML Kit 原生辨識；本次擴充分享、提醒與 iOS CoreMotion 水平儀。 |
| POS-004 | 姿勢教學收合與展開 | [src/components/PoseCoaching/PoseCoaching.tsx](src/components/PoseCoaching/PoseCoaching.tsx) | iOS 可將教學縮成取景右側 48 點人形按鈕，保留教學步驟與已開啟的姿勢判定；展開接續原步驟。 |
| EDT-001 | 編輯器分頁與互動 | [src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | 底部分頁列固定保留安全區空間，照片預覽正下方的箭頭收合或展開工具。預覽隨可用高度調整，工具內容可捲動。  拍後工具預設收合，可直接儲存，也可點編輯或分頁展開。 |
| EDT-002 | 濾鏡與強度 | [src/components/Filters/FilterStrip.tsx](src/components/Filters/FilterStrip.tsx)、[src/filters/index.ts](src/filters/index.ts)、[scripts/native-camera/BFCamCameraExtensions.swift](scripts/native-camera/BFCamCameraExtensions.swift) | 拍照濾鏡縮圖從左側開始，可點選或左右滑動停靠套用，保留原圖入口與分類。縮圖自動取樣，取樣暫不可用時顯示色票。iOS 拍照取景以 Metal 逐幀套用與照片輸出共用的濾鏡矩陣，單一滑桿調整 0～100% 強度；切回原圖則恢復一般取景。取景首次套用失敗時自動重試；強度為 0% 時切換到不同的非原圖濾鏡，從 100% 開始。 |
| EDT-003 | 照片色彩參數調整 | [src/filters/index.ts](src/filters/index.ts)<br>[EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | 以固定起點換算色彩滑桿拖動位置，滑塊和填色裝飾不攔截觸控。iPhone 原版可重現曝光向右微拖卻跳到 -64%。修正版 TypeScript、57 項 Expo 測試、裝置版建置和簽章通過。iPhone 實機從 0% 小幅右拖顯示 +24%，重設後向左拖顯示 -20%，再次重設顯示 0%。對比小幅右拖顯示 +24%，重設後向左拖顯示 -18%，再重設回 0%。七個參數改為直接點選，共用同一條滑桿。新版簽章、安裝、啟動及實機互動通過，抽測曝光 +16%、對比 +17%、飽和 -12%、色溫 +19%、高光 -12%、陰影 +16%、褪色 -17%。重設褪色後色溫仍為 +19%，再逐項重設。雙平台匯出程式以 Mac CanvasKit 執行，七項色彩參數矩陣各自一致。將上述七個測試值套於同一張正側臉，兩平台 2848×4288 PNG 的 SHA-256 一致；皮膚抽樣區垂直細節對比約為中性輸出的 111.4%，此數值包含對比調整本身。iPhone 實機另以同幅戴眼鏡照比對中性及七項調整 JPEG，兩份均為 4284×5712。皮膚、鏡框鼻橋及遠端背景的垂直細節對比約為中性輸出的 107.0%、104.5%、108.1%，其中包含對比調整本身。測試調整已還原。未存測試調整。 |
| EDT-004 | 裁切與幾何變換 | [src/filters/index.ts](src/filters/index.ts)<br>[EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | iPhone 實機可拖動垂直透視至 +23% 並復原，發現水平校正軌道收縮至零寬度。全寬水平校正軌道的輔助操作可達 ±15°。iPhone 實機右拖至 +3.5°、左拖至 -3.2°，重設回 0.0°。新版把九宮格固定在裁切畫布。建置、簽章、安裝和啟動通過；iPhone 實機從 0° 調到 +5.8°，再旋轉 90°，兩次皆確認格線與可見裁切框對齊。同一張 4284×5712 戴眼鏡照以 +5.8° 校正後旋轉 90°，實機匯出橫向 5712×4284 JPEG，方向已寫入像素。目視四邊未見校正留白，測試變更已復原，未另存相簿。分數角度校正、透視與非 1:1 縮放的匯出使用與預覽相同的線性取樣。TypeScript 通過；Mac CanvasKit 純 90° 旋轉在 884 個對應取樣點 RGB 完全一致，+5.8° 校正加旋轉的參考輸出維持 4288×2848。新版建置、簽章與安裝通過；iPhone 鎖定，尚未啟動驗證。 |
| EDT-005 | 一鍵美顏 | [src/utils/oneTapBeauty.ts](src/utils/oneTapBeauty.ts) | 接上免費額度檢查與來源美顏參數；缺少詳細膚質輪廓時降低強度。 一鍵美顏以提亮為主，五官保護遮罩完整才做低強度磨皮。 |
| EDT-006 | 磨皮與膚色處理 | [src/filters/skinSmoothing.ts](src/filters/skinSmoothing.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 預覽與輸出共用保護遮罩規則；內縮臉緣，擴大五官與眼鏡區域的保護範圍，重疊仍保留排除，嘴角與唇緣保留較寬的保護範圍。磨皮預覽與輸出直接取樣照片。膚質濾鏡優先平滑色差，降低跨亮度邊界的取樣權重，保留鏡框與髮絲常見的高反差邊緣。低強度磨皮保有最小取樣半徑，以利用鄰近皮膚的色彩資料。頭部偏轉達 65° 時不套用臉部磨皮，避免使用被遮住的五官推測點。 |
| EDT-007 | 五官與臉型調整 | [src/filters/faceReshape.ts](src/filters/faceReshape.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| EDT-008 | 黑眼圈與局部修飾 | [src/filters/manualRetouch.ts](src/filters/manualRetouch.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 黑眼圈在預覽與輸出皆以四層羽化局部提亮處理，手動黑眼圈筆刷共用同一色彩曲線。預覽與存檔使用相同的眼下、眼睛與牙齒提亮順序，並統一眼睛提亮的遮罩弧度。 |
| EDT-009 | 手動筆刷與局部變形 | [src/filters/manualRetouch.ts](src/filters/manualRetouch.ts) | 手動磨皮的預覽與存檔共用臉部保護遮罩，輪廓不足或未定位時仍可手動磨皮，由使用者在皮膚區域落筆，並避開已辨識到的五官。實機操作與輸出品質待驗收。 |
| EDT-010 | 編輯畫面縮放與平移 | [src/utils/editorViewport.ts](src/utils/editorViewport.ts) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。修容工具提供 100% 原始像素檢視，依螢幕像素密度換算倍率，在 Skia 畫布內以原始尺寸影像繪製。需要時才載入原尺寸影像，切換影像時保留目前的臉部定位與選取。已定位人臉時對準目前選取的人臉，可按住比較原圖。分割比較依可見畫布寬度定位，放大及旋轉後仍可左右比較。 |
| EDT-011 | 復原、重做與重設 | [src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | 保留既有 Expo 實作；程式存在不代表與來源行為完全一致，iOS 操作與輸出品質仍需實機逐項驗收。 |
| EDT-012 | 拍後局部拉長 | [verticalStretchModel.ts](src/filters/verticalStretchModel.ts)、[VerticalStretchControls.tsx](src/components/Filters/VerticalStretchControls.tsx) | 拍後「拉長」用兩條水平線框選部位，拖動滑桿調整高度；預覽與匯出共用垂直映射，框外分別依螢幕實體像素和輸出像素整列平移，維持框外比例及輸出像素尺寸，原圖上下邊緣合計最多裁去高度的 6%。可復原、重做與比較原圖。 |
| OUT-001 | 輸出渲染與照片儲存 | [src/filters/saveFilteredPhoto.ts](src/filters/saveFilteredPhoto.ts) | 成功相簿保存才計次；若體驗紀錄保存失敗，單獨提示，避免誤報照片儲存失敗。 |
| OUT-002 | 系統分享 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | iOS 原生完成回報：取消不扣次。Android 分享面板正常交接後計次，系統不回報收件 App 的實際完成。 |
| PRO-001 | 體驗額度與輸出計次 | [src/hooks/usePremiumTrial.ts](src/hooks/usePremiumTrial.ts) | 免費體驗共 20 張，iOS 取景左上角 Pro 旁以「剩餘／總張數」顯示額度，例如 20/20。一般照片與 Pro 照片皆在首次成功輸出時扣一張，同張重複輸出不另扣。草稿保留照片識別與智慧構圖使用狀態。 |
| PRO-002 | 方案、購買與恢復 | [src/hooks/useStoreBilling.ts](src/hooks/useStoreBilling.ts) | iOS 相機取景左上角的 Pro 按鈕直接開啟方案。支援 RevenueCat 月／年／買斷、恢復／管理／退款／兌換；iOS 已接入 RevenueCat 公開 SDK key，三個 Apple 商品已對應至 `bfcam_pro`。月／年／買斷皆設定全球供應，月／年已設定台灣 3 天試用，商品仍待 Sandbox 驗收與 Apple 審查。 |
| PRO-003 | 體驗提醒與通知 | [src/services/trialNotifications.ts](src/services/trialNotifications.ts) | 以 Expo 自訂原生模組提供 iOS UserNotifications、Android AlarmManager；系統權限與送達未驗收。 |
| PRO-004 | 測試存取與版本資格 | [src/store/testingAccess.ts](src/store/testingAccess.ts) | 以原生編譯旗標決定不限張數；預設與 production 為 false；closedTesting profile 明確啟用。 |
| SYS-001 | 多語系與文字元件 | [src/i18n/index.ts](src/i18n/index.ts) | 同步繁中／英／日／韓字典與顯示邊界；不翻譯儲存 ID。 |
| SYS-002 | 主題與共用視覺 | [src/theme.ts](src/theme.ts)<br>[app.json](app.json) | 保留 Expo 共用主題，新功能沿用其配色。iOS 主畫面使用既有 BFCam 金色 B 相機圖示。 |
| REL-001 | Android APK 建置 | [android/app/build.gradle](android/app/build.gradle) | 本次 Android Kotlin 編譯受全域 Gradle lock 寫入權限阻擋；未產新 APK。 |
| REL-002 | Google Play AAB 與版本 | [android/app/build.gradle](android/app/build.gradle) | 保留 EAS production，新增 closedTesting；本次未產 AAB、未上傳／送審。 |
| REL-003 | 簽章與安裝相容性 | [android/app/build.gradle](android/app/build.gradle) | 保留 com.bfcam.expo 測試識別與既有簽章；未更換金鑰或卸載 App。 |

## iOS 建置追蹤

此專案已接上共用功能與 Swift 原生入口；JS／Hermes 匯出、Xcode 編譯、簽章安裝、實機操作與商店驗收分開記錄，見 [IOS_VALIDATION.md](IOS_VALIDATION.md)。Windows 環境未執行 Swift 編譯。

## 本次修改

主要：OVL-001～007、POS-001～003、CMP-002～009。相關：CAM-006／007、EDT-002／005、OUT-001／002、PRO-001～004、SYS-001。

同步姿勢素材、交叉篩選、教學與基本動作判定、美食與構圖分類；補 iOS 水平儀、分享結果與提醒。既有工作區修改保留，來源 BFCam 未修改。尚未提交、安裝、上傳或送審。

最終程式驗證：TypeScript、41 項 Node 測試、iOS Hermes／素材匯出通過。這些結果不取代 Swift／Xcode 與 iPhone／商店驗收。

## 2026-12-02 iOS 相機介面

主要 CAM-006、CAM-009。相關 CAM-001、CAM-008、SYS-002。

拍照／錄影切換使用至少 44 點高的點按區。依實際頂列高度安排拍照提示與錄影取景，取景區、工具列及錯誤提示避開安全區。錄影引導保留一行空間，提示出現或消失時取景尺寸維持穩定。錄影中增加紅色狀態點。

## 2026-12-02 iOS 全 App 操作

主要 CAM-001／006／008／009、CMP-006／008／014、POS-001／002、EDT-001／011、OUT-001／002、PRO-002、SYS-001／002。相關 PRO-001／003。

| 畫面 | 操作變更 |
|---|---|
| 共用按鈕 | iOS 點按回饋與 VoiceOver 停用狀態由本地化 Pressable 統一提供。 |
| 相機與錄影 | 從系統設定返回會更新相機權限。相機未授權時仍可匯入相簿。麥克風權限處理期間暫停互斥的錄影操作。 |
| 相簿與快速上手 | 使用安全區；相簿明確顯示讀取、匯入、空清單與重試狀態，並提供分頁和設定入口。導覽可垂直捲動，按鈕可換行。 |
| 智慧構圖、姿勢與美食 | 推薦清單可捲動並標示目前模板。教學導覽與美食選項可換行。 |
| 修圖與輸出 | 返回改用圖示與 VoiceOver 標籤，更多選單避開安全區，重設前在同一選單確認。儲存及分享準備期間防止重送，VoiceOver 可切換原圖比較。 |
| Pro 方案 | 關閉按鈕固定在頂列，方案內容可捲動，商店處理中顯示進度並停用互斥操作。 |

## 2026-12-02 iOS 快速拍照

主要 CAM-006／008、CMP-008。相關 CAM-003／004／005、OVL-001～003、SYS-001。

iOS 拍照預設收合進階工具。相簿、快門和翻轉置於底部，倍率與智慧構圖常駐，閃光燈移到頂部。拍攝工具提供具名入口，輪廓調整中收合工具仍可完成、旋轉或重設。


## 2026-12-02 智慧構圖選擇與關節快門

主要 CMP-008／014、POS-002／003。相關 CAM-003／006、OVL-004、SYS-001／002。

- 智慧構圖依序讀取場景、推薦構圖、選構圖、選姿勢、偵測人體關節。場景掃描未入鏡的人可在選定姿勢後入鏡。
- [參考關節](src/silhouettes/referenceJoints.ts)先收錄自然站姿、抱胸站姿、坐姿及男生西裝扶頷站姿。其他姿勢仍可選擇並顯示可辨識的即時骨架，維持手動快門。
- [關節比對](src/utils/referencePoseMatch.ts)以所選姿勢為參考，檢查關節缺漏、信心與相對位置。自動快門需使用者開啟，且連續兩次單人關節比對通過；倒數完成時再次檢查狀態的新鮮度。

## 2026-12-02 姿勢選擇與骨架標定

主要 CMP-008／014、OVL-004。相關 POS-002／003、CAM-003、SYS-001。

- 所有推薦構圖都直接進入姿勢選擇。選擇前畫面尚未偵測到人時，仍提供單人姿勢；自動快門會在選姿勢後檢查即時畫面確實只有一張臉及關節相符。
- 新增八張輪廓的人工關節標記，使用原圖像素座標疊加。新標記供骨架預覽並保留手動快門；原有四款關節快門維持可用。

## 2026-12-02 姿勢選定後的構圖分數

主要 CMP-007、POS-003。相關 CMP-008／014、POS-002、CAM-003。

姿勢一選定就同時偵測骨架與人臉。依所選構圖沿用舊版位置、大小與安全邊距分數；分數與提示集中在智慧構圖面板。辨識不到人臉時仍可顯示已偵測的骨架。自動快門仍依開關、所選姿勢的參考關節和連續確認。

## 2026-12-02 背景關節辨識

主要 POS-003、CMP-007。相關 CMP-008／014、POS-002、OVL-004。

選定姿勢即在背景偵測關節與人臉；取景顯示原本輪廓、舊版構圖分數及文字提示。姿勢清單及取景省略動態骨架與參考關節標記。既有關節資料與自動快門條件繼續供程式比對。

## 2026-12-02 姿勢選定後回到取景

主要 CMP-007／008／014、POS-003。相關 POS-002、CAM-003、OVL-004。

選姿勢前可切換自動快門，選定後立即關閉提示面板。取景使用舊版構圖分數徽章及即時偵測的骨架，並保留參考輪廓。快門仍依所選姿勢、開關與連續比對判定。

## 2026-12-02 評分徽章持續顯示

主要 CMP-007，相關 CMP-008、POS-003。

選定姿勢立即顯示徽章。人臉與骨架可各自更新；有有效人臉時使用原有構圖分數，只有骨架時顯示關節辨識分數，皆未取得時顯示等待入鏡。快門的參考關節及連續比對條件沿用既有判定。

## 2026-12-02 智慧構圖流程檢查

主要 CMP-008、CAM-003，相關 CMP-007、POS-002／003。

- 相機暫忙時等待下一次場景掃描機會；人臉辨識失敗時，仍可使用可用的場景辨識結果。
- 倒數結束時若相機正在取樣，短暫等待。自動快門仍須維持有效且連續的關節比對；手動取消自動倒數後，重新對齊才再啟動。
- 追蹤中斷清除舊分數與骨架；無法分析時在分數徽章顯示原因。

## 2026-12-02 關節辨識分數與即時提示

主要 POS-003、CMP-007，相關 CMP-008、POS-002。

關節辨識分數依畫面內有效關節的覆蓋、信心與安全空間計算，畫面外關節不計入。智慧構圖收起選擇面板後，分數徽章內保留構圖與關節提示，包括腳部出框、姿勢需調整和關節已對齊。自動快門條件沿用原有連續比對。

## 2026-12-02 智慧構圖中的輪廓操作

主要 OVL-001～004、CMP-008。相關 CAM-003、CMP-007／014、POS-002／003。

調整或更換姿勢輪廓時保留所選構圖和智慧構圖。更換姿勢後重新以新姿勢作為自動快門參考。編輯輪廓時暫停自動快門，完成後重新累計有效關節比對；手動快門仍可用。現行關節比對只檢查姿勢形狀，畫面上的輪廓拖曳、縮放及旋轉目前沒有納入快門位置判斷。

## 2026-12-02 自動快門的站位及大小

主要 CMP-008、POS-002。相關 CAM-003、CMP-007、OVL-001～004。

使用取景中實際輪廓的移動、縮放和旋轉計算目標關節。站位至少容許取景寬度的 12% 與高度的 10%；人物關節範圍的對角長約可為目標的 65%～150%。明顯偏離時提示移動方向或距離。支援的姿勢須動作及取景位置連續兩次通過，自動快門才觸發；構圖分數繼續供畫面參考。

## 2026-12-02 自動快門容許遮擋與構圖門檻

主要 CMP-007／008、POS-002。相關 CAM-003、OVL-001～004、POS-003。

單人自動快門可在部分關節遮擋或出框時運作。13 個參考關節中至少辨識 8 個且肩髖需有 3 個，姿勢、站位與大小仍須相符。畫面所示構圖分數以目前輪廓為目標，達 65／100 並連續兩次符合才拍。徽章會顯示門檻、等待原因、即將拍攝或倒數狀態；只取得關節辨識分數時不視為構圖分數達標。

## 2026-12-02 iOS 取景浮動倍率

主要 CAM-004／006，相關 CAM-008、CMP-008、SYS-002。

拍照倍率移到取景下緣，以半透明圓角列呈現。選中倍率用金色底，狹窄時可水平捲動。工具選單或智慧構圖選擇面板顯示時，暫藏浮動倍率避免互相遮擋。

## 2026-12-02 iOS 倍率圓形按鈕

主要 CAM-004／006，相關 CAM-008、SYS-002。

取景浮動倍率以獨立圓形按鈕呈現，選中的按鈕用 BFCam 香檳金描邊並更新雙指縮放後的實際倍率。保留超廣角快速切換、水平捲動及 VoiceOver 標籤。

## 2026-12-02 精簡 iOS 倍率快捷鍵

主要 CAM-004／006，相關 CAM-008、SYS-002。

浮動倍率僅保留裝置可用的 1×、2× 和超廣角，最多三個按鈕。1× 與 2× 皆不可用時，使用該鏡頭第一個可用倍率。其他倍率以雙指縮放操作；目前倍率仍會即時顯示。

## 2026-12-02 構圖觸發快門與 iOS 姿勢教學收合

CAM-003、CMP-007、POS-004，相關 CMP-012、CMP-013、CMP-014、OVL-001、OVL-004。

- 智慧構圖依人臉的位置、大小與邊距評分，輪廓調整完成後以新位置為參考。開啟自動快門時需連續兩次達 60 分，倒數完成時仍須有近期達標紀錄。單人構圖需一張臉，雙人與群組構圖可接受至少一張，以容許遮擋。
- 關節比對只提供姿勢提示。取景保留參考輪廓與構圖分數，隱藏即時關節；無人臉時顯示等待構圖分數。188 款單人、36 款雙人及 5 款人寵參考圖有人體關節資料；純寵物特寫沿用手動拍攝。
- iOS 取景右側可收合姿勢教學，重新展開可接續原步驟。判定開啟時收合按鈕顯示狀態點。

## 2026-12-02 精簡 iOS 姿勢教學入口

POS-004、CMP-007，相關 CAM-008。人物輪廓顯示時，iOS 以取景右側的收合人形圖示作為教學入口，移除工具列按鈕。構圖分數卡以中性色邊框顯示，保留分數與自動快門提示。

## 2026-12-02 iOS 取景按鈕與提示外觀

CAM-006、CAM-008，相關 CAM-003、CAM-004、CMP-006、CMP-007。相簿、快門與翻轉鏡頭在同一列，智慧構圖與拍攝工具共用一列。展開後的五項工具平均排列，取景倍率集中為一組。美食提示框和快門就緒狀態採暖色系，與構圖提示卡的中性色外框搭配。

## 2026-12-09 餐盤構圖

CMP-006，相關 CAM-006。單盤放大並置中。「推薦」的一盤一杯將主餐放在左前方，杯子放在右後方。

程式檢查：兩版 TypeScript、7 項美食構圖測試通過。實機驗收：尚未進行。APK／AAB：未產出。

## 2026-12-09 多盤多杯構圖

CMP-006，相關 CAM-006、CAM-007。選擇 3 盤 2 杯時，「推薦」改用主餐居中，並可手動選擇「斜向錯落」。更改成其他盤杯數量時，斜向錯落會回到推薦。

程式檢查：兩版 TypeScript、26 項美食構圖與多語系測試通過。iPhone 17：Release 建置、簽署、安裝與啟動成功。透過鏡像確認兩種構圖的縮圖與取景輪廓。iPhone 鏡像限制取用相機，實景拍攝待驗收。APK／AAB：未產出。

## 2026-12-09 iOS 主畫面圖示

SYS-002，相關 REL-003。Expo 版 iOS 使用既有金色 B 相機素材，將透明底合成為黑底 1024 × 1024 PNG，由 Expo 設定產生 iOS AppIcon。

程式與產物檢查：圖示尺寸與不透明度、Release 建置與簽章通過。實機：覆蓋安裝到 iPhone 17，經鏡像確認 Spotlight 顯示新版圖示。APK／AAB：未產出。

## 2026-12-10 智慧構圖推薦同步

主要 CMP-003／004／005／010／011，相關 CMP-002／006／009／014。初次分析讀取骨架、灰階畫面與手機重力。專用場景、背景線條和人物證據可同時提供候選。新增高低雙主體；選景物建議直接顯示構圖參考線。

程式檢查：雙版 TypeScript、244 項 Jest（含兩版推薦條件對照）通過。實機：尚未進行。APK／AAB：未產出。

## 2026-12-10 構圖與姿勢左右反轉

CMP-002／003、OVL-003，相關 CAM-006、CMP-010、OVL-001／002。兩版依主體左右位置反轉適用構圖。構圖面板加入左右反轉構圖，輪廓調整加入獨立的左右反轉姿勢。

程式檢查：雙版 TypeScript 與 246 項 Jest 通過。實機：iPhone 17 鏡像驗證構圖與姿勢反轉、輪廓重設。即時取景與 Android 實機尚待驗收。APK／AAB：未產出。

## 2026-12-10 主體左右站位推薦

CMP-003，相關 CMP-002、CMP-010。單人明顯靠左或靠右時，在場景和骨架沒有明確構圖依據時優先推薦同側三分法。適用的非置中模板依主體側別選方向，明確斜線依背景方向選擇。使用者套用後沿用該方向。視線留白只提供人物靠左、靠右兩個備選。

程式檢查：iOS TypeScript 與 247 項 Jest 通過。iOS Release 已安裝於 iPhone 17，使用者實拍確認左右推薦正常，套用後移動人物也不會換邊。

## 2026-12-10 左右構圖同步與單一視線留白

CMP-003，相關 CMP-002、CMP-010。兩版依主體側別選擇非置中模板的方向，對角線與 S 型依明確背景線條，前景依主要景物側別，高低雙主體依人物和寵物相對位置。視線留白依人物側別提供一個備選，由使用者套用。套用後保留方向。

程式檢查：雙版 TypeScript 與 249 項 Jest 通過。Android 實機待驗收，APK／AAB 未產出。

## 2026-12-10 iOS 橫向取景

主要 CAM-001、CMP-002／003，相關 CAM-006、OUT-001。iOS 開放左右橫向介面。分析影像與相機介面使用相同方向，並隨取景框長寬比裁切；旋轉時清除舊分析影格。構圖推薦面板縮短橫向頂部間距，套用後維持同一構圖方向。拍照沿用相機介面方向輸出。

## 2026-12-10 iOS 橫向拍照介面收合

主要 CAM-006，相關 CAM-001、CAM-008、CMP-002／003、OVL-001。橫拍預設收起相機工具和提示，保留取景、已套用的構圖參考與原位快門。點取景區開關中央浮動工具，構圖推薦也使用同一固定中央區域。長內容在面板內捲動。快門固定在 iPhone 充電孔側的中央，兩種橫握會切換左右。面板邊界為快門留出空間。橫拍點按用於開關工具，保留長按對焦與捏合縮放。

## 2026-12-10 iOS 橫拍中央面板

主要 CAM-006，相關 CMP-003、EDT-002、OVL-001。中央面板縮至最多 400 點寬、196 點高，常用工具和關閉按鈕固定在上方，子面板獨立捲動。顯示頁收納拍照／錄影、閃光與方案入口。智慧構圖使用緊湊推薦卡，快門仍位於充電孔側。

## 2026-12-10 橫拍智慧構圖常駐與輪廓顯示

主要 CAM-006、CMP-003，相關 CMP-002、OVL-001。橫拍智慧構圖快捷按鈕常駐快門對側。按下後在中央顯示分析和推薦，中央工具收起時仍可操作。已開啟的姿勢輪廓依輪廓顯示與透明度設定保留；面板收合時暫停輪廓拖曳，取景區仍可點按。

## 2026-12-10 橫拍姿勢入口與輪廓調整

主要 OVL-001／002／004，相關 CAM-006、CMP-003。橫拍常駐「姿勢」入口，開啟既有姿勢選單。輪廓依實際鎖定設定決定能否拖曳與縮放，收起中央工具時維持原狀態。使用者明確選姿勢時結束僅顯示構圖線的模式，保留已套用構圖與左右方向。

## 2026-12-10 橫拍取景輪廓沿用直拍

主要 OVL-001／002／004，相關 CAM-006。橫拍取景沿用直拍的輪廓顯示、透明度與鎖定設定。中央面板保留原「輪廓」入口，移除取景側邊額外的姿勢按鈕。

## 2026-12-10 恢復至 10:57 使用中的 iOS 版本

主要 CAM-001／006，相關 CMP-002／003、OVL-001。依 iPhone 10:57 當時使用的版本重建，回到直向相機介面與原工具列。保留當時已有的左右構圖推薦、套用後方向固定、單一視線留白，以及手動構圖與姿勢反轉。

## 2026-12-10 人像備選直接進入姿勢清單

主要 CMP-008，相關 CMP-003、OVL-004。辨識到人物後，以背景線條等線索產生的人像備選也保留姿勢輪廓。選定人像備選會直接進入選擇姿勢；同一框架在無人畫面仍可作為純參考線。

## 2026-12-10 恢復 Android 測試 APK 完成時的 iOS 功能

主要 CMP-008，相關 CMP-003、CAM-001。依 10:32 Android 測試 APK 完成時所使用的 iOS 程式重建，撤回之後加入的人像備選導向姿勢清單的規則。保留當時的直向取景、左右推薦、選定後方向固定與單一視線留白備選。

## 2026-12-10 無人入鏡預放姿勢

主要 CMP-008、OVL-004，相關 CMP-003、CAM-003。iOS 智慧構圖選到有姿勢建議的模板時，即使未辨識到人物也可開啟姿勢清單。使用者可先選姿勢顯示參考輪廓，或以「只用構圖線」結束。手動選姿勢會退出僅構圖線模式，保持既有構圖和左右方向。

## 2026-12-10 iOS 橫拍專用介面

主要 CAM-001／006，相關 CMP-002／003／008、OVL-004。iOS 橫向拍照時預設收起工具面板。快門固定在手機充電孔側，手機頂部側常駐「智慧構圖」與「構圖」。前者開啟分析和推薦，後者直達中央構圖選單。點取景區可開關一般工具。直拍沿用原工具列與快門，無人入鏡可先選姿勢的流程在兩個方向皆可用。

## 2026-12-10 橫拍工具列與底部倍率

主要 CAM-006／008，相關 CAM-001、CMP-008、EDT-002、OVL-004。iOS 橫拍將智慧構圖、濾鏡、構圖、輪廓、情境和顯示集中在手機頂部側。點工具時中央只顯示該工具的內容。倍率獨立固定在橫向畫面的下方中央，面板收合時仍可使用。

## 2026-12-10 橫拍中央面板放大

主要 CAM-006，相關 CAM-008、CMP-008。橫拍的工具和智慧構圖推薦面板使用兩側控制項及底部倍率之外的可用空間。工具面板可捲動，構圖和姿勢選項使用較大的點按區域。直拍沿用原版面。

## 2026-12-10 橫拍閃光燈位置

主要 CAM-006，相關 CAM-001／008。iOS 橫向拍照的閃光燈固定在充電孔側快門的上方，隨兩種橫握切換側邊。直拍沿用頂部原位置。

## 2026-12-10 雙版橫拍固定控制

主要 CAM-006／008，相關 CAM-001／003、CMP-002／008。翻轉鏡頭隨快門置於下方，適用時自動快門開關在畫面上方。橫拍構圖線常駐，中央面板由側邊工具開啟，點取景延用對焦。相簿可從橫拍「顯示」進入。直拍介面沿用原行為。

## 2026-12-10 橫拍智慧構圖評分

主要 CMP-007／008，相關 CMP-002、CAM-006。橫拍評分卡沿用智慧構圖的分析與追蹤狀態，中央面板收起後仍顯示可用的評分。構圖線沿用既有開關。有姿勢建議的構圖會直接進入姿勢清單，移除「只用構圖線」選項。

### 2026-12-10 橫拍自動快門開關

主要 CAM-003、CAM-006，相關 CMP-008。橫拍自動快門開關固定於上方安全區，標籤與切換圖示共用同一個可點按區。

### 2026-12-10 橫拍輪廓調整工具列

主要 OVL-001／003，相關 OVL-002、CAM-006／008。取景有姿勢輪廓時，上方顯示「調整輪廓」，自動快門顯示時兩者並排。調整輪廓時，側邊顯示完成、左右旋轉、反轉與重設，按完成後恢復一般工具。

### 2026-12-10 直拍取景保留底部工具空間

主要 CAM-006，相關 CAM-001／003。直拍取景與構圖輪廓使用同一個取景區，依底部工具實際高度保留空間。

### 2026-12-10 智慧構圖取景提示

主要 CMP-007／013，相關 CAM-003、CMP-008。iOS 單人人像追蹤時顯示一項取景提示，涵蓋全身構圖腳部貼邊、頭部邊距、明顯逆光及頭後的強線條。連續兩個取樣得到同一結果才顯示或清除，沿用現有評分與自動快門門檻。

### 2026-12-10 直拍快門與輪廓工具

主要 CAM-003／006、OVL-001，相關 CAM-009、CMP-007／008、OVL-002／003。iOS 直拍快門短按拍照、長按切換並開始錄影，錄影畫面可按快門停止。直拍自動快門移到上方。直拍與橫拍上方皆保留調整輪廓入口，進入後才顯示跟隨縮放。

直拍自動快門與調整輪廓移到頂部安全區首列，與 Pro 和閃光燈並排。相關 CAM-006、CAM-003、OVL-001。

### 2026-12-10 輪廓調整工具展開與轉場

主要 OVL-001／003，相關 OVL-002、CAM-006／008。iOS 直拍在調整按鈕下方展開工具。橫拍在原側邊位置替換按鈕，按完成後還原。進入與退出使用淡入淡出，遵循系統減少動態效果。

### 2026-12-10 輪廓調整按鈕

主要 OVL-003、CAM-006，相關 OVL-001／002、CAM-008。「顯示」移除左轉、右轉與重設輪廓。專用調整工具加入圖示與按鈕狀態，橫拍縮短旋轉與重設標籤，「完成調整」使用醒目樣式。

### 2026-12-10 相機工具圖示與選取狀態

主要 CAM-006／008，相關 CAM-003、CMP-008、OVL-001／003。相機主要按鈕預設顯示圖示，啟用時高亮並展開標籤，關閉後收回。輪廓單次操作短暫顯示名稱，自動快門與調整輪廓保留文字。

### 2026-12-10 快速上手與相機表單

主要 CMP-002、CAM-006，相關 CAM-003／008、OVL-003、SYS-001。快速上手對照相機圖示更新快門、智慧構圖、輪廓與構圖反轉。構圖反轉顯示原方向或已反轉，「顯示」選項以圖示與狀態整理。
