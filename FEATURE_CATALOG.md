# BFCam 功能分類與固定編號

建立日期：2026-11-17。這份文件是功能定位與修改範圍的索引；程式與實際驗收結果仍是行為依據。編號只用於文件、問題單與提交紀錄，不顯示在 App 按鈕上。

## 編號規則

Expo 版位於 [apps/BFCamExpo](apps/BFCamExpo)，有自己的 [功能目錄](apps/BFCamExpo/FEATURE_CATALOG.md) 與 [iOS 驗收紀錄](apps/BFCamExpo/IOS_VALIDATION.md)。相機入口（CAM-001、CAM-003）、輪廓操作（OVL-001～003）、照片調整（EDT-003）及建置相關功能（REL）請依實際要維護的 App 查閱對應目錄。

- 格式為「分類代碼-三位流水號」，例如 OVL-001。每個編號永久對應同一項功能。
- 新功能在原分類的最大編號後續編，不插號、不因畫面排序重新編號。
- 停用或移除功能保留編號並標記狀態，不把舊編號分給新功能。
- 更名保留編號；移動檔案只更新路徑。跨分類仍保留原編號，可增加交叉參照。
- 拆分功能時保留原項目說明並新增子功能編號；合併時保留舊項目導向主要編號。
- 本表的測試是相關回歸入口，不表示測試完整覆蓋該功能，更不代表手機或商店驗收通過。

## 分類索引

| 分類 | 範圍 |
|---|---|
| CAM | 相機與拍攝 |
| CMP | 構圖與場景推薦 |
| OVL | 輪廓與操作 |
| POS | 姿勢教學與偵測 |
| EDT | 照片編輯 |
| OUT | 輸出與分享 |
| PRO | 體驗與訂閱 |
| SYS | 共用系統 |
| REL | 建置與安裝 |

## CAM — 相機與拍攝

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| CAM-001 | 相機預覽與權限 | [FocusFrame.tsx](src/components/Camera/FocusFrame.tsx)<br>[CameraPermission.tsx](src/components/Camera/CameraPermission.tsx)<br>[src/components/Camera/CameraPreview.tsx](src/components/Camera/CameraPreview.tsx)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/cameraRecovery.test.tsx](__tests__/cameraRecovery.test.tsx) | 驗證拒絕權限、背景切回與預覽恢復；在 Android 手勢與三鍵導覽下確認權限頁與無相機畫面的安全區。 |
| CAM-002 | 相機錯誤恢復 | [src/hooks/useCameraRecovery.ts](src/hooks/useCameraRecovery.ts)<br>[src/utils/cameraErrors.ts](src/utils/cameraErrors.ts) | [__tests__/cameraRecovery.test.tsx](__tests__/cameraRecovery.test.tsx)<br>[__tests__/cameraErrors.test.ts](__tests__/cameraErrors.test.ts) | 恢復期間避免重複初始化及過期回呼更新畫面。 |
| CAM-003 | 快門與照片取得 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/cameraRecovery.test.tsx](__tests__/cameraRecovery.test.tsx) | 與智慧構圖、姿勢取樣共用拍攝鎖。Android 人像智慧構圖的獨立「自動快門」預設關閉。開啟後，輪廓鎖定、人物對齊且符合當次背景條件（CMP-016）、單人人臉追蹤穩定且新取樣的構圖評分達 80 分時，在取景顯示 3 秒倒數，倒數結束以符合條件的新影格觸發一次一般拍照流程。輪廓調整中開啟自動快門會先完成調整並鎖定輪廓。單獨點「完成調整」仍可手動拍照（CAM-006、CMP-007、CMP-013）。 |
| CAM-004 | 倍率與超廣角切換 | [ZoomStrip.tsx](src/components/CameraControls/ZoomStrip.tsx)<br>[src/hooks/useCameraZoom.ts](src/hooks/useCameraZoom.ts)<br>[src/utils/zoom.ts](src/utils/zoom.ts)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/cameraZoom.test.ts](__tests__/cameraZoom.test.ts) | 啟動時依裝置倍率換算為 1×，手動選擇獨立超廣角或長焦時保留該鏡頭的原生視角。 遠端取景（CAM-011）按顯示倍率去重。若拍攝端提供獨立超廣角，0.5× 優先切換鏡頭，否則保留拍攝端支援的數值倍率。 遙控端自動補入的倍率最高為 10×，保留拍攝端明列的選項及雙指縮放範圍。 |
| CAM-005 | 前後鏡頭與閃光燈 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 切換鏡頭後需重新判定姿勢；檢查裝置是否支援閃光。 手動閃光優先，操作時停用自動補燈。 |
| CAM-006 | 主畫面工具列與面板 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | Android 主畫面有智慧構圖、濾鏡與收合箭頭，工具列預設收合；展開後依可用項目分配寬度。輪廓調整從相機操作；檢查窄螢幕、安全區與返回鍵。 「光線」調整自動補燈、臉部自動曝光與提示。「構圖」控制構圖線及反轉。「姿勢」（橫拍為「輪廓」）控制輪廓與透明度。「拍攝」提供倒數、快速上手和橫拍相簿。 |
| CAM-007 | 相機偏好保存 | [src/store/cameraPreferences.ts](src/store/cameraPreferences.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/cameraPreferences.test.ts](__tests__/cameraPreferences.test.ts) | 更改資料格式時保留既有資料讀取與預設值。 保存美食構圖並轉換舊寵物姿勢。 |
| CAM-008 | 工具面板收合開關 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 主畫面可收合／展開工具列與倍率選擇，收合時關閉已開啟選單；保留快門、閃光、翻轉、構圖輔助與目前設定。Android 以向上／向下箭頭展開或收合，智慧構圖、濾鏡與倍率收合時可用。依收合後面板高度更新取景區，不持久保存收合狀態；不停止智慧構圖。 |
| CAM-009 | 錄影與即時構圖引導 | [src/components/Camera/VideoControls.tsx](src/components/Camera/VideoControls.tsx)<br>[src/hooks/useVideoRecording.ts](src/hooks/useVideoRecording.ts)<br>[src/utils/videoResolution.ts](src/utils/videoResolution.ts) | [__tests__/videoRecording.test.tsx](__tests__/videoRecording.test.tsx)<br>[__tests__/videoResolution.test.ts](__tests__/videoResolution.test.ts) | 相機可切至 16:9 MP4 錄影，預設以 1080p 為目標，可在錄影開始前切至 720p，並保留偏好。Android 待錄時比對原生影片輸出尺寸，與選擇不符或無法確認時，先移除即時人臉分析再重試，保留三分線。仍不符則停用錄影快門，提示改選解析度或鏡頭。授權麥克風後可錄音。三分線與人物方向提示可關閉，僅顯示於預覽。錄影快門維持圓環，待錄時中央為紅圓，錄影時為置中的紅色圓角方塊。停止錄影後回到拍照，並短暫顯示儲存結果。 相簿寫入失敗時保留本次影片，可回到拍照並從畫面重試儲存或捨棄。 直橫向從「拍攝」選「錄影」，起始靜音，錄前可開啟收音。 雙平台在原生回報開始後才顯示錄影中。iOS 透過 Expo 相機修補轉送 didStartRecordingTo，後續進度亦可確認啟動。iOS 準備超過 8 秒或進入背景會要求停止。 |
| CAM-010 | 相機相簿入口與照片匯入 | [PhotoPickerModule.kt](android/app/src/main/java/com/bfcam/PhotoPickerModule.kt)<br>[CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 相機控制畫面與 Android 實機相片選擇器 | Android 從快門左側開啟系統相片選擇器，匯入保留原始像素尺寸的工作副本，原始相簿照片保留。另存副本使用現有輸出流程（EDT-001、OUT-001）。 匯入時以原始檔內容識別同一照片（PRO-001）。 |
| CAM-011 | 雙手機區網遙控拍攝 | [RemoteCamera.tsx](src/components/RemoteCamera/RemoteCamera.tsx)<br>[RemoteCameraModule.kt](android/app/src/main/java/com/bfcam/RemoteCameraModule.kt) | 同一 Wi-Fi 的拍攝與控制手機 | Android 直拍時，遠端拍攝與掃碼連線圖示位在「調整輪廓」旁。控制端可在 BFCam 掃碼後查看取景、構圖及參考輪廓，並送出快門與構圖指令。遠端單拍與兩端的定時連拍直接存入拍攝手機相簿。拍攝手機本機單拍及原有智慧自動快門仍進修圖。直橫轉換、進入照片編輯或切換錄影時會保留配對。等待取景時會繼續更新。任一端可手動斷線，個別 App 到背景時關閉該端連線。支援錄影的拍攝端可由控制端點按快門旁的錄影按鈕，在直向或橫向開始錄影。按圓環中央的紅色方塊停止錄影，影片儲存在拍攝端。BFCam 專用配對碼每次重建，限信任的區網，HTTP 傳輸未加密。 由 BFCam 掃碼，遙控倍率及可用長焦鏡頭。 關閉自動快門後，等待拍攝端確認時暫停顯示倒數；若未收到確認且拍攝端仍回報倒數，恢復顯示。 智慧構圖時由拍攝端傳送方向、強度及四邊色調，遙控端於取景解碼後繪製金色邊光、遠近箭頭及對齊綠光，並觸發對齊震動。等待影格、清除、停止連線或舊版未提供狀態時隱藏邊光（CMP-011、CMP-013）。 本機與遙控切換濾鏡均讀取拍攝手機記住的各款強度（含 0%），並更新拍攝端最近使用紀錄。遙控端拖曳時先更新滑桿與數字，放開後送出最終強度，由拍攝端套用並記住。 拍攝端暫停取景（204）時保留配對。配對失效（403）立即離開，連續 8 秒未收到取景或暫停回應即退回本機，橫向上方可手動中斷。 智慧構圖分數及方向隨已解碼影格更新，短暫方向變化保留原指示（CMP-007、CMP-013）。 配對碼上限放大至 288 點。掃碼時暫用後置主鏡頭、獨立 1.5× 倍率，關閉濾鏡和補光。相機就緒或點按掃碼框時，先對中央單次對焦，接著連續追焦。退出或配對成功後取消排程並切回拍照鏡頭及倍率。 控制端首次取景失敗維持原頻率，連續失敗兩次後等待 160 毫秒重試，第三次起等待 200 毫秒。收到有效影格或 204 即恢復原頻率，403 立即斷線。僅在同次配對重用未改變的構圖線及輪廓解析結果。 連線後依 CAM-004 補入倍率，iOS 拍攝端依 CAM-009 的原生進度回報錄影中。 |
| CAM-012 | 即時光線引導 | [LightingGuide.tsx](src/components/Camera/LightingGuide.tsx)、[lighting.ts](src/utils/lighting.ts)、[原生取樣與驗收](docs/adr/lighting-frame-source.md) | [lighting.test.ts](__tests__/lighting.test.ts) | 「光線 → 光線提示」預設關閉，從提示模式選人像與場景或僅曝光警告。記住模式與開關。點選主臉，提示過暗、過亮、高反差、疑似逆光、側光亮側、面光均勻、臉部陰影及多人光照差異。避開評分與倍率，空間不足時縮短或隱藏。人像與場景模式中，光線良好時綠色提示持續顯示，觸控穿透至取景區。 暖機期間同步確認候選，首個提示至少三筆且穩定 400 ms，切換冷卻 600 ms。 取樣中斷自動重試，保留光線、曝光與補燈設定。只開姿勢距離或補光時不顯示光線警告。 |
| CAM-013 | 臉部自動曝光 | [LightingGuide.tsx](src/components/Camera/LightingGuide.tsx)、[lighting.ts](src/utils/lighting.ts)、[CameraPreview.tsx](src/components/Camera/CameraPreview.tsx) | [lighting.test.ts](__tests__/lighting.test.ts) | 「光線」面板可開關，預設關閉並記住選擇。獨立於光線提示，依主臉雙頰亮度逐步調整整張畫面的曝光。連續兩次同方向才調整，間隔至少 600 ms，失去臉部取樣 700 ms 後於後續取樣重設。iOS 手動調曝光時關閉自動調整。 本機與遙控皆可選自然、標準、加強，補償上限依序為正負一、二、三階。Android 依 CameraX 裝置步進與範圍，iOS 每階 1/3 EV。 |
| CAM-014 | 智慧臉部補光 | [faceFill.ts](src/utils/faceFill.ts)、[lighting.ts](src/utils/lighting.ts)、[CameraPreview](src/components/Camera/CameraPreview.tsx)、[LightingGuide](src/components/Camera/LightingGuide.tsx)、[RemoteCameraViewer](src/components/RemoteCamera/RemoteCameraViewer.tsx) | [測光](__tests__/lighting.test.ts)、[補燈](__tests__/faceFill.test.ts) | 本機與遠端拍照於「光線」獨立開關自動補燈，預設關。後鏡頭「補燈亮度」可直接選低、中、高。Android 僅支援兩檔時顯示低、高，無法調光時僅提供開關。主臉持續偏暗 400 ms 後直接使用選定亮度，亮燈時換檔不重新啟動測光。每次調燈後等 800 ms 再測，仍暗時可由曝光補償接手。連續兩次過亮先逐段降燈至關閉，這次追蹤暫停升檔以避免來回閃爍。另開 CAM-013 才會調曝光。預覽與成片均移除臉部漸層。 |
| CAM-015 | 姿勢推薦倍率 | [poseZoom.ts](src/silhouettes/poseZoom.ts)、[PoseZoom.tsx](src/components/CameraControls/PoseZoom.tsx)、[ZoomStrip.tsx](src/components/CameraControls/ZoomStrip.tsx) | [poseZoom.test.tsx](__tests__/poseZoom.test.tsx) | 圖鑑、情境、智慧推薦顯示建議倍率。輪廓顯示時，倍率列以星號標示建議檔位，保留實際倍率。依目前構圖、姿勢、裁切範圍及拍攝端可用倍率共同決定。情境預覽採用該情境將套用的構圖，遙控使用拍攝端構圖。保留自拍、特寫與寬幅合照取景需求。點選智慧構圖取景分類會套用對應倍率，切換構圖或姿勢保留手動倍率。 |
| CAM-016 | 姿勢拍攝距離 | [usePoseDistance](src/hooks/usePoseDistance.ts)、[LightingGuide](src/components/Camera/LightingGuide.tsx)、[CompositionEdgeGuide](src/components/CompositionEdgeGuide/CompositionEdgeGuide.tsx)、[RemoteCameraViewer](src/components/RemoteCamera/RemoteCameraViewer.tsx) | [距離測試](__tests__/burst.test.tsx) | 選取人物輪廓後，依人臉佔比與輪廓尺寸在取景兩側顯示原有流光箭頭。一般姿勢距離合適時亮綠框，智慧構圖優先顯示構圖方向，僅在整體對齊時亮綠框。遙控端跟隨已解碼取景，倍率列不顯示距離文字。有標定時用臉框，其他按姿勢類型估計。人數不符、沒有臉部或有效輪廓時不提供提示。不改變倍率。 坐姿包含多人坐姿與舊版情侶坐姿。距離提示在門檻附近保留已確認狀態，多人同時出現過近與過遠時隱藏提示。 |
| CAM-017 | 定時連拍 | [useBurst](src/hooks/useBurst.ts)、[CameraControls](src/components/CameraControls/CameraControls.tsx)、[CameraScreen](src/screens/CameraScreen/CameraScreen.tsx) | [連拍測試](__tests__/burst.test.tsx) | 拍攝 → 自動連拍預設關閉，可選 3、5、10 張，間隔 1、2、3、5 秒，預設 2 秒。沿用首張倒數，逐張存檔、逐張計次，寫入較慢時等上一張完成。進度顯示於快門，再按停止後續拍攝。進背景、額度不足、存檔或計次失敗會停止。遠端失聯會停止遠端連拍。 長按啟動後，放開同一次按壓不停止連拍。下次點按才停止。間隔從每張開拍起算，逐張完成寫入與計次。 |
| CAM-018 | 遠端成品預覽 | [RemoteRoll](src/components/RemoteCamera/RemoteRoll.tsx)、[useShotSession](src/hooks/useShotSession.ts)、[useRemotePhoto](src/hooks/useRemotePhoto.ts) | [預覽測試](__tests__/remoteScanPreview.test.tsx) | 配對期間控制端點左側縮圖，放大及左右瀏覽最近 10 張遠端照片預覽。頁碼和「關閉」位於底部安全區內，點右下角關閉後保留配對。原檔只存拍攝手機，預覽按配對存於記憶體，沿用已授權的區網 HTTP。預覽失敗不重存、不重計。 預覽開啟期間會追加傳回的連拍照片，保留目前瀏覽頁。 |
| CAM-019 | 遠端拍攝操作與狀態 | [RemoteCameraViewer](src/components/RemoteCamera/RemoteCameraViewer.tsx)、[RemoteRoll](src/components/RemoteCamera/RemoteRoll.tsx) | [遠端操作測試](__tests__/cameraControls.test.tsx) | 遠端長按快門開始一組連拍，未選張數時預設 3 張。本機長按錄影維持原流程。右側人物箭頭切換同類姿勢或構圖推薦。取景時顯示可取得的拍攝端電量、可用 GB 與取景請求延遲，超過 400 ms 變色。收到新的存檔確認時震動。 遙控畫面的推薦濾鏡列避開倍率、最近拍攝與下一姿勢按鈕。iPhone 直向將姿勢教學放在推薦列上方。 |

## CMP — 構圖與場景推薦

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| CMP-001 | 拍攝情境預設 | [src/scenarios/index.ts](src/scenarios/index.ts)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/silhouetteCatalog.test.ts](__tests__/silhouetteCatalog.test.ts) | 情境可同時改變模板、輪廓與濾鏡；確認連動範圍。 |
| CMP-002 | 構圖模板與線條顯示 | [src/templates/index.ts](src/templates/index.ts)<br>[src/components/GuideRenderer/GuideRenderer.tsx](src/components/GuideRenderer/GuideRenderer.tsx) | [__tests__/compositionScore.test.ts](__tests__/compositionScore.test.ts) | 現有 24 種模板，包含人寵合照用的高低雙主體。直線、框線與曲線使用固定細線寬及柔和暖白；線條與輪廓分開控制。subjectScale 只縮放手動模板的已選輪廓，智慧偵測尺寸優先。引導線不代表相機已自動辨識或驗證倒影／視線。 兩版均提供 24 個模板，既有模板索引保留。 構圖面板可左右反轉參考線與站位。 |
| CMP-003 | 人物智慧構圖推薦 | [src/utils/compositionRecommender.ts](src/utils/compositionRecommender.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/compositionRecommender.test.ts](__tests__/compositionRecommender.test.ts) | 推薦輪廓不等於動作已到位；前鏡頭須處理鏡像座標。 專用場景、線條與人物建議一起排序，移除重複模板。高低角度使用手機重力與場景線索。 視線留白、極簡留白及單手伸展依取景左右對稱推薦。 |
| CMP-004 | 景物與背景分析 | [src/utils/sceneComposition.ts](src/utils/sceneComposition.ts)<br>[src/utils/geometryComposition.ts](src/utils/geometryComposition.ts) | [__tests__/sceneComposition.test.ts](__tests__/sceneComposition.test.ts)<br>[__tests__/geometryComposition.test.ts](__tests__/geometryComposition.test.ts) | 無人物時優先以 CMP-011 主線條分析推薦；標籤只作退回建議，並非完整深度或像素分割。 保留美食、風景與物件的專用候選，符合物件位置及背景低邊緣密度時可推薦極簡留白。 |
| CMP-005 | 寵物與人物合照推薦 | [src/utils/subjectComposition.ts](src/utils/subjectComposition.ts) | [__tests__/subjectComposition.test.ts](__tests__/subjectComposition.test.ts) | 辨識不足時保留退回提示，不宣稱可靠辨識寵物朝向。 兩版均支援高低雙主體。 |
| CMP-006 | 美食構圖 | [src/components/FoodComposition/FoodCompositionPicker.tsx](src/components/FoodComposition/FoodCompositionPicker.tsx)<br>[src/utils/foodComposition.ts](src/utils/foodComposition.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/foodComposition.test.ts](__tests__/foodComposition.test.ts) | 套用美食擺盤後，自動模式用裝置重力與鏡頭朝向判斷俯拍、斜拍、平拍；姿態不可用時使用俯拍，可手動選角度。縮圖與取景疊圖採相同投影，保留餐具前後順序，斜拍和平拍以杯底對齊桌面。實機驗收需涵蓋前後鏡頭、角度切換與切回人物輪廓。單盤放大並置中。「推薦」的一盤一杯將主餐放在左前方，杯子放在右後方。選擇 3 盤 2 杯時，「推薦」改用主餐居中，並可手動選擇「斜向錯落」。更改成其他盤杯數量時，斜向錯落會回到推薦。 |
| CMP-007 | 構圖評分與提示 | [src/utils/compositionScore.ts](src/utils/compositionScore.ts)<br>[src/components/CompositionScoreBadge/CompositionScoreBadge.tsx](src/components/CompositionScoreBadge/CompositionScoreBadge.tsx)<br>[src/components/SmartCompositionHint/SmartCompositionHint.tsx](src/components/SmartCompositionHint/SmartCompositionHint.tsx) | [__tests__/compositionScore.test.ts](__tests__/compositionScore.test.ts) | Android 智慧構圖在右側、依頂列實際高度預留間距後顯示原有 0～100 分評分卡，等待人臉時顯示「— /100」。首次未辨識到臉或人體時仍維持預覽取樣，等單人人臉入鏡後評分。選姿勢後顯示鎖定的輪廓，點「調整輪廓」才展開工具。自動快門開啟時，調整期間暫停，完成後以新取樣的背景對齊、人物構圖及分數判斷。智慧構圖確認並完成取樣後，分數下方的深色膠囊顯示人物，鎖定背景時加上背景圖示和文字。兩項各自依即時對齊狀態由金色轉為薄荷綠並加勾，保留的舊分數不會觸發綠色。關閉自動快門及精簡版分數卡仍顯示。綠色只代表該項對齊，快門另有分數及穩定條件。 [AlignmentPill.tsx](src/components/CompositionScoreBadge/AlignmentPill.tsx) 構圖取樣在 compositionFrame.ts 使用 CPU 點陣表面，長邊 128 像素，不改變姿勢素材或拍照輸出解析度。 |
| CMP-008 | 智慧構圖狀態與清除 | [src/utils/smartCompositionState.ts](src/utils/smartCompositionState.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/smartCompositionState.test.ts](__tests__/smartCompositionState.test.ts) | 清除、切鏡頭與新請求須使舊偵測結果失效。 |
| CMP-009 | 構圖分類瀏覽 | [src/templates/categories.ts](src/templates/categories.ts)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/compositionCategories.test.ts](__tests__/compositionCategories.test.ts)<br>[__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 全部、人像、旅遊風景、街拍、建築、美食、特寫商品、靠牆及樓梯；同一模板可跨分類。篩選保留已套用模板和姿勢；構圖卡使用當前姿勢預覽，並顯示所選構圖的操作說明。 |
| CMP-010 | 人體骨架形狀構圖 | [src/utils/geometryComposition.ts](src/utils/geometryComposition.ts)<br>[src/utils/subjectComposition.ts](src/utils/subjectComposition.ts) | [__tests__/geometryComposition.test.ts](__tests__/geometryComposition.test.ts)<br>[__tests__/subjectComposition.test.ts](__tests__/subjectComposition.test.ts) | 人物優先：依高信心關節判斷傾斜、單側伸手、三角支撐、坐姿或直立；前鏡頭依顯示方向留白。單人不再隨機挑選與動作無關的參考輪廓。骨架不足時參考臉部位置，多人依整體位置判斷，並非逐姿勢精確匹配。 兩版初次分析都讀取姿勢，可依手肘外展或雙腳站寬提供三角構圖，風景小人物可用骨架尺寸。 |
| CMP-011 | 背景主要線條構圖 | [src/utils/geometryComposition.ts](src/utils/geometryComposition.ts)<br>[src/utils/poseDetection.ts](src/utils/poseDetection.ts)<br>[android/app/src/main/java/com/bfcam/PoseDetectionModule.kt](android/app/src/main/java/com/bfcam/PoseDetectionModule.kt)<br>[ios/BFCam/PoseDetectorModule.swift](ios/BFCam/PoseDetectorModule.swift) | [__tests__/geometryComposition.test.ts](__tests__/geometryComposition.test.ts) | Android／iOS 提供正向、最長邊 128px 灰階圖；共用 Sobel／Hough 分析長線、匯聚與近似框架／對稱。按線條強度與幾何條件排序候選。明確的環境結構可和單人輪廓搭配；初次分析短暫顯示偵測線，之後依 CMP-016 固定構圖參考線。無可靠線條時參考場景與主體位置，不宣稱辨識門窗、地平線或真正對稱。 自動推薦置中限主體、多人整體或無主體時主要垂直線的水平中心在畫面 45%～55%（含邊界）。偏側可依方向推薦三分法，無可靠候選時提示重新取景。手動選置中仍可提示偏移。S 型可從複雜背景追蹤兩側較暗的連續亮色帶，確認兩次轉向後按預覽裁切與鏡像繪製曲線。單純輪廓仍可使用模板。線條依梯度方向投票，密集紋理先平滑重試一次。框架容許局部遮擋。倒影比較不同水平軸上下的明暗形狀，並檢查大面積留白、層次與地平線。[照片驗證](docs/composition-photo-qa.md) · [路徑追蹤](src/utils/curveTracking.ts) · [景物分析](src/utils/landscapeStructure.ts)有長水平線時，倒影只作條件式備選。 |
| CMP-012 | 實際主體輪廓與骨架 | [src/utils/smartSubjectGeometry.ts](src/utils/smartSubjectGeometry.ts)<br>[src/components/PoseDetectionOverlay/PoseDetectionOverlay.tsx](src/components/PoseDetectionOverlay/PoseDetectionOverlay.tsx) | [__tests__/smartSubjectGeometry.test.ts](__tests__/smartSubjectGeometry.test.ts) | 智慧構圖使用實際關節或物件範圍內的灰階像素邊界。邊界不足時保留構圖參考線。疊圖依預覽裁切與前鏡頭鏡像顯示，取樣後移動主體或鏡頭需重新分析。 |
| CMP-013 | 主體追蹤與構圖穩定判定 | [trackingDisplay.ts](src/utils/trackingDisplay.ts)<br>[src/utils/liveComposition.ts](src/utils/liveComposition.ts)<br>[src/utils/sceneComposition.ts](src/utils/sceneComposition.ts)<br>[src/utils/subjectComposition.ts](src/utils/subjectComposition.ts) | [__tests__/liveComposition.test.ts](__tests__/liveComposition.test.ts)<br>[__tests__/sceneComposition.test.ts](__tests__/sceneComposition.test.ts) | 以追蹤 ID 或距離延續主要人臉，平滑位置與尺寸，並以連續穩定樣本和提示一致性決定更新。場景標籤過於接近時視為不確定，全圖辨識不足時可參考高信心的主要物件標籤。 |
| CMP-014 | 構圖操作提示與推薦姿勢 | [src/templates/poseSuggestions.ts](src/templates/poseSuggestions.ts)<br>[src/components/RecommendationPanel/CompositionPoseSuggestions.tsx](src/components/RecommendationPanel/CompositionPoseSuggestions.tsx) | [__tests__/compositionCategories.test.ts](__tests__/compositionCategories.test.ts) | 每個構圖至少提供三個單人姿勢與三個雙人姿勢。智慧構圖依人物偵測顯示建議，手動點選才套用並保留目前構圖。  [推薦卡防閃](docs/smart-pose-p1.md)由 `src/hooks/useSmartPoseGuide.ts` 控制。  雙平台[固定智慧姿勢輪廓](docs/smart-pose-p1.md)，沿用構圖中心，過寬時等比縮小。相關 CMP-013、OVL-001～002。 智慧構圖點選大景全身、人景各半、半身特寫時重篩姿勢並切換至 0.5×、1×、2×。缺少超廣角時使用最廣可用檔位。「自動」解除篩選並保持倍率。換構圖保留姿勢，依新參考線重算中心與尺寸。換姿勢沿用構圖位置並依輪廓比例調整，半身以臉部定位。 |
| CMP-015 | 場景快速搭配 | [src/scenarios/guidedCapture.ts](src/scenarios/guidedCapture.ts)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/compositionCategories.test.ts](__tests__/compositionCategories.test.ts)<br>[__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 靠牆、樓梯、咖啡廳各提供至少三個姿勢，點選後同時套用該構圖與姿勢。兩者仍可從原入口分別更換。 |
| CMP-016 | 智慧構圖背景參考與鎖定 | [useZoomComposition.ts](src/hooks/useZoomComposition.ts)、[FramingLock.tsx](src/components/FramingLock.tsx)、[Android](src/utils/backgroundReference.ts)／[iOS](apps/BFCamExpo/src/utils/backgroundReference.ts)；兩端的 `CameraScreen`、`BackgroundReferenceLayer`、`CompositionEdgeGuide` | [geometryComposition.test.ts](__tests__/geometryComposition.test.ts) | 先分析場景並選擇構圖及姿勢。變焦穩定 400ms 後以新影格重排背景線條構圖，保留已選姿勢。等待期間手動指定的構圖優先。無可靠候選沿用目前模板，移除舊倍率的背景定位。點選取景分類可變焦，單純更新星號不改變倍率。調整倍率與取景後，點倍率列上方的「確認構圖」才以新影格鎖定背景。確認前暫停自動快門，手動快門仍可用。確認後改倍率或切換同側鏡頭會取消原倒數、移除舊參考圖，待穩定 400ms 後自動重新取樣。5 秒內未成功可點「重新確認構圖」。手動換構圖或重新選姿勢需再確認。確認後的參考圖以 70% 透明度疊在即時取景上。依人臉、骨架與人物物件框估計遮罩，排除人物區域後分析背景主線。三分、置中、對角線、對稱、框架、引導線依可用幾何調整，其他情況保留模板。選姿勢後鎖定輪廓，比對預覽與取樣背景的分區邊緣，水平與垂直偏移分別除以影格寬高，取較大值。3% 內視為對齊，3% 至 12% 間不透明度從 0 漸增至 30%，過渡時間 350ms。背景不顯示方向箭頭，保留人物構圖提示。即時比對排除人臉、推估身體及可用的骨架範圍。外側 20% 區域的特徵權重為中央的兩倍。確認構圖或變更倍率後取得有效影格時，排除人物後若可用背景特徵少於 10 個，隱藏參考圖，綠框、震動與自動快門只看人物條件。取樣失敗或完全遮蔽不啟用此模式。重新鎖定時才重判，後續遮擋不會解除背景鎖定。有背景鎖定時，背景與即時人物構圖都對齊才亮綠框並震動，倒數和保留分數不單獨觸發。人物評分規則不變。自動快門需人物構圖對齊、單人人臉穩定且達 80 分才開始 3 秒倒數。僅在背景鎖定時另要求背景對齊（CMP-016）。倒數中背景偏移至 6% 仍可拍攝，超過 6% 時暫緩拍攝，持續 0.5 秒取消。有人物遮罩且無法確認背景時，已啟動的倒數最多容許 1 秒，期間不觸發快門。人物未對齊、失去人臉或分數不足即取消，重新符合條件後從 3 秒開始。歸零後以新取樣再次確認。清除後再點可重新取樣。僅在預覽顯示，參考圖編碼失敗時仍可使用構圖線。 |

## OVL — 輪廓與操作

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| OVL-001 | 輪廓調整入口與鎖定 | [OutlineRail.tsx](src/components/CameraControls/OutlineRail.tsx)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 主畫面直接顯示「調整輪廓／完成調整」；開始調整時收合面板。Android 人像智慧構圖可切換為可調整的參考輪廓並保留追蹤。 |
| OVL-002 | 輪廓拖曳與雙指縮放 | [src/components/CompositionOverlay/CompositionOverlay.tsx](src/components/CompositionOverlay/CompositionOverlay.tsx) | [__tests__/posePlacement.test.ts](__tests__/posePlacement.test.ts) | 僅供相關位置算法回歸；手勢需實機驗證，鎖定時不可拖曳縮放。 |
| OVL-003 | 輪廓旋轉與重設 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx)<br>[__tests__/posePlacement.test.ts](__tests__/posePlacement.test.ts) | 調整中直接顯示左轉、右轉及重設；重設須同步顯示狀態。 輪廓調整可用「左右反轉」反轉姿勢，並可用「重設輪廓」還原。 |
| OVL-004 | 輪廓分類、選擇與素材 | [src/silhouettes/catalog.ts](src/silhouettes/catalog.ts)<br>[分組姿勢與素材](src/silhouettes/shootingReferencePoses.ts)<br>[src/silhouettes/referencePoses.ts](src/silhouettes/referencePoses.ts)<br>[src/components/Silhouette/Silhouette.tsx](src/components/Silhouette/Silhouette.tsx) | [__tests__/silhouetteCatalog.test.ts](__tests__/silhouetteCatalog.test.ts)<br>[__tests__/humanOutline.test.ts](__tests__/humanOutline.test.ts) | 素材 ID 可能用於保存狀態，勿因改名重建或重用 ID。 替換人物與寵物姿勢素材，沿用原姿勢 ID、分類及手勢入口（OVL-007、POS-001／002）。 女女合照共 22 款，男男合照共 26 款。配件共 148 款（男 52、女 96）。餐桌吃飯、背影各 40 款（男、女各 20 款），三人 28 款、四人 27 款。新增輪廓採手動快門並提供四語教學。每款提供透明紅線縮圖、取景輪廓及三步教學（POS-001、SYS-001）。 兩平台可選 877 項，含 6 款男生引導姿勢及 11 款寵物輪廓。保留原 ID，扶欄姿勢列入樓梯場景。 「男或女 → 配件 → 圍巾」提供男女各 10 款，含各 4 款半身，皆提供三步教學與手動快門。半身由 posePlacement.ts 分別設定眼線、臉框與腰部裁切位置。 |
| OVL-005 | 輪廓透明度、顯示及跟隨倍率 | [src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx)<br>[src/components/CompositionOverlay/CompositionOverlay.tsx](src/components/CompositionOverlay/CompositionOverlay.tsx) | [__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 相關元件回歸不能取代透明度與跟隨倍率的實機驗收。 |
| OVL-006 | 新輪廓初始位置 | [src/utils/posePlacement.ts](src/utils/posePlacement.ts) | [__tests__/posePlacement.test.ts](__tests__/posePlacement.test.ts) | 切換姿勢需重建位置，避免沿用上一個姿勢的高度與中心。 |
| OVL-007 | 姿勢場景交叉篩選 | [src/silhouettes/poseScenes.ts](src/silhouettes/poseScenes.ts)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/poseScenes.test.ts](__tests__/poseScenes.test.ts)<br>[__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 街拍旅遊、咖啡廳、室內居家、職場形象、海邊泳池、自拍對鏡、情侶約會、靠牆及樓梯可與人物分類及姿態交叉篩選；屬姿勢資料的適用場景建議，不是相機自動辨識場景。篩選不改變目前已套用姿勢；切換大分類清除場景與姿態條件，避免隱藏條件。 先選男或女，再選餐桌吃飯、背影或配件。配件可選全部或七個細項，再依場景篩選。返回時依原路徑逐層回到男女分類。情侶、女女、男男、三人與四人合照各有坐姿與站姿篩選。新增姿勢可按適用場景篩選；選「全部場景」可看到完整分組。 |

## POS — 姿勢教學與偵測

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| POS-001 | 分步姿勢教學 | [src/components/PoseCoaching/PoseCoaching.tsx](src/components/PoseCoaching/PoseCoaching.tsx)<br>[src/utils/poseCoaching.ts](src/utils/poseCoaching.ts) | [__tests__/poseCoaching.test.tsx](__tests__/poseCoaching.test.tsx) | 切換或重新選擇姿勢須重設；看完教學不代表偵測成功。 |
| POS-002 | 基本動作自動判定 | [src/utils/poseReadiness.ts](src/utils/poseReadiness.ts)<br>[src/components/PoseCoaching/PoseCoaching.tsx](src/components/PoseCoaching/PoseCoaching.tsx)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/poseReadiness.test.ts](__tests__/poseReadiness.test.ts)<br>[__tests__/poseCoaching.test.tsx](__tests__/poseCoaching.test.tsx) | 使用者開啟後定期取樣，連續兩次通過才提示基本動作到位；尚待實機準確度驗收。多人、坐姿、對鏡拍及其他不支援動作須自行確認，不是完整輪廓相似度比對。 |
| POS-003 | 原生關節、標籤與物件辨識 | [src/utils/poseDetection.ts](src/utils/poseDetection.ts)<br>[android/app/src/main/java/com/bfcam/PoseDetectionModule.kt](android/app/src/main/java/com/bfcam/PoseDetectionModule.kt)<br>[ios/BFCam/PoseDetectorModule.swift](ios/BFCam/PoseDetectorModule.swift) | [__tests__/poseDetection.test.ts](__tests__/poseDetection.test.ts) | 正規化與可信度篩選在 JS；原生依賴異動須重建 App，iOS 須另做 Xcode 驗證。 |
| POS-004 | 姿勢教學收合與展開 | [src/components/PoseCoaching/PoseCoaching.tsx](src/components/PoseCoaching/PoseCoaching.tsx) | [__tests__/poseCoaching.test.tsx](__tests__/poseCoaching.test.tsx) | 教學右上角可收合成預覽右下方的 48px 人形圖示，點圖示展開。收合不重設步驟或中止已開啟的判定；判定中有狀態點。切換姿勢或鏡頭會重設並收合。教學在 [CameraControls](src/components/CameraControls/CameraControls.tsx) 觸控層，工具面板開啟、輪廓調整或相機錯誤時暫時隱藏。 |

## EDT — 照片編輯

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| EDT-001 | 編輯器分頁與互動 | [EditorHeader.tsx](src/components/Filters/EditorHeader.tsx)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/App.test.tsx](__tests__/App.test.tsx) | 拍後預設先顯示照片，儲存可直接操作；點編輯或分頁才展開工具。收合保留已做的編輯。 拍後收合工具時仍顯示復原、重做、原圖比較及更多操作。從更多操作進入輸出設定。編輯預覽縮小四周留白，修容收起設定後只保留可滑動的一列工具。 橫向安全區可用寬度至少 600 且大於可用高度時，左側顯示預覽與歷史操作，右側顯示捲動工具及固定分頁。 [草稿](src/store/editorDraft.ts)與[中斷輸出](src/store/exportRecovery.ts)保存照片身分及編輯設定。 |
| EDT-002 | 濾鏡與強度 | [film.ts](src/filters/film.ts)、[filmRender.tsx](src/filters/filmRender.tsx)、[src/filters/index.ts](src/filters/index.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx)<br>[src/components/CameraControls/CameraControls.tsx](src/components/CameraControls/CameraControls.tsx) | [__tests__/filters.test.ts](__tests__/filters.test.ts)<br>[__tests__/cameraControls.test.tsx](__tests__/cameraControls.test.tsx) | 相機與拍後編輯皆提供濾鏡，拍照工具使用單一 0～100% 強度滑桿，拖曳時更新取景並保留原圖入口。拍照濾鏡面板開啟時擷取取景影格供各濾鏡顯示縮圖，取樣暫不可用時顯示色票，滑動時更新預覽。原圖時隱藏強度滑桿。 相機取景即時套用強度；相機濾鏡縮圖在強度停止變動 120 毫秒後才同步更新。 相機強度滑桿每個畫面更新週期最多送出一次拖曳值，放手時立即套用最後的強度。 iPhone 濾鏡取景長邊上限為 1080 像素；Android 重用已綁定的預覽畫布，矩陣相同時略過更新。 101 款濾鏡（含 24 款底片）的影像縮圖、拍後編輯與輸出共用[完整調色](docs/film-filters.md)。主取景使用即時矩陣預覽。 |
| EDT-003 | 照片色彩參數調整 | [src/filters/index.ts](src/filters/index.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/filters.test.ts](__tests__/filters.test.ts) | 使用一列圖示選擇照片色彩參數，顯示目前參數名稱與強度滑桿。 |
| EDT-004 | 裁切與幾何變換 | [src/filters/index.ts](src/filters/index.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/filters.test.ts](__tests__/filters.test.ts)<br>[__tests__/editorViewport.test.ts](__tests__/editorViewport.test.ts) | 分別展開比例或翻轉／旋轉圖示選單。輸出幾何與畫面預覽須一致。 |
| EDT-005 | 一鍵美顏 | [src/utils/oneTapBeauty.ts](src/utils/oneTapBeauty.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/oneTapBeauty.test.ts](__tests__/oneTapBeauty.test.ts) | 一鍵模式以提亮為主，五官保護遮罩完整才套用低強度磨皮。輸出資格另見 PRO。 輕柔、自然、明亮，可調 0–150% 及指定人臉。 |
| EDT-006 | 磨皮與膚色處理 | [src/filters/skinSmoothing.ts](src/filters/skinSmoothing.ts)<br>[src/filters/skinSmoothingModel.ts](src/filters/skinSmoothingModel.ts) | [__tests__/manualRetouch.test.ts](__tests__/manualRetouch.test.ts) | 保留皮膚細節；遮罩與實際畫質須用照片驗收。 預覽與輸出共用保護遮罩規則；內縮臉緣，擴大五官與眼鏡區域的保護範圍，重疊仍保留排除，嘴角與唇緣保留較寬的保護範圍。膚質濾鏡優先平滑色差，降低跨亮度邊界的取樣權重，保留鏡框與髮絲常見的高反差邊緣。頭部偏轉達 65° 時略過自動磨皮。手動磨皮與黑眼圈筆刷仍會避開偵測器提供的個別輪廓。 |
| EDT-007 | 五官與臉型調整 | [src/filters/faceReshape.ts](src/filters/faceReshape.ts)<br>[src/filters/faceReshapeModel.ts](src/filters/faceReshapeModel.ts) | [__tests__/faceReshapeModel.test.ts](__tests__/faceReshapeModel.test.ts) | 缺少關鍵點時不能強行套用變形。 |
| EDT-008 | 黑眼圈與局部修飾 | [src/filters/manualRetouch.ts](src/filters/manualRetouch.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/darkCircle.test.ts](__tests__/darkCircle.test.ts)<br>[__tests__/manualRetouch.test.ts](__tests__/manualRetouch.test.ts) | 檢查羽化邊界、皮膚紋理與原始解析度。 |
| EDT-009 | 手動筆刷與局部變形 | [src/filters/manualRetouch.ts](src/filters/manualRetouch.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/manualRetouch.test.ts](__tests__/manualRetouch.test.ts) | 確認縮放後筆刷座標、筆畫上限及復原／重做。手動磨皮的預覽與存檔皆避開已偵測臉部的五官和邊緣；輪廓不足或未定位時仍可手動磨皮，由使用者在皮膚區域落筆，並避開已辨識到的五官。 可調筆刷羽化，預覽和輸出共用計算。 |
| EDT-010 | 編輯畫面縮放與平移 | [src/utils/editorViewport.ts](src/utils/editorViewport.ts)<br>[src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/editorViewport.test.ts](__tests__/editorViewport.test.ts) | 任何編輯分頁或收合工具後都可在預覽雙指縮放至 5×。瀏覽時放大後可單指平移，修容工具開啟時保留單指筆刷；顯示變換僅用於預覽。 修容工具提供 100% 原始像素檢視，依螢幕像素密度換算倍率，並在 Skia 畫布內繪製放大的影像。已定位人臉時對準目前選取的人臉；Android 對準修容面板上方的可見區域，並在 100% 旁提供「按住比較原圖」。 |
| EDT-011 | 復原、重做與重設 | [src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [__tests__/App.test.tsx](__tests__/App.test.tsx) | 僅有應用程式基礎回歸；完整操作序列需另行驗收。 |
| EDT-012 | 拍後局部拉長 | [verticalStretchModel.ts](src/filters/verticalStretchModel.ts)、[VerticalStretchControls.tsx](src/components/Filters/VerticalStretchControls.tsx) | [verticalStretch.test.ts](__tests__/verticalStretch.test.ts) | 拍後「拉長」用兩條水平線框選部位，拖動滑桿調整高度；預覽與匯出共用垂直映射，框外分別依螢幕實體像素和輸出像素整列平移，維持框外比例及輸出像素尺寸，原圖上下邊緣合計最多裁去高度的 6%。可復原、重做與比較原圖。 |
| EDT-013 | 原圖分割比較 | [CompareRow.tsx](src/components/Filters/CompareRow.tsx)、[CompareHandle.tsx](src/components/Filters/CompareHandle.tsx)、[OriginalCompareButton.tsx](src/components/Filters/OriginalCompareButton.tsx)、[EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | [captureEditUi.test.tsx](__tests__/captureEditUi.test.tsx)、[compareHandle.test.tsx](__tests__/compareHandle.test.tsx) | 分割線可在畫布 5% 至 95% 間移動。原圖與編輯預覽共用裁切、透視、旋轉與縮放位置，保留按住比較。分割線、把手和標籤只用於預覽。可用滑桿或拖曳照片下半部的把手，靠近中央時把手吸附，點百分比置中。修容、拉長、展開裁切及過小畫布保留滑桿，避免搶手勢。 |
| EDT-014 | 智慧濾鏡推薦 | [推薦規則](src/filters/filmRecommendation.ts)、[取景狀態](src/hooks/useFilmRecommendation.ts)、[推薦列](src/components/RecommendationPanel/FilmRecommendation.tsx)、[相機](src/screens/CameraScreen/CameraScreen.tsx) | [filmRecommendation.test.tsx](__tests__/filmRecommendation.test.tsx) | 開啟智慧構圖後從 24 款中單列輪看三款底片與強度，首次顯示、輪看與關閉皆保留現有色彩，按「套用」才更新取景及拍攝設定。漏幀保留上次推薦。[雙平台驗證](docs/film-filters.md) |
| EDT-015 | 姿勢搭配濾鏡 | [poseStocks](src/filters/filmRecommendation.ts)、[FilterStrip](src/components/Filters/FilterStrip.tsx)、[FilmRecommendation](src/components/RecommendationPanel/FilmRecommendation.tsx)、[遠端已套用濾鏡](src/components/RemoteCamera/RemoteFilm.tsx) | [濾鏡測試](__tests__/filmRecommendation.test.tsx) | 每項姿勢提供三款不同濾鏡，依人物、配件、取景、場景和可用光線資料調整。濾鏡名稱前加星號。本機一般拍照包含預設及還原姿勢，遙控端採用拍攝端推薦。點名稱只切換推薦，按 × 收起。切換姿勢、構圖或推薦來源後重新顯示第一款。按「套用」才更新拍攝濾鏡及強度，保留姿勢推薦列。開啟選單時隱藏。 |
| EDT-016 | 未儲存照片離開提醒 | [src/screens/EditorScreen/EditorScreen.tsx](src/screens/EditorScreen/EditorScreen.tsx) | 拍後編輯頁 | 新拍及還原草稿離開均需確認。未改的相簿匯入可直接離開。完成儲存後依原流程回相機並通知。 | |

## OUT — 輸出與分享

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| OUT-001 | 輸出渲染與照片儲存 | [src/filters/saveFilteredPhoto.ts](src/filters/saveFilteredPhoto.ts)<br>[src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/filters.test.ts](__tests__/filters.test.ts) | 儲存與分享共用輸出設定。JPEG 品質可選 85、95（預設）或 100，長邊可選 2048、4096 或原始尺寸；比上限小的照片維持原尺寸。驗收需確認實際相簿與分享檔案。 另存相簿匯入照片時提示原圖保持不變。 渲染進度與取消。拍攝資訊及位置預設關閉。 |
| OUT-002 | 系統分享 | [src/screens/CameraScreen/CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | [__tests__/App.test.tsx](__tests__/App.test.tsx) | 需實機驗證分享成功、取消與失敗，避免取消後誤扣額度。 |

## PRO — 體驗與訂閱

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| PRO-001 | 體驗額度與輸出計次 | [src/hooks/usePremiumTrial.ts](src/hooks/usePremiumTrial.ts)<br>[src/store/premiumTrial.ts](src/store/premiumTrial.ts) | [__tests__/premiumTrial.test.ts](__tests__/premiumTrial.test.ts)<br>[__tests__/premiumTrialHook.test.tsx](__tests__/premiumTrialHook.test.tsx) | 每張照片首次成功儲存或分享時計次，涵蓋一般照片與 Pro 照片。同一照片重複輸出只計一次。Android 有設定額度 API 時使用 [裝置額度服務](src/services/androidTrial.ts) 與 [Cloudflare Worker](backend/android-trial/worker.mjs) 保留同機重裝額度；既有本機紀錄首次連線會同步。iOS（99）以 [iosTrial.ts](apps/BFCamExpo/src/services/iosTrial.ts) 接相同服務，搭配本機 Keychain。 |
| PRO-002 | 方案、購買與恢復 | [src/hooks/useStoreBilling.ts](src/hooks/useStoreBilling.ts)<br>[src/services/billing.ts](src/services/billing.ts)<br>[src/config/billing.ts](src/config/billing.ts)<br>[src/components/PremiumTrialPanel.tsx](src/components/PremiumTrialPanel.tsx) | [__tests__/billing.test.ts](__tests__/billing.test.ts) | 方案視窗使用獨立 Modal 安全區，內容可捲動；商店設定與資格須另行驗收。 |
| PRO-003 | 體驗提醒與通知 | [src/services/trialNotifications.ts](src/services/trialNotifications.ts)<br>[src/utils/trialReminder.ts](src/utils/trialReminder.ts)<br>[android/app/src/main/java/com/bfcam/TrialReminderModule.kt](android/app/src/main/java/com/bfcam/TrialReminderModule.kt)<br>[ios/BFCam/TrialReminderModule.swift](ios/BFCam/TrialReminderModule.swift) | [__tests__/trialNotifications.test.ts](__tests__/trialNotifications.test.ts) | 確認通知權限、排程取消與平台差異。 |
| PRO-004 | 測試存取與版本資格 | [src/store/testingAccess.ts](src/store/testingAccess.ts)<br>[android/app/build.gradle](android/app/build.gradle) | [__tests__/premiumTrial.test.ts](__tests__/premiumTrial.test.ts) | 依現行程式與建置類型確認，不從舊文件推斷；不可在功能文件記錄私人代碼或金鑰。 |
| PRO-005 | Android 測試碼解鎖 | [src/components/PremiumTrialPanel.tsx](src/components/PremiumTrialPanel.tsx)<br>[backend/android-trial/worker.mjs](backend/android-trial/worker.mjs) | [backend/android-trial/worker.test.mjs](backend/android-trial/worker.test.mjs) | 由後端驗碼，同機兌換後不限次數且重裝可恢復；測試碼放在後端秘密設定。iOS 不接入。 |

## SYS — 共用系統

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| SYS-001 | 多語系與文字元件 | [src/i18n/index.ts](src/i18n/index.ts)<br>[src/i18n/components.tsx](src/i18n/components.tsx)<br>[src/i18n/translations.json](src/i18n/translations.json) | [__tests__/i18n.test.ts](__tests__/i18n.test.ts)<br>[__tests__/i18nComponents.test.tsx](__tests__/i18nComponents.test.tsx) | 新增可見文字與無障礙標籤時檢查翻譯及長文字排版。 |
| SYS-002 | 主題與共用視覺 | [src/theme.ts](src/theme.ts)<br>[App.tsx](App.tsx)<br>[Android 主題](android/app/src/main/res/values/styles.xml)<br>[Android API 29+ 主題](android/app/src/main/res/values-v29/styles.xml) | [__tests__/App.test.tsx](__tests__/App.test.tsx) | 深色背景延伸至系統列；驗證狀態列與手勢／三鍵導覽圖示的可讀性。 |
| SYS-003 | 首次啟動導覽 | [FirstLaunchGuide.tsx](src/components/Camera/FirstLaunchGuide.tsx)<br>[CameraScreen.tsx](src/screens/CameraScreen/CameraScreen.tsx) | 首次授權進入相機時確認，完成或跳過後重啟驗證 | 原生版導覽介紹快門、智慧構圖、輪廓調整及構圖反轉，並可從「拍攝」重開。完成、跳過或按 Android 返回鍵後保存本機紀錄。相關功能 SYS-001、CAM-001、CAM-003、CAM-006、CMP-003、OVL-001、OVL-002、OVL-004。 |

## REL — 建置與安裝

| 功能編號 | 功能名稱 | 主要程式位置 | 相關驗證入口 | 修改注意事項與限制 |
|---|---|---|---|---|
| REL-001 | Android APK 建置 | [android/app/build.gradle](android/app/build.gradle)<br>[ANDROID_RELEASE.md](ANDROID_RELEASE.md) | [scripts/verify-r8-release.py](scripts/verify-r8-release.py) | assembleRelease 產包；installRelease 另外需要在線裝置。單純存在舊 APK 不代表包含最新修改。 |
| REL-002 | Google Play AAB 與版本 | [android/app/build.gradle](android/app/build.gradle)<br>[PLAY_CONSOLE_SETUP.md](PLAY_CONSOLE_SETUP.md) | [scripts/VerifyAndroidBundle.java](scripts/VerifyAndroidBundle.java) | 上傳新版本需增加 versionCode；產包與上傳／送審是不同狀態。 |
| REL-003 | 簽章與安裝相容性 | [android/app/build.gradle](android/app/build.gradle)<br>[ANDROID_RELEASE.md](ANDROID_RELEASE.md) | [scripts/verify-r8-release.py](scripts/verify-r8-release.py) | Debug、本機 Release 與 Play 版可能簽章不同；不要擅自換金鑰或解除安裝清資料。 |

## 容易混淆的名稱

| 使用者說法 | 對應編號 | 如何辨別 |
|---|---|---|
| 相機主畫面的「調整輪廓」 | OVL-001 | 進入或完成輪廓編輯。 |
| 輪廓移動、大小 | OVL-002 | 拖曳、雙指縮放。 |
| 輪廓左轉、右轉、重設 | OVL-003 | 輪廓幾何操作。 |
| 修圖頁面的「調整」 | EDT-003 | 修改照片色彩參數。 |
| 智慧構圖 | CMP-003～CMP-008、CMP-010～CMP-014、CMP-016、CAM-009 | 依骨架形狀或背景主要線條推薦。拍照時鎖定背景構圖並依人物對齊，錄影顯示簡化參考線與穩定的人物方向提示。 |
| 姿勢提示 | POS-001／POS-002 | 分清分步教學與根據關節自動提示。 |

## 修改紀錄格式

每次修改先確認功能編號及共享程式，再記錄下列項目。以下為可複製的空白範本，不是已完成的修改。

~~~text
日期：YYYY-MM-DD
主要功能編號：
相關功能編號：
需求／問題：
修改後行為：
涉及檔案：
相依功能與影響範圍：
驗證指令及結果：
實機／平台／商店驗收：未測／通過／失敗（附裝置及情境）
APK／AAB：未建置／已建置（附版本、產出時間及檔名）
已知限制：
Git commit：（提交後再填寫）
~~~

## 本次已知變更索引

| 日期 | 功能編號 | 變更 | 驗證／交付狀態 |
|---|---|---|---|
| 2026-12-31 | CMP-011、CMP-004，相關 CMP-002、CMP-003、CMP-016 | [照片測試紀錄](docs/composition-photo-qa.md)。修正高架橋曲線、方向、框架及風景候選。程式檢查通過雙平台 TypeScript、ESLint、Jest 791 項、Expo 64 項。11 張照片共 132 次離線測試，橋索一種鏡像排序有差異。本次未實機驗收，未建置 APK／AAB。 |
| 2026-12-31 | CMP-014、CAM-015、CMP-016，相關 CMP-002、CMP-003、CMP-008、CMP-011、OVL-001 | [24 種構圖的切換測試](__tests__/compositionFlow.test.tsx)。補齊 Expo 六種構圖的姿勢清單，兩端同步依拍攝範圍篩選、變焦後重排背景構圖、換構圖與姿勢時調整輪廓。程式檢查通過雙平台 TypeScript、ESLint、Jest 785 項及 Expo 64 項。建置與簽章通過 iOS Release 1.0.3（62）、Android arm64-v8a APK 2.0.12（84），未產出 AAB。實機 iPhone 17 和 I2501 已安裝並啟動，兩端切換流程待驗。 |
| 2026-12-31 | CMP-011、CMP-003，相關 CMP-010、CMP-007、CMP-016 | 置中推薦只接受 45%～55% 的定位證據，移除空場景預設置中。S 型辨識涵蓋模板正反方向，完整曲線優先於局部對角線。程式檢查：雙平台 TypeScript、ESLint、Jest 756 項、Expo 64 項通過。測試含 S 型模板、鏡像、直橫比例及單彎與直線反例。建置：iPhone Release 和 Android arm64-v8a 2.0.12（84）簽章 APK 通過，未產出 AAB。實機：iPhone 17、I2501 安裝與啟動成功。Android 兩次掃描首選均為三分法，未見置中。未確認鏡頭內容，雙平台 S 型實景與精確定位待驗。 |
| 2026-12-30 | CMP-016、CAM-015，相關 CAM-004、CAM-003、CMP-007、CMP-013 | 選姿勢後先調整倍率，再點「確認構圖」。變焦後重新取樣，拒絕過期影格，取樣逾時可重試。雙平台 TypeScript、ESLint、Jest 728 項、Expo 64 項通過。iPhone 17 建置、簽章、安裝及啟動通過。Android arm64-v8a 測試 APK 2.0.12（84）建置與簽章通過，未產出 AAB。I2501 覆蓋安裝及冷啟動通過。選姿勢後顯示推薦星號，切至 2× 確認構圖後僅顯示人物，切回 1× 後顯示背景已對齊、人物尚未對齊。Android 人物對齊、倒數與偏移取消及 iPhone 實景流程待驗。 |
| 2026-12-30 | CAM-015～019、CMP-016，相關 CAM-003、CAM-011、CMP-007、CMP-013、EDT-014、EDT-015 | 合併相機分支至 72aceb0 共 18 筆提交與智慧構圖 3553309。姿勢與構圖共同決定建議倍率，保留背景鎖定、人物模式、分項標籤及偏移取消倒數。雙平台 TypeScript、ESLint、Jest 724 項與 Expo 64 項通過。iPhone 17 建置、簽章、安裝、啟動通過，倍率星號、連拍、遙控及智慧構圖實拍待驗。未產出 APK／AAB。 |
| 2026-12-30 | CMP-007，相關 CMP-013、CMP-016、CAM-003 | 分數卡加入獨立的人物及背景對齊標籤。支援的 iOS 使用原生玻璃效果，Android 使用深色半透明底。雙平台 TypeScript、Jest 457 項、Expo 61 項通過。iPhone 17 建置、簽章、安裝及啟動通過。標籤外觀、轉色與橫直向實機驗收待測，未產出 APK／AAB。 |
| 2026-12-30 | CMP-016、CAM-003，相關 CMP-007、CMP-011、CMP-013 | 初始背景特徵不足時只檢查人物並隱藏參考圖。雙平台 TypeScript、Jest 455 項、Expo 61 項通過。iPhone 17 建置、簽章、安裝及啟動通過。白牆與街景實拍待驗，未產出 APK／AAB。 |
| 2026-12-30 | CMP-016、CAM-003，相關 CMP-011、CMP-013、CAM-011 | 雙平台取消背景方向提示，依即時人物遮罩與周邊加權比對。遮擋時最多等 1 秒且暫緩拍攝。TypeScript 兩端、Jest 452 項與 Expo 61 項通過。iPhone 17 建置、簽章、安裝及啟動通過。實景遮擋、倒數與實拍待驗，未產出 APK／AAB。 |
| 2026-12-30 | CMP-016、CAM-003，相關 CMP-007、CMP-011、CMP-013、CAM-011 | 雙平台估算背景位移、方向引導與漸進淡出。3% 內可開始，倒數容許 6%，超出持續半秒取消。雙平台 TypeScript、Jest 450 項及 Expo 61 項通過。iPhone 17 建置、簽章、安裝及啟動通過。手持容差、方向與實拍待驗。未產出 APK／AAB。 |
| 2026-12-30 | CAM-003、CMP-016，相關 CMP-007、CMP-013、CAM-011 | 自動快門要求背景與人物對齊且達 80 分，偏移取消，重新對齊再倒數，歸零後再次取樣確認。雙平台 TypeScript、Jest 447 項、Expo 61 項通過。iPhone 17 建置、簽章、安裝與啟動通過。實景倒數、偏移取消與實拍待驗，未產出 APK／AAB。 |
| 2026-12-30 | CMP-016，相關 CMP-011、CMP-013、CAM-011 | 雙平台依背景比對結果淡入淡出，本機與遙控端綠框和震動要求背景及即時人物構圖同時對齊。自動快門條件不變。雙平台 TypeScript、Jest 445 項與 Expo 61 項通過。iPhone 17 建置、簽章、安裝、啟動通過。雙平台實景對齊、震動及遙控待驗，未產出 APK／AAB。 |
| 2026-12-30 | CMP-016，相關 CMP-002、CMP-003、CMP-007、CMP-008、CMP-011、CMP-013、CMP-014、CAM-003 | Android 由分析照片建立最長邊 960px 的參考圖，iOS 使用分析用的預覽 JPEG 或相機回傳照片。單次分析後鎖定構圖，人物接手提示與快門判斷。人臉中心進入姿勢外框後以 350ms 淡出。 | 兩端 TypeScript 通過。整合遠端後主專案 442 項通過（單項逾時 60 秒），Expo 61 項通過。兩端待實機確認前後鏡頭裁切、淡出、成品與自動快門。未產出 APK、AAB 或 iOS 安裝檔。 |
| 2026-12-28 | CAM-016～019、EDT-015，相關 CAM-003、CAM-004、CAM-011、CAM-012、CAM-015、EDT-014、OUT-001、PRO-001、SYS-001 | 雙平台加入姿勢距離提示、一般及遠端定時連拍、遠端成品預覽、姿勢濾鏡推薦與遠端狀態。遠端照片只分享本次配對的遠端快門成品縮圖，Android 以 BitmapFactory 降採樣，iOS 以 ImageIO 產生預覽。 | 雙平台 TypeScript、Android Kotlin Debug、iOS Release 無簽章建置、658 項 Jest、63 項 Expo、翻譯檢查通過。未產出新 APK、AAB、IPA 或安裝。待雙機交換角色，核對 10 張連拍的實際間隔、取消、斷線、計次、低容量、縮圖與震動；另驗橫直拍距離提示與三款濾鏡。 |
| 2026-12-28 | CAM-015，相關 CAM-004、CAM-011、OVL-004、CMP-014 | 雙平台 881 個可選圖鑑項目加入倍率建議。依既有姿勢分組、構圖尺寸、配件裁切及個別姿勢設定，遠端使用拍攝手機的檔位。星號只提示，不發送變焦指令。 | 雙平台 TypeScript、Jest 637 項、Expo 63 項通過。未實機驗收，本次未產出 APK、AAB 或 IPA。 |
| 2026-12-28 | CAM-011，相關 OUT-001、PRO-001、EDT-001、EDT-002、SYS-001 | 雙平台 CameraScreen 依快門來源分流，hooks/useRemotePhoto.ts 套用快門當下的濾鏡與強度，無濾鏡直接寫入原尺寸照片。RemoteCameraViewer 顯示儲存狀態。儲存中鎖定快門，完成後繼續取景，失敗時保留在修圖頁重試。成功寫入後才計次，Android PhotoPickerModule.kt 使用與匯入相同的檔案雜湊，iOS 使用相簿資產識別碼，避免回編同一張原檔重複扣次。iOS 相簿匯入預設原圖，避免重複疊加拍攝濾鏡。 | 雙平台 TypeScript、633 項 Jest、63 項 Expo 與翻譯核對通過。Android 相簿模組單獨 Kotlin 編譯通過。修復 SDK 後，Android 2.0.11（72）ARM64 Release APK 與 iOS 1.0.8（104）Release 封存檔建置、簽章核對通過。兩台實機未連線，尚未安裝或驗收。未產出 AAB 或 IPA。 |
| 2026-12-24 | OVL-004、OVL-007，相關 OVL-005、CAM-011、SYS-001 | 依四張參考圖右側姿勢重繪，以現有側肩回眸等素材為線稿參照，區分外輪廓、髮束與衣褶線寬，更新四款透明遮罩及圖像邊界。扶帽回眸採左腳在前、右腳在後的窄站姿，畫面右側小腿遮住後腳一部分，後鞋從左側露出。雙平台女站姿新增回眸遮陽、迎風撥髮、街拍輕招手，女背影新增扶帽回眸。src/assets/poses/shooting/ 的 travel-* 和 back-hood-turn 由 referencePoses.ts 及 figureBounds.ts 登錄，均可從街拍旅遊篩選，採手動快門，附四語三步引導。可選輪廓共 881 款。 | 雙平台 TypeScript、626 項 Jest、63 項 Expo、ESLint 與翻譯核對通過，檢查四款透明素材一致性與輪廓預覽。後續建置與安裝見 REL-001～003。 |
| 2026-12-24 | REL-001、REL-002、REL-003，相關 OVL-004、OVL-007 | 建置 Android 2.0.11（70）APK／AAB 與 iOS 1.0.8（103）Release 封存檔，確認三者均含四款街拍旅遊輪廓。 | 簽章核對通過。I2501 與 iPhone 17 均已覆蓋安裝、核對版號並啟動，尚未實拍驗收。商店進度見 ANDROID_RELEASE.md 與 apps/BFCamExpo/IOS_VALIDATION.md。 |
| 2026-12-24 | REL-001、REL-002、REL-003，相關 CAM-001、CAM-011、OVL-004、OVL-007 | AndroidManifest.xml 將 android.hardware.camera.any 改回選用。Google Play 正式版改送 2.0.11（71），70 未送審。iOS 不涉及 Play 硬體篩選，維持 1.0.8（103）。 | APK、AAB 與簽章驗證通過。I2501 覆蓋安裝與啟動通過，未實拍驗收。Play 七類裝置停止支援數均為 0，71 已送審。 |
| 2026-12-24 | EDT-006，相關 EDT-005、EDT-009、SYS-001 | 兩平台共用的 skinSmoothing.ts 降低中心像素權重，加強低反差膚質的亮度平滑，細紋避免重複提亮。保留高反差保護和五官遮罩。手動磨皮標示調整後須在皮膚塗抹，強度只套用新筆畫。 | scripts/check-skin-smoothing.cjs 用 CanvasKit 執行實際 SkSL，合成紋理綠色通道標準差降幅手動 80% 約 30% → 56%、自然模式參數約 9% → 36%，未計羽化或後續色彩處理。高反差邊界檢查、雙平台 TypeScript、相關 Jest 20 項、Expo 63 項、翻譯和指定檔案 ESLint 通過。未建置安裝包，實機人像與存檔效果待驗收。 |
| 2026-12-24 | EDT-013、CAM-001、CAM-011，相關 EDT-001、EDT-002、EDT-004、EDT-009、EDT-010、EDT-012、SYS-001、SYS-002 | 雙平台在照片上提供 48 點觸控區，可拖曳分割線並在中央附近 4 點內吸附。開啟時短暫顯示左右標籤，拖曳時再顯示。下方百分比可置中，讀屏每次調整 5 個百分點。按住看原圖時標示狀態，退至背景解除。相機與遙控端使用 FocusFrame.tsx 的透明四角框，只限制框的位置，保留實際測光點。忽略過期對焦結果。iOS 長按鎖定和單點解除共用最新請求，控制錯誤自動消失。補齊英文、日文、韓文的拉長及對焦提示。 | 程式檢查通過雙平台 TypeScript、ESLint、翻譯核對、625 項 Jest、63 項 Expo。32 項相機、遙控與比較回歸另連跑 12 次均通過。兩組重疊執行的元件測試分別完成 22 分 30 秒 1,669 輪與 15 分鐘 1,104 輪。另以模擬 iOS 相機回應檢查鎖定、解鎖、逾時和切換鏡頭。兩種 iPhone 模擬器以測試圖檢查編輯器，另檢視亮暗背景的對焦框。建置通過 iPhone 1.0.7（101）Release 與簽名驗證、Android Release Kotlin、Java 和 JS 打包。本輪未產出 APK、AAB 或 IPA，未送審。實機觸控、相機對焦與雙機連線待驗收。 |
| 2026-12-24 | OUT-001、PRO-001，相關 PRO-002、EDT-001、SYS-001、SYS-002 | 雙平台 hooks/usePremiumTrial.ts 在成功保存本機用量後即釋放輸出流程，背景傳送完整用量。忽略較舊回覆，核對失敗時重試或返回前景再同步。初次啟動仍需核對，未變更免費額度上限。新增 components/TrialBalanceCard.tsx 並在 PremiumTrialPanel 頂部區分讀取、剩餘、用完與核對失敗，重試不重新輸出。Android 方案頁增加固定關閉鈕。 | 619 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查通過。含延遲回覆、儲存失敗與重試狀態。iPhone 17 與 SE 模擬器檢視獨立繁中及英文額度卡。iOS 1.0.7（100）簽名建置及 Android Release Kotlin／Java 與 JS 打包通過。未安裝實機，未產出 APK、AAB、IPA。 |
| 2026-12-24 | PRO-001，相關 PRO-002、CAM-010、OUT-001、SYS-001 | iOS 1.0.7（99）新增 services/iosTrial.ts，使用與 Android 相同的 Worker /v1/usage。BFCamPoseDetectorModule.swift 在本機 Keychain 保存獨立隨機 UUID。只送平台專用裝置摘要和最多 20 個照片識別碼摘要。啟動時匯入既有紀錄，取後端及本機較少餘額。輸出成功先記本機再同步。連線失敗不重發額度，可手動重試或返回前景重試，付費資格及封閉測試免扣。兩平台方案頁增加同步說明，更新 docs/privacy、docs/terms 與後端 README。共用服務不代表跨機共用額度。 | 615 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint 及翻譯檢查通過。獨立 iOS 模擬器 App 重裝後保留同一裝置摘要及 4 筆用量。正式 API 僅驗證隨機識別碼空查詢，扣次以 iOS 請求對本機 Worker 與記憶體資料庫驗證重送、重裝及耗盡。iOS（99）簽名建置、Android Release 原生編譯及 JS 打包通過。未安裝實機，未發布網站或商店，未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | PRO-001，相關 CAM-010、OUT-001、PRO-002 | iOS 1.0.7（98）在 src/store/premiumTrial.ts、src/hooks/usePremiumTrial.ts 與 BFCamPoseDetectorModule.swift 以裝置限定的 Keychain 和 App 本機快取合併最多 20 個照片識別碼摘要。首次開啟移轉 v1，確認寫入後才移除舊鍵。重複輸出不重扣，讀寫異常走既有重試。Android Release 維持既有裝置餘額 API。兩者均未修改訂閱。 | 獨立 SE 模擬器測試 App 使用相同 Swift 程式，寫入 4 筆後移除重裝仍有 4 筆；iOS 新增 4 項 Jest 驗證移轉、額度用盡、雙份紀錄及錯誤恢復。Android 後端 2 項模擬重裝測試通過。iOS（98）簽名建置通過，未安裝實機，未產出 APK、AAB、IPA。限制為更新後首次啟動前已刪除的舊資料不可回復，且 Apple 不保證卸載後保留 Keychain。 |
| 2026-12-24 | OVL-004、OVL-007、CAM-004，相關 OVL-005、SYS-001、SYS-002 | 雙平台 CameraControls/posePanelLayout.ts 依空間配置姿勢圖鑑，標題可收合輪廓設定。橫拍卡左圖右文，改變方向時重新定位。分類列記住各層滑動位置，顯示可用收藏及最近數量。空清單可回到分類，收藏頁可復原剛移除的姿勢至原位。ZoomStrip 合併同一顯示倍率，完整可見時不捲動。 | 605 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查通過。圖鑑元件模擬 24 分鐘 1,286 輪，包含 2,572 次選取、2,572 次收藏變更。iPhone 17、SE 模擬器檢查獨立元件，橫拍以 463 × 239 點面板模擬。iOS 1.0.7（97）簽名建置、Android Release 原生編譯及 JS 打包通過。Android Lint 分析 worklets、reanimated 時出現 Kotlin 內部錯誤，本次命令排除上述兩個分析任務後 App 報告 0 錯誤、40 警告。未安裝實機，未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | OVL-004、OVL-007，相關 OVL-005、SYS-002 | 雙平台 PoseCatalogList.tsx 在目前分類包含所選姿勢且有多張卡時，原提示列顯示序號及上一個、下一個按鈕，到兩端停用。重新開啟定位已選卡，手動滑動後不重置位置。切換與點卡沿用同一最近使用紀錄。 | 597 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查通過。iPhone 17 繁中與 SE 英文獨立元件模擬確認第 17／20 張置中。未實機驗收或產出 APK、AAB、IPA。 |
| 2026-12-24 | OVL-005，相關 OVL-004、CAM-011、SYS-002 | 雙平台新增 components/CameraControls/OutlineOptions.tsx 與 store/outlineMotion.ts。圖鑑並列姿勢輪廓、透明度和流光動畫。關閉動畫保留彩色描邊，偏好儲存於本機並套用至本機及遠端取景。系統減少動態效果優先，不覆蓋偏好。 | 596 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查通過。獨立元件在 iPhone 17 繁中及 SE 英文模擬器檢查。未安裝實機，未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | OVL-005，相關 OVL-001、OVL-002、OVL-003、OVL-004、CAM-011 | 雙平台新增 components/Silhouette/FlowOutline.tsx。Silhouette.tsx 與 RemoteOutlineGesture.tsx 的本機及遠端取景輪廓使用彩色流光、深色描邊及透明底。5.2 秒循環，減少動態效果時靜止。保留原有透明度、圖鑑縮圖、獨立美食構圖和拍攝輸出。 | 595 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查通過。iPhone 17 模擬器獨立元件以明暗背景驗證單人、情侶坐姿與物品線稿。未實機驗收，未產出 APK、AAB、IPA。 |
| 2026-12-24 | CAM-011、EDT-002、OVL-004、OVL-007、CMP-014，相關 CAM-003、CAM-009、CAM-012、EDT-003、SYS-002 | 雙平台 RemoteCameraViewer 預覽逾 2.5 秒未更新暫停手動拍攝與開始錄影，保留停止錄影及取消倒數，推薦選單不再放行快門。ColorSlider 遇多指、停用或切換濾鏡時取消拖曳。新增 components/Silhouette/PoseThumbnail.tsx，放大其他姿勢縮圖，切換收藏時重用圖案。store/poseLibrary.ts 重選同項可重試讀取，store/filterLibrary.ts 分開讀寫收藏、最近使用和強度，讀取失敗後合併本機變更。 | 593 項 Jest、62 項 Expo、雙平台 TypeScript、ESLint、翻譯檢查與 Android Release Kotlin／Java 編譯通過。模擬傳輸與圖片載入，Android 3050 秒重連 16 次、停滯保護 63 次，iOS 270 秒重連 4 次、停滯保護 6 次。SE 與 iPhone 17 模擬器檢視獨立元件。iOS 1.0.7（95）簽名建置、iPhone 17 安裝及啟動確認。Android 未連線，未驗收雙機 Wi-Fi，未產出 APK、AAB、IPA。 |
| 2026-12-24 | OVL-004、OVL-007、EDT-001，相關 SYS-002 | 姿勢卡依清單實際寬度決定是否顯示回到所選，分類路徑最多三行。窄螢幕與大字體優先顯示設定文字。編輯器依工具列實際寬度決定標題與圖示。 | 588 項 Jest、62 項 Expo、雙平台 TypeScript、主專案 ESLint、Android Release Kotlin／Java、iOS 1.0.7（94）簽名建置通過。SE 大字體與 iPhone 17 一般字體用獨立模擬器元件檢查，橫向寬度變更以測試驗證。實機未連線，未安裝，未產出 APK、AAB、IPA。 |
| 2026-12-24 | OVL-004、OVL-007、EDT-002、SYS-001，相關 SYS-002、EDT-001、CAM-004、CAM-011 | 雙平台新增 components/CameraControls/PoseCatalogList.tsx、silhouettes/poseBrowser.ts 與 store/poseLibrary.ts。快取場景分類，最近姿勢瀏覽時固定順序，收藏與最近紀錄先讀後寫。可一鍵回到所選姿勢，圖鑑採高對比縮圖，取景輪廓維持原色。編輯器自動捲至畫面外的所選濾鏡。改用系統語系介面並同步 2,324 筆翻譯。 | 雙平台 TypeScript、586 項 Jest、62 項 Expo 檢查、主專案 ESLint、Android Release Kotlin／Java、完整 iOS Release 簽名建置通過。iOS 獨立模擬器元件版略過 ML Kit，檢查中英日韓與兩種尺寸。iPhone 17 已安裝 1.0.7（93），鎖屏時無法自動開啟。Android 未接機，未產出 APK／AAB／IPA。遠端長測遇主機暫停而超時，另跑 90 秒模擬傳輸通過，含 5 次重連與 12 次停滯，未驗收雙機網路。 |
| 2026-12-24 | SYS-002、OVL-004、EDT-001，相關 SYS-001、CAM-004、CAM-011、OVL-007、EDT-002、OUT-001、OUT-002 | 雙平台更新深色主題、相機面板、姿勢卡選取與收藏、分割比較及編輯工具列。姿勢配件、場景與結果可直接返回分類。倍率列超出畫面時自動顯示目前檔位。編輯器依可用寬度及字級顯示分享與儲存圖示、忙碌指示。 | 雙平台 TypeScript、574 項 Jest、62 項 Expo 檢查通過。320 與 420 寬度元件預覽已檢視，非實機驗收。未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | CAM-011，相關 CAM-003、CAM-004、CAM-012 | 雙平台將一般遙控操作錯誤與連線狀態分開，提示保留約 2.2 秒。當前配對收到 403 時退出，舊連線回覆不影響新配對。拍攝端允許新指令取代已過期的待處理指令。 | 17 項遠端測試、62 項 Expo 檢查、雙平台 TypeScript、Android Release Kotlin 與 iOS 未簽名 Release 編譯通過。雙機延遲與過期指令仍待實測，未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | CAM-011，相關 CAM-001、CAM-003 | 雙平台掃碼和遠端預覽圖片若超過 1 秒未回報解碼結果，下一張抵達時取代待載入圖片，保留已顯示的畫面並忽略過期回報。Android 預覽請求與一般控制指令分開排隊，iOS 沿用非同步 URLSession。 | 漏回報測試修正前失敗、修正後通過。16 項遠端測試、62 項 Expo 檢查、雙平台 TypeScript、Android Release Kotlin 編譯通過。未接實機，未產出 APK／AAB。 |
| 2026-12-24 | EDT-001、SYS-001，相關 OUT-001、PRO-001、SYS-003、CAM-001、CAM-003、CAM-009、CAM-011、CAM-014、OVL-004 | iOS 舊草稿轉存失敗時保留原稿，清除舊資料失敗時保留新稿。修正編輯器自動儲存與相機狀態更新、首次導覽儲存異常。補齊 Android 翻譯來源，新增重建檢查，統一雙平台共用譯文。Android 保留固定品牌名稱，明訂需要任一相機，後鏡頭非必要。 | 雙平台 TypeScript、571 項 Jest、62 項 Expo、4 項後端與底片測試通過。兩平台 895 張姿勢圖逐檔一致。iOS Release 未簽名建置通過，Expo ESLint 108 項警告。Android Kotlin／Java 編譯通過，完整 Lint 在 worklets、reanimated 分析時崩潰，略過這兩項後 0 錯誤、40 警告。未實機驗收，未產出 APK、AAB 或 IPA。 |
| 2026-12-24 | CAM-014，相關 CAM-006、CAM-011、CAM-012、CAM-013、SYS-001 | 雙平台本機與遙控改為直接選擇補燈亮度，修正 Android 硬體檔位重複及切換時回到低檔。 | 雙平台 TypeScript、568 項 Jest 與 61 項 Expo 檢查通過。Expo 強制 lint 仍有既有問題。實機 LED 亮度待驗，未產出 APK、AAB 或 IPA。 |
| 2026-12-23 | OVL-004、OVL-006、OVL-007，相關 CMP-002、CMP-007、CMP-014、REL-001～003 | 大頭照在大景小人及極簡留白依原框中心定位眼高，倒影構圖貼上框底。iOS 90 實測發現倒影說明擋住雙眼，91 改由 CameraControls 在構圖面板顯示，與 Android 一致。 | 雙平台型別、564 項 Jest、61 項 Expo、根目錄 src 和 __tests__ ESLint 通過。Android 2.0.10（69）產出 APK、AAB，1,547 個 AAB 項目與 45 版憑證一致。iOS 1.0.7（91）產出開發及商店 IPA。I2501 與 iPhone 17 已安裝，男女用餐、背影、配件、耳環及圍巾篩選與逐層返回通過。大頭照三種構圖位置已驗收，iPhone 倒影說明不再遮眼。未重測人像評分。 |
| 2026-12-23 | OVL-004、OVL-007，相關 CMP-014、POS-001 | CameraControls 與智慧構圖 OtherPoseBrowser 將餐桌吃飯、背影和配件移入男、女。studioPoses 補齊 60 款配件標記，保留七個配件細項及原素材 ID、收藏與最近使用。 | 雙平台型別、Android 相關 ESLint、564 項 Jest、61 項 Expo 通過。未重新建置 APK、AAB、IPA，實機待驗。 |
| 2026-12-23 | CMP-007、CMP-002、OVL-006，相關 OVL-004、CMP-003、CMP-014、CAM-011 | 雙平台 posePlacement 將大頭照納入半身定位。大景小人及極簡留白隱藏小框，眼高對齊原小框中心，肩部貼取景底，左右保留臉部安全邊界。倒影大頭照下緣貼上框底。縮圖共用定位，評分依大頭照實際臉框投影。 | 雙平台型別、Android 相關 ESLint、563 項 Jest、61 項 Expo 通過。168,384 組縮圖比對一致。此次未建置 APK、AAB、IPA，實機待驗。 |
| 2026-12-23 | CMP-007、CMP-002、OVL-006，相關 OVL-004、CMP-003、CMP-014、CAM-011 | Android 68、iOS 89 實機驗收大景小人、極簡留白及倒影構圖。兩台均以手動選擇檢視全身、半身與大頭照。前兩種半身貼底，倒影半身貼上框底。倒影全身與半身有工具列遮臉，倒影大頭照中線穿過眼部。 | 程式驗證見前次紀錄。Android APK 簽章與 AAB 驗證通過，iOS Archive 與 IPA 匯出成功，兩台安裝版本已讀回。兩台智慧構圖無人時未顯示數字，Android 返回前景仍見綠框。未驗收指定構圖的人像分數與自動快門。實測截圖見本機 artifacts/BFCam-frame-6889/report.html。 |
| 2026-12-23 | CMP-007、CMP-002、OVL-006，相關 OVL-004、CMP-003、CMP-014、CAM-011 | 取景與縮圖共用 posePlacement。大景小人全身以可見腳底貼小框底。大景小人和極簡留白的半身貼取景底，眼睛對原小框中心，近照隱藏小框，大頭照保留臉部優先。倒影半身下緣貼上框底線（目前為畫面高度 46%）。兩種留白構圖由 spaceFraming 和 compositionScore 分別評估全身、半身和大頭照，多人按指定人數和整組人臉外框中心評分，人數不足不給分。 | 程式檢查通過雙平台型別、Android 相關檔案 ESLint、561 項 Jest、61 項 Expo。雙平台 168,384 組縮圖與 25,792 組模擬人臉評分一致。背身扣鍊與背身蝴蝶結無正臉目標，未計入評分比對。實機尚未驗收。未產出 APK、AAB 或 IPA。 |
| 2026-12-23 | OVL-004、OVL-006、CMP-002，相關 POS-001、CMP-003、CMP-007、CMP-014、CAM-011 | CameraControls 和 CameraScreen 共用 posePlacement 的構圖規則。大頭、胸像及半身以臉部安全邊界與下緣貼底為準。大景小人、極簡留白僅全身人物顯示小框，近照隱藏小框。一般全身依構圖位置與比例，四肢允許出界，多人水平置中。構圖卡依自身尺寸計算輪廓及反轉。評分與快門門檻本輪健檢未調整。 | 程式檢查通過雙端型別、547 項 Jest、61 項 Expo。877 × 24 組合預設縮放，四種比例與鏡像共 1,010,304 組定位比對，另查 168,384 組卡片，兩端幾何一致。8 款向量以外接框估算。實機驗收僅確認 Android 67 耳環貼底及構圖卡，iPhone 88 完整流程、真人評分及遠端未驗。產出 Android 67 APK／AAB 與 iOS 88 開發 IPA，兩機已安裝。 |
| 2026-12-23 | OVL-004、OVL-006、OVL-007、POS-001，相關 CMP-007、CAM-011、SYS-001 | 雙平台新增圍巾 20 款，合計 877 款。保留指定 5 張，7 張改冬季街拍，另加入 8 張半身。支援繁中、英、日、韓。 | 雙平台型別及 ESLint 通過，541 項 Jest 和 61 項 Expo 測試通過。含四種長寬比與鏡像，並比對兩端 PNG。Android 64 APK／AAB、iOS 86 IPA 已產出，兩機安裝後抽查圍巾分類與半身遮嘴笑，未驗真人評分。 |
| 2026-12-23 | CAM-013、CAM-014，相關 CAM-003、CAM-005、CAM-006、CAM-011、CAM-012、OVL-001、SYS-001 | 兩平台改用實體補燈與原生曝光補償，拍攝端回報遙控設定。 | 兩平台型別與 lint 通過，Jest 536 項及 Expo 61 項通過，涵蓋先調燈再調曝光、過亮降燈及失去人臉重設。Android 60 與 iOS 83 實機分別驗證燈光及曝光強度與開關。iPhone 掃碼成功，遙控 Android 的燈光上限與曝光切換通過。反向連線、真人明暗及 LED 輸出待驗。 |
| 2026-12-23 | CAM-006、CAM-011、CAM-014，相關 CAM-001、CAM-003、CAM-004、CAM-008、CAM-012、CAM-013、OVL-001、SYS-001、SYS-003 | 雙平台依功能重整光線、構圖、姿勢和拍攝面板，補光改為直接選擇強度。掃碼獨立使用後鏡頭和中央對焦。 | 雙平台 TypeScript、ESLint、535 項 Jest、61 項 Expo 檢查通過。改版前 Android 56 APK／AAB、iOS 80 IPA 已產出，兩台實機通過本機補光開關、三段強度及記憶。Android 57 APK／AAB、iOS 81 IPA 已產出。雙機通過直拍面板和補光直選，Android 遙控 iPhone 三段強度、關閉和恢復已驗。iPhone 掃碼近距離偏糊，調整掃碼倍率、配對碼及點按對焦後待複測。 |
| 2026-12-23 | CAM-014，相關 CAM-013、CAM-012、CAM-011、CAM-006、CAM-003、EDT-002、EDT-006、SYS-001 | 雙平台新增智慧臉部補光，拍攝端與遙控端可開關及切換三段強度。預覽依影格套用，照片依實際臉部位置重新測光。 | 雙平台 TypeScript、ESLint、535 項 Jest、61 項 Expo 檢查及 Swift 語法檢查通過。尚未實機驗收逆光、側光、雙向遙控與成片效果，未產出 APK、AAB 或 IPA。 |
| 2026-12-23 | OVL-004、OVL-007、POS-001，相關 CMP-007、SYS-001 | 雙平台重繪男男坐姿、女女站姿、情侶站姿、四人站姿、女生對鏡拍、男生背影各 10 款及男生用餐 5 款，共 65 款。調整 23 個姿勢名稱和四語文字，沿用原 ID，原收藏會顯示替換後的版本。保留全庫 857 款。牽手小跑參考 [Kelsie Marie Artistry](https://www.kelsiemarieartistry.com/blog/prompts-for-creating-movement-couples-edition) 的互動引導。 | 雙平台 PNG 一致，這 65 款單平台檔案由 1,587,905 增至 2,553,209 bytes。TypeScript、ESLint、525 項 Jest 和 61 項 Expo 檢查通過。未打包 APK、AAB、IPA，實機待驗。 |
| 2026-12-23 | OVL-004、OVL-007、POS-001，相關 CMP-007、CMP-014、CAM-011、SYS-001 | 雙平台姿勢庫由 525 款調整為 857 款。30 個末層分類及寵物、美食、風景、建築、商品各新增 10 款，總覽沿用子項。18 款舊圖自選單與一般人像推薦下架，retiredPoseIds 保留舊設定相容性。studioPoses.ts、coupleHalf.ts 引用 assets/poses/studio 下 350 張透明圖。情侶半身另校準雙臉，配件近景貼底，新增人物採手動快門。動作與構圖參考 [Koby](https://www.koby.photography/blog/70-lifestyle-photography-poses-prompts-ideas-for-dating-app-profile-photos-with-examples)、[Skylum](https://blog.skylum.com/group-photo-ideas/)、[Junebug Weddings](https://junebugweddings.com/wedding-blog/engagement-photo-poses-to-bring-to-your-photographer/) 與 [Brent Herrig](https://brentherrig.com/food-photography)，輪廓為重新繪製。 | 雙平台 TypeScript、ESLint、525 項 Jest、61 項 Expo 檢查通過，含各組 10 款、檔案比對、多語名稱與取景。單平台新增 PNG 合計 8,321,504 bytes。未產出 APK、AAB、IPA，未實機驗收。 |
| 2026-12-23 | OVL-004、OVL-007、CMP-007，相關 CMP-014、POS-001、CAM-011、SYS-001 | 雙平台「多人 → 情侶半身」新增耳邊悄悄話、牽手慢舞、傘下並肩、坐姿回眸，共 14 款。情侶總覽 61 款，多人 164 款，全庫 525 款。參考 [Jason Moody](https://jasonmoodyphoto.com/engagement-session-posing-guide/)、[Sarah Tapp](https://sarahtappphoto.com/engagement-session-posing-prompts/) 與 [Sarah Murray](https://sarahmurrayphotography.com/chatham-lighthouse-beach-engagement-session-on-cape-cod-kaylee-tom/) 的攝影作品和引導，重繪為 couple-half-extra.png，在 coupleHalf.ts 設定雙人臉框和三步提示。 | 雙平台 TypeScript、ESLint、513 項 Jest、61 項 Expo 檢查通過，涵蓋四種畫幅、鏡像與雙臉模擬評分。未打包 APK、AAB、IPA，實機待驗。 |
| 2026-12-23 | OVL-004、OVL-007、CMP-007，相關 CMP-014、POS-001、CAM-011、SYS-001 | 雙平台情侶半身再新增背靠背回望、低頭吻手、牽手轉圈、捧臉對望、輕吻額角和一起看戒指，保留原四款，共 10 款。情侶總覽共 57 款，多人 160 款，全庫 521 款。參考 [Jennifer Hoehn](https://www.jenniferhoehnphotography.com/blog/engagement-photoshoot-poses/) 與 [Alyssa Rowe](https://alyssa-rachelle.com/engagement-photo-poses/) 的作品與動作引導，重新繪製透明輪廓。各圖獨立設定取圖邊界及兩人臉框，依雙臉間距限制取景縮放。 | 雙平台 TypeScript、ESLint、509 項 Jest、61 項 Expo 檢查通過。10 款均驗證四種畫幅、鏡像、交換偵測順序、人數與單側偏移。未重新打包 APK、AAB、IPA，雙人實機待驗。 |
| 2026-12-23 | OVL-004、OVL-007、CMP-007，相關 CMP-014、POS-001、CAM-011、SYS-001 | 雙平台「多人 → 情侶半身」新增並肩扶領、靠肩挽臂、額頭輕碰、錯身環抱四款，情侶總覽共 51 款，全部姿勢共 515 款。每款提供三步引導，使用手動快門。智慧構圖依兩張臉與輪廓的相對位置配對，顯示兩者較低分數，非兩張臉時等待。姿勢設計參考 SLR Lounge 的[雙人站位](https://medium.com/slr-lounge/couples-poses-made-easy-515fdab421d0)及[環抱技巧](https://www.slrlounge.com/hugging-poses/)，透明線稿另行生成。 | 雙平台 TypeScript、ESLint、503 項 Jest、61 項 Expo 檢查通過。模擬四種畫幅、鏡像、偵測順序交換、人數不符及單側偏移。未重新打包 APK、AAB、IPA，雙人實機待驗。 |
| 2026-12-23 | OVL-004、CMP-007，相關 OVL-002、OVL-003、CMP-014、CAM-011 | 人像定位改用 11 張素材各自的眼睛高度、臉框與肩頸或腰部裁切點，取代固定頭頂留白。大頭照臉部水平置中，眼線在高度 48%。胸像、人物半身及另外 8 款半身和自拍輪廓的眼線對準上方三分線，臉部中心依構圖左右定位，靠邊時保留臉部安全距離。鏡像、拖曳和旋轉後的評分依實際輪廓換算。 | 雙平台 TypeScript、ESLint、499 項 Jest 與 61 項 Expo 檢查通過。五種畫幅、左右構圖及鏡像採模擬驗證。未重新打包 APK、AAB、IPA，實機待驗。 |
| 2026-12-23 | CAM-011，相關 CMP-007、CMP-013 | 遙控端顯示拍攝端的智慧構圖分數與方向。等待評分時顯示破折號，舊版未提供分數時隱藏分數。依解碼完成的影格切換指示，方向改變確認 80 ms、短暫失去方向確認 220 ms，持續變動最多保留 320 ms。關閉智慧構圖、暫停取景或錄影時隱藏。顯示防抖不參與快門判定。 | 雙平台 TypeScript、ESLint、491 項 Jest 與 61 項 Expo 檢查通過。含雙平台方向穩定模擬及 Android 遙控端解碼、分數、震動和暫停測試。未重新打包 APK、AAB、IPA，雙向實機待驗。 |
| 2026-12-23 | OVL-004、CMP-007，相關 OVL-002、OVL-003、CMP-014、CAM-011 | 大頭照、胸像、人物半身的預設輪廓改以實際取景高度與圖檔可見邊界等比定位，頭頂分別留 13%、16%、14%，下緣延伸至取景區外 1% 並裁切。直式畫面可能裁去兩側肩線。評分、手勢及遠端同步使用同一個實際輪廓框。 | 雙平台 TypeScript、ESLint、489 項 Jest、61 項 Expo 檢查通過。含五種取景尺寸、鏡像及評分模擬。未另打包 APK、AAB、IPA，未實機驗收。 |
| 2026-12-22 | OVL-004、OVL-007，相關 CMP-007、CMP-014、POS-001、SYS-001 | 男、女分類各有 10 款蹲姿，包含自然蹲姿、另新增的男生 7 款與女生 9 款，以及原有的男生 2 款與女生 1 款。新圖依各自臉框定位評分。智慧構圖「查看其他姿勢」將單人和多人分開，150 款多人輪廓按情侶、女女、男男、三人及四人分類。一般姿勢庫保留「全部」、收藏及最近。另開放人物半身、胸像與大頭照直接選取，每平台共 511 個可選項。 | 見同日驗收紀錄。 |
| 2026-12-22 | OVL-004、OVL-007、CMP-007、CAM-013 驗收 | 程式檢查、建置與實機測試 | 雙平台 TypeScript、ESLint、484 項 Jest 與 61 項 Expo 檢查通過。四種畫幅模擬對齊 100 分、水平偏移 10% 得 78 分。Android 55 APK、AAB 及 iOS 79 IPA 已產出，兩機已安裝。舊版測試 Android 未找到姿勢入口，iPhone 取得半身及胸像畫面後中斷，真人評分與曝光效果待驗。 |
| 2026-12-22 | CAM-013，相關 CAM-012、CAM-003、SYS-001 | 本機拍照新增臉部自動曝光。Android 依相機支援範圍調整最多正負三階，iOS 每階 1/3 EV，最多正負 1 EV。 | 見同日驗收紀錄。 |
| 2026-12-22 | OVL-004、CMP-007，相關 OVL-002、OVL-003、CMP-013、CMP-014、CAM-003 | 大頭照、胸像、人物半身外框寬×高分別為取景區的 90%×88%、81%×78%、70%×84%，垂直中心為 50%、50%、53.5%。大頭照水平置中，胸像、半身保留模板左右偏向並留 3.5% 側邊空間。手選與智慧推薦均等比顯示原圖，不受遠景模板縮小。智慧構圖按各張素材標定的臉框投影評分，跟隨拖曳、縮放、鏡像與旋轉。快門門檻維持 80 分。見 [posePlacement.ts](src/utils/posePlacement.ts)。 | [輪廓測試](__tests__/portraitFraming.test.ts)涵蓋四種畫幅、偏移及遠近提示。見同日驗收紀錄。 |
| 2026-12-22 | CMP-007，相關 CMP-013、CMP-014、CAM-003 | 位置 50 分，依人臉中心與目標的正規化距離每 1% 扣 2.2 分。大小 25 分，面積比 r 小於 1 時扣 −18 ln(r)，大於 1 時扣 18(r−1)。留白 25 分，三項各自取整且最低 0 分。未達 80 分先提示安全邊界，再依扣分較多的項目提示移動或調整距離。連續兩次不同取樣都未偵測到臉時清除分數，單次漏偵測最多保留至上次有效取樣後 1.5 秒。智慧快門仍以即時結果判定，門檻維持 80 分。 | 雙平台 TypeScript、ESLint、454 項 Jest、61 項 Expo 檢查通過。相同目標與人臉框的 24 組模擬分數一致。另通過 8 組快門計時模擬。Android 52 APK、AAB 已產出，APK 簽章與 bundletool 結構檢查通過，I2501 已安裝。iOS 77 已封存，直接封裝封存內的 App 為本機測試 IPA，ZIP 完整性通過，Xcode 匯出未完成。iPhone 已確認安裝 1.0.7（77）。I2501 顯示人像，iPhone 首輪分析時失焦，只推薦線條構圖。人物偏左 33 分、偏右 31 分，出框後兩次截圖均清空分數。此輪未選姿勢，未開智慧快門。第二輪 XCTest 未找到「基本置中」選項，指定男生站姿的 80 分觸發仍待實機驗證。 |
| 2026-12-22 | CAM-011、EDT-002、OUT-002，相關 CAM-003、CAM-006、EDT-001、OUT-001 | Android [手動倒數](src/hooks/useShutterDelay.ts) 關／3 秒／10 秒，支援雙向遙控。再按快門取消，舊拍攝端未提供秒數時隱藏選項。雙平台原圖不顯示強度。Android 取消或失敗清理分享副本，成功後延後 10 分鐘清理。 | TypeScript 雙端、447 項 Jest、61 項 Expo 通過，根專案 ESLint 0 錯誤、62 警告。I2501 APK 50 與 iPhone 17 封存版 75 已安裝。雙向遙控設定、拍照及原圖標示通過。Android 取消分享後回編輯器，清理呼叫以模擬確認，未直接清點私有快取。iOS 展開設定時未見逐秒數字。未產出 AAB。 |
| 2026-12-22 | CAM-004，相關 CAM-011 | 雙平台 ZoomStrip 按顯示值去重，0.5× 優先使用獨立超廣角，保留純數值倍率。 | 雙平台 TypeScript、443 項 Jest、61 項 Expo 檢查通過。I2501 APK 49 遙控 iPhone 17 封存版 74，兩輪 0.5× 切回 1× 通過。反向實測 1×、2×，I2501 未提供 0.5×，iPhone 遙控端 0.5× 僅程式驗證。未產 AAB 或上傳。 |
| 2026-12-22 | CMP-007、EDT-001、CAM-011，相關 CAM-001、CMP-014、OVL-004、EDT-003、EDT-011、REL-001～003 | 兩端構圖改 CPU 取樣、橫向編輯分欄、遠端失聯 8 秒退出。 | 兩端 TypeScript、442 項 Jest、61 項 Expo 檢查通過。I2501 APK 48 與 iPhone 17 封存版 73 實測曝光跨方向保留、雙向斷線自動返回。舊閃退本輪未重現。未產 AAB 或上傳。 |
| 2026-12-22 | OVL-004，相關 OVL-001、CMP-014 | 每平台 519 張姿勢 PNG 從 114,255,797 降至 42,817,102 bytes（減少 62.53%）。270 張兩端均由 tintColor 著色的 redOnly 圖改用 8 位元索引 PNG，調色盤統一為 #FF372F，tRNS 依序保留 0～255。221 張無損重壓，28 張關節模板綁定圖維持原檔。尺寸、ID 及路徑不變。 | 兩平台 TypeScript、439 項 Jest、61 項 Expo 檢查均通過。Android Metro 與 iOS Expo 匯出各 519 張，與來源逐一相同。Apple ImageIO 解碼及 Android AAPT2 打包後解碼均比對 157,758,502 像素，著色圖逐點比對透明度，其他圖比對 RGBA。僅含姿勢資源的 AAPT2 測試 APK 從 93,262,674 降至 41,202,826 bytes，非商店下載量。未做實機驗收，未建完整 APK、AAB 或 iOS 封存檔。 |
| 2026-12-22 | OVL-004、OVL-007、CAM-011，相關 CAM-006、CAM-007、EDT-002、SYS-001 | 兩平台可選 491 項，含 6 款男生引導姿勢及 11 款寵物輪廓。保留原 ID，扶欄姿勢列入樓梯場景。本機與遙控切換濾鏡均讀取拍攝手機記住的各款強度（含 0%），並更新拍攝端最近使用紀錄。遙控端拖曳時先更新滑桿與數字，放開後送出最終強度，由拍攝端套用並記住。 | 雙平台 TypeScript、439 項 Jest 與 61 項 Expo 檢查通過。兩端 519 張姿勢 PNG 逐檔相同。未進行雙手機實拍，未建置 APK、AAB 或 iOS 封存檔。 |
| 2026-12-21 | REL-002、REL-003，相關 OVL-004、OVL-007、POS-001、CMP-014、SYS-001 | 68 款配件姿勢正式送審。Android 2.0.9（45）審查中，iOS 撤回 70 改送 1.0.6（71），等待審查。 | 雙平台型別及 497 項測試通過，正式 AAB、iOS 封存檔均確認 68 張配件圖。未建置測試 APK，未實機驗收。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 配件新增 58 款透明紅線姿勢與四語三步教學，保留原 10 款 ID。包包、手錶、眼鏡、耳環各 12 款，帽子、項鍊各 10 款。 | 兩版 TypeScript、436 項 Jest、61 項 Expo 檢查通過，兩平台素材逐一相同。未實機驗收，未建置新版 APK、AAB 或 iOS 安裝檔。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 相機「姿勢」新增「配件」，耳環、帽子、包包、眼鏡各 2 款，項鍊、手錶各 1 款。「查看其他姿勢」可直接選配件種類。提供四語三步教學與透明紅線輪廓，使用手動快門。 | 兩版 TypeScript、436 項 Jest、61 項 Expo 檢查通過，圖檔一致。未實機驗收，未產出新版 APK、AAB 或 iOS 安裝檔，未納入已送審的 Android 44、iOS 70。 |
| 2026-12-21 | REL-001～003，相關 OVL-004、OVL-007、POS-001、CMP-014、SYS-001 | Android 2.0.8（44）正式版已提交 Google Play。iOS 1.0.5（70）已送審，正在等待審查。 | [Android APK 與 AAB](ANDROID_RELEASE.md) 驗簽通過，I2501 已安裝獨立測試版並啟動，核對 SHA-256 一致。[iPhone 17](apps/BFCamExpo/IOS_VALIDATION.md) 已安裝並啟動，實拍待驗。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 相機姿勢與「查看其他姿勢」支援男生用餐、女生用餐、男生背影、女生背影各 10 款。保留 30 款原 ID，新增 10 款透明紅線輪廓與四語手動拍攝教學。 | 兩版 TypeScript 通過，Jest 436 項、Expo 61 項通過，圖檔逐一比對一致。未實機驗收，未產出 APK、AAB 或 iOS 安裝檔。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 「多人」與「查看其他姿勢」提供三人、四人坐姿各 10 款，站姿各 11 款。三人總覽 28 款、四人總覽 27 款，含自拍、跳躍及混合姿態。新增 20 張長邊 960 像素的透明紅線輪廓，附四語三步教學，使用手動快門。 | 兩版 TypeScript、435 項 Jest、61 項 Expo 測試通過，素材一致。雙平台實機待驗，未產出 APK／AAB 或 iOS 安裝包。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 「多人」及「查看其他姿勢」提供女女坐姿 10 款、女女站姿 10 款、男男坐姿 10 款、男男站姿 13 款。女女合照共 22 款，男男合照共 26 款，半身自拍、混合姿態與跳躍僅列在各自總覽。新增 28 張長邊 960 像素的透明紅線輪廓，附四語教學，使用手動快門。 | 雙版 TypeScript、435 項 Jest、61 項 Expo 測試通過，素材逐張相同。實機待驗，未產出 APK／AAB 或 iOS 安裝包。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 「多人」及「查看其他姿勢」可直接選情侶坐姿（11 款）或情侶站姿（35 款）。「情侶」總覽含平躺俯拍，共 47 款。新增階梯對望、背靠背仰望、矮牆靠肩背影與盤腿牽手四款手動快門坐姿。 | 雙版 TypeScript、434 項 Jest、61 項 Expo 測試通過，素材一致。實機待驗，未產出 APK／AAB 或 iOS 安裝包。 |
| 2026-12-21 | OVL-004、OVL-007，相關 POS-001、CMP-014、SYS-001 | 「多人」與「查看其他姿勢」新增女女合照及男男合照各 10 款。餐桌吃飯、背影、三人及四人各增 5 款，累計分別為 15、15、20、15 款。新增輪廓採手動快門並提供四語教學。 | 兩版 TypeScript、433 項 Jest、61 項 Expo 測試通過，素材逐張一致。實機待驗，未產出 APK／AAB 或 iOS 安裝包。 |
| 2026-12-21 | OVL-004，相關 OVL-006／007、POS-001 | 依真人照片的姿態及原姿勢庫線稿，重繪餐桌吃飯、背影、三人及四人合照共 40 張透明紅線 PNG。沿用原選擇 ID、教學及收藏。 | 兩版圖檔逐張一致，19 項 Jest 與 38 項 Expo iOS 測試通過。新版線稿待實機取景驗收，未重建 APK／AAB 或 iOS 安裝包。 |
| 2026-12-21 | OVL-004、OVL-007，相關 OVL-006、POS-001／002、CMP-014、CAM-003、SYS-001 | Android／iOS 各新增餐桌吃飯、背影、三人合照、四人合照各 10 款。三人合照共 15 款。兩版沿用場景篩選、收藏、最近使用、取景輪廓及「查看其他姿勢」入口。40 款均為手動快門參考輪廓，附繁中、英、日、韓三步教學。 | 雙版 TypeScript、433 項 Jest、61 項 Expo 測試通過。Android／iOS JavaScript 打包均驗證包含全部 40 張新素材。直／橫向取景與手動拍攝待雙平台實機驗收。未產出 APK／AAB 或 iOS 安裝包。 |
| 2026-12-18 | EDT-014，相關 EDT-002、CAM-003、CAM-006、CAM-007 | 切換推薦款式即依推薦強度預覽，按 × 還原。只有「套用」會更新拍攝設定及最近使用紀錄。 | 雙平台型別檢查、Jest 428 項與 Expo 61 項通過。實機取景待驗，未產出 APK／AAB。 |
| 2026-12-18 | CMP-013，相關 CMP-008、CAM-003、SYS-001 | 人像構圖未偵測到人臉時，雙平台統一顯示「等待人物入鏡」。iOS 評分框在空影格與提示逾時之間維持同一文案，避免寬度跳動。保留原有評分、姿勢及快門條件。 | [等待提示回歸測試](__tests__/waitingForPerson.test.tsx)。修正後實機待驗，本次未產出 APK／AAB。 |
| 2026-12-18 | CAM-004、CAM-006、CAM-007、EDT-002、EDT-003，相關 CAM-012、EDT-014、OVL-001、SYS-001 | 雙平台依鏡頭範圍統一倍率快捷鍵。底片推薦避開倒數、輪廓調整及空間不足的取景區，光線提示預留推薦列高度。相機與編輯器共用 [filterLibrary.ts](src/store/filterLibrary.ts)，長按收藏、最近 12 款及各款強度保存於本機。調整分頁以金點提示，已調參數顯示正負百分比。 | 雙平台型別檢查、Jest 425 項、Expo 61 項通過。iPhone SE 和 17 模擬器已預覽編輯器。雙平台實機待驗，未產出 APK／AAB。 |
| 2026-12-18 | EDT-002、EDT-014，相關 CAM-006、OUT-001、OUT-002 | 新增白紗、雨巷、紅葉、翡翠、暮紫、舞台、柔銀、沙丘，維持舊索引與單列智慧推薦。 | [101 款渲染驗證](docs/film-filters.md)，新增 8 款待實拍。 |
| 2026-12-18 | EDT-002，相關 CAM-006、EDT-003、EDT-011、EDT-014、OUT-001、OUT-002 | 兩平台 93 款濾鏡的影像縮圖、拍後及輸出使用連續色調曲線及色域壓縮，保持原有款式索引。 | 雙平台程式檢查通過，測試版已安裝並啟動，實拍待驗。見[濾鏡驗證](docs/film-filters.md#2026-12-18-全系列濾鏡調色)。 |
| 2026-12-17 | REL-002、REL-003，相關 CMP-013、CMP-014、EDT-002、EDT-014 | aa430bf 雙平台送審。Android 2.0.7（36）審查中，iOS 1.0.3（62）正式與 TestFlight 外部 test 群組均已送審。 | [Android 建置與送審](ANDROID_RELEASE.md)、[iOS 與 Beta 審查](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-17 | CMP-014、EDT-002、EDT-014，相關 CMP-007、CMP-013、OVL-001～002、CAM-006、OUT-001 | 智慧姿勢以構圖範本固定位置。擴充至 16 款底片，智慧推薦一次顯示一款，點選套用才變更。 | [構圖驗證](docs/smart-pose-p1.md)、[底片驗證](docs/film-filters.md)。雙平台型別、405 項 Jest、61 項 Expo 與 2 項渲染檢查通過，實拍待驗。 |
| 2026-12-17 | CMP-007、CMP-013，相關 CMP-011、CMP-014、POS-002、CAM-003 | 綠框只依構圖到位判定。姿勢比對只補充文字，胸像及大頭照可正常顯示綠框。選擇姿勢期間同步保留分數和方向，快門維持白色，自動快門判定不變。 | [程式檢查與實機安裝](docs/smart-pose-p1.md) |
| 2026-12-17 | CMP-014，相關 CMP-007、CMP-013、POS-002 | 智慧姿勢以穩定分類為基準，短暫漏偵測時保留卡片及面板高度，分數卡短暫保留數字。自動快門判定不變。 | [雙平台驗證及產出](docs/smart-pose-p1.md)。 |
| 2026-12-17 | EDT-002，相關 CAM-001、CAM-003、CAM-006、EDT-003、EDT-011、OUT-001、OUT-002 | 兩版加入底片分類與 8 款配方，保留既有索引，拍後與輸出共用 Skia 底片渲染。 | [程式檢查、模擬器及建置紀錄](docs/film-filters.md)。雙平台實機待驗。 |
| 2026-12-17 | CAM-012，相關 CAM-004、CAM-006、CMP-014、SYS-001 | 雙平台依畫面亮側提示轉臉，更新逆光動作、面光確認和提示避讓。姿勢與快門判斷維持原樣。 | 兩版型別檢查、360 項 Jest、59 項 Expo 檢查通過。Android ARM64 APK 及模擬器元件預覽見[光線測試紀錄](docs/lighting-test-report.md)。實機待驗，未產出 AAB。 |
| 2026-12-17 | CAM-004，相關 CAM-001、CAM-003 | 雙平台啟動預設 1×，iOS 虛擬相機依主鏡頭切換點換算。保留手動超廣角及長焦。 | 雙平台型別檢查、353 項 Jest、59 項 Expo 檢查通過。iOS Release 已建置並安裝至 iPhone 17。雙平台實機取景待驗收，未產出 APK／AAB。 |
| 2026-12-17 | EDT-009，相關 EDT-008、EDT-010 | 單指修容時在照片旁顯示 2 倍放大鏡，使用落筆時的預覽快照，移動時跟隨觸點並避開手指。調整筆刷大小時在照片中央預覽範圍。雙指縮放、放手和手勢取消時收起放大鏡。 | 雙平台 TypeScript、347 項 Jest 及 59 項 Expo 檢查通過。Android ARM64 APK 建置成功，未產出 AAB。iOS 一般及小螢幕模擬器以測試照片與模擬觸點檢查，實機筆觸與效能待驗。 |
| 2026-12-17 | EDT-001、EDT-003、EDT-009，相關 EDT-011、EDT-012、CAM-012、CMP-007、CMP-014 | 調色與修容工具顯示名稱，七項調整提供每次 1 個百分點的減加按鈕，沿用復原紀錄。收合鍵併入操作列，設定可捲動，底部分頁固定。光線提示依分數卡實際高度定位，推薦與倒數期間暫時隱藏。 | 雙平台型別檢查、345 項 Jest 和 59 項 Expo 檢查通過。一般及小螢幕 iOS 模擬器以測試照片檢查調整與修容。Android ARM64 APK 建置成功，未產出 AAB。雙平台實機、相機提示和遠端取景待驗收。 |
| 2026-12-17 | OVL-004，相關 OVL-006／007、POS-001／002、SYS-001 | iOS 與 Android 的男女姿勢圖鑑各新增兩款前鏡頭自拍。男生款為整理衣領與窗邊搭臂，女生款為扶墨鏡與趴姿托腮。四款可在「自拍對鏡」場景中依姿態篩選，手動選取後置中呈現紅線輪廓與四語提示。 | 雙平台 TypeScript、345 項 Jest、59 項 Expo 檢查及兩版匯出的 4 張素材比對通過。實機取景未驗收。APK／AAB 未產出。 |
| 2026-12-17 | OVL-004，相關 OVL-006／007、POS-001／002、SYS-001 | iOS 與 Android 的姿勢圖鑑新增男生 3 款、女生 4 款、情侶 3 款和三人 4 款。依網路姿勢範例重畫透明底紅線素材，提供姿態及場景篩選、取景輪廓與手動對位提示。兩款地面姿勢依回饋改為坐姿單腿斜伸、另一腳踩地，以及趴讀單膝微彎，並同步更新四語提示。 | 雙平台 TypeScript、345 項 Jest、59 項 Expo 檢查及兩版匯出的 14 張素材比對通過。實機取景未驗收。APK／AAB 未產出。 |
| 2026-12-17 | OVL-004，相關 OVL-006／007、POS-001、SYS-001 | iOS 與 Android 新增「三人貼近自拍」，可從「姿勢圖鑑 → 多人 → 三人」及「查看其他姿勢」選擇。中間人物伸手掌鏡，兩側靠近並錯開頭部位置。透明底紅線縮圖與取景共用，新選取時置中，提供三人自拍的手動對位提示。 | 雙平台 TypeScript、344 項 Jest、59 項 Expo 檢查及兩版匯出素材比對通過。實機取景未驗收。APK／AAB 未產出。 |
| 2026-12-17 | OVL-004，相關 OVL-006／007 | 以關節與接觸位置示意圖為基礎，將 13 款姿勢重畫為與圖鑑一致的時裝線稿。重新設計五官、髮流、服裝剪裁、鞋款與道具。兩版以原有姿勢 ID 套用新版透明底細紅線 PNG。 | 雙平台 TypeScript、343 項 Jest 和 59 項 Expo 檢查通過。逐張檢查頭部、姿勢、紅線及透明底，兩版匯出圖檔皆與新版素材相同。實機取景未驗收。APK／AAB 未產出。 |
| 2026-12-17 | OVL-004，相關 OVL-006／007、POS-001、SYS-001 | 依現行輪廓的細紅線風格重繪 9 款男生對鏡拍及 4 款情侶姿勢。兩版以相同素材顯示圖鑑縮圖與取景輪廓，可從「男 → 對鏡拍」或「多人 → 情侶」選取。素材位於兩版的 `src/assets/poses/redrawn`，並以各自的 `src/silhouettes/referencePoses.ts` 登錄。 | 雙平台 TypeScript、343 項 Jest 與 59 項 Expo 檢查通過。已逐張檢查紅線與透明底，並比對兩版匯出的 13 張圖檔。實機取景未驗收。APK／AAB 未產出。 |
| 2026-12-17 | CMP-014、POS-002，相關 CMP-007／008／013、OVL-001～004、CAM-007 | 姿勢步驟加入可收合的即時推薦。用風格、取景、站坐與關節品質篩選至多三款既有輪廓，套用後保留手動輪廓操作。推薦與構圖各自評估，對齊綠邊需要兩者共同到位。 | 程式檢查、素材與待測項目見[智慧姿勢推薦 P1](docs/smart-pose-p1.md)。 |
| 2026-12-17 | CMP-008、CMP-013，相關 CAM-001、CAM-003、CAM-004、CAM-009、CMP-007、CMP-011／012／014、POS-002 | 分析與快門鎖分離，保留單筆工作所有權、逾時降級和 500ms 即時結果有效期。Android 照相與輔助分析要求關閉快門聲，依系統區域限制生效。 | 程式、實機與 ARM64 APK 分開記錄，見[智慧構圖 P0 修復與驗證](docs/smart-composition-p0-validation.md)。 |
| 2026-12-17 | CAM-012，相關 CAM-001、CAM-006、SYS-001、REL-001、REL-003 | 提示拆成問題與動作，新增偏暗、偏亮、臉部曝光及上下陰影，12 種情境各顯示一個做法，移除「換個方法」，良好提示半透明常駐。 | 根專案 TypeScript、310 項 Jest、光線相關 4 檔 ESLint 通過。iOS 同步程式，暫停測試。見[驗收紀錄](docs/lighting-test-report.md)。 |
| 2026-12-16 | CAM-012，相關 CAM-001、003、006、007、009、CMP-003、SYS-001、REL-001、003 | 新增四語預覽光線提示、點選主臉、多人與局部陰影、曝光警告模式及過熱降頻。 | 兩專案 TypeScript、307 項 Jest、59 項 Expo 檢查及雙端 Release 建置通過。Android ARM64 APK 已產出，未產出 AAB。I2501、iPhone 17 已覆蓋安裝並啟動。ESLint 有 6 項既有錯誤，實景校準待驗收。見[測試紀錄](docs/lighting-test-report.md)。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-007 | 手機驗收版採自適應金色邊光。暗景以香檳金點亮，亮景使用深銅金，暖色背景加入深紫描邊；全長亮邊保留深色襯線。偏差增大時光暈集中、加深並加速，人物拉遠時雙側箭頭與光波向內，靠近時向外。對齊時薄荷綠四邊亮起後收柔，保留原有震動與減少動態效果設定。雙平台型別檢查及 347 項測試通過，Android APK 與 iOS 開發簽署版已安裝，實機取景待驗收，未產出新版 AAB。 | 金色版供本機驗收，暫緩送審。 |
| 2026-12-16 | CAM-011，相關 CMP-011、CMP-013 | 遙控取景同步智慧構圖光效與對齊回饋。 | 雙平台型別檢查、289 項 Jest 及 59 項 Expo 檢查通過。Android APK 與 iOS 開發簽署版已安裝，雙機掃碼互控及實際光效、震動待驗收。未產出新版 AAB。 |
| 2026-12-16 | CMP-014、OVL-004，相關 CMP-008 | 智慧構圖的「查看其他姿勢」沿用人物姿勢分類，支援全部、站姿、坐姿、趴姿、情侶與對鏡拍。變更分類時保留原構圖。 | 雙平台型別檢查及 62 項相關測試通過。Android APK 與 iOS 開發簽署版已安裝，手機操作待驗收。未產出 AAB。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-007 | 方向與距離提示沿整條邊保留漸層底光，中央高光隨偏差縮放並在兩端淡出。 | 已檢查拉近、拉遠與對齊的元件預覽，實拍待驗收。 |
| 2026-12-16 | CMP-007、CMP-013，相關 CMP-011 | 人像構圖穩定時以同一狀態觸發綠色邊光與輕震。拉近、拉遠在兩側顯示向外、向內的動態箭頭。 | 雙平台型別檢查、285 項 Jest 與 59 項 Expo 測試通過。實拍待驗收，暫緩送審。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-007 | 偏差越大，方向光帶越窄、越亮，向內延伸越深。接近對齊時放慢、展寬並變薄，線條對齊後顯示薄荷綠邊框與輕震。 | 雙平台型別檢查、284 項 Jest、59 項 Expo 測試和靜態元件預覽通過。動態取景與震動待驗收。暫緩送審。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-007、REL-001～003 | 智慧構圖無框箭頭搭配貼邊漸層，光帶隨偏差縮放，按取樣亮度調色。上下使用雙箭頭，支援減少動態效果。 | 兩版型別檢查、284 項 Jest、59 項 Expo 測試與深淺背景元件預覽通過。Android 2.0.5（34）、iOS 1.0.2（53）供手機驗收，暫緩送審。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-007、CMP-014 | 智慧構圖方向箭頭改用無圓框的線條圖示，對應側顯示琥珀色漸層光。等待辨識時顯示淡金四角，線條對齊時維持綠色四角。 | 兩版型別檢查、284 項 Jest、59 項 Expo 測試及深淺背景元件預覽通過。Android APK 與 iPhone 開發簽署版已安裝。實拍顯示待確認，未產出 AAB。 |
| 2026-12-16 | CMP-007，相關 CAM-006 | Android 直向構圖分數放在實測頂列下方；橫向按安全區定位。Expo 版已依實測頂列定位。 | TypeScript、15 項相關測試通過。 |
| 2026-12-16 | CMP-011、CMP-013，相關 CMP-004、CMP-008、CMP-014 | 雙平台同步線條候選排序、環境與單人輪廓搭配、短暫顯示取景線條，以及套用模板後的四邊提示。第一版對齊支援水平三分、引導線、置中、對稱與框架。 | 程式檢查通過，含雙平台方向與鏡像回歸。實機及畫面截圖尚未驗收。未產出 APK／AAB。 |
| 2026-12-16 | CMP-007、CMP-013，相關 CMP-008、CMP-014、SYS-001 | 智慧構圖依臉部外框最靠近的邊緣提示移動方向，兩個對邊都不足時提示拉遠。角落邊距差 1% 內保留仍需修正的邊，水平與垂直偏差相差 2% 內優先沿用仍有效的方向。只影響提示，沿用原有評分和快門門檻。 | 兩專案 TypeScript 通過，Jest 282 項、Expo 59 項通過。未實機驗收，未產出 APK／AAB。 |
| 2026-12-16 | CMP-014，相關 CAM-004 | 智慧構圖取景提示使用與倍率列共用的間距，避免文字被倍率遮住。根目錄的姿勢教學提示也預留相同空間。兩專案 TypeScript 及 7 項相關測試通過，未實機驗收，未產出 APK／AAB。 |
| 2026-12-16 | CMP-002，相關 CMP-008、CMP-009 | 清除智慧構圖會隱藏構圖線。手動選取任一模板（含目前模板）時重新顯示構圖線，與 Expo 既有流程一致。 | 兩專案 TypeScript、相機工具列與智慧構圖測試通過。未實機驗收，未產出 APK／AAB。 |
| 2026-12-16 | CAM-006、OVL-001、EDT-001／013，相關 CAM-004／008／011、OVL-003、EDT-003／010、PRO-001、OUT-001／002、SYS-001 | 直向拍照頂列統一 Pro、快門設定與輪廓入口，倍率移到取景區底端，依可用鏡頭呈現。輪廓選單靠左捲動。編輯頁統一返回、Pro、分享、儲存、分割比較與調整提示。 | 兩專案型別檢查、Jest 280 項、Expo 57 項通過。Android 獨立測試 APK 使用既有原生殼與新介面，實機確認正常取景與輪廓。示範人像測試涵蓋 Android 實機、iPhone 17 與 SE 模擬器的三個畫面，Android 另驗分割比較。iOS 模擬鏡頭能力，停用 ML Kit。未驗 iPhone 實機、橫向、付款及匯出。未產出正式 APK／AAB。 |
| 2026-12-16 | CAM-006、OVL-001、EDT-001，相關 CAM-008、OVL-003、EDT-003 | iOS、Android 相機工具與輪廓操作常駐名稱，選取高亮，旋轉及重設短暫高亮。編輯分頁及裁切工具顯示名稱，照片參數非零時顯示金點，輔助閱讀提供百分比。 | 兩專案 TypeScript 通過，根目錄 Jest 277 項、Expo 57 項通過。橫直向、小螢幕及多語系排版待實機驗收，未產出 APK／AAB。 |
| 2026-12-16 | CAM-001，相關 CAM-010、SYS-001 | iOS、Android 權限頁以金色主按鈕請求授權或開啟設定，相簿可用時另列次按鈕。支援安全區、捲動與四語提示。 | 兩專案型別檢查通過，根目錄權限、相機恢復及多語系 29 項測試通過。未實機驗收，未產出 APK／AAB。 |
| 2026-12-15 | SYS-002，相關 REL-003 | iPhone 啟動畫面換成 BFCam 金色圖示，系統顯示名稱對齊 Android。 | iOS prebuild 與 plist 檢查通過，待新建置實機驗收。 |
| 2026-12-15 | CAM-011 | 雙平台防止快速連點重複開啟配對確認，並防止重複確認啟動多個工作階段。 | 雙平台 TypeScript、Android 275 項及 iOS 57 項測試通過。 |
| 2026-12-15 | SYS-001，相關 CAM-001、CAM-011、EDT-004、OUT-001 | 同步 27 組新增操作與狀態的英文、日文、韓文。 | 多語系測試與字典生成結果比對通過，實機換行待走查。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-001、CAM-010 | Android 權限畫面對齊 iPhone，處理請求時避免重複開啟系統視窗。 | 權限回呼的重複點按和失敗重試模擬、Android TypeScript 與既有測試通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CMP-003、CAM-001 | iPhone 智慧構圖切換時維持取樣鎖，前一份分析結束後再啟動新取樣。Android 既有分析鎖已核對。 | iOS TypeScript、既有回歸和延遲取樣模擬通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-004、EDT-001 | Android 轉正及透視面板以可捲動區域限制高度，與 iPhone 短橫向配置一致。 | Android TypeScript 與既有回歸通過，實際畫面見 [雙平台優化清單](OPTIMIZATION.md) 的待驗收項目。 |
| 2026-12-15 | EDT-004，相關 EDT-009、OUT-001 | Android 補齊水平與垂直透視調整，套用於預覽、修容點位與照片輸出。 | Android TypeScript、275 項 Jest 及雙軸座標比對通過，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-004，相關 EDT-009、OUT-001 | Android 加入 ±15° 細微轉正，同步預覽、觸控位置及照片輸出。 | 雙平台 TypeScript、Android 274 項與 iOS 57 項測試通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-004，相關 EDT-009、EDT-011、OUT-001 | Android 補上自由裁切拖曳、雙指縮放與原圖範圍換算。 | Android TypeScript、273 項 Jest 與偏心裁切座標回歸通過。透視、細微轉正差異及實機待驗收見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-004、EDT-011 | iPhone 自由裁切支援途中加入第二指縮放，只為實際變更的一次手勢新增歷史。Android 入口差異已記錄。 | 手勢模擬、iOS TypeScript 與既有回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011、CAM-001 | 雙平台拍攝端僅在近期有授權取景請求時擷取影格，空閒時維持配對及狀態更新。 | Android Release Kotlin、iOS Swift 語法、雙平台 TypeScript 及回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011，相關 CAM-001 | 拍攝端連續影格沿用同一份相機狀態的序列化結果，操作狀態仍按變化更新。 | 雙平台 TypeScript 與 Android 拍攝端回歸通過，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-001、CAM-010，相關 EDT-001 | Android 相機權限畫面對齊 iPhone，未授權相機時仍可從系統相簿匯入並編輯照片。 | Android TypeScript 與既有回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-004、CAM-011 | 雙平台遠端切換前後鏡頭時清除舊對焦框、取消待送與待重試的舊變焦。 | 雙平台 TypeScript 與 Android 翻轉鏡頭回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-003，相關 EDT-002、EDT-011 | 雙平台色彩滑桿在寬度變更時取消舊拖曳預覽，避免提交錯誤數值。 | 雙平台 TypeScript 與滑桿寬度變更回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-002、EDT-003、EDT-011 | iPhone 色彩與濾鏡強度滑桿對齊 Android，拖曳只預覽，完成且數值變動才新增歷史。 | iOS TypeScript、既有回歸與兩平台滑桿一致性檢查通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-011，相關 EDT-009 | Android 與 iPhone 對齊編輯歷史，保留最近 30 筆可復原狀態。 | 兩套歷史函式的 36 筆序列回歸及 Android TypeScript 通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011、CAM-004 | iPhone 遙控端的預測取景與實際倍率不同時，忽略可能對到錯誤位置的點按。 | 五種點按情境、iOS TypeScript 與既有測試通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011、CAM-004 | Android 對齊 iPhone 的遠端雙指對焦防誤觸，雙平台忽略無效對焦座標。 | 雙平台 TypeScript 與 Android 遠端對焦回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-009 | iPhone 進背景共用手動停錄的重送流程，Android 錄影啟動期間已保留停錄請求。 | iOS TypeScript、既有回歸與原生延遲啟動模擬通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-009，相關 OUT-001 | Android 10 以上以 MediaStore 正式發布作為錄影儲存成功的依據，失敗可重試同一段錄影。iPhone Photos 寫入步驟已核對。 | Android TypeScript、Jest 與 Release Kotlin 通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-001、EDT-002 | 同步底部編輯分頁的輔助語意和濾鏡強度圖示觸控尺寸，iPhone 原圖比較列可隨文字高度增長。 | 雙平台 TypeScript 與既有回歸通過，裝置輔助操作待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-004，相關 EDT-001 | iPhone 裁切比例切換對齊 Android，保留縮放與偏移，重選已使用比例不產生復原紀錄。 | 雙平台選項回呼比對、iOS TypeScript 及既有回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011，相關 CAM-001 | Android 掃碼與遠端取景取樣直接輸出一次 JPEG，與 iPhone 原生取樣的編碼次數一致。 | Android TypeScript、270 項 Jest 與 Base64 對照通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-002、CAM-006 | 兩平台濾鏡工具列關閉或更換取樣來源時釋放舊縮圖。 | 雙平台 TypeScript 與 Android 縮圖回歸通過，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-003、EDT-011、OUT-001 | Android 離開拍後編輯時清理暫存拍攝工作檔。兩平台輸出期間阻擋放棄編輯的刪檔。 | 雙平台 TypeScript 與既有回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-003、CAM-011 | 取景短暫逾時時仍可嘗試優先關閉拍攝端自動快門，取消結果依拍攝端確認回報。 | Android 倒數逾時回歸與雙平台 TypeScript 通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-001、EDT-002 | iPhone 固定濾鏡取景重用 Core Image 參數，Android 的濾鏡 Paint 既有重用流程已核對。 | Swift 語法與 Core Image 係數比對通過，實機量測待執行。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-010，相關 PRO-001 | iPhone 相簿分頁以照片識別合併，排除同頁與跨頁重複項目。雙平台計次識別差異已檢視。 | iOS TypeScript、57 項既有測試與三種分頁模擬通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CMP-003、POS-002 | Android 構圖及姿勢分析結束後清理暫存取樣 JPEG，與 iPhone 對應流程一致。 | Android TypeScript 與既有測試通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-001、OUT-001，相關 PRO-001 | iPhone 草稿復原保存既有照片識別，寫入草稿索引失敗時清理新副本並保留原資料。 | iOS TypeScript 與既有測試通過。平台差異及待驗收見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | OUT-001，相關 EDT-012 | Android 輸出小尺寸照片時在 Skia 先縮圖，再交給編碼流程。iOS 既有目標尺寸渲染已核對。 | Android TypeScript、269 項 Jest 通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-009、OUT-001 | 雙平台分批變形輸出時立即釋放暫用建構器，任一批建立失敗會清理已建立的渲染物件。 | 故障注入、雙平台 TypeScript 與既有回歸通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-009，相關 EDT-010、OUT-001 | Android 局部變形對齊 iPhone 分批方式，預覽、觸控位置和輸出均使用超過單批上限的筆畫。 | Android TypeScript、268 項 Jest 通過。跨批次實機預覽及照片輸出待驗收，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-009、EDT-010 | iPhone 與 Android 對齊第二指落下即取消未完成的修容操作。雙平台局部變形的筆數差異已記錄。 | 雙平台 TypeScript 與既有測試通過，實機手勢待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011，相關 CAM-003、CAM-004 | 連線關閉或配對失效時，兩平台清除取消等待並忽略舊操作回覆和變焦重試，包含掃回同組 QR 的情況。 | 雙平台 TypeScript 與 Android 重連回歸通過，實機待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-002，相關 CAM-006 | 雙平台濾鏡列寬度變更時取消舊停靠事件，依新尺寸定位目前的濾鏡。 | 雙平台 TypeScript、Android 濾鏡列回歸及 iOS 既有測試通過。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-003、EDT-002，相關 OUT-001 | Android 對齊 iPhone，快門開始時固定該張照片的濾鏡及強度，進入編輯時沿用。 | Android TypeScript 與既有回歸通過，雙機驗收見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-007，相關 EDT-002 | 兩平台合併短時間內連續變動的偏好設定，離開相機或進入背景時送出最後一筆。 | 雙平台 TypeScript 與測試通過，實機回復及幀率待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CMP-003、CMP-007、POS-002，相關 OVL-004 | 更新現行輪廓的姿勢匹配回歸，補齊雙平台大景小人與無定位置中案例。 | iOS 完整回歸 57 項通過，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | OUT-001，相關 PRO-001 | Android 10 以上以 MediaStore 發布完成作為照片儲存成功的依據；Android 9 以下同步拍攝與匯入照片的寫入權限流程。 | Android TypeScript、265 項 Jest、Release Kotlin 編譯通過。實機驗收見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | OUT-001，相關 PRO-001 | iPhone 照片已建立但無法加入 BFCam 相簿時，以已儲存結束並照常計次，避免重試新增相同照片。已核對 Android 相簿路徑於建立媒體項目時設定。 | 五種 iOS 模擬儲存結果、TypeScript 與既有回歸通過，見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | OUT-001，相關 OUT-002、CAM-010 | Android 相簿寫入結束後清理本次輸出的暫存 JPEG，與 iOS 完成儲存後的暫存清理一致。 | 見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | OUT-001，相關 PRO-001 | iOS 輸出失敗完成清理後才提供重試，照片已儲存但計次失敗時只顯示一則結果。Android 對應流程已核對。 | iOS TypeScript 與既有測試通過，實機故障重試待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | EDT-009、EDT-010，相關 EDT-001 | iPhone 編輯器離開原圖模式後立即使用預覽，忽略過期的原圖載入。Android 單來源流程已核對。 | 雙平台 TypeScript 與既有回歸通過，實機操作待驗收。見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011，相關 CAM-006 | 雙平台將遠端取景與工具列狀態分開更新，影格解碼時省去重複的工具列序列化。 | Android 取景回歸及雙平台 TypeScript 通過。實機驗收見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | CAM-011 | iOS、Android 關閉掃描時立即停止該輪輪詢，忽略仍在處理的 QR 結果。 | 程式檢查見 [雙平台優化清單](OPTIMIZATION.md)。 |
| 2026-12-15 | REL-003、EDT-002，相關 EDT-001／003／004／009、CAM-001／003／008／011 | iOS 1.0.1（44）包含濾鏡效能、編輯工具排列及遠端拍攝更新。 | 正式封存及簽章通過；App Store Connect 已接收並顯示等待審查，核准後自動發佈。實機安裝待驗。 |
| 2026-12-14 | EDT-002、CAM-001，相關 CAM-008、OUT-001 | Android 濾鏡列滑動停靠後才套用選中的濾鏡。iPhone 即時濾鏡的 Metal 預覽限制繪製尺寸和未完成工作量，編輯器按可視範圍建立濾鏡縮圖。 | 驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | REL-002、REL-003，相關 CAM-003／009／011、EDT-001～004／009、OUT-001、PRO-001 | Android 正式版升為 2.0.3（30），完成 AAB 驗證並上傳正式版草稿。iOS 既有 iOS 1.0 送審維持原狀。 | Android 已按 100% 全面推出提交，Google 正進行快速檢查；App Store Connect 顯示 iOS 1.0 等待審查。見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md)。 |
| 2026-12-14 | EDT-001，相關 EDT-002～004、EDT-009、SYS-001 | 兩平台編輯工具列按可用寬度均分圖示。放不下時維持最少 44 點的觸控寬度並允許水平捲動；濾鏡縮圖和底部分頁使用剩餘寬度。 | 驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-001、EDT-009，相關 EDT-002～008、EDT-010、SYS-001 | 兩平台統一照片編輯器的圖示與文字顯示。修容工具列使用單列圖示，點選才顯示操作名稱；底部分頁只在展開時標示作用中分頁，保留語音輔助名稱。 | 驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-004，相關 EDT-001、SYS-001 | iPhone 裁切的比例、旋轉與翻轉採用 Android 圖示。 | 驗證見 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-003，相關 EDT-001、SYS-001 | iPhone 照片調整同步 Android 的七個參數圖示、順序與選取樣式，保留語音輔助名稱和目前參數滑桿。 | 驗證見 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | CAM-011，相關 SYS-001 | Android 同步掃描視窗內的安全區提供者，左上角關閉鈕與標題在掃描視窗的安全區內。 | 驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md)。 |
| 2026-12-14 | CAM-011，相關 SYS-001 | iPhone 掃描視窗以自己的全螢幕安全區配置左上關閉及標題，修正截圖中重疊系統狀態列的問題。 | iOS 驗證見 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | CAM-011，相關 CAM-006、SYS-001 | QR 掃描框按取景區實際尺寸縮放，掃描與配對視窗使用四側安全區。配對操作固定在底部，說明及 QR 可捲動；短橫向畫面將說明和 QR 並排。 | 程式與版本驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-001～004、EDT-010 | 整理濾鏡、調整、裁切與拉長分頁。濾鏡強度可收合；色彩項目與裁切比例可單列滑動；iOS 將裁切各項工具分組；拉長加入幅度重設。 | 程式與版本驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-001、EDT-009，相關 EDT-005～008、EDT-010 | iPhone、Android 修容改為單列橫向滑動，進入修容就能選工具。筆刷、人臉與美顏進階選項集中至修容設定；照片預覽縮小留白。 | 程式與版本驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | EDT-001、OUT-001、CAM-009，相關 CAM-007、OUT-002、PRO-001 | 對齊照片編輯常用操作的位置、Android 的照片輸出品質／長邊選項及錄影解析度與偏好。 | 程式與版本驗證見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md) 和 [IOS_VALIDATION.md](apps/BFCamExpo/IOS_VALIDATION.md)。 |
| 2026-12-14 | PRO-001、CAM-009、OUT-001，相關 CAM-010／011、EDT-001、OUT-002、PRO-002 | 所有免費體驗照片首次成功儲存或分享扣一張。重新匯入沿用照片識別。影片儲存失敗可重試或捨棄，iOS 照片進相簿後的草稿清理錯誤不改變儲存結果。遙控倒數顯示取消圖示，調整編輯工具與 Pro 額度說明。 | 程式檢查：兩版 TypeScript、46 組共 262 項 Jest 測試通過。實機：新版皆已安裝啟動，輸出、重試與遙控操作待驗。產物：Android QA APK 2.0.2（29）及 iOS 開發簽署建置 33。 |
| 2026-12-14 | CAM-011、CAM-003，相關 CAM-006 | Android 進入拍照前同步退場倒數，避免事後誤回報已取消。取景 JPEG 改由獨立執行緒回傳；雙平台自動倒數期間按快門會關閉自動快門並取消拍照。 | Android 回環確認 JPEG 傳輸停滯時仍可收到取消指令。雙機倒數尾段待實測。 |
| 2026-12-14 | CAM-011、CAM-003，相關 CAM-006 | 遠端關閉自動快門由拍攝端優先處理，略過一般指令與影格取樣。遙控端以當次操作識別碼等候拍攝端確認，只有實際停止倒數才顯示「已取消」。 | 雙機倒數尾段與弱網實測待驗收。 |
| 2026-12-14 | CAM-011、CAM-003，相關 CAM-006、CMP-007、OVL-002 | iPhone 與 Android 遙控畫面加入自動快門開關並同步拍攝端倒數。只收到拍攝端狀態時也能更新，並可關閉自動快門取消倒數。 | 雙平台 TypeScript、262 項 Jest 通過。雙機構圖觸發待實測。 |
| 2026-12-11 | REL-002、REL-003、CAM-011，相關 CAM-001、CAM-006、CAM-009、EDT-001 | iOS 正式版 1.0 改用建置 29，Android 正式版 2.0.2（29）。含維持配對、錄影快門修正與點按開始錄影。 | iOS 封存與簽章通過，5 個項目等待審查。Android 正式 AAB 結構與簽章通過，全面推出已提交並進行快速檢查。正式封裝未安裝實機。 |
| 2026-12-11 | CAM-011，相關 CAM-006、CAM-009 | Android 與 iPhone 的遠端快門旁提供獨立錄影按鈕，點按開始，按紅色停止鍵結束。 | 雙平台 TypeScript、262 項 Jest 與 Release 建置通過。I2501 和 iPhone 17（建置 28）已覆蓋安裝並開啟。新版雙機操作待驗。 |
| 2026-12-11 | CAM-009、CAM-011，相關 CAM-006 | Android 本機錄影快門改用圓環，Android／iPhone 遙控錄影的紅色停止方塊固定大小並置中。 | 程式檢查：雙平台 TypeScript、262 項 Jest 通過。裝置：Android 已安裝並開啟，iPhone 建置 27 已安裝並啟動。I2501 遙控 iPhone 17 實測通過：長按後顯示置中紅色圓角方塊，點按停止後恢復白色圓形快門。影片檔未開啟核對。APK 已簽章並安裝。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-009、EDT-001 | 雙端配對跨直橫轉換、編輯及錄影保留，暫無取景時重試。支援遠端開始和停止錄影。 | 程式檢查：雙平台 TypeScript、262 項 Jest 通過。實機安裝：Android I2501 與 iPhone 17 已更新並開啟，雙機功能待驗。APK／AAB：ARM64 APK 已驗證簽章並安裝，未產出 AAB。 |
| 2026-12-11 | REL-002、REL-003，相關 CAM-011、CAM-001、CAM-004、OVL-002 | iOS 1.0（25）及 Android 2.0.1（28）提交正式版審查，繁中商店使用新名稱並補上遙控拍攝介紹。 | Apple 等待審查，Google Play 已提交並進行快速檢查。正式版尚未實機驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-001、OVL-002 | 雙平台遙控端可點取景送出對焦位置。拍攝端沿用本機的點按對焦，調整輪廓時保留輪廓手勢。 | 雙平台 TypeScript、261 項 Jest 與 iPhone 座標及多指排除檢查通過。雙機鏡頭對焦待實測。 |
| 2026-12-11 | CAM-011、CAM-004，相關 CAM-001、OVL-002 | Android 當遙控端時，雙指移動即送倍率，合併排隊中的更新並補送最後倍率。倍率請求與取景分開排程。 | Android TypeScript、261 項 Jest 與手勢送出、合併、重試及斷線檢查通過。 |
| 2026-12-11 | CAM-011、CAM-004，相關 CAM-001、OVL-002 | iPhone 雙指縮小時可短暫使用同鏡頭近期的較廣影格，並在手勢中更頻繁地讀取 Android 取景。 | Expo TypeScript 與影格選擇、過期及切回即時取景檢查通過。雙機跟手感待實測。 |
| 2026-12-11 | CAM-011、CAM-004，相關 CAM-001、OVL-002 | Android 用取樣時的倍率標記每張遠端 JPEG。iPhone 雙指放大時先裁切目前影格，收到新影格後以該影格的倍率校正，輪廓與構圖線維持在原取景框。 | 雙平台 TypeScript、261 項 Jest 與未送出倍率前的取景補償檢查通過。雙機跟手感待實測。 |
| 2026-12-11 | CAM-011、CAM-004，相關 CAM-001 | Android 收到已配對的倍率指令立即送給相機，獨立於取景影格與快門佇列。新 Android 拍攝端接受 iPhone 約 40 毫秒的倍率送出節奏，取景移至約 60 毫秒的排程。 | 雙平台 TypeScript、iPhone 送出合併及 Android 指令回環通過。雙機體感延遲待實測。 |
| 2026-12-11 | CAM-011、CAM-004，相關 OVL-002 | iPhone 雙指移動中便定期同步拍攝端倍率，合併尚未傳送的更新並於放開時補送最後值。 | Expo TypeScript 與送出時機、合併、重試及斷線檢查通過。Android 雙機即時畫面待驗收。 |
| 2026-12-11 | CAM-011、CAM-004，相關 OVL-002 | iPhone 遙控取景改用原生雙指手勢，放開後送出拍攝端倍率；短暫忙碌時重試。 | Expo TypeScript 通過。iPhone 遙控 Android 雙機手勢待實測。 |
| 2026-12-11 | CAM-011、CAM-004，相關 CAM-005 | 遙控端提供拍攝手機支援的長倍率、雙指變焦及有獨立長焦時的鏡頭切換。配對改用 BFCam 專用 QR code，移除瀏覽器頁面和複製配對網址。 | 雙平台 TypeScript、261 項 Jest 與 App 請求／瀏覽器阻擋回環測試通過。實機長焦切換待驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-006 | Android 直拍兩個遠端圖示依 iPhone 排序，左側掃碼連線、右側開啟遠端拍攝。 | TypeScript 與 261 項 Jest 通過，Android 測試 APK 已安裝。 |
| 2026-12-11 | CAM-011、CMP-003，相關 CMP-008、CMP-014 | 遙控端在原相機畫面顯示拍攝端的智慧構圖分析、構圖及姿勢選擇。可選用建議、關閉、重試與返回；沒有新取景影格時仍同步表單狀態。舊推薦的選擇不套用到新清單。 | 雙平台 TypeScript、261 項 Jest、Swift 回環測試通過。實機待驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-003～006、CMP-002、OVL-002 | 掃碼成功關閉掃描視窗，在同一個相機畫面替換取景來源與既有工具列的指令目的地。連線狀態與影格分開更新；中斷後恢復本機取景與操作。 | 雙平台 TypeScript、260 項 Jest 通過，含工具列在掃碼、配對、斷線期間維持同一實例的回歸測試。 |
| 2026-12-11 | CAM-011，相關 CAM-003～006、CMP-002、OVL-001～004 | App 內連上拍攝端後使用同平台既有 CameraControls 工具列，取景上直接調整輪廓。支援情境、濾鏡、構圖、姿勢、輪廓設定、鏡頭、倍率及快門；相簿與需拍攝端介入的功能保留在拍攝手機。 | 雙平台 TypeScript、260 項 Jest 與命令回環驗證通過，雙機使用待驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-003／004／005、CMP-002、OVL-001／002／004 | 雙平台 App 內遙控端加入構圖分類與模板、參考輪廓拖曳／雙指縮放、前後與超廣角鏡頭、倍率及快門。保留上張取景，鏡頭切換時沿用配對。 | 雙平台 TypeScript、260 項 Jest 與 Swift 授權／命令回環通過。iPhone 建置 14 與 Android 測試 APK 已安裝啟動，雙機實拍待驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CMP-002、OVL-004 | iPhone 與 Android 的 App 內遠端取景在新影格解碼完成時才替換畫面，取景暫缺時保留上一張並暫停遙控。構圖線與輪廓使用目前顯示的影格資訊。 | 雙平台 TypeScript 與遠端取景回歸通過。雙機畫面待實測。 |
| 2026-12-11 | CAM-011，相關 CAM-001 | Android 遙控端掃碼取消預覽影格淡入。在下一張影格解碼完成前保留已顯示的影格，解碼失敗時保留原畫面。 | TypeScript 與 257 項 Jest 通過，含預覽替換回歸測試。Android 測試 APK 已安裝，雙機掃碼畫面待實測。 |
| 2026-12-11 | CAM-011，相關 CAM-006、OVL-001 | Android 直拍將遠端拍攝與掃碼圖示移到「調整輪廓」旁。拍攝端的停止選項位於配對對話框。 | Android TypeScript 與 256 項 Jest 通過。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-003、CMP-002、OVL-003／004 | 原生 Android 與 Expo iPhone 版加入 App 內掃碼遙控端。接收取景、構圖線及參考姿勢輪廓，可送出快門、構圖切換、輪廓顯示及反轉指令。 | 雙機掃描、輪廓定位與拍照待實機驗收。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-003、CMP-002 | 雙平台遙控頁在取景上同步構圖直線、方框及曲線，隨拍攝端開關與反轉更新。取景請求間隔縮短，iPhone 配對時提高原生影格取樣頻率。 | 程式檢查：雙平台 TypeScript、256 項 Jest、瀏覽器構圖繪圖模擬及 iOS 回環傳輸通過。雙機幀率待實測。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-003、CAM-006、EDT-001 | Expo iPhone 版加入拍攝端。以 QR code 配對，瀏覽器播放預覽影格，遠端命令沿用手動快門與倒數。 | 驗證見 iOS 驗收紀錄。 |
| 2026-12-11 | CAM-011，相關 CAM-001、CAM-003、CAM-006、EDT-001 | Android 新增區網取景分享及瀏覽器快門，沿用原生相機拍照流程。 | 程式檢查：TypeScript、遠端拍攝元件 ESLint、256 項 Jest、Android Debug Kotlin 編譯通過。實機驗收：待兩機同網及個人熱點測試。APK／AAB：ARM64 並存測試 APK 已驗證簽章與內嵌程式，未產出 AAB，見 ANDROID_RELEASE.md。 |
| 2026-12-10 | OVL-001／004、CMP-008，相關 CMP-007、CAM-003／006 | Android 選換姿勢或重設智慧構圖時保持輪廓鎖定，手動點調整才展開工具。已開啟自動快門時使用換姿勢後的新影格。 | 程式與裝置驗收見 Android 紀錄。 |
| 2026-12-10 | CAM-006／008，相關 CMP-001／002／008、OVL-004、EDT-002 | 雙平台相機面板統一標題與收合入口，同步開啟、切換、收合、濾鏡分類及推薦步驟的短轉場，遵循減少動態效果。 | 程式及裝置驗收見各平台紀錄。 |
| 2026-12-10 | CAM-006／008，相關 OVL-004、EDT-002 | Android 工具面板與按鈕文字使用局部淡入淡出，取景區版面在轉場期間維持穩定。 | 面板切換及收合已通過實機操作，偶發破圖待目視驗收。 |
| 2026-12-10 | CAM-006／008，相關 CAM-001 | Android 直拍箭頭展開時，情境、構圖、姿勢和顯示依可用寬度均分一列，工具列維持在取景畫面上方。 | 驗收見 Android 紀錄。 |
| 2026-12-10 | CAM-006／008，相關 CMP-002、OVL-004、EDT-002 | Android 直拍的展開工具列固定在箭頭下方，所選工具的內容在下方獨立捲動，保留可見的捲軸。 | 驗收見 Android 紀錄。 |
| 2026-12-10 | CAM-008，相關 CAM-006 | Android 直拍箭頭按鈕展開時，圓角高亮底色依箭頭及「工具」標籤的寬度調整，收合時回到純圖示寬度。 | 驗收見 Android 紀錄。 |
| 2026-12-10 | OVL-004、CAM-006，相關 CMP-001 | 姿勢圖鑑優先顯示主分類和姿勢卡，姿態及場景收進可展開的篩選列，收合時保留目前篩選摘要。 | 雙平台型別及程式測試，實機畫面待驗收。 |
| 2026-12-10 | OVL-004、CAM-006 | Android 姿勢圖鑑提供「收藏」和「最近」。長按卡片切換收藏，點選後列入最近 12 款，兩份清單均儲存在裝置上。 | 程式檢查與實機驗收分開記錄。 |
| 2026-12-10 | OVL-004、CAM-006 | 雙平台姿勢圖鑑統一分類與卡片外觀，放大縮圖、允許兩行名稱、標示選取並加入可單獨點按的收藏星號。 | 雙平台型別檢查及程式測試，實機和發布另行驗收。 |
| 2026-12-10 | OVL-004、CAM-006，相關 CMP-001 | 姿勢圖鑑依主分類、適用姿態、適用場景逐層切換單列選項。左側返回箭頭回到上一層，縮圖全程可直接點選。 | 雙平台型別檢查與 256 項測試通過，實機待驗收。 |
| 2026-12-10 | OVL-001／003、CAM-006，相關 CMP-007 | 直拍輪廓調整的手勢提示放入工具底部。iPhone 調整時評分卡靠左，避開工具。 | 雙平台型別檢查與 256 項測試通過。 |
| 2026-12-10 | CMP-001、CAM-006，相關 CMP-002／008、OVL-004、EDT-002 | 雙平台情境面板顯示場景姿勢入口及快速預設卡。進入場景可看姿勢縮圖並返回總覽，已套用項目有高亮。 | 程式與裝置驗收見各平台紀錄。 |
| 2026-12-10 | CAM-009，相關 CAM-003／006 | 停止錄影後不論儲存結果皆返回拍照並短暫提示，錄影期間隱藏模式切換。 | 程式和實機驗收見各平台紀錄。 |
| 2026-12-10 | SYS-003、CMP-002、CAM-006，相關 CAM-003／008、OVL-003 | 更新相機導覽與顯示選項。構圖反轉用圖示、切換狀態與原方向／已反轉標示。 | 程式與裝置驗收見各平台紀錄。 |
| 2026-12-10 | CAM-006／008，相關 CAM-003、CMP-008、OVL-001／003 | 雙平台相機主要工具預設顯示圖示。選取時高亮並展開中文，關閉後收起。輪廓單次操作短暫顯示名稱，自動快門與調整輪廓保留文字。 | 程式、建置與實機驗收見各平台紀錄。 |
| 2026-12-10 | CAM-003／006／009、OVL-001／003，相關 CAM-008、CMP-007／008、OVL-002 | Android 同步直拍長按錄影、頂部自動快門及雙方向輪廓工具。跟隨縮放移入調整工具，精簡「顯示」並更新按鈕。 | 雙版 TypeScript、253 項 Jest 及 Android 測試 APK 簽章通過。 |
| 2026-12-10 | EDT-002，相關 CAM-001／006 | Android 濾鏡面板使用相機預覽影格產生取景縮圖。 | Android TypeScript 與 250 項 Jest 通過。 |
| 2026-12-10 | CAM-006、EDT-002，相關 CAM-001／003 | 直拍取景依工具區實際高度避開底部控制。Android 濾鏡直接套用至 CameraX 的取景紋理。 | 程式檢查及裝置驗收見雙平台紀錄。 |
| 2026-12-10 | OVL-001／003，相關 OVL-002、CAM-006／008 | 兩版橫拍有姿勢輪廓時在上方顯示「調整輪廓」，自動快門顯示時兩者並排。調整工具暫時取代側邊工具列，完成後恢復。 | 雙版 TypeScript 與 250 項 Jest 通過。 |
| 2026-12-10 | CAM-006、EDT-002，相關 CAM-003、CAM-008 | 橫拍 iOS 自動快門開關置於上方安全區，Android 濾鏡強度滑桿固定在清單下方。 | 雙版 TypeScript 與 250 項 Jest 通過。 |
| 2026-12-10 | CMP-007／008，相關 CMP-002、CAM-006 | 兩版橫拍評分卡獨立於中央面板，恢復構圖線原開關。選定有姿勢建議的構圖後直接挑姿勢，移除「只用構圖線」選項。 | 雙版 TypeScript 與 250 項 Jest 通過。 |
| 2026-12-10 | CAM-006／008，相關 CAM-001／003、CMP-002／008 | 兩版橫拍翻轉鏡頭在快門下方，自動快門在畫面上方，構圖線常駐；側邊工具開啟面板。 | 雙版 TypeScript 與 250 項 Jest 通過。 |
| 2026-12-10 | CMP-008、OVL-004，相關 CAM-006／008 | Android 橫拍智慧構圖分開顯示構圖及姿勢，空景可預放姿勢。修正推薦表單高度。 | Android TypeScript 與 250 項 Jest 通過。I2501 驗證可選構圖、開姿勢清單及以構圖線返回取景。 |
| 2026-12-10 | CAM-006／008，相關 CAM-001、CMP-008、EDT-002、OVL-004 | Android 同步橫拍側邊工具、快門上方閃光、底部倍率與大型中央面板。 | Android TypeScript 與 249 項 Jest 通過。ARM64 並存 APK 已安裝至 I2501，驗證直拍、左右橫向控制位置和濾鏡收合。 |
| 2026-12-10 | CAM-006，相關 CAM-001／008 | iOS 橫拍閃光燈固定於快門上方，隨手機方向切換側邊。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-006，相關 CAM-008、CMP-008 | 放大 iOS 橫拍中央工具與推薦面板，兩側控制及底部倍率保留操作空間。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-006／008，相關 CAM-001、CMP-008、EDT-002、OVL-004 | iOS 橫拍工具集中於手機頂部側，倍率獨立固定於畫面底部中央。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-001／006，相關 CMP-002／003／008、OVL-004 | iOS 橫拍專用介面預設收合，快門在充電孔側，智慧構圖及構圖在手機頂部側；直拍沿用原介面。 | iOS TypeScript 與 249 項 Jest 通過。橫拍目視待驗收。 |
| 2026-12-10 | CMP-008、OVL-004，相關 CMP-003、CAM-003 | iOS 智慧構圖支援無人入鏡時預放姿勢輪廓，並可選擇只用構圖線。 | iOS TypeScript 與 249 項 Jest 通過。實機取景待驗收。 |
| 2026-12-10 | CMP-008，相關 CMP-003、CAM-001 | iOS 恢復 10:32 Android 測試 APK 完成時對應的功能，撤回後加的人像備選跳轉規則。 | iOS TypeScript 與 249 項 Jest 通過。 |
| 2026-12-10 | CMP-008，相關 CMP-003、OVL-004 | iOS 選定含人物的框架等人像備選後直接進入姿勢清單。 | iOS TypeScript 與 250 項 Jest 通過。相機實拍待驗收。 |
| 2026-12-10 | CAM-001／006，相關 CMP-002／003、OVL-001 | 依 10:57 使用中的 iOS 版本重建，恢復直向取景和原工具列，保留左右構圖推薦及單一視線留白。 | iOS TypeScript 與 249 項 Jest 通過。 |
| 2026-12-10 | OVL-001／002／004，相關 CAM-006 | iOS 橫拍沿用直拍的姿勢輪廓顯示與鎖定設定，移除額外姿勢按鈕，中央面板保留輪廓入口。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | OVL-001／002／004，相關 CAM-006、CMP-003 | iOS 橫拍常駐姿勢入口，沿用原輪廓顯示與調整；手動選姿勢會重新顯示輪廓並保留既有構圖。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-006、CMP-003，相關 CMP-002、OVL-001 | iOS 橫拍智慧構圖常駐在快門對側，中央工具收起後保留已開啟的姿勢輪廓。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-006，相關 CMP-003、EDT-002、OVL-001 | iOS 橫拍縮小中央面板，固定常用工具列，子面板獨立捲動，推薦卡採緊湊版面。 | iOS TypeScript 與 249 項 Jest 通過。實機版面待驗收。 |
| 2026-12-10 | CAM-006，相關 CAM-001／008、CMP-002／003、OVL-001 | iOS 橫拍預設收合工具，點取景顯示固定尺寸的中央調整面板，快門獨立固定在 iPhone 充電孔所在側邊。 | iOS TypeScript 與 249 項 Jest 通過。 |
| 2026-12-10 | CAM-001、CMP-002／003，相關 CAM-006、OUT-001 | iOS 開放左右橫向取景，分析影像使用介面方向及取景框比例，套用構圖後維持方向。 | 程式檢查：iOS TypeScript 與 249 項 Jest 通過。橫向實拍待驗收。 |
| 2026-12-10 | CMP-003，相關 CMP-002、CMP-010 | iOS 與 Android 同步左右站位和線條方向。套用後維持方向，視線留白只保留一個依站位推薦的備選。 | 程式檢查：雙版 TypeScript 與 249 項 Jest 通過。Android 實機待驗收，APK／AAB 未產出。 |
| 2026-12-10 | CMP-003，相關 CMP-002、CMP-010 | iOS 依主體側別推薦方向、套用後固定，視線留白提供兩側備選。 | 程式檢查：iOS TypeScript 與 247 項 Jest 通過。已安裝到 iPhone 17，使用者實拍確認左右推薦與套用後方向固定。 |
| 2026-12-10 | CMP-002／003、OVL-003，相關 CAM-006、CMP-010、OVL-001／002 | 兩版依主體左右位置反轉適用構圖。構圖面板加入左右反轉構圖，輪廓調整加入獨立的左右反轉姿勢。 | 程式檢查：雙版 TypeScript 與 246 項 Jest 通過。實機：iPhone 17 鏡像驗證構圖與姿勢反轉、輪廓重設。即時取景與 Android 實機尚待驗收。APK／AAB：未產出。 |
| 2026-12-10 | CMP-003／004／005／010／011，相關 CMP-002／006／009／014 | 同步兩版 24 個構圖模板及推薦條件。保留場景候選，讀取手機重力與骨架，加入低對比留白與條件式倒影備選。 | 程式檢查：雙版 TypeScript、244 項 Jest（含兩版推薦條件對照）通過。實機：尚未進行。APK／AAB：未產出。 |
| 2026-12-09 | CMP-006、REL-002／003，相關 CAM-006／007、SYS-002 | 將新版餐盤構圖納入 iOS 首發建置 9 與 Android 正式版 2.0.1（26）。iOS 同時套用金色 B 圖示。 | 程式檢查：兩版 TypeScript、242 項 Jest 通過。iOS：封存、簽署、上傳及重新送審完成。Android：Release AAB 已簽署並完成結構驗證，Google Play 正式版顯示審查中，未產 APK。正式建置未另行安裝驗收。 |
| 2026-12-09 | CMP-006，相關 CAM-006、CAM-007 | 選擇 3 盤 2 杯時，「推薦」改用主餐居中，並可手動選擇「斜向錯落」。更改成其他盤杯數量時，斜向錯落會回到推薦。 | 程式檢查：兩版 TypeScript、26 項美食構圖與多語系測試通過。iPhone 17：Release 建置、簽署、安裝與啟動成功。透過鏡像確認兩種構圖的縮圖與取景輪廓。iPhone 鏡像限制取用相機，實景拍攝待驗收。APK／AAB：未產出。 |
| 2026-12-09 | CMP-006，相關 CAM-006 | 原生版與 Expo 版調整餐盤構圖。單盤放大並置中。「推薦」的一盤一杯將主餐放在左前方，杯子放在右後方。 | 程式檢查：兩版 TypeScript、7 項美食構圖測試通過。實機驗收：尚未進行。APK／AAB：未產出。 |
| 2026-12-08 | EDT-009，相關 EDT-006、EDT-010 | iPhone 100% 戴眼鏡照手動磨皮筆畫跨過下鏡框。 | 鏡像 JPEG 取樣每通道平均差：被畫過的下鏡框區 2.78/255，眼部 1.79/255，框外對照區 1.58/255。鏡像有壓縮，皮膚筆畫測區亦有游標疊圖，未採計其數值。同一筆畫重現後，iPhone 兩份原尺寸 JPEG 都為 4284×5712。全圖逐像素比對有 54,053 個像素變化，集中於筆刷周圍 536×265 的外接矩形，其餘 24,416,155 像素完全一致。測試筆刷已還原。 |
| 2026-12-08 | EDT-009，相關 EDT-010、OUT-001 | Android 修復筆預覽與另存採用 iOS 預設羽化曲線和相同中心強度。 | Android TypeScript、11 項手動修容 Jest 通過，含跨平台強度比對。Mac CanvasKit 用兩平台匯出程式處理相同正側臉取樣點和 70% 修復強度，2848×4288 PNG 的 SHA-256 一致；21,045 個像素變化都在筆刷範圍，範圍外像素完全一致。Android 2.0.1（24）封閉測試 APK 建置與 v2 簽章驗證通過，已在模擬器安裝及冷啟動。另在獨立建置目錄產出同版 ARM64 Release APK，與手機原簽章相同，已在實機原地更新為正式付款與試用設定。Android 手機實機：以未定位的正側臉選取 100%，完成取樣及單點修復。畫布比對區 1,482,000 像素中有 18,194 個差異，全部集中在 160×160 外接矩形；其餘 1,463,806 像素 RGB 一致。另存 JPEG 確認為 2848×4288，與來源同尺寸。同一實機、同版另存未修與修復 JPEG，均為 2848×4288。全圖逐像素比對有 18,694 個 RGB 像素變動，集中於 178×175 的外接矩形，其餘 12,193,530 個像素一致。含此變更的 Android 2.0.1（24）Release AAB 已重新建置，Bundletool 結構、版本碼與 AAB 簽章檢查通過。內嵌 JavaScript bundle 的 SHA-256 與實機驗收使用的 Release APK 一致，上傳憑證與前一份 AAB 一致。依使用者確認提交 Google Play 正式區，版本碼 24、現有所有指定國家或地區、100% 推出。發布總覽顯示審查中的變更，正在執行快速檢查。 |
| 2026-12-08 | EDT-009，相關 EDT-010、OUT-001 | 以未定位正側臉在 Android 測試修復筆和局部橡皮擦。 | 封閉測試 APK 的 100% 模擬器畫布比對 800,000 像素，單點修復改動 19,374 像素，集中在 160×160 的區域；局部擦除後比對區與未修畫面一致。擦除後 JPEG 保持 2848×4288，與同一來源直接另存的 JPEG 逐位元組一致。這次修復／擦除驗收使用取樣圈修正前的 APK。 |
| 2026-12-08 | EDT-009，相關 EDT-010、OUT-001 | 修復筆取樣點在兩平台維持固定螢幕尺寸，iOS 高倍率檢視收起取樣放大窗。 | 雙平台 TypeScript、15 項相關 Jest 通過。iPhone 原測試版實機操作修復及橡皮擦，三份 JPEG 均為 4284×5712。單點修復有 40,676 像素在局部範圍改變，擦除後全圖 24,470,208 個像素與未修輸出一致。新取樣圈已在 iPhone 實機 100% 檢視確認。Android 封閉測試 APK 通過建置及簽章，模擬器用同一取樣點確認 1× 和 100% 的取樣圈分別為 37×37 和 36×36 螢幕像素。未建置 AAB。 |
| 2026-12-08 | OUT-001，相關 EDT-005、EDT-006、EDT-010、EDT-012 | 從 iPhone 實機取出同張戴眼鏡照的中性、一鍵美顏與約 +1% 拉長 JPEG 暫存進行本機比對。 | 三份均為 4284×5712。美顏：背景 1,200,000 像素完全一致，鏡框與髮際抽樣一致，兩處臉頰平均色彩通道差 2.26／5.10（滿刻度 255），垂直細節對比約 98.7%／99.6%。拉長：對齊整列位移後，框外四區平均色彩通道差 0.56～0.93，垂直細節對比約 99.3%～100.4%。以先前的美顏副本作為這輪共同輸入；這些數據涵蓋本次額外套用的效果。Mac 暫存檔已清除。 |
| 2026-12-08 | OUT-001，相關 EDT-005、EDT-010、EDT-012 | 核對 iPhone 戴眼鏡照的一鍵美顏與小幅拉長另存。 | iPhone 實機的美顏 JPEG 在「照片」顯示 4284×5712。拉長測試在 BFCam 輸入工作副本確認 4284×5712，畫面顯示 +1% 後另存，App 顯示已儲存，「照片」顯示另一份 JPEG 同為 4284×5712。此項只核對實機流程和尺寸，未逐像素比對匯出畫質。 |
| 2026-12-08 | EDT-010，相關 EDT-005、EDT-004、OUT-001 | iOS 分割比較依可見畫布定位分界，調整圖層與原圖共用縮放和幾何轉換，讓放大或旋轉後的滑桿位置仍對應畫布。 | iPhone 原測試版完成戴眼鏡照的 100% 一鍵美顏與另存操作。實機發現放大時分界偏移。修正版 TypeScript、18 項相關 Jest、iPhone 簽章及安裝通過；同張照片在 100% 檢視中確認分界置中，移動滑桿後分界仍在可見畫布內並跟隨滑桿。側臉保護 Release 裝置版再以同一張戴眼鏡測試照複驗，100% 選取時比較線由畫布中央移至左側，鏡框與鼻樑在分界處維持對齊。iPhone 鏡像 JPEG 擷取的 100% 預覽量測：眼睛、鼻橋平均每色彩通道差 0.67／0.91（滿刻度 255），垂直細節對比 100.7%／100.5%；下鏡框 37 欄最強垂直邊緣保留約 97.3% 對比。臉頰抽樣亮度增加約 5.9/255，垂直細節對比約 94.1%。鏡像 JPEG 有壓縮，數字用於畫面抽樣，未視為原始匯出像素。 |
| 2026-12-08 | EDT-009，相關 EDT-006、EDT-010、OUT-001 | 用 Android 封閉測試 APK 驗證未定位正側臉仍可手動磨皮。 | 以當前兩平台匯出程式重跑同一正側臉的 Mac 參考測試，2848×4288 的參考 PNG 雜湊相同。3,517 個變動像素集中於筆刷周圍，其他 12,208,707 個像素及眼睛中心取樣一致。Android 模擬器在 100% 檢視確認筆刷區有 14,846 像素改變，筆刷外抽查 216,000 像素 RGB 一致。另存 JPEG 維持 2848×4288。 |
| 2026-12-08 | EDT-005、EDT-010，相關 EDT-006、OUT-001、REL-001 | 用 Android 封閉測試 APK 驗證一鍵美顏的 100% 檢視和原尺寸另存。 | Android 模擬器戴眼鏡及斜側臉另存分別為 3332×4996 及 1588×2116。兩張畫面的抽樣背景 RGB 一致，另存 JPEG 與原圖的抽樣背景每通道平均差 0.23～0.63／255；斜側照按住比較及放開後各比對 784,000 個畫布像素，分別與原預覽、美顏預覽一致。Mac 以兩平台目前的匯出程式處理同一戴眼鏡照及自然一鍵美顏，3332×4996 參考 PNG 的 SHA-256 相同。與中性輸出相比，116,786 個變動像素集中在 528×417 的外接矩形，另外 16,529,886 個像素一致。Android 2.0.1（24）實機以同一戴眼鏡照確認五官定位並在 100% 預覽開啟一鍵美顏。未修及美顏 JPEG 均為 3332×4996。95,015 個變動像素集中在人臉周圍 530×450 的外接矩形，其餘 16,551,657 個像素 RGB 一致。 兩處眼與鏡片矩形取樣的水平相鄰亮度差 RMS 為未修版的 100.0%／100.7%，平均亮度絕對差 0.19／0.38（0–255）；單側眉毛取樣 RGB 一致，唇部取樣平均亮度絕對差 0.09。 以同 iPhone 的四像素水平取樣方式量測，兩處人臉區的局部色差 RMS 降 12.2% 與 10.6%，第三區增 0.8%；對應亮度細節對比為未修版的 101.2%、106.7%、101.2%。另以 Mac 驗證兩平台黑眼圈筆參考 PNG 逐位元組相同，右眼輪廓內 1,489 個像素一致；黑眼圈筆在同照眼下的 84×61 取樣平均提亮 4.98（0–255），保留 94.9% 區域亮度對比。 |
| 2026-12-08 | EDT-009，相關 EDT-006、EDT-010、OUT-001 | 在未定位的正側臉驗證手動磨皮筆刷與框外畫質。 | iOS 匯出程式的 Mac CanvasKit 參考測試輸出 2848×4288。筆刷有變化，筆刷外 12,199,170 像素逐一與中性輸出比對，RGB 一致。此項未在 iPhone 實機執行。 |
| 2026-12-08 | EDT-012，相關 EDT-010、OUT-001、REL-001 | 雙平台拉長預覽讓 Skia 濾鏡層使用實體像素座標，照片及工具仍沿用原有版面座標。 | Android 及 iOS TypeScript、5 項拉長測試和本機裝置版建置通過，兩台實機已更新。Android 戴眼鏡圖滑桿 8%，兩個框外區域的垂直亮度差 RMS 保留約 100%／99.8%，前版約 49.6%／63.1%。100% 預覽按住原圖，框外區域對齊後平均 RGB 通道差約 0.01／255，放開前後比對區像素相同。縮圖仍有少量像素差異。前一實機版另存為 3332×4996，框外兩處平均 RGB 通道差低於 1／255。iPhone 鏡像已連通，App 相簿尚無可存取照片。此次預覽修正未重建 AAB。 |
| 2026-12-08 | EDT-012，相關 EDT-010、OUT-001、REL-001 | 安裝雙平台整列位移預覽測試版，檢查滑桿 8% 的實機表現。 | 42 組 236 項 Jest 通過，Android ARM64 APK 已驗證簽章、更新實機，iOS 1.0.0（5）本機版已安裝並啟動。Android 戴眼鏡照另存維持 3332×4996。實機縮圖框外兩個 60,000 像素區域以整像素位移對齊後仍有差異，尚未通過畫質驗收。iPhone 鏡像連線逾時。此次預覽變更新版 AAB 未建置。 |
| 2026-12-08 | EDT-012，相關 EDT-010、OUT-001 | 雙平台拉長預覽按實體螢幕像素整列平移框外內容，輔助線與修容觸點跟隨同一個預覽映射。 | 雙平台 TypeScript 及 5 項拉長測試通過。Mac CanvasKit 在滑桿 8% 時，戴眼鏡、斜側臉和細線素材的框外各 288,000 個 RGB 像素均與對齊原圖一致。此預覽修正尚未打包或做實機驗收。 |
| 2026-12-08 | PRO-005，相關 PRO-001、REL-002、REL-003 | Android 2.0.1（24）加入正式額度服務預設網址，涵蓋打包環境未另外設定網址的情況。 | 確認實機安裝版 22 與正式 AAB 23 均缺少正式 Worker 網址。以獨立 QA 識別碼及原測試碼在正式服務兌換成功，後端兩項測試通過。正式 AAB 24 已產出，版本碼、結構、DEX 網址及 888 個項目的上傳憑證簽章均通過檢查。Android 2.0.1（24）側載 Release 實機顯示不限張數，仍能載入月訂閱 59、年訂閱 390、永久買斷 990 及恢復購買，符合伺服器不限張數的畫面分支。側載 APK 點月訂閱時，Google Play 顯示這一版未提供結帳功能，未進入付款確認、未完成交易。Google Play 正式區提交、商店安裝後的結帳與一般帳號額度仍待驗收。 |
| 2026-12-08 | EDT-012，相關 OUT-001、EDT-010 | 以兩平台現有著色器重新驗證低強度拉長。 | Mac CanvasKit：滑桿強度 8%，細線和戴眼鏡照片框外 RGB 像素一致；框內垂直相鄰像素亮度差 RMS 相較線性取樣約高 2.4% 及 3.3%。 補測 640×4288 原高度直條，滑桿 1%，框外按整列位移對齊後 RGB 完全一致，細線／照片的框內垂直細節對比相較線性取樣分別高 2.3%／4.5%，兩平台數值相同。實機 100% 預覽與另存待驗收。 |
| 2026-12-07 | REL-002、REL-003，相關 EDT-004、EDT-005、EDT-006、EDT-012 | Android 2.0.1 升為版本碼 23，送交 Google Play 正式版全面推出。 | AAB 已產出並通過版本、套件結構及簽章檢查。Play 發布總覽顯示審查中。實機已確認透過 Google Play 安裝版本碼 23。該套件缺少額度服務網址，BFCam 自訂測試碼入口不會出現；結帳仍待驗收。 |
| 2026-12-07 | EDT-009，相關 EDT-005、EDT-006 | 修顏面板說明定位不完整或分析失敗時仍可操作手動磨皮，定位完整時顯示五官保護提示。 | 雙平台 TypeScript、26 項修容相關 Jest 及裝置版建置通過。Android 實機已安裝，90° 側臉未定位時顯示可手動磨皮，工具可選。iPhone 新提示版已安裝，實機待驗。 |
| 2026-12-07 | EDT-009，相關 EDT-006、EDT-010 | 合併上下唇輪廓並擴大手動磨皮避讓範圍。 | Android 實機：斜側戴眼鏡照以 100% 檢視跨唇緣刷到臉頰，配準後 9,092 個嘴唇像素完全一致，分析區內 8,611 個嘴唇外像素有變化。此處驗證預覽，iPhone 實機與新版 JPEG 嘴唇驗收待完成。 |
| 2026-12-07 | EDT-005、EDT-006，相關 EDT-008、OUT-001 | 一鍵美顏的磨皮、膚色提亮及粉嫩在同一張膚色遮罩中向內羽化，預覽及匯出共用羽化寬度與內縮輪廓。 | 雙平台 TypeScript 與建置通過。Mac iOS 匯出參考：合成色塊從保護區向膚色中央漸進，輪廓外與眼部保護區無像素變化。戴眼鏡人像套用旋轉、翻轉及裁切後，修飾像素正確對齊。Android 模擬器以確認為另一張斜側臉的測試圖完成 100% 預覽與 1588×2116 JPEG 另存。另以同張 3332×4996 戴眼鏡人像比較上一版與羽化版 JPEG，臉頰外側的修飾亮度跳變 RMS 下降約 65%，鏡框側取樣下降約 79%，臉頰中央保留約 90% 平均提亮，遠處 10,000 個背景像素一致。手機待驗。 |
| 2026-12-07 | EDT-005、EDT-006，相關 EDT-010、OUT-001 | 最新版 Android 與 iPhone 已安裝並啟動。Android 實機用戴眼鏡照做同照 100% 一鍵美顏及長按比較。 | Android 實機長按回到原預覽，放開回到修容預覽，受測畫面逐像素一致。戴眼鏡照 JPEG 維持 3332×4996，對照中性輸出的 20,000 個背景像素一致。曾標成斜側臉的第二次預覽實為戴眼鏡照另存副本，該次紀錄不列入側臉驗收。iPhone 實照待使用者提供前後檔。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-008、OUT-001 | 在 Android 模擬器 3332×4996 一鍵美顏 JPEG 抽查髮際、眉毛、睫毛、唇線與鏡框邊緣。 | 與同照中性 JPEG 相比，髮際、眉毛、睫毛及唇線取樣共 30,209 像素一致。鏡腳與鼻橋的深色線芯取樣 205 點，有 29 點出現像素差，平均每點最大 RGB 差均低於 1／255，兩區邊緣亮度對比均未降低。手機實機待驗。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-008、OUT-001 | 雙平台減少一鍵磨皮的亮度平均及中間調提升，保留膚色修正、淡紋與瑕疵淡化。 | Mac iOS 參考匯出（原尺寸 PNG、Vision 輪廓）：戴眼鏡及斜側人像的臉頰細節亮度對比由 94.0%／86.5% 提升至 98.0%／91.4%，局部紅色色差仍下降約 44%／9%，兩照共 64,456 個受測眼、眉、唇輪廓像素完全一致。Android 模擬器兩照 100% 一鍵美顏預覽均有局部改變，斜側照 40,000 個背景像素在預覽一致，眼鏡照 20,000 個背景像素在 JPEG 與中性輸出一致。JPEG 分別維持 3332×4996 與 1588×2116。Android APK、iOS 裝置版、雙平台 TypeScript 與 235 項測試通過；手機實機待驗。 |
| 2026-12-07 | EDT-004、EDT-009，相關 EDT-005、EDT-006、EDT-008、OUT-001 | 在 iOS 匯出程式疊加 90° 旋轉、水平翻轉與 1:1 裁切，核對六種筆刷、修復筆、一鍵美顏與四種局部變形。 | Mac CanvasKit 參考匯出（PNG，戴眼鏡人像、Vision 參考輪廓與指定內唇）。各 640×640 輸出對齊同一次修圖的未轉換版本後，像素完全相同；四種變形的變動範圍落在各自操作區。此輪未做實機驗收。 |
| 2026-12-07 | EDT-004、EDT-009，相關 EDT-010、OUT-001 | Android 預覽與 iOS 預覽及匯出改為旋轉後沿畫面水平翻轉；同步調整縮放定位、筆刷、推拉與裁切位置。 | 雙版 TypeScript、23 項測試、Android APK 和 iOS 裝置版建置通過。Android 模擬器同次編輯套用 90°、水平翻轉、1:1 和筆刷，100% 預覽與 3332×3332 JPEG 對齊到同一臉頰。Mac iOS 參考輸出的 640×640 PNG 與預期幾何逐像素一致。實機待驗。 |
| 2026-12-07 | EDT-004，相關 OUT-001 | Android 最新 APK 以已含局部筆刷效果的 JPEG 檢查 90° 旋轉、水平翻轉與 1:1 裁切的組合。 | 本機模擬器輸出 3332×3332，四個對齊取樣區共 48,400 像素，平均每色彩通道差約 0.20／255。未在此案例疊加新的修容筆刷。實機未執行。 |
| 2026-12-07 | EDT-012，相關 EDT-004、OUT-001 | 雙平台框選拉長在框內採限制過衝的垂直三次插值，框外沿用整列位移。 | Mac CanvasKit 與前版線性插值相比，框內細線及人像的垂直相鄰像素亮度差 RMS 約提高 3% 與 4%，框外逐像素一致。Android 模擬器預覽與 JPEG 另存成功，維持 3332×4996。雙平台建置、TypeScript 與 13 項相關測試通過。Android 2.0.1（22）與 iPhone 1.0.0（4）已安裝此修正版；新版實機照片待驗。 |
| 2026-12-07 | EDT-012，相關 EDT-004、OUT-001 | 雙版拉長在輸出尺寸依整列像素移動框外部分，避免分數像素重取樣降低框外清晰度。預覽使用同一映射規則。 | 雙版 TypeScript、4 項映射測試及單列高反差素材通過。Mac 3332×4996 戴眼鏡人像渲染，JPEG 編碼前的兩個框外取樣區共 96,000 像素完全相同，舊映射有 23,487 像素差異。Android 模擬器上下緣拖曳與高幅度另存成功，JPEG 為 3332×4996。Android APK、iOS 裝置版已建置；實機待驗。 |
| 2026-12-07 | EDT-012，相關 EDT-004、OUT-001 | 框外保持原比例，拉長幅度上限 16%，上下邊緣合計最多裁去原圖高度的 6%。 | 程式檢查：映射 Jest、雙平台 TypeScript 及 CanvasKit 渲染通過。Android 實機：+16% 預覽，另存 4000×6000。產出：Android APK、iOS 裝置版建置成功。iPhone 實機待驗。 |
| 2026-12-07 | EDT-002，相關 EDT-010、OUT-001 | 檢查雙平台 78 個濾鏡的色彩矩陣與 Android 本機模擬器的濾鏡強度、原圖比較及另存。 | 兩版 0%、50%、100% 矩陣一致，0% 為原圖矩陣。Android 自然、暖色、冷色、黑白預覽均有作用；暖色 0% 及長按比較均與原預覽的 527,000 個取樣像素一致，放開恢復 50% 效果；JPEG 3332×4996。兩台手機未操作。 |
| 2026-12-07 | EDT-003，相關 EDT-010、OUT-001 | Android 模擬器逐項驗證曝光、對比、飽和、色溫、高光、陰影與褪色。 | 七項預覽均有像素變化，復原後各有 686,800 個取樣像素與原預覽一致。曝光長按比較時取樣區與原預覽一致，放開恢復效果，另存 JPEG 維持 3332×4996。此輪僅做本機驗證。 |
| 2026-12-07 | EDT-009，相關 EDT-010、OUT-001 | Android 修復筆本機驗證，先取樣皮膚，再點按另一處。 | 模擬器 100% 預覽的 27,273 個變動像素都在點按位置約 94 像素內，取樣點周圍及遠端抽查 78,100 像素皆與取樣時一致。復原與重做逐像素還原各自畫面，JPEG 3332×4996。實機未操作。 |
| 2026-12-07 | EDT-009，相關 EDT-010、OUT-001 | Android 在既有推拉之後使用反向取樣座標定位手動畫筆、取樣點與橡皮擦，游標保留在畫面實際觸點。 | Android TypeScript、15 項推拉及筆刷測試、APK 建置通過。Android 模擬器同次編輯先推拉再局部提亮，100% 預覽復原及重做逐像素一致，JPEG 另存 3332×4996。實機待驗。 |
| 2026-12-07 | EDT-009，相關 EDT-010、OUT-001 | Android 修顏加入局部橡皮擦，沿拖曳路徑擦除手動筆刷、修復筆或推拉，將復原與重做移入修顏面板。 | 程式檢查：Android TypeScript、28 項筆刷、歷史與翻譯測試通過。本機模擬器：擦除一筆後，另一筆的 10,000 像素取樣區完全相同；復原與重做在最終面板預設高度的同一 100% 預覽區逐像素重現，JPEG 另存維持 3332×4996。Android APK 建置成功；實機與 AAB 未執行。 |
| 2026-12-07 | EDT-009，相關 EDT-010、OUT-001 | 比較同一張斜側戴眼鏡照片的無筆刷及跨唇磨皮 JPEG。 | Android 實機兩份另存皆為 3332×4996，9,092 個唇部像素一致，分析區有 8,880 個唇外像素變化。 Mac 上以 CanvasKit 執行 iOS 匯出流程，參考影像皆為 3332×4996，9,092 個唇部像素一致、2,300 個唇外像素變化。此測試使用參考輪廓和 PNG 編碼，iPhone 實際輪廓與 JPEG 待驗。 |
| 2026-12-07 | EDT-012，相關 EDT-004、EDT-010、EDT-011、OUT-001 | 拍後編輯加入局部拉長，可拖曳上下緣及調整幅度。 | 程式檢查：雙平台 TypeScript、3 項映射 Jest 和 CanvasKit 同尺寸渲染通過。實機：Android 確認拖曳上下緣、+24% 預覽、按住比較原圖，另存 4000 × 6000 JPEG。產出：Android APK 與 iOS 裝置版建置成功，iPhone 實機待驗。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-009、OUT-001 | 磨皮預覽與輸出改由著色器直接取樣照片，避免預覽低解析度圖層在 100% 時抹淡皮膚紋理。 | 雙版 TypeScript、19 項 Jest、雙平台建置及 Mac 的 iOS 參考存檔通過。Android 實機同一張 90° 側臉、同區域的 100% 筆刷亮度紋理保留率由約 58% 提升至 95%，8 像素鄰域色差降低約 14%，另存為 2848×4288。iPhone 待安裝及實機驗收。 |
| 2026-12-07 | EDT-009，相關 EDT-005、EDT-006、OUT-001 | 依使用者調整，未定位人臉或五官輪廓不全時可手動磨皮，仍使用已辨識五官的保護遮罩，並加寬唇緣保護。 | 11 項 Jest、雙平台建置及 Android APK 簽章驗證通過。Android 已更新，90° 側臉未定位時可落筆，100% 預覽局部像素有變化，另存保留 2848×4288。iOS 的 Mac 參考存檔也通過相同尺寸的手動磨皮檢查；iPhone 待更新與實機驗收。 |
| 2026-12-07 | EDT-009，相關 EDT-006、OUT-001 | 比較同一張斜側戴眼鏡照片的一鍵版及加筆刷版，確認筆刷變化範圍。 | Android 實機 JPEG 及 Mac 的 iOS 參考輸出均為 3332×4996，人工框選的臉部區域外沒有像素差異。兩版的眼睛與眉毛測量區均無差異；Android 嘴唇參考區有 251 像素差異，最大色彩通道差 3/255，尚未確認來源。iPhone 實機仍待驗收。 |
| 2026-12-07 | EDT-009，相關 EDT-005、EDT-006 | 未定位人臉時停用手動磨皮，預覽與另存都略過磨皮筆畫。 | 雙平台 TypeScript、11 項 Jest 與建置通過。Android 已安裝，90° 側臉樣本未定位時一鍵美顏與磨皮停用，修復筆可用。Mac 的 iOS 參考存檔確認未定位時舊磨皮筆畫不改變像素；iPhone 修正版尚未安裝。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-009 | Android 與 iOS 修容加入頭部偏轉檢查，避免把正側臉的推測五官點當成安全皮膚遮罩。 | 兩版 TypeScript 與 6 項相關 Jest 通過。Mac Vision 在公開 90° 側臉仍回傳雙眼輪廓，新規則拒絕使用該遮罩。Android APK 建置並驗證簽章，iPhone 開發簽章版建置通過。實機待驗收。 |
| 2026-12-07 | OUT-001，相關 EDT-005、EDT-008、EDT-009 | 在 Mac 以 CanvasKit 參考環境執行 iOS 存檔程式，驗證公開戴眼鏡人像的未修容、一鍵修容及手動磨皮版本。 | 三版輸出皆為 3332×4996；1:1 臉部裁片可辨認鏡框、髮際與眼下陰影，且確認手動筆刷改變局部像素。參考環境使用 PNG 編碼；iPhone JPEG 存檔、相簿與預覽待實機驗收。 |
| 2026-12-07 | EDT-010，相關 EDT-005、EDT-009 | iOS 切換至原尺寸影像時保留目前的臉部定位與選取；解碼失敗時回到適合畫面的倍率。 | Expo TypeScript 通過；實機畫質對照待驗收。 |
| 2026-12-07 | EDT-010，相關 EDT-005、EDT-009 | Android 修顏面板的 100% 旁加入原圖比較入口。 | TypeScript 通過。Android APK 已建置、驗證簽章及安裝；實機同倍率截圖的臉部區域按住時與原圖逐像素相同，放開時與修容畫面逐像素相同。 |
| 2026-12-07 | EDT-010，相關 EDT-006、EDT-009 | Android 100% 對準面板上方的可見區域，避免下半臉被面板遮住。 | TypeScript 與 5 項視窗操作 Jest 通過。Android APK 已建置並驗證簽章。新版實機確認整張臉位於面板上方；另以同一張 4000×6000 斜側人像確認一鍵修容與原尺寸另存。 |
| 2026-12-07 | EDT-010，相關 EDT-006、EDT-009 | 100% 檢視對準選取人臉，並隱藏人臉定位框以便比較；保留旋轉、鏡像及畫面邊界。 | 程式檢查：雙版 TypeScript、5 項視窗操作 Jest 通過。Android 實機的 100% 已對準臉部，一鍵修容與一筆手動磨皮另存為 3332×4996。iPhone 已安裝並啟動，畫質待驗收。Android APK 已建置並驗證簽章。 |
| 2026-12-07 | EDT-010，相關 EDT-006、EDT-009 | iOS 在 100% 檢視按需載入原始像素影像，平常編輯沿用縮圖。 | 程式檢查：Expo TypeScript 通過，開發簽章版已安裝至 iPhone。實機渲染待驗收。 |
| 2026-12-07 | CAM-010，相關 EDT-001、EDT-010、OUT-001 | Android 移除匯入照片的 4096 像素上限，記憶體不足時回報匯入失敗。 | 實機回歸案例：舊版將 3332×4996 樣本另存為 2731×4096；新版實機開啟一鍵美顏後另存並確認為 3332×4996。APK 已建置並驗證簽章。 |
| 2026-12-07 | EDT-002、EDT-003、EDT-004、OUT-001，相關 EDT-007 | 核對色彩調整零強度、幾何尺寸與局部推拉的另存品質。 | Mac iOS 參考匯出：7 項色彩調整在零強度逐像素一致，在非零強度有變化且尺寸維持，濾鏡零強度一致；旋轉交換寬高、水平翻轉與校正維持尺寸、1:1 裁切按比例輸出。Android 本機模擬器：同一斜側戴眼鏡照的無編輯及瘦臉 JPEG 均為 3332×4996，遠端背景測區 10,000 像素一致。真機與其餘完整操作待驗。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-008、OUT-001 | 雙平台一鍵美顏在臉型或五官保護輪廓不足時略過膚色提亮，與一鍵磨皮共用適用條件。手動磨皮仍可使用。 | 程式檢查與實照驗收分開進行。此調整尚未重新打包。 |
| 2026-12-07 | EDT-005、EDT-006，相關 OUT-001 | 補齊兩版未定位及分析失敗時的手動磨皮提示翻譯。 | Android 模擬器側臉 100% 驗證：未定位時一鍵美顏未改動照片，手動磨皮目標區 40,688 像素變化，遠端取樣區 72,000 像素一致。另存 JPEG 2848×4288。翻譯修改尚未重新打包。 |
| 2026-12-07 | EDT-009，相關 EDT-010、OUT-001 | iPhone 局部橡皮擦按整段拖曳路徑命中，包含快速拖曳取樣點之間的筆刷效果。擦到空白時不新增復原紀錄。 | iOS TypeScript、14 項筆刷與編輯歷史測試通過。Mac iOS 參考匯出：交叉擦除區 270 個已修改像素復原，另一筆的取樣區一致，重用原編輯狀態可完整重現筆刷。iPhone 實機與最新建置待驗證。 |
| 2026-12-07 | EDT-008，相關 EDT-009、EDT-010 | Android 最新版在同一張戴眼鏡人像逐項測手動黑眼圈、亮眼和白牙。 | 100% 模擬器預覽中，黑眼圈筆刷在眼下取樣區平均提亮約 5／255，與亮眼作用的 2,856 像素無重疊。白牙的 3,971 個變動像素集中在牙齒範圍。三項遠離人臉的取樣皆無差異。手機實機未操作。 |
| 2026-12-07 | EDT-008，相關 EDT-005、OUT-001 | 雙平台一鍵眼下提亮在預覽及匯出扣除已偵測的眼睛保護區，保留眼下的羽化。 | 雙平台 TypeScript 與 17 項相關測試通過。Mac iOS 戴眼鏡人像 100% 參考匯出（Vision 輪廓、PNG）：特意重疊測試中，眼睛內部像素變化由 1,401 降為 0，眼下仍有 6,818 像素變化。Android 模擬器：戴眼鏡人像 100% 預覽有局部修飾；另存 JPEG 維持 3332×4996，兩處背景共 20,000 像素與中性輸出一致。與前版一鍵美顏相比，輸出差異集中在眼周的 1,218 個像素。Android APK 與 iOS 裝置版建置通過；實機與 AAB 尚未執行。 |
| 2026-12-07 | EDT-008，相關 EDT-005、OUT-001 | 一鍵美顏的亮眼及白牙在兩版預覽與匯出共用眼部與內唇輪廓。未取得對應輪廓或偵測為閉嘴時跳過該效果。 | Mac iOS 參考匯出（公開戴眼鏡人像、指定輪廓、PNG）：亮眼區 2,900 像素、白牙區 699 像素有變化，目標區外及閉嘴白牙測試皆無變化。Android 模擬器：實照 100% 預覽有局部變化，另存 JPEG 維持 3332×4996，兩處背景共 20,000 像素與中性輸出一致。Android APK 與 iOS 裝置版建置成功；實機與 AAB 尚未執行。 |
| 2026-12-07 | EDT-008、EDT-009，相關 EDT-004、OUT-001 | 手動畫亮眼與白牙在有輪廓時分別限制在眼睛與內唇，閉嘴輪廓不會套用亮白；Android 匯出旋轉與翻轉同步更新保護座標。 | 雙版 TypeScript、17 項相關 Jest 通過。Mac iOS 參考匯出：亮眼 1,459 與白牙 694 像素有變化，目標區外無變化；白牙使用指定內唇輪廓。Android 本機模擬器以實照大筆刷驗證，亮眼的改變限於眼區，白牙限於內唇附近，另存 JPEG 保持 3332×4996。兩平台裝置版建置通過，另以目前兩平台匯出程式在 Mac 重跑旋轉 90° 加水平翻轉的眼下筆刷：4996×3332，右眼輪廓內 1,489 像素皆一致，輪廓外局部取樣分別變動 44,612（Android）及 44,618（iOS）像素。此組手機流程仍待實測。 |
| 2026-12-07 | EDT-009，相關 EDT-004、EDT-007、EDT-008、EDT-010、OUT-001 | 美白、粉嫩與磨皮筆刷共用已辨識五官的避讓區；開始逐項稽核修圖工具的作用範圍。 | 38 項 Jest 與雙平台 TypeScript 通過。iOS Mac 參考匯出：六種手動畫筆及修復筆的筆刷區外像素一致。Android 本機模擬器：大眼、縮鼻、下巴、瘦臉皆產生局部變化，各項受測遠端背景 47,600 像素一致。四種推拉的近端取樣與真機、其餘工具完整流程待驗。 |
| 2026-12-07 | EDT-010，相關 EDT-006、EDT-009 | iPhone 進入修顏時主動載入原尺寸影像；雙平台推拉預覽只在涵蓋變形與取樣邊界的局部區域使用著色器，框外直接繪製，框內按螢幕實際像素取樣。 | 雙平台 TypeScript、17 項相關 Jest 通過；局部重繪版本的 Android 實機框外背景 285,000 個像素一致，3× 螢幕像素比例的本機渲染，變形圈內 1,780 個測試像素有變化，圈外與取樣邊界像素一致；戴眼鏡實照 1:1 裁片的本機著色器測試，推拉圈外 295,704 個像素全部一致。新 Android APK 與 iOS 裝置版建置通過，尚未安裝與實機複驗。 |
| 2026-12-07 | EDT-006、EDT-009，相關 EDT-005、OUT-001 | 手動磨皮加大取樣並加強亮度平滑，手動與一鍵依相對方向的鄰域亮度淡化細紋，一鍵另提亮膚色中間調並減少偏紅。 | 15 項 Jest、雙平台 TypeScript 通過；合成細紋中心額外提亮約 27/255（手動 80%）與 11/255（一鍵），高反差測試線一致。Mac iOS 參考結果：戴眼鏡照保持 3332×4996，受測五官一致，正側臉手動維持 2848×4288。沿實照細紋施作 100% 手動筆畫，53 條橫向取樣的平均暗線對比由 18.4 降到 8.7（8-bit）。兩平台裝置版建置通過，實機待更新及驗收。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-007、EDT-009、OUT-001 | 自然一鍵磨皮強度由 .24 增至 .32，加入四向鄰域判斷來淡化孤立小暗點，沿用五官遮罩。 | 15 項 Jest、雙平台 TypeScript 通過。雙平台合成著色器檢查：小暗點淡化 7/255，高反差細線一致。Mac iOS 參考輸出 3332×4996，測區局部色差下降約 30.5%，亮度對比保留 98.4%，眼睛、眉毛與唇部一致。雙平台裝置版建置成功。Android 新版已安裝，實機 100% 按住比較時測區全數還原，另存 JPEG 為 3332×4996，臉頰測區局部色差降低 29.4%，相鄰像素亮度對比未下降，受測五官最大通道差維持 5/255。第二張斜側人像 Android 實機 100% 預覽的臉頰測區局部色差下降 9.4%，亮度對比保留 98.7%。Mac iOS 參考流程的 90° 側臉手動磨皮輸出維持 2848×4288，加入一鍵瑕疵淡化前後的同筆畫輸出逐位元組一致。iPhone 新版已安裝並啟動，實機畫質待驗。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-009、OUT-001 | 一鍵美顏擴大取樣範圍，獨立加強局部膚色均化並降低超過鄰域的紅色，亮度紋理與手動筆刷維持原規則。 | 雙版 TypeScript、15 項 Jest 通過。Mac iOS 參考輸出皆為 3332×4996，臉頰的 8 像素鄰域色差下降 20.2%，相鄰亮度對比保留 99.6%，受測眼睛、眉毛、嘴唇與背景像素一致。實機畫質待驗。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-009 | 一鍵美顏取消預設加紅，完整五官遮罩下的膚色平滑強度由 .12 提至 .24（自然設定），手動粉嫩維持。 | 程式檢查：7 項 Jest 通過；Mac iOS 參考輸出維持 3332×4996，測區局部色差下降約 1.6%。兩平台建置通過。Android 新版實機 100%：測區局部色差相較原圖由增加 4.9% 改為增加 0.4%，相鄰像素亮度紋理對比保留約 97%，五官最大通道差 1/255。Android 新版 JPEG 仍為 3332×4996，與未修容 JPEG 相比，測區局部色差降低約 0.7%，眼睛／眉毛／唇部最大通道差 4／3／5（8-bit）。Android 100% 補測：髮際矩形測區 30,831 像素一致，鏡腳與含睫毛的眼周矩形測區保留至少 99.9% 的高反差邊緣對比。iPhone 新版已安裝並啟動，實機畫質待驗。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-010、OUT-001 | 同一張戴眼鏡斜側照驗收「自然」一鍵美顏，逐像素比較五官與臉頰。 | Android 實機 JPEG：3332×4996，受測背景 10,000 像素一致，臉頰 12,000 像素中有 7,874 個變化，眼睛／眉毛／唇部最大通道差為 4／3／5（8-bit）。Mac 的 iOS 參考輸出同尺寸，受測背景與五官一致，臉頰有輕微變化。iPhone 實機待驗。 |
| 2026-12-07 | EDT-008，相關 EDT-004、EDT-009、OUT-001 | 以戴眼鏡斜側照驗證黑眼圈筆刷經 90° 旋轉及水平翻轉後的眼部保護。 | Mac 執行 iOS 匯出參考流程，兩份輸出皆維持旋轉後尺寸 4996×3332，受測眼部 1,489 像素全部一致，眼外有 44,618 像素變化。使用參考輪廓及 PNG 編碼。Android 實機同樣旋轉與翻轉，JPEG 前後皆為 4996×3332。眼下測區 8,550 像素有變化，眼部輪廓測區 2,541 像素中有 54 個差異，單通道最大差 2/255。iPhone 實機待驗。 |
| 2026-12-07 | EDT-008，相關 EDT-009、EDT-010、OUT-001 | 手動黑眼圈筆刷在偵測到眼部輪廓時保護眼睛，預覽及匯出採同一份保護路徑。 | 雙平台 TypeScript、7 項 Jest、Android APK 與 iOS 裝置版建置通過。Android 實機 100%：同一筆刷的眼部變化由 1,489 像素降到 0，分析區仍有 21,061 個眼外像素變化。Mac 的 iOS 匯出參考影像也無眼部變化，維持 3332×4996。Android 實機 JPEG 成對比較皆為 3332×4996，1,489 個眼部像素中 22 個有差異，單一通道最大差 2/255；眼下平均亮度增加 5/255，亮度標準差由 15.9 降為 15.1。iPhone 實機待驗。 |
| 2026-12-08 | EDT-009，相關 EDT-006、EDT-008、OUT-001 | 雙平台在有臉部外輪廓的大角度側臉保留個別五官的筆刷保護，一鍵美顏仍略過自動磨皮。 | 程式檢查：19 項遮罩、黑眼圈及筆刷測試通過，含單眼輪廓案例。雙平台 TypeScript 通過。Mac CanvasKit 執行 iOS 匯出參考流程：正側臉以 90° 輪廓套用黑眼圈筆刷，前後皆為 2848×4288；眼睛中心驗證點 RGB 一致。眼部輪廓內 3,815 像素有 1 個像素出現差異，單通道最大差為 2/255。全圖逐像素比對，45,934 個像素有變化且都落在筆刷範圍內，其餘 12,166,290 個像素完全一致。沿同一路徑改用手動磨皮，3,517 個像素在筆刷內改變，其餘 12,208,707 個像素與眼睛中心驗證點完全一致。兩項參考輸出皆採 PNG 編碼。Android 匯出程式也以 Mac CanvasKit 測了同一張正側臉和同一筆黑眼圈筆刷，輸出 2848×4288，45,934 個變化像素及變化範圍與 iOS 參考輸出相同，眼睛中心驗證點一致。Android 手動磨皮的參考輸出也維持同尺寸，3,517 個變化像素及其外接矩形與 iOS 量測相同，眼睛中心驗證點一致。兩平台的中性 PNG 互相比對，以及套用手動磨皮後的 PNG 互相比對，SHA-256 各自一致。iPhone Release 裝置版建置、簽章、實機安裝與啟動通過，畫質待驗收。Android 2.0.1（24）封閉測試 APK 建置與 v2 簽章驗證通過，已在模擬器安裝並冷啟動。此版 Android 實機畫質待驗收，未產出 AAB。 |
| 2026-12-08 | EDT-008，相關 EDT-009、EDT-010、OUT-001 | iPhone 實機戴眼鏡人像眼下小筆刷驗收。 | 實機：同照修飾前後 JPEG 皆為 4284×5712。24,382 個像素有差異，集中於眼下筆刷附近的 264×193 外接矩形，整張其餘 24,445,826 個像素完全一致。差異像素平均亮度增加 4.05/255。實機預覽已選取 100%，未顯示原檔載入中。狀態列的「原圖・74%」是濾鏡名稱與強度。選取時畫布依原圖尺寸、裁切與螢幕像素密度換算為 1:1。JPEG 逐像素比較已完成，預覽畫布未做螢幕像素量測。程式及建置：本次未修改程式、未重新打包。 |
| 2026-12-07 | EDT-008，相關 EDT-005 | 眼下提亮改用四層羽化，避免低強度在 8 位元合成時因單層透明度過低而消失。 | 程式檢查：11 項 Jest 通過；兩張公開人像四個眼下局部的亮度對比保留約 97%～98%。實機畫質待驗收。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-009 | 提高低強度磨皮的原圖最低取樣半徑，保留既有混合強度。 | 程式檢查：13 項 Jest 通過；兩張公開人像的參考渲染出現皮膚色差調整，眼周保護帶 RGB 差值仍為 0。新版實機與打包待驗證。 |
| 2026-12-07 | EDT-006，相關 EDT-005 | 以兩張公開授權眼鏡人像（含斜側角）在原生像素尺寸測試兩版磨皮著色器。 | 程式檢查：Mac Vision 輪廓搭配 CanvasKit 參考渲染，兩圖的眼周保護帶 RGB 差值皆為 0，遮罩內有像素改變。實機：iPhone 已啟動，Android 的 ADB 未列到裝置；完整修容與存檔仍待驗收。 |
| 2026-12-07 | EDT-004、EDT-009，相關 EDT-006 | Android 先完成修容，再擷取裁切區域；修補來源在裁切框外仍可供存檔取樣。 | 程式檢查：TypeScript、19 項 Jest 與 CanvasKit 裁切取樣檢查通過。Android APK 已重建並驗證簽章；實拍待驗收。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-009 | 一鍵與手動磨皮降低跨越高反差邊緣的取樣，強反差像素保留原色。 | 程式檢查：雙平台 CanvasKit 合成驗證保留深色細線與兩側像素，20 項相關 Jest 通過。iPhone 測試版已安裝並啟動；Android APK 已產出並驗證簽章。雙平台實拍及 AAB 待完成。 |
| 2026-12-07 | EDT-008，相關 EDT-005 | 預覽與存檔以相同順序套用眼下提亮、眼睛提亮與牙齒亮白，並統一眼睛提亮的遮罩弧度。 | 程式檢查：雙版 TypeScript、19 項相關 Jest 測試通過。實機：iPhone 已安裝並啟動，畫質待驗收；Android 尚無連線裝置。建置：Android 2.0.1（22）APK 已產出；本次未產出 AAB。 |
| 2026-12-07 | EDT-009，相關 EDT-006 | 手動磨皮共用臉部保護遮罩；Android 修正存檔筆刷強度與裁切後的磨皮取樣半徑。 | 程式檢查：雙版 TypeScript、20 項 Jest 與 CanvasKit 遮罩檢查通過。實機與 APK／AAB 待完成。 |
| 2026-12-07 | EDT-010，相關 EDT-009 | 雙平台修容畫面加入 100% 原始像素檢視與平移。 | 程式檢查：雙版 TypeScript 與相關 Jest 測試通過。實機驗收及 APK／AAB 產出待完成。 |
| 2026-12-07 | EDT-006，相關 EDT-005、EDT-009 | 雙平台共用皮膚遮罩差集邏輯；保護臉緣與眼周，磨皮及磨皮筆刷優先修正色差。 | 程式檢查：雙版 TypeScript、16 項 Jest 與兩版 CanvasKit 合成像素檢查通過。實機與 APK／AAB：尚未驗收或產出。 |
| 2026-12-07 | EDT-008，相關 EDT-005、EDT-009 | Expo 的一鍵眼下修飾與手動黑眼圈筆刷改用原生版的眼下提亮曲線；一鍵效果在預覽與輸出皆套用羽化。 | 程式檢查：雙版 TypeScript 和 14 項相關 Jest 測試通過。實機畫質、APK／AAB：尚未驗收或產出。 |
| 2026-12-07 | EDT-005，相關 EDT-006、EDT-008 | 雙平台一鍵美顏減低磨皮強度，眼、眉或唇輪廓不足時跳過磨皮。 | 程式檢查：兩版 TypeScript 與 11 項相關 Jest 測試通過。實機畫質待驗收，未重新打包。 |
| 2026-12-07 | REL-002、REL-003，相關 PRO-001／002／005 | Android 2.0.1 升為版本碼 22，正式版內含額度與測試碼服務。 | 程式及產物檢查：Release 建置、AAB 結構及既有上傳簽章通過。實機尚未驗收。AAB 已產出，APK 未產出，尚未上傳 Google Play。 |
| 2026-12-07 | REL-002、REL-003，相關 PRO-001／002、CAM-006、CMP-002 | iOS 1.0.0（3）上傳並加入 TE test 外部群組。Android 新版設定 2.0.1（21），正式版 2.0.0 已使用版本碼 20。 | 程式檢查：兩版 TypeScript、218 項 Jest 測試通過。iOS 外測：正在測試，實機尚未驗收。Android AAB：正式簽署及驗證通過，尚未上傳。APK 未產出，Android 實機結帳待驗收。 |
| 2026-12-07 | PRO-001，相關 PRO-002、OUT-001／002 | iPhone 與 Android 的免費體驗涵蓋所有照片。首次成功輸出扣一張，額度用完後輸出新照片須有 Pro 資格。 | 程式檢查：兩版 TypeScript、46 項 Jest 測試及 git diff 檢查通過。實機驗收：尚未進行。APK／AAB：未產出。 |
| 2026-12-07 | PRO-002，相關 PRO-001、REL-003 | Expo iOS 接入 Apple 公開 SDK key。RevenueCat 已驗證內購憑證並對應月／年／買斷商品；月／年設定台灣 3 天免費試用。 | 程式檢查：Expo TypeScript 通過。實機驗收：Sandbox 尚未執行。商店：商品草稿尚未送審。APK／AAB：未重新產出。 |
| 2026-12-07 | CMP-002，相關 CMP-009、CAM-009 | 原生及 Expo 版的構圖引導線統一採用 0.8 固定線寬、柔和暖白及圓角，適用取景與構圖卡。 | 程式檢查：兩版 TypeScript 與 19 項原生版相關 Jest 測試通過。實機驗收：尚未進行。APK／AAB：未重新產出。 |
| 2026-12-04 | CAM-006、OVL-001，相關 OVL-003、REL-001、REL-003 | Android 工具列四項入口與輪廓調整四個按鈕各自等寬排列，窄螢幕保留橫向捲動。 | TypeScript、216 項 Jest 測試及 ARM64 測試 APK 通過，實機待驗收。 |
| 2026-12-04 | CAM-006、CAM-010、CMP-007、EDT-001、OUT-001 | Android 底列對齊相簿、快門與翻轉。智慧構圖優先顯示目前的拍攝提示，拍後預設收合工具，儲存失敗可直接重試。 | TypeScript、216 項 Jest 測試與 ARM64 測試 APK 通過，Android 實機待驗收。 |
| 2026-12-04 | CAM-006、CAM-008，相關 CAM-004、EDT-002 | Android 依 iPhone 規劃加入主畫面智慧構圖與濾鏡捷徑。工具列預設收合，保留倍率與方向箭頭。 | TypeScript、216 項 Jest 測試與測試 APK 驗證通過。Android 實機待驗收，AAB 未產出。 |
| 2026-12-04 | CAM-003、CMP-007，相關 CAM-006、CMP-013、OVL-001 | Android 自動快門達標後顯示 3 秒倒數。關閉開關、調整輪廓或失去穩定追蹤時取消，需重新達標才開始新倒數。 | TypeScript、216 項 Jest 測試及 ARM64 測試 APK 驗證通過。實機待驗收，AAB 未產出。 |
| 2026-12-04 | CAM-003、OVL-001，相關 CAM-006、CMP-013 | Android 在輪廓調整中開啟自動快門時先完成調整，再等待更新的人臉追蹤影格。 | TypeScript、40 組共 215 項 Jest 測試及 ARM64 測試 APK 驗證通過。實機待驗收，AAB 未產出。 |
| 2026-12-04 | CAM-003、CMP-013，相關 CAM-006、CMP-007、OVL-001 | Android 自動快門接到新的人臉追蹤樣本，收到符合條件的影格時判斷，並顯示等待或暫停狀態。 | TypeScript、40 組共 215 項 Jest 測試與 ARM64 測試 APK 驗證通過。修正版待實機驗收，AAB 未產出。 |
| 2026-12-04 | CAM-003，相關 CAM-006、CMP-007、CMP-013、OVL-001 | Android 智慧構圖提供預設關閉的獨立自動快門開關，完成調整可手動拍攝。 | TypeScript、40 組共 214 項 Jest 測試和 ARM64 APK 驗證通過。實機待驗收，AAB 未產出。 |
| 2026-12-04 | EDT-002，相關 CAM-006、REL-001、REL-003 | Android 拍照濾鏡縮圖從左側排列，取消首尾置中所需的大留白，保留滑動停靠與點選。 | TypeScript、40 組共 214 項 Jest 測試與 ARM64 測試 APK 驗證通過。新版待實機驗收。 |
| 2026-12-04 | CAM-008、EDT-002，相關 CAM-006、REL-001、REL-003 | 修正 Android 測試機回報的空白收合列，展開／收合各使用獨立箭頭圖示。精簡濾鏡標題，縮圖自動取樣，原圖隱藏強度滑桿。 | TypeScript、40 組共 214 項 Jest 測試與測試 APK 驗證通過。修正版實機尚未驗收，AAB 未產出。 |
| 2026-12-04 | EDT-002、CAM-008，相關 CAM-006 | Android 拍照濾鏡改用單一 0～100% 強度滑桿，工具面板收合後保留可點按的橫向上箭頭列。 | TypeScript 與 40 組共 214 項 Jest 測試通過，涵蓋強度拖曳、工具列收合／展開與快門。Android 實機尚未驗收。ARM64 測試 APK 已產出及驗證，AAB 未產出（REL-001、REL-003）。詳見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md)。 |
| 2026-12-03 | CMP-012，相關 CMP-003、CMP-014、OVL-001、OVL-004 | iOS 原生智慧構圖使用目前選取的參考姿勢，舊向量姿勢在取景時改用紅色描邊。從智慧構圖推薦或姿勢工具列換姿勢時保留目前構圖，並進入輪廓調整。 | TypeScript 與 9 項相關 Jest 測試通過，iOS 實機尚未驗收。 |
| 2026-12-03 | REL-001～REL-003，相關 CAM-003、CAM-006、CAM-008、EDT-001～004 | Android 1.1.8（18）重新產出含自動快門開關、即時濾鏡與編輯工具調整的 APK／AAB。 | 發行版建置、版本、簽章與內嵌程式驗證通過。實機與 Google Play 上傳尚未執行。詳見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md)。 |
| 2026-12-03 | CAM-003、CAM-006，相關 CMP-007、CMP-013 | Android 智慧構圖加入獨立的自動快門開關。調整輪廓時暫停自動拍攝，完成調整後依開關狀態恢復；成功觸發後關閉開關。 | TypeScript 與 42 項相關測試通過。實機尚未驗收，APK／AAB 尚未重新產出。 |
| 2026-12-03 | CAM-008、EDT-001～004，相關 CAM-003、CAM-006、EDT-010 | Android／iOS 原生相機移除濾鏡取樣，滑過中央即切換取景濾鏡。Android 更新相機檢視硬體圖層，iOS 即時影格讀取目前矩陣。相機與編輯器收合為單列底部工具列，裁切比例與翻轉／旋轉分開展開，色彩調整使用圖示並隱藏捲軸。 | TypeScript、214 項 Jest 測試、Android Release Kotlin 編譯及 iOS Metro bundle 通過。實機尚未驗收，APK／AAB 尚未重新產出。 |
| 2026-12-03 | EDT-002，相關 CAM-006 | Android／iOS 原生相機的濾鏡縮圖採橫向滑動，停在中央時套用到取景，也可點選縮圖。以 BFCam 既有主題顯示選取外框，保留類別及原圖入口。 | TypeScript 與 11 項相關 Jest 測試通過，涵蓋點選、滑動停止與慢速放手。實機尚未驗收，未重新打包。 |
| 2026-12-03 | EDT-002，相關 CAM-001、CAM-003、CAM-006 | iOS 照片模式接入 VisionCamera Skia 取景，使用與拍後輸出相同的濾鏡矩陣與強度。切換原圖或其他濾鏡沿用已啟用的取景輸出。若無法顯示即時效果，回復原生取景並提示拍後套用。 | TypeScript、34 項相關 Jest 測試與 iOS Metro 打包通過。Xcode 建置、實機取景與輸出尚未驗收。 |
| 2026-12-03 | EDT-002，相關 CAM-001、CAM-003、CAM-006 | Android 照片模式使用與拍後編輯相同的色彩矩陣即時更新取景畫面。切換濾鏡、強度或原圖時保留既有相機輸出，構圖線與輪廓仍在獨立圖層。 | TypeScript、Release Kotlin 編譯與 10 項相關 Jest 測試通過。Android 實機畫面尚未驗收，未重新打包。 |
| 2026-12-03 | CMP-011，相關 CMP-012、POS-003、REL-002 | Android 的 128px 灰階構圖取樣先將中間解碼限制在約 512px 長邊，減少 EXIF 旋轉前的點陣圖大小。其他辨識使用既有的解碼上限。1.1.8 AAB 的 Play 點陣圖警告位置已對照到 Fresco／ML Kit 套件方法。 | Release Kotlin 編譯與 26 項相關 Jest 測試通過。實機用量與 Play 掃描尚未驗證，未重新打包。 |
| 2026-12-03 | EDT-001，相關 EDT-010 | Android 照片編輯器將收合按鈕移到工具面板上緣，收合後可從照片預覽右上角展開。 | TypeScript 通過。實機尚未驗收，APK 尚未重包。 |
| 2026-12-03 | EDT-001～004，相關 EDT-010、EDT-011 | Android／iOS 原生照片編輯器用滑桿調整濾鏡強度及色彩，拖曳時預覽，放手後一次寫入復原紀錄。裁切比例改為橫向列，旋轉與翻轉另列；短螢幕限制修容面板高度並保留捲動。 | TypeScript 與 212 項 Jest 測試通過。實機尚未驗收，未重新打包。 |
| 2026-12-03 | CAM-002，相關 CMP-008、CMP-013、OVL-001 | Android 智慧構圖的人臉分析使用正規化座標。切換姿勢或展開調整工具導致取景區改變尺寸時，保留既有人臉分析輸出與相機就緒狀態。 | TypeScript 與 13 項相關 Jest 測試通過，涵蓋取景高度變動及前鏡頭鏡像。實機尚未驗收，APK／AAB 尚未重包。 |
| 2026-12-03 | CAM-008、EDT-001～003，相關 CAM-003、CAM-006、SYS-001 | iOS 原生相機及編輯器的工具收合改用箭頭。相機內的濾鏡用同一張取景樣本並排預覽，可重新取樣；樣本暫不可用時顯示色票。Android／iOS 原生編輯器共用濾鏡縮圖，將復原、重做和原圖比較集中於同列，色彩調整使用單一作用中的參數。 | TypeScript 與 22 項相關測試通過。實機尚未驗收，APK／AAB 尚未重包。 |
| 2026-12-03 | CMP-014，相關 CMP-008、OVL-001、REL-001、REL-003 | 智慧構圖完成後，使用目前構圖顯示推薦姿勢。首張未辨識到臉時仍提供單人範例；改用其他構圖後更新姿勢選項。推薦姿勢置於面板上方，面板可捲動。 | TypeScript 與 210 項 Jest 測試通過。1.1.8（18）修正版 APK 已產出並驗證，實機尚未驗收。 |
| 2026-12-03 | CMP-007、POS-001，相關 CMP-008、POS-004 | 原生相機啟用智慧構圖後，保留已顯示的姿勢教學與步驟。Android 恢復即時構圖提示；收合時提示與教學按鈕並排，展開時提示顯示在教學卡內。 | TypeScript 與 209 項 Jest 測試通過。實機尚未驗收，APK／AAB 尚未重包。 |
| 2026-12-03 | REL-001～REL-003，相關 SYS-003 | 原生 Android 升為 1.1.8（18），從目前原始碼建置含首次開啟導覽的 APK 與 AAB。 | Release 建置、版本、簽章與內嵌程式驗證通過。實機與 Google Play 上傳尚未執行。詳見 [ANDROID_RELEASE.md](ANDROID_RELEASE.md)。 |
| 2026-12-03 | CMP-007、CMP-008、OVL-001，相關 CAM-003、CMP-013、OVL-002～004 | Android 智慧構圖換姿勢或調整參考輪廓時保留追蹤。完成調整後，開啟自動快門可於單人人臉追蹤穩定且數字分數達 80 分時拍攝。 | TypeScript、209 項測試與 `git diff --check` 通過。Android 實機尚未驗收，未重新產出 APK／AAB。 |
| 2026-12-02 | CAM-003，相關 CAM-006、CMP-007、CMP-013、REL-002 | Android 智慧構圖新增預設關閉的自動快門。單人人臉追蹤持續穩定後透過一般拍照流程擷取照片。 | TypeScript 與 209 項測試通過。1.1.6（16）正式 AAB 已產出並通過版本、結構與上傳簽章驗證。實機與商店驗收尚未執行。 |
| 2026-12-02 | CMP-004、CMP-010、CMP-011；相關 CMP-002、CMP-005、SYS-001 | 智慧構圖新增九種可成為首選的規則，涵蓋頭部姿態、主體大小、前景位置、黃金分割交點、S 型邊線與疑似倒影。無足夠線索時沿用既有退回規則。 | TypeScript 與 36 組共 209 項測試通過，包含 18 種模板成為首選的測試。尚未實機驗收或重新產出 APK／AAB。 |
| 2026-12-02 | CMP-002、CMP-005；相關 CMP-009、CMP-014、SYS-001 | 新增人像分類的「高低雙主體」，以高低兩個參考框搭配新版人寵姿勢。智慧構圖同時辨識到一人及獨立寵物時優先推薦。 | 相關 40 項測試通過。尚未實機驗收或重新產出 APK／AAB。 |
| 2026-12-02 | OVL-004；相關 CMP-005、OVL-007、SYS-001 | 刪除男生樓梯錯步、女生樓梯扶欄、狗狗正面、狗狗坐姿與貓咪趴姿的輪廓資料、SVG 路徑與翻譯名稱。五個舊 ID 只用於讀取既有設定並轉換新版姿勢。 | 相關 43 項測試通過。尚未重新產出 APK／AAB 或實機驗收。 |
| 2026-12-02 | OVL-004、OVL-007；相關 CMP-005 | 寵物選單採用六款新版紅色人寵輪廓，智慧構圖與舊設定的人寵合照共用新版圖。獨拍寵物參考線改為紅色。扶欄姿勢補入樓梯，場景選單只顯示有結果的選項，切換至不相容姿態時回到全部場景。 | 姿勢目錄、場景篩選、相機操作、主體構圖及構圖分類共 26 項測試通過。尚未實機驗收或重新產出 APK／AAB。 |
| 2026-12-02 | OVL-004；相關 OVL-007、CMP-014、CMP-015 | 移除選單內兩款舊綠色樓梯人形，樓梯快捷搭配與構圖推薦改用紅色輪廓，舊設定載入時轉為對應姿勢。 | 姿勢目錄、場景篩選、構圖推薦與相機操作共 16 項測試通過。尚未實機驗收或重新產出 APK／AAB。 |
| 2026-12-01 | PRO-002；相關 REL-002、REL-003 | 接入 Android RevenueCat Google Play 公開 SDK Key，版本升為 1.1.6（16）。 | TypeScript、15 項相關測試與正式 AAB 版本、內容及簽章驗證通過；商店交易與實機驗收待完成。 |
| 2026-12-01 | REL-002；相關 REL-003、OVL-004 | Android 版本升為 1.1.5（15），納入六款新增姿勢。 | 正式 AAB 已產出並通過內容、版本及簽章驗證。APK、實機驗收與 Google Play 上傳尚未完成。 |
| 2026-12-01 | OVL-004；相關 OVL-007 | 男生姿勢新增四款站姿及兩款坐姿。透明 PNG 內含紅色人物輪廓和綠色姿勢提示線，縮圖與取景預覽共用原色。 | 已確認六款素材的透明底與紅綠線條，姿勢目錄、場景篩選及相機控制共 10 項測試通過。正式 1.1.5 AAB 已確認包含六款素材，尚未實機驗收。 |
| 2026-11-24 | OVL-004；相關 CMP-005、POS-002 | 重畫六款寵物紅線姿勢，改用新的視角、人物姿勢和人寵相對位置，沿用既有姿勢 ID。 | 實機驗收與 APK／AAB 尚未完成。 |
| 2026-11-24 | OVL-004；相關 CMP-005、POS-002 | 寵物分類新增六款照片衍生的透明紅線姿勢，包含與狗同坐、餵狗、摸狗特寫、側抱貓、抱兔與抱貓互看。取景與縮圖共用。 | 實機驗收與 APK／AAB 尚未完成。 |
| 2026-11-24 | OVL-004、OVL-007；相關 CMP-014、CMP-015 | 移除兩款手繪側肩輪廓，改用使用者照片轉製的透明紅線素材並保留原選擇 ID。共加入 22 款靠牆、樓梯與街拍姿勢。 | 實機驗收與 APK／AAB 尚未完成。 |
| 2026-11-24 | OVL-004；相關 CMP-014、CMP-015 | 依使用者附圖重畫男女側肩靠牆。男款抱臂屈膝，女款扶頭、單腳抵牆，取景與推薦縮圖共用透明紅線輪廓。 | 實機驗收及 APK／AAB 尚未完成。 |
| 2026-11-24 | OVL-004；相關 CMP-014、CMP-015 | 參考姿勢庫線稿細化男女側肩靠牆的髮線、下顎、袖口、手部、衣褶與鞋線，舉手靠牆款統一為紅色描線。取景與縮圖共用繪製。 | 實機驗收及 APK／AAB 尚未完成。 |
| 2026-11-23 | CMP-014、CMP-015；相關 OVL-004 | 17 個構圖各提供三個單人與三個雙人推薦，靠牆、樓梯、咖啡廳快捷搭配各有三個姿勢。擺盤模式保留餐具選擇。 | 實機驗收與正式 APK／AAB 尚未完成。 |
| 2026-11-23 | OVL-004；相關 OVL-007、CMP-014、CMP-015 | 調整男女側肩靠牆輪廓，讓靠牆側肩臂更接近垂直、身體重心偏向牆側，並區分彎腿站姿與輕交叉腿站姿。保留原輪廓 ID 與推薦入口；靠牆姿勢在取景與縮圖使用紅色描邊及透明內部。 | 實機驗收與正式 APK／AAB 尚未完成。 |
| 2026-11-23 | SYS-002、CAM-001、PRO-002 | Android 無邊框下，相機權限與無相機畫面避開系統列，Pro 方案視窗獨立取得安全區；深色背景延伸至狀態與導覽列。 | 程式檢查：TypeScript、相關 ESLint 與 36 組共 206 項測試通過。Pixel 8 API 37 模擬器：手勢與三鍵導覽皆確認權限拒絕頁、相機取景、Pro 視窗及拍後編輯避開系統列。API 35 與實機驗收：尚未完成。APK／AAB：已產出並安裝 x86_64 debug APK，正式包尚未產出。React Native 仍有無邊框相關淘汰 API，Play 警告待新版掃描。 |
| 2026-11-23 | CMP-015、CMP-007；相關 CAM-006、CAM-007、CMP-013、CMP-014、POS-002、SYS-001 | 靠牆、樓梯、咖啡廳提供一鍵構圖與姿勢搭配，取景提示精簡為一句；智慧構圖追蹤穩定後才提示可以拍攝。 | 程式檢查：TypeScript、相關 ESLint 與 36 組共 206 項測試通過。實機驗收：尚未完成。APK／AAB：尚未重新產出。 |
| 2026-11-23 | EDT-001、EDT-010、EDT-011、CMP-014；相關 CMP-003、CMP-009、OVL-004、OVL-007、SYS-001 | 拍後預覽加入全分頁縮放、工具收合與未儲存提醒。新增男女靠牆與樓梯姿勢、場景構圖入口與可手動套用的推薦姿勢。 | 程式檢查：TypeScript、相關 ESLint、36 組共 205 項測試通過。實機驗收：尚未完成。APK／AAB：尚未重新產出。 |
| 2026-11-23 | REL-001～REL-003；相關 CMP-006、CMP-012、CMP-013、CAM-009 | Android 升為 1.1.3（13）並用既有上傳金鑰產包。 | 程式檢查：TypeScript、ESLint、204 項測試通過。Pixel 8 模擬器：三種美食角度、智慧構圖退回與錄影存檔通過。Android／iOS 實機：尚未驗收。APK／AAB：正式 1.1.3 檔案已產出且通過版本及簽章驗證，詳見 ANDROID_RELEASE.md。 |
| 2026-11-23 | CMP-013、CAM-009；相關 CAM-001～CAM-003、CAM-005、CAM-006、CMP-003、CMP-004、CMP-007、CMP-008、SYS-001 | 改善場景標籤判定、新增共用的主體追蹤與提示穩定判定，加入可錄音、可開關三分線與方向提示的錄影模式。 | 程式檢查：TypeScript、相關 ESLint 與 36 組共 204 項測試通過。Pixel 8 模擬器：錄影途中關閉引導，停止後成功儲存 11.5 秒的 720p MP4，確認含視訊、音訊軌，並切回拍照。實機驗收：尚未完成。APK／AAB：已產出獨立 x86_64 debug APK，未產出正式 APK／AAB。 |
| 2026-11-23 | CMP-012；相關 CMP-003～CMP-005、CMP-008、CMP-010、CMP-011、OVL-004、SYS-001 | 智慧構圖改為繪製偵測骨架與灰階前景像素邊界，並保留手動選擇輪廓的入口。快照套用裁切與鏡像；相機或主體移動後需重新分析。 | 程式檢查包含物件邊界、低對比退回與狀態清除。Pixel 8 模擬器：室內場景退回對角線，畫面無預設人物輪廓。實機驗收：尚未完成。APK／AAB：已包含於 x86_64 debug APK。 |
| 2026-11-23 | CMP-006；相關 CAM-006、SYS-001 | 新增 Android／iOS 重力取樣與自動拍攝角度，保留手動角度；統一擺盤縮圖與取景疊圖的餐具投影和前後順序。美食擺盤仍依所選餐具數量和排列繪製。 | 程式檢查：TypeScript、相關 ESLint、33 組共 195 項測試通過。原生編譯與實機驗收：尚未完成。APK／AAB：未產出。 |
| 2026-11-18 | CAM-008；相關 CAM-006、CAM-003、OVL-001、SYS-001 | 新增主畫面工具面板收合／展開按鈕，收合時關閉選單並隱藏工具列、輪廓調整列與倍率選擇；保留快門、閃光、翻轉、構圖輔助及目前選擇，依面板高度調整取景區。補上英日韓文字。 | 程式檢查：TypeScript、相關 ESLint、相機控制／恢復／多語系 3 組共 25 項測試通過。實機驗收：尚未進行 Android／iOS 窄螢幕、安全區與取景裁切確認。APK／AAB：未重新產出。Git commit：未提交。 |
| 2026-11-18 | CMP-010、CMP-011；相關 CMP-003、CMP-004、CMP-005、CMP-008、CMP-009、SYS-001 | 智慧構圖改為有人依骨架形狀、無人依主要線條推薦；加入 Android／iOS 灰階取樣橋接。單人取消隨機參考姿勢；線條推薦隱藏輪廓，保留基本退回。補上三語文案與既有 17 模板清單回歸。 | 程式檢查：TypeScript、相關 ESLint、33 組共 193 項測試通過。Android 原生編譯：Gradle 快取鎖檔存取遭拒，未通過；iOS 原生編譯與兩平台實機辨識／效能／鏡像／EXIF 驗收未完成。APK／AAB：未產出。線條為低解析幾何估計，需實拍調整門檻；參考線是既有固定模板。Git commit：未提交。 |
| 2026-11-17 | POS-002、POS-001、CAM-003 | 接上定期姿勢取樣與基本動作判定，連續兩次通過才提示到位；切換姿勢或前後鏡頭重設。 | 此功能加入時 TypeScript、相關 ESLint 及全套 177 項測試通過；尚未完成這項功能的手機準確度驗收。 |
| 2026-11-17 | OVL-001、OVL-003、CAM-006 | 將輪廓調整移到相機主畫面，調整中直接提供旋轉與重設。 | 相機控制操作測試、相關 ESLint、TypeScript 通過；先前交付的 APK 早於這次修改，不能視為已包含。 |
| 2026-11-17 | OVL-007、OVL-004、CAM-006、SYS-001 | 新增場景標籤、交叉篩選、各場景結果數、清除篩選與無結果提示；人物分類預設改為全部姿態。 | 場景資料與交叉篩選測試、控制面板操作測試、多語系回歸、TypeScript 及相關 ESLint；手機操作驗收與新版 APK 尚待完成。 |
| 2026-11-17 | CMP-009、CMP-002、CAM-006、SYS-001 | 新增六種構圖用途分類及全部入口，將原 12 種擴充至 17 種；保留既有模板 ID、排序與偏好設定。 | 5 組相關測試共 32 項通過；相關 ESLint 通過，TypeScript 檢查完成；尚未完成 Android／iOS 實機驗收或重新產包。 |
| 2026-11-17 | POS-004、POS-001、POS-002、SYS-001 | 姿勢教學可收合為小圖示，保留步驟及判定狀態；補上展開、收合與無障礙文字的翻譯。 | 姿勢教學與多語系共 17 項測試通過，相關 ESLint 與 TypeScript 通過；尚未完成 Android／iOS 手機驗收或重新產包。 |
| 2026-11-17 | REL-002、REL-001 | Android 版本改為 versionName 1.1.0、versionCode 11，Release 與 ClosedTesting 共用。 | 已核對原始碼設定；尚未重新建置 APK／AAB、安裝或上傳。 |
| 2026-11-17 | 全部分類 | 建立固定功能編號、程式與相關測試對應、變更紀錄格式。 | 僅文件與維護說明；檢查編號唯一性與連結目標存在。 |

## 維護原則

1. 使用者指定編號時，先讀這一列及實際程式，避免只靠名稱或過往對話定位。
2. 共用畫面如 CameraScreen、CameraControls、EditorScreen 同時負責多項功能；修改其中一項不表示可以順便改其他項。
3. 優先執行表內與變更相關的測試；沒有專項測試時明確記錄驗證方式與未覆蓋範圍。
4. 修改功能行為、檔案位置或支援範圍後，同步更新本表及相關文件。
5. 將程式完成、單元測試、實機驗收、產包、安裝、上傳及送審分別記錄，不能互相代替。
6. 固定編號有助於避免修改錯項，但不能取代程式審查與測試。

## CAM-016、CAM-011 距離提示與遠端取景調整

相關 CAM-015、CAM-017、CAM-019。雙平台 TypeScript 檢查、660 項 Jest 測試及 63 項 Expo 檢查通過。涵蓋距離門檻、多人距離衝突、斷線恢復、快門取消確認與構圖資料重用。待實機驗收多人取景、弱網切換與預覽流暢度。本次未建置安裝包。

## CAM-012 光線分析中斷恢復

相關 CAM-013、CAM-014、CAM-016、SYS-001。雙平台 TypeScript、670 項 Jest 測試及 63 項 Expo 檢查通過。涵蓋短暫例外、持續缺幀、過期回覆、臨界熱狀態與提示開關。Android 原生串流重接及兩端實機補光恢復待驗，未產出安裝包。

## 2026-12-28 POS-004、CAM-017、OUT-001、EDT-016 回歸修正

相關 CAM-003、CAM-006、EDT-011、SYS-001、SYS-002、REL-001～003。Android 調整教學觸控層，iOS 補齊連拍狀態依賴、區分儲存提示。新增 `lint:platforms` 檢查雙平台來源。原 Android 目錄重號的離開提醒改列 EDT-016，EDT-011 保留給復原、重做與重設，歷史紀錄不追改。見[複測報告](docs/qa-retest-2026-12-28.md)。

## 2026-12-28 雙平台功能對照修正

主要 CAM-009、EDT-001、EDT-016、OUT-001，相關 CAM-001、003、006、007、010、013、014，CMP-006、007、013、014，EDT-004、005、008、009，OUT-002、PRO-001、SYS-001、003、REL-001～003。

兩端統一智慧快門前資格檢查、錄影前設定、未存退出確認與美顏操作。Android 在支援的鏡頭長按鎖焦、滑動調曝光補償，增加構圖提示、個別重設、私有草稿及輸出選項。相簿、分享、硬體補光與本機防重置保留平台實作。詳見[本輪程式、建置與待實機驗收紀錄](docs/qa-parity-2026-12-28.md)。

CAM-009 Android 解析度檢查與實機結果見 [I2501 第 79 版複測](docs/qa-android-79-2026-12-29.md)。

### 取景推薦更新

主要 CAM-015、EDT-014、EDT-015，相關 CAM-004、CAM-011、CMP-001。倍率建議同時參考構圖與姿勢。保留一般拍照推薦列。智慧構圖依目前使用的姿勢或場景提供同一份本機及遙控推薦，切換來源重設輪看位置。按「套用」才改變顏色，遙控畫面跟隨拍攝端確認的設定。雙平台 TypeScript、Android 端 ESLint、696 項 Jest、64 項 Expo 檢查通過。Android 已產出並驗簽 ARM64 APK，iOS 已建置並驗簽 Release App。未產出 AAB 或 IPA。Android I2501 2.0.11（81）及 iPhone 17 1.0.8（112）均已覆蓋安裝並啟動，待雙機實測預覽色彩、縮放流暢度及套用後成片。

### 2026-12-29 錄影啟動與遙控倍率

主要 CAM-004、CAM-009、CAM-011，相關 CAM-017、CAM-018、CAM-019、REL-001～003。修正 iOS 錄影狀態過早顯示、雙平台遙控端將原生數位上限列為快捷倍率的問題。程式檢查、雙向連拍與候選版驗收分列於[發版檢查報告](docs/qa-release-2026-12-29.md)。

### 2026-12-29 姿勢距離流光提示

主要 CAM-016，相關 CAM-004、CAM-011、CMP-011、CMP-013。一般姿勢、智慧構圖及遠端共用流光箭頭與對齊回饋。保留無障礙語音與其他操作提示。距離提示僅供取景，不觸發快門或切換倍率。

程式檢查通過雙平台 TypeScript、ESLint、703 項 Jest、64 項 Expo 檢查。Android 84 已產出 arm64 APK 並驗簽、檢查對齊，iOS 116 已建置並驗簽。I2501 與 iPhone 17 均完成覆蓋安裝、核對版號及啟動。真人遠近變化及雙機同步觀感待實測。本輪未產出 AAB，未上傳或送審。

### CMP-003 智慧構圖分步預覽

相關 CMP-002、CMP-008、CMP-011、CMP-014、CMP-016、CAM-015。兩端本機相機透過 [CompositionPreview](src/components/RecommendationPanel/CompositionPreview.tsx) 預覽構圖，下一步才顯示姿勢。兩步均可選「只用構圖」，保留背景確認，隱藏人物輪廓並停用自動快門。遠端操作流程維持原樣。

程式檢查通過兩端 TypeScript、ESLint、792 項 Jest、64 項 Expo 檢查。另見[新增 69 張照片測試](docs/composition-survey.md)，原先 11 張回歸通過。此版尚未實機驗收，未產出 APK 或 AAB。

### CMP-002、CMP-003、CMP-011 全模板驗證

相關 CMP-004、CMP-008、CMP-016。[24 種構圖測試結果](docs/composition-all.md) 包含雙平台受控推薦、預覽元件、半身與全身縮圖，以及 120 張照片的背景分析。程式檢查通過 816 項 Jest、根專案 TypeScript 及本次測試檔 ESLint。未變更 App 行為，未實機驗收，未產出 APK／AAB。

### CMP-011、CMP-003 橫向曲線與推薦排序

相關 CMP-002、CMP-004、CMP-016。[曲線追蹤](src/utils/curveTracking.ts) 增加橫向雙向搜尋及遮罩，排除多餘折返。次選優先保留傾角、人物姿勢、視線與主體大小的候選。[120 張重測](docs/composition-all.md) 涵蓋兩端全部模板。雙端 TypeScript、ESLint、819 項 Jest 及 64 項 Expo 檢查通過。未實機驗收，未產出 APK 或 AAB。

### CMP-003、CMP-011 低細節場景與只用構圖

相關 CMP-002、CMP-016。兩端檢查背景局部細節，風景分類不再直接推薦對角線，保留素牆前的人物推薦。Android 略過姿勢後比照 iOS 隱藏姿勢快門文案。

- 程式檢查通過雙端 TypeScript、ESLint、820 項 Jest、64 項 Expo 檢查。120 張照片的前二候選與上版相同。
- 實機安裝並啟動 iPhone 17（62）、Android I2501（84）。Android 後鏡頭模糊場景提示重新取景，前鏡頭只用構圖保留確認提示，確認後無姿勢快門提示。iPhone 17（62）實機 XCUITest 通過。前後鏡頭均完成「只用構圖」及「確認構圖」，未出現姿勢專用手動快門提示。後鏡頭低細節場景顯示「尚未辨識拍攝主題」，無風景對角線推薦，關閉後回到相機。
- Android arm64 APK 已產出並通過簽章和 16 KB 對齊檢查。未產出 AAB。

### CAM-015 人物姿勢倍率分組

相關 CMP-014、POS-001、CMP-003。[812 個人物姿勢](docs/pose-zoom.csv)固定歸入大景全身 0.5×、人景各半 1× 或半身特寫 2×。兩端共用相同分類規則，倍率選取仍由使用者控制。雙平台 TypeScript、ESLint、823 項 Jest 和 64 項 Expo 檢查通過。

實機覆蓋安裝並啟動 iPhone 17（62）及 Android I2501（84）。兩端均逐一切換三個分類並核對推薦卡片。iPhone 顯示 0.5×、1×、2×，Android 前鏡頭未提供超廣角，顯示 1×、1×、2×，實際維持 1×。已產出並驗簽 Android arm64 APK，通過 16 KB 對齊檢查，未產出 AAB。

## 2026-12-31 操作回歸

CAM-006、CAM-015、CMP-003、CMP-014 改善構圖按鈕、提示重疊及鏡頭倍率說明。OVL-004、OVL-007 增加清除取景範圍與隱藏空白子分類。EDT-001、EDT-002 顯示濾鏡強度百分比。CAM-010 在 Android 沿用系統選圖器。詳見[修正與驗收紀錄](docs/ux-regression-2026-12-31.md)。

## 2026-12-31 取景分類自動變焦

主要 CAM-015，相關 CAM-004、CMP-014、CMP-016、OVL-007。僅本機點選指定取景範圍時套用可用檔位，沿用變焦後的背景重分析。手動調整後，切換「自動」或選姿勢都保留目前倍率。

- 程式檢查通過，Jest 835 項、補充檢查 87 項、兩端 TypeScript。
- 實機驗收通過的項目包括 Android I2501 前鏡頭大景回退 1×、人景各半 1×、半身特寫 2×，手動 3× 後切回自動並選姿勢仍為 3×。iPhone 17 前鏡頭選半身姿勢後為 2×。後鏡頭依序選大景、人景各半、半身、再選大景，選姿勢後倍率列確認為超廣角 0.5×。
- iOS Release 與 Android arm64 Release APK 已建置並安裝。未產出 AAB。

## 2026-12-31 使用統計與功能介紹

SYS-004 功能使用統計，相關 SYS-003、CMP-003、PRO-002。兩平台 src/services/usage.ts 接收 useStoreBilling、CameraScreen、PremiumTrialPanel 的事件。首次導覽和方案頁說明構圖預覽、輪廓與變焦。價格和試用條件不變。

RevenueCat 匿名客戶屬性以 bfcam_active_v1 等於 1 的不重複客戶為分母，分別計算 bfcam_smart_v1 或 bfcam_plans_v1 等於 1 的比例。自此版開始累計，含測試裝置。開始分析即計入，不要求成功辨識。方案頁以 Modal 顯示為準。另在可購買商品就緒後每次開啟記錄一次自訂付費頁曝光。SDK 尚未初始化時只在記憶體暫存，不追溯舊版。

[SYS-004 雙平台驗收、送審及統計連結](docs/usage-release-2026-12-31.md)
