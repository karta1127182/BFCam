# CAM-012 即時光線引導（相關 CAM-001、003、006、007、009、CMP-003、PRO-001）

Android 根專案 RN 0.87.1、新架構、minSdk 24。CameraPreview 使用 VisionCamera 5 的 photoOutput 與選配的 face-detector 2 ImageAnalysis。沿用 scripts/patch-vision-camera-face-detector.js 在 ML Kit 完成後、ImageProxy 關閉前讀取同一張 Y plane。以 rotationDegrees 對齊臉框，左右不分方向，前鏡頭免再鏡射。無法確認 Y 範圍時降低信心。額外輸出配置失敗時回到原拍照流程。

iOS 使用 apps/BFCamExpo（Expo 58、RN 0.88.1）。scripts/patch-expo-camera.cjs 安裝 scripts/native-camera/BFCamCameraExtensions.swift。沿用 CameraView 的 AVCaptureSession 及 BFCamPreviewFrames，保留濾鏡要求的 BGRA，以 RGB 加權估計亮度。依預覽比例中央裁切，旋轉與鏡射由連線處理。共用構圖臉框，其餘時間使用 Vision。光線取樣與 JPEG 預覽各自控制。

兩端只回傳統計，不寫檔、不觸發快門或額度。需重建原生 App。關閉光線可停止取樣，整批回退時移除入口與 patch 後以乾淨依賴重建。

## V1 操作與取樣

拍照模式展開工具列，橫向使用側邊工具列。點「光線」切換，長按選「人像與場景」或「僅曝光警告」。首次使用預設關閉。CAM-007 記住開關、首次說明和模式。人像模式點選臉部可優先選取，仍執行原本的對焦。僅曝光警告略過人臉判斷與綠色確認。智慧構圖自己需要人臉時保留其偵測。

Android 以 CameraX ImageProxy 的 rowStride、pixelStride、cropRect 和旋轉角度讀取 Y，將 ML Kit 的直立全圖座標扣除旋轉後的 crop 原點再按預覽比例置中裁切。API 33 起讀取 DataSpace，有限範圍按 16～235 正規化，其他按 0～255。未知範圍的品質係數為 0.70。前鏡頭點選座標只在 TS 轉換一次。原生回呼在同一序列執行器先完成取樣再釋放 ImageProxy，切換後丟棄舊代次結果。

iOS 在既有預覽 JPEG 檔名附加單調時間戳，供構圖傳回人臉時核對原始幀時間。重用限制為原幀距今 300 ms 內，包含偏航、俯仰和翻滾。沒有合適的構圖結果時在獨立序列佇列用 Vision 分析目前的 BGRA 影格。預覽輸出已經旋轉、鏡射，依預覽比例中央裁切。光線分析本身不建立 JPEG。

## 封包與狀態

兩端使用 [lighting.ts](../../src/utils/lighting.ts) 與 [Expo 對應檔](../../apps/BFCamExpo/src/utils/lighting.ts) 的同一套規則。封包前五個數值依序為品質、熱狀態、處理耗時、影格年齡與單調時間戳，時間單位為毫秒。接著是全景及背景，每區 64 桶、暗亮兩項計數，每三個 16 位元計數合為一個可精確表示的數值，另附亮度總和。無人時共 51 個數值。最多六張臉，每張增加 54 個數值，包括中心和寬高、雙頰及上下四區中位數。資料只保留在活躍工作階段。常見單臉 105 個數值，橋接實際位元組數待量測。

最小臉框為 80 × 80，偏航上限 25°、俯仰上限 20°，雙頰依翻滾角校正。四區各至少 125 點，單側 P90 與 P10 差超過 0.65 時排除該臉，降低遮擋干擾。主臉依點選、面積和中央距離決定，換人候選持續 500 ms 才採用。人物間曝光判斷衝突顯示群體提示。相鄰雙頰上下陰影一致時提示不均。V1 不推估光源方向。

啟動及切鏡、明顯變焦、測光、閃光燈變更後重新暖機。時間平滑常數 350 ms，暖機 600 ms，至少三筆且 400 ms 才提示，解除需 600 ms，提示切換冷卻 1200 ms。超過 700 ms 清除提示，連續 3 秒無結果自動關閉。一般目標每秒 5 次，2 秒內偵測處理逾 100 ms 逐級降至約 3 次及 1 次，健康持續 5 秒逐級恢復。嚴重熱狀態以低頻檢查恢復並隱藏提示，臨界熱狀態關閉。背景、錄影、編輯與遙控觀看期間暫停。以分析耗時與熱狀態決定降級，預覽 FPS 基準待量測。

## 驗收與回退

見[校準方法](../lighting-calibration.md)和[測試紀錄](../lighting-test-report.md)。使用者可點「光線」立即停止。版本回退時保留偏好儲存的其他欄位，回復 CAM-012 相關原生及 TS 程式、以乾淨依賴重新執行 postinstall 並重建兩端。
