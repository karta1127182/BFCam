# 2026-12-31 功能統計與正式送審

SYS-004、SYS-003、CMP-003、PRO-002，相關 REL-001～003。

## 客戶統計

在 RevenueCat 使用相同平台和日期篩選，讀取下列各頁篩選後的 Customers 數字。若分母為零，使用率暫時無法計算。

- 分母為[新版啟用客戶](https://app.revenuecat.com/projects/f9d0a975/customer-lists/all-customers?filters=%7B%22groups%22%3A%5B%7B%22conditions%22%3A%5B%7B%22field%22%3A%22customAttribute%3Abfcam_active_v1%22%2C%22operator%22%3A%22is%22%2C%22value%22%3A%221%22%7D%5D%7D%5D%7D)。首次啟用統計從這版 RevenueCat 初始化後開始，包含升級用戶。
- [開始智慧構圖的客戶](https://app.revenuecat.com/projects/f9d0a975/customer-lists/all-customers?filters=%7B%22groups%22%3A%5B%7B%22conditions%22%3A%5B%7B%22field%22%3A%22customAttribute%3Abfcam_smart_v1%22%2C%22operator%22%3A%22is%22%2C%22value%22%3A%221%22%7D%5D%7D%5D%7D)除以分母是累計使用率，包含場景未辨識成功的嘗試。
- [打開方案頁的客戶](https://app.revenuecat.com/projects/f9d0a975/customer-lists/all-customers?filters=%7B%22groups%22%3A%5B%7B%22conditions%22%3A%5B%7B%22field%22%3A%22customAttribute%3Abfcam_plans_v1%22%2C%22operator%22%3A%22is%22%2C%22value%22%3A%221%22%7D%5D%7D%5D%7D)除以分母是累計開啟率。可購買方案顯示時另外送出 RevenueCat 自訂付費頁曝光，該事件不等於開啟人數。

標記只記錄是否曾經使用。依最後活躍時間篩選無法還原事件日期。首輪已確認三項屬性均能篩出客戶。上架前有測試資料，樣本不可用來判斷價格。

## 驗收

- 程式檢查通過，Jest 841 項、Expo 64 項、補充檢查 23 項、TypeScript 及 ESLint。
- iPhone 17 實機測試版顯示新版 Pro 說明，智慧構圖回報尚未辨識拍攝主題。I2501 安裝 85 版 APK，確認方案說明，後鏡頭未辨識，前鏡頭成功進入姿勢選擇。未執行付款，未核實兩端各自的可購買曝光入帳。
- Android 2.0.13（85）四種 ABI 正式 AAB 通過 bundletool 與 1,551 項簽章驗證。Google Play 已接受送審操作，正快速檢查，通過後自動送審。
- iOS 1.0.10（134）正式封存、上傳及送審成功，Apple 顯示正在等待審查。兩端沿用核准後自動發佈，未調價。
- 公開政策已同步。Apple 已補產品互動分析，Google Play 既有應用程式互動已含數據分析。
