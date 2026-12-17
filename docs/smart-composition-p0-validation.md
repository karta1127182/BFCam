# 智慧構圖 P0 修復與驗證

2026-12-17。主要 CMP-008、CMP-013，相關 CAM-001、CAM-003、CAM-004、CAM-009、CMP-007、CMP-011、CMP-012、CMP-014、POS-002。P1 須在 P0 實機驗收通過後開啟。

## 現有管線與故障證據

| 平台 | 正常入口與影格所有權 | 程式碼可重現的故障條件 |
|---|---|---|
| Android | 根目錄 [CameraScreen](../src/screens/CameraScreen/CameraScreen.tsx) 使用 VisionCamera 5.2 的現有快門、預覽和 CameraX 臉部輸出。一次性場景分析將暫存 JPEG 交給 [PoseDetectionModule](../android/app/src/main/java/com/bfcam/PoseDetectionModule.kt)。ML Kit 姿態為 18.0.0-beta5 單張模式。 | 原本從取樣到 `Promise.allSettled` 返回都持有拍攝鎖。任一辨識 Promise 未結算，就會持續佔用快門，因為外層 `finally` 無法執行。舊的 CameraX adapter 在 dispose 時可能於 ImageProxy 完成前關閉 detector。 |
| iOS | [Expo CameraScreen](../apps/BFCamExpo/src/screens/CameraScreen/CameraScreen.tsx) 使用 Expo SDK 58 與 expo-camera 58.0.14。專案的 [AVCaptureVideoDataOutput 擴充](../apps/BFCamExpo/scripts/native-camera/BFCamCameraExtensions.swift) 在序列佇列丟棄晚到幀，取樣後以暫存 JPEG 送往 [BFCamPoseDetectorModule](../apps/BFCamExpo/modules/bfcam-pose-detector/ios/BFCamPoseDetectorModule.swift)。GoogleMLKit 8.0.0、PoseDetection 1.0.0-beta15 走單張模式。 | 原本 `smartAnalysisInFlight` 要等整筆取樣和所有相關 Promise 才解除。原生回呼未返回會讓後續取樣一直被拒絕。部分取樣路徑在等待預覽橋接時也持有快門鎖。切換取景時原本清除了輪詢，既有比分與方向提示卻沒有獨立有效期。 |

以上是程式碼可證明的阻塞路徑。尚缺發生原始故障當下的真機回呼時間線，因此無法判定哪一個 SDK 回呼曾實際卡住。現有 AVCapture 與 CameraX 已提供相機幀，但發布版姿態仍走暫存圖檔橋接。原生串流姿態輸入、完整座標量測、推論降頻策略留待後續。

## 修復行為

- 場景分析只有一筆工作，無待處理影格。CameraX 臉部輸出沿用只保留最新影格策略，最多留一筆待處理影格。Android 只有真正擷取照片時佔用快門鎖。iOS 預覽取樣與手動快門獨立，照片相容路徑仍只在硬體拍攝時持鎖。iOS 錄影方向提示與拍照分析共用取樣名額。
- 即時取樣 800ms 或場景分析 3000ms 未完成即撤銷結果並退出等待。軟逾時後 1500ms 仍未證實完成則維持熔斷。自動重試延遲 500ms、1500ms，30 秒內兩次重試後冷卻 10 秒。手動重試仍要等前一筆實際工作完成。
- 切換前後鏡、前背景、拍照／錄影、取景版面與縮放後的舊工作無法覆寫新畫面。原生 iOS 在取景比例、方向與倍率變更時丟棄快取，定序識別使用原生時間戳，橋接只傳相對影格年齡，JS 使用自己的單調時間。
- 即時分數、方向與綠色對齊提示的有效期為 500ms。iOS 年齡由擷取 callback 起算，Android 臉部路徑在 analyzer 入口排除過慢回呼，JS 仍需以收到結果的時間估算失效。這些量測尚未校正到感光元件時間或螢幕顯示時間。場景推薦和已選手動輪廓可持續使用。
- CameraX ImageProxy 在相關 task 實際完成後釋放一次。切換輸出時停止發布舊臉部回呼，待原生工作實際完成再關閉 detector。另一個相機輸出在此期間不會開始平行臉部推論。暫存圖檔在其分析承諾結算後清除，若回呼永久失聯，最多保留該筆待結算工作及其資源。

Android 的 VisionCamera 正式快門（含自動及遙控快門）設定 `enableShutterSound: false`，姿勢教學和場景分析也使用同一個 API。Expo Android 正式快門設定 `shutterSound: false`。裝置可依系統區域政策強制播放，見 [VisionCamera CapturePhotoSettings](https://visioncamera.margelo.com/api/react-native-vision-camera/interfaces/CapturePhotoSettings#enableshuttersound)。

## 驗證方法

1. 在開發版的 React Native DevTools 設定 `globalThis.__BFCAM_COMPOSITION_TEST__ = 'hang'`。Android 開始一次智慧構圖，iOS 在場景或即時取樣時使用。等待逾時，再操作手動快門、變焦、翻轉、進背景返回和重新開啟智慧構圖。畫面應能操作，分析請求不應再進入。重開 App 可解除合成永久卡住。
2. 用 `'fail'` 驗證例外降級，用 `'delay'` 為一次取樣加 1200ms 延遲，以驗證即時工作逾時與遲到結算。debug 輸出包含工作數、丟棄、軟硬逾時、最大佇列深度和最近成功工作時間樣本。樣本為整條取樣工作耗時，不能當作 ML Kit 原生推論 P95。
3. 兩端 Release 在同一裝置、解析度、鏡頭和照明下分別記錄修復前後。使用固定測試時長，依序驗證移動人物、離場 2 秒後回來、低光、30 次前後鏡切換、50 次背景循環、快門與錄影、30 分鐘穩定性。記錄中位預覽幀率、P95、記憶體曲線與失敗樣本，按原計畫門檻判定。

下列命令用於驗證本次修改。根專案使用 `npm run lint`、`tsc --noEmit`、`npm test -- --runInBand`、`bash gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --offline`。Expo 使用 `node scripts/patch-expo-camera.cjs`、`tsc --noEmit`、`node --test scripts/check-editor-completion.cjs scripts/check-feature-parity.cjs scripts/check-ios-parity.cjs`、`npm run lint` 及 Xcode 實機 Release scheme。

## 回復方式

若需回復發佈版本，可重新安裝前一版已簽署的驗收包。原始碼可還原 CMP-008／CMP-013 這批差異，並從 lockfile 重新安裝依賴、重跑兩版 postinstall，移除注入的相機 extension。還原時應保留同期 CAM-012 光線改動。P1 姿勢推薦尚未改動。

## 驗證結果

### 程式檢查

| 項目 | 結果 |
|---|---|
| 兩專案 TypeScript | 通過。 |
| 根專案 Jest | 53 套、324 項通過。含兩版共 14 項智慧構圖測試，涵蓋 500 筆輸入、單筆工作、軟硬逾時、重複結算、會話撤銷、重試和 500ms 有效期。這些測試使用假時鐘。 |
| Expo | 59 項測試通過。Expo lint 執行成功，工具提示仍使用舊格式 ESLint 設定。 |
| 根專案 ESLint | 7 項錯誤、56 項警告。7 項錯誤均能在修改前的 HEAD 以相同 ESLint 重現，本次另修正一項既有 Hook 相依性錯誤。 |

### 建置與產物

- Android 2.0.5（34）ARM64 Release 建置通過。[APK](../artifacts/BFCam-2.0.5-34-smart-composition-p0-arm64.apk) 已通過 v2 簽章、16 KB ZIP 對齊、覆蓋安裝與啟動。102,294,691 bytes，SHA-256 `fea3c009214f4f0aa5d34bec39a2ee0b8bb12ab7c7aa2144d259145c1c80d242`。
- iOS 1.0.2（53）實機 Release 建置、開發簽章驗證與覆蓋安裝通過。
- 本批未產出 AAB，未提交商店。

### 實機與待驗收

- iQOO 15（I2501）：iQOO 系統資源回報快門聲非強制。最終靜音版於智慧構圖入口後按下快門，成功開啟照片編輯器。沒有現場聲音錄測。30 次切鏡逐次以 CameraService 確認 ID 0 和 1 交替，最後回到 ID 0。50 次背景循環逐次確認離開前景時相機已釋放，返回後 ID 0 再度開啟。
- iPhone 17：修復前已安裝版的啟動、讀取場景、切鏡、返回操作檢查通過，該次未誘發原始故障。修復版通過選擇與關閉智慧構圖、手動快門取得照片、進入編輯器和返回預覽。另執行 30 次翻轉按鈕與快門可操作檢查，最終版完成 50 次前背景循環，每次由 App 或 SpringBoard 狀態核對離開前景，返回後快門均可操作。
- 尚待人物離場／回場、遮擋、低光、連續使用下的實景錄影、故障注入的原生真機時間線、30 分鐘記憶體與熱曲線、中低階 Android 與較舊 iPhone 對照、預覽幀率及延遲 P95。P0 尚未達完整實機驗收門檻，P1 未啟動。

## 續測｜2026-12-17

### iQOO 15 快門聲

使用同簽章同版號的光線引導基準包與 P0 靜音包，在同一台 I2501 上各拍 3 張。每次均進入編輯器，隨後捨棄該張測試照。在 Android 音訊服務依 BFCam SoundPool 播放器核對 `event:started`。基準包 3 次皆啟動播放器，P0 包 3 次皆沒有啟動。裝置查詢 `config_camera_sound_forced` 為 `false`，測試後裝回已驗簽的靜音包。這項對照驗證系統播放事件，未錄製現場聲音。

### 原生故障注入

iQOO 15 使用另外建置、未分發的同簽章測試包。測試修改只攔截實際 ML Kit 回呼後的橋接結算，完成後還原原始碼與正式包。

| 故障 | iQOO 15 實機結果 |
|---|---|
| 原生結果回報失敗 | SDK 完成後橋接拒絕，手動快門可取得照片。 |
| 橋接晚到 | 原生工作開始至橋接結算約 3.99 秒。畫面顯示暫停，晚到結果未發布。工作結束後重試成功，快門可用。 |
| 橋接永不返回 | SDK 已完成，測試攔住橋接回呼。重試及翻轉期間原始程序只記錄一筆姿勢請求，快門可用。重啟 App 後智慧構圖恢復。 |

iPhone 17 已建置獨立測試包與 XCTest。裝置後續進入需要密碼的鎖定狀態，Xcode 無法啟動故障測試。已停止等待並裝回原先正常簽署版，尚無 iOS 原生故障注入結果。

### 連續取景觀察

- iPhone 17 成功套用人物輪廓並開始追蹤，0、1、2 分鐘檢查快門可用，第 3 分鐘 App 進入背景。Instruments 在重疊的短時間取樣中，`Real Mem` 約 405–436 MiB，熱狀態為 Nominal。這段無法用於 30 分鐘記憶體門檻。
- iQOO 15 初次測試於約 2 分鐘離開前景，系統事件為 Activity 暫停與相機釋放，當下 BFCam 程序仍在。初次試跑的可用 10 秒窗，預覽輸出與 YUV 分析串流皆約 30 幀／秒。這是 CameraService 供幀，未量測螢幕顯示率。
- 人物離場再回來、遮擋、低光與逆光需要手機旁操控取景，本次測試沒有現場協助。兩台裝置的原生推論／實際畫面延遲 P95、低階裝置對照及 iOS 長時間取景仍無完整驗收結果。

因驗證範圍收窄，iQOO 重跑在 120 秒取樣後停止。相機程序與後鏡頭 ID 維持一致；後段預覽供幀平均 30.0 幀／秒、熱狀態正常。兩台均已恢復日常驗收版，iQOO 接電螢幕設定已恢復原值。30 分鐘穩態驗收尚未完成，P1 暫緩。
